import { NextRequest, NextResponse } from 'next/server'
import { requirePermission } from '@/lib/auth/rbac-server'
import {
  generateQuotesExportWorkbook,
  type QuotesExportFilters,
} from '@/lib/admin/excel-export/quotes-export'
import {
  ADMIN_EXPORT_NO_STORE,
  emptyExportResponse,
  exportErrorResponse,
  xlsxBinaryResponse,
} from '@/lib/admin/excel-export/http-response'

const ALLOWED_SCOPES = new Set(['all', 'filtered'])
const ALLOWED_ENQUIRY_TYPES = new Set(['all', 'product', 'service'])
const ALLOWED_DATE_RANGES = new Set([
  'all',
  'today',
  'last_7_days',
  'last_30_days',
  'last_90_days',
  'custom',
])

export async function POST(request: NextRequest) {
  try {
    const authCheck = await requirePermission('quotes.view')
    if (!authCheck.authorized) {
      return NextResponse.json(
        { error: authCheck.error },
        { status: authCheck.status, headers: ADMIN_EXPORT_NO_STORE }
      )
    }

    const body = (await request.json().catch(() => ({}))) as Partial<QuotesExportFilters>
    const scope = body.scope || 'all'
    if (!ALLOWED_SCOPES.has(scope)) {
      return NextResponse.json(
        { error: 'Invalid export scope.' },
        { status: 400, headers: ADMIN_EXPORT_NO_STORE }
      )
    }
    if (body.enquiry_type && !ALLOWED_ENQUIRY_TYPES.has(body.enquiry_type)) {
      return NextResponse.json(
        { error: 'Invalid enquiry type filter.' },
        { status: 400, headers: ADMIN_EXPORT_NO_STORE }
      )
    }
    if (body.date_range && !ALLOWED_DATE_RANGES.has(body.date_range)) {
      return NextResponse.json(
        { error: 'Invalid date range filter.' },
        { status: 400, headers: ADMIN_EXPORT_NO_STORE }
      )
    }

    const perms = new Set(authCheck.access.permissions)
    const includeCustomerDetails =
      authCheck.access.isSuperAdmin || perms.has('quotes.customer_details')
    const includeInternalNotes =
      authCheck.access.isSuperAdmin || perms.has('quotes.review')

    const result = await generateQuotesExportWorkbook(
      {
        scope: scope as 'all' | 'filtered',
        enquiry_type: body.enquiry_type || 'all',
        status: body.status || 'all',
        request_type: body.request_type || 'all',
        date_range: body.date_range || 'all',
        date_from: body.date_from,
        date_to: body.date_to,
        search: body.search || '',
      },
      {
        includeCustomerDetails,
        includeInternalNotes,
      }
    )

    if (result.recordCount === 0) {
      return emptyExportResponse('No quotations match the selected export criteria.')
    }

    return xlsxBinaryResponse(result.buffer, result.filename)
  } catch (error) {
    console.error('[api/admin/export/quotes] Export error:', error)
    return exportErrorResponse(error, 'Failed to generate quotations Excel export')
  }
}
