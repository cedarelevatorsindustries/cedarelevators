import { NextRequest, NextResponse } from 'next/server'
import { requirePermission } from '@/lib/auth/rbac-server'
import {
  generateCatalogExportWorkbook,
  type CatalogExportFilters,
} from '@/lib/admin/excel-export/catalog-export'
import {
  ADMIN_EXPORT_NO_STORE,
  emptyExportResponse,
  exportErrorResponse,
  xlsxBinaryResponse,
} from '@/lib/admin/excel-export/http-response'

const ALLOWED_SCOPES = new Set(['all', 'filtered'])
const ALLOWED_STATUS_MODES = new Set(['all', 'active_only', 'include_inactive'])

export async function POST(request: NextRequest) {
  try {
    const authCheck = await requirePermission('products.view')
    if (!authCheck.authorized) {
      return NextResponse.json(
        { error: authCheck.error },
        { status: authCheck.status, headers: ADMIN_EXPORT_NO_STORE }
      )
    }

    const body = (await request.json().catch(() => ({}))) as Partial<CatalogExportFilters>
    const scope = body.scope || 'all'
    if (!ALLOWED_SCOPES.has(scope)) {
      return NextResponse.json(
        { error: 'Invalid export scope.' },
        { status: 400, headers: ADMIN_EXPORT_NO_STORE }
      )
    }
    if (body.status_mode && !ALLOWED_STATUS_MODES.has(body.status_mode)) {
      return NextResponse.json(
        { error: 'Invalid status mode filter.' },
        { status: 400, headers: ADMIN_EXPORT_NO_STORE }
      )
    }

    const result = await generateCatalogExportWorkbook({
      scope: scope as 'all' | 'filtered',
      category_id: body.category_id || 'all',
      product_id: body.product_id || 'all',
      status_mode: body.status_mode || 'include_inactive',
      search: body.search || '',
    })

    if (result.recordCount === 0) {
      return emptyExportResponse('No catalog records match the selected export criteria.')
    }

    return xlsxBinaryResponse(result.buffer, result.filename)
  } catch (error) {
    console.error('[api/admin/export/catalog] Export error:', error)
    return exportErrorResponse(error, 'Failed to generate full catalog Excel export')
  }
}
