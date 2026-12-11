import { createAdminClient } from '@/lib/supabase/server'
import type { Quote, QuoteItem, QuoteStatus } from '@/types/b2b/quote'
import {
  addFormattedSheet,
  buildExportFilename,
  createCedarWorkbook,
  fetchAllBatched,
  workbookToBuffer,
} from './workbook-builder'

export interface QuotesExportFilters {
  scope: 'all' | 'filtered'
  enquiry_type?: 'all' | 'product' | 'service'
  status?: QuoteStatus | 'all'
  request_type?: 'all' | 'general' | 'single' | 'bulk'
  date_range?: 'all' | 'today' | 'last_7_days' | 'last_30_days' | 'last_90_days' | 'custom'
  date_from?: string
  date_to?: string
  search?: string
}

export interface ExportResult {
  buffer: Buffer
  filename: string
  recordCount: number
}

function resolveDateRange(filters: QuotesExportFilters): { start: Date | null; end: Date | null } {
  const now = new Date()
  switch (filters.date_range) {
    case 'today':
      return { start: new Date(now.getFullYear(), now.getMonth(), now.getDate()), end: null }
    case 'last_7_days':
      return { start: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000), end: null }
    case 'last_30_days':
      return { start: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000), end: null }
    case 'last_90_days':
      return { start: new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000), end: null }
    case 'custom': {
      const start = filters.date_from ? new Date(`${filters.date_from}T00:00:00.000Z`) : null
      const end = filters.date_to ? new Date(`${filters.date_to}T23:59:59.999Z`) : null
      return {
        start: start && !Number.isNaN(start.getTime()) ? start : null,
        end: end && !Number.isNaN(end.getTime()) ? end : null,
      }
    }
    default:
      return { start: null, end: null }
  }
}

export async function generateQuotesExportWorkbook(
  filters: QuotesExportFilters,
  options: { includeCustomerDetails: boolean; includeInternalNotes: boolean }
): Promise<ExportResult> {
  const supabase = createAdminClient()
  const applyFilters = filters.scope === 'filtered'

  const { start, end } = applyFilters ? resolveDateRange(filters) : { start: null, end: null }
  const safeSearch =
    applyFilters && filters.search?.trim()
      ? filters.search.trim().replace(/[,%()]/g, '')
      : ''

  const quotes = await fetchAllBatched<Quote>(async (from, to) => {
    let query = supabase
      .from('quotes')
      .select(
        `
        *,
        items:quote_items(*)
      `
      )
      .order('created_at', { ascending: false })
      .range(from, to)

    if (applyFilters) {
      if (filters.enquiry_type && filters.enquiry_type !== 'all') {
        query = query.eq('enquiry_type', filters.enquiry_type)
      }
      if (filters.request_type && filters.request_type !== 'all') {
        query = query.eq('request_type', filters.request_type)
      }
      if (filters.status && filters.status !== 'all') {
        if (filters.status === 'quoted') {
          query = query.in('status', ['quoted', 'approved'])
        } else if (filters.status === 'submitted') {
          query = query.in('status', ['submitted', 'pending'])
        } else {
          query = query.eq('status', filters.status)
        }
      }
      if (start) {
        query = query.gte('created_at', start.toISOString())
      }
      if (end) {
        query = query.lte('created_at', end.toISOString())
      }
      if (safeSearch) {
        const searchExpr = `quote_number.ilike.%${safeSearch}%,enquiry_reference.ilike.%${safeSearch}%,customer_reference.ilike.%${safeSearch}%,service_name.ilike.%${safeSearch}%,project_location.ilike.%${safeSearch}%,guest_email.ilike.%${safeSearch}%,requester_email.ilike.%${safeSearch}%,guest_name.ilike.%${safeSearch}%,requester_name.ilike.%${safeSearch}%,company_name.ilike.%${safeSearch}%,guest_phone.ilike.%${safeSearch}%,requester_phone.ilike.%${safeSearch}%`
        query = query.or(searchExpr)
      }
    }

    const { data, error } = await query
    if (error) {
      throw new Error(`Failed to fetch quotations: ${error.message}`)
    }
    return (data || []) as Quote[]
  })

  if (quotes.length === 0) {
    return {
      buffer: Buffer.alloc(0),
      filename: buildExportFilename('Cedar_Quotes'),
      recordCount: 0,
    }
  }

  const summaryRows = quotes.map((q) => {
    const refNumber = q.quote_number || q.enquiry_reference || q.id.slice(0, 8).toUpperCase()
    const customerName =
      q.requester_name || q.guest_name || q.company_details?.contact_name || ''
    const companyName = q.company_name || q.company_details?.company_name || ''
    const email = q.requester_email || q.guest_email || ''
    const phone = q.requester_phone || q.guest_phone || q.company_details?.contact_phone || ''
    const gst = q.gst_number || q.company_details?.gst_number || ''

    return {
      quote_id: q.id,
      quote_reference: refNumber,
      enquiry_type: q.enquiry_type || 'product',
      request_type: q.request_type || '',
      quote_date: q.created_at,
      quote_status: q.status,
      priority: q.priority || 'normal',
      valid_until: q.valid_until || null,
      updated_at: q.updated_at,
      customer_name: options.includeCustomerDetails ? customerName : '[Restricted]',
      company_name: options.includeCustomerDetails ? companyName : '[Restricted]',
      gst_number: options.includeCustomerDetails ? gst : '',
      email: options.includeCustomerDetails ? email : '',
      phone: options.includeCustomerDetails ? phone : '',
      project_name: q.project_name || q.service_name || '',
      project_location: options.includeCustomerDetails ? q.project_location || '' : '',
      currency: q.currency || 'INR',
      subtotal: q.subtotal ?? null,
      discount_total: q.discount_total ?? null,
      tax_total: q.tax_total ?? null,
      grand_total: q.estimated_total ?? null,
      item_count: Array.isArray(q.items) ? q.items.length : 0,
      customer_notes: q.notes || q.project_requirements || '',
      internal_notes: options.includeInternalNotes ? q.admin_internal_notes || q.admin_notes || '' : '',
      created_by: q.issued_by || q.responded_by || '',
    }
  })

  const lineItemRows: Array<Record<string, unknown>> = []
  for (const q of quotes) {
    const refNumber = q.quote_number || q.enquiry_reference || q.id.slice(0, 8).toUpperCase()
    const items: QuoteItem[] = Array.isArray(q.items) ? q.items : []
    for (const item of items) {
      lineItemRows.push({
        line_item_id: item.id,
        quote_id: q.id,
        quote_reference: refNumber,
        product_id: item.product_id || '',
        product_name: item.product_name || '',
        product_sku: item.product_sku || '',
        variant_id: item.variant_id || '',
        variant_name: item.variant_title || '',
        variant_sku: item.variant_sku || '',
        quantity: item.quantity ?? null,
        unit_price: item.unit_price ?? null,
        discount_percentage: item.discount_percentage ?? null,
        tax_rate: item.tax_rate ?? null,
        line_total: item.line_total ?? item.total_price ?? null,
        bulk_pricing_requested: Boolean(item.bulk_pricing_requested),
        item_notes: item.notes || '',
      })
    }
  }

  const workbook = createCedarWorkbook()

  addFormattedSheet(workbook, {
    name: 'Quotes Summary',
    columns: [
      { key: 'quote_id', header: 'Quote ID', type: 'id', width: 38 },
      { key: 'quote_reference', header: 'Quote Reference Number', type: 'sku', width: 22 },
      { key: 'enquiry_type', header: 'Enquiry Type', type: 'text', width: 14 },
      { key: 'request_type', header: 'Request Type', type: 'text', width: 14 },
      { key: 'quote_date', header: 'Quote Date', type: 'date', width: 20 },
      { key: 'quote_status', header: 'Quote Status', type: 'text', width: 15 },
      { key: 'priority', header: 'Priority', type: 'text', width: 12 },
      { key: 'valid_until', header: 'Quote Expiry Date', type: 'date', width: 20 },
      { key: 'updated_at', header: 'Last Updated Date', type: 'date', width: 20 },
      { key: 'customer_name', header: 'Customer Name', type: 'text', width: 24 },
      { key: 'company_name', header: 'Company Name', type: 'text', width: 26 },
      { key: 'gst_number', header: 'GST Number', type: 'sku', width: 18 },
      { key: 'email', header: 'Email Address', type: 'text', width: 28 },
      { key: 'phone', header: 'Phone Number', type: 'phone', width: 18 },
      { key: 'project_name', header: 'Project / Service Name', type: 'text', width: 26 },
      { key: 'project_location', header: 'Project Location', type: 'text', width: 26 },
      { key: 'currency', header: 'Currency', type: 'text', width: 10 },
      { key: 'subtotal', header: 'Subtotal', type: 'currency', width: 16 },
      { key: 'discount_total', header: 'Discount', type: 'currency', width: 14 },
      { key: 'tax_total', header: 'Tax', type: 'currency', width: 14 },
      { key: 'grand_total', header: 'Grand Total', type: 'currency', width: 16 },
      { key: 'item_count', header: 'Line Items', type: 'integer', width: 12 },
      { key: 'customer_notes', header: 'Customer Notes', type: 'text', maxWidth: 48, wrapText: true },
      ...(options.includeInternalNotes
        ? [{ key: 'internal_notes' as const, header: 'Internal Notes', type: 'text' as const, maxWidth: 48, wrapText: true }]
        : []),
      { key: 'created_by', header: 'Handled By', type: 'text', width: 22 },
    ],
    rows: summaryRows,
  })

  addFormattedSheet(workbook, {
    name: 'Quote Line Items',
    columns: [
      { key: 'line_item_id', header: 'Line Item ID', type: 'id', width: 38 },
      { key: 'quote_id', header: 'Quote ID', type: 'id', width: 38 },
      { key: 'quote_reference', header: 'Quote Reference Number', type: 'sku', width: 22 },
      { key: 'product_id', header: 'Product ID', type: 'id', width: 38 },
      { key: 'product_name', header: 'Product Name', type: 'text', width: 30 },
      { key: 'product_sku', header: 'Product SKU', type: 'sku', width: 20 },
      { key: 'variant_id', header: 'Variant ID', type: 'id', width: 38 },
      { key: 'variant_name', header: 'Variant Name', type: 'text', width: 24 },
      { key: 'variant_sku', header: 'Variant SKU', type: 'sku', width: 20 },
      { key: 'quantity', header: 'Quantity', type: 'integer', width: 12 },
      { key: 'unit_price', header: 'Unit Price', type: 'currency', width: 16 },
      { key: 'discount_percentage', header: 'Discount %', type: 'number', width: 13 },
      { key: 'tax_rate', header: 'Tax Rate %', type: 'number', width: 13 },
      { key: 'line_total', header: 'Line Total', type: 'currency', width: 16 },
      { key: 'bulk_pricing_requested', header: 'Bulk Pricing Requested', type: 'boolean', width: 20 },
      { key: 'item_notes', header: 'Item Notes', type: 'text', maxWidth: 44, wrapText: true },
    ],
    rows: lineItemRows,
  })

  const buffer = await workbookToBuffer(workbook)
  return {
    buffer,
    filename: buildExportFilename('Cedar_Quotes'),
    recordCount: quotes.length,
  }
}
