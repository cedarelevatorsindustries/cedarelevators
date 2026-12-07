'use server'

import { createAdminClient } from '@/lib/supabase/server'
import { requirePermission } from '@/lib/auth/rbac-server'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const EMAIL_ID_PREFIX = 'em_'

export interface CustomerDirectoryRow {
  id: string
  customerReference: string | null
  name: string
  companyName: string | null
  email: string
  phone: string | null
  location: string | null
  gstNumber: string | null
  quotationsCount: number
  quotedValue: number
  lastActivityAt: string
  latestStatus: string | null
}

export interface CustomerDetailQuotation {
  id: string
  reference: string
  createdAt: string
  itemsCount: number
  status: string
  issuedAmount: number | null
}

export interface CustomerDetailInvoice {
  id: string
  quoteId: string
  quoteReference: string
  invoiceNumber: string
  invoiceDate: string
  currency: string
  grandTotal: number
  amountPaid: number
  outstandingAmount: number
  paymentStatus: string
  fulfilmentStatus: string
}

export interface CustomerDetailData {
  customer: {
    id: string
    customerReference: string | null
    name: string
    companyName: string | null
    email: string
    phone: string | null
    location: string | null
    gstNumber: string | null
    firstEnquiryAt: string
    lastActivityAt: string
  }
  metrics: {
    totalQuotations: number
    totalQuotedValue: number
    completedDeals: number
    lastActivityAt: string
  }
  quotations: CustomerDetailQuotation[]
  invoices: CustomerDetailInvoice[]
}

function isConfirmedIssuedQuote(status?: string | null): boolean {
  return status === 'quoted' || status === 'approved' || status === 'converted'
}

function sanitizePostgrestSearch(raw: string): string {
  return raw.replace(/[,%()]/g, ' ').trim()
}

function encodeEmailId(normalizedEmail: string): string {
  return `${EMAIL_ID_PREFIX}${Buffer.from(normalizedEmail, 'utf8').toString('base64url')}`
}

function decodeEmailId(rawId: string): string | null {
  if (!rawId.startsWith(EMAIL_ID_PREFIX)) return null
  try {
    const decoded = Buffer.from(rawId.slice(EMAIL_ID_PREFIX.length), 'base64url')
      .toString('utf8')
      .trim()
      .toLowerCase()
    return decoded.includes('@') && decoded.includes('.') ? decoded : null
  } catch {
    return null
  }
}

function extractNormalizedEmail(q: any): string | null {
  const raw = (q?.requester_email || q?.guest_email || '').trim().toLowerCase()
  if (!raw || !raw.includes('@') || !raw.includes('.')) return null
  return raw
}

/**
 * Fallback derivation directly from `quotes` grouped by normalized email.
 * Used transparently when the `customers` table has not yet been migrated or backfilled.
 */
async function buildDirectoryFromQuotesFallback(
  supabase: ReturnType<typeof createAdminClient>,
  search: string,
  page: number,
  pageSize: number
): Promise<{
  success: boolean
  customers?: CustomerDirectoryRow[]
  total?: number
  page?: number
  pageSize?: number
  error?: string
}> {
  const { data: quoteRows, error: quoteError } = await supabase
    .from('quotes')
    .select('*')
    .order('created_at', { ascending: false })

  if (quoteError) {
    console.error('[admin-customers] Quotes fallback query error:', quoteError)
    return { success: false, error: 'Failed to load customers from quotations.' }
  }

  const grouped = new Map<string, CustomerDirectoryRow & { _lastMs: number }>()

  for (const q of quoteRows || []) {
    const email = extractNormalizedEmail(q)
    if (!email) continue

    const qName = (q.requester_name || q.guest_name || '').trim()
    const qPhone = (q.requester_phone || q.guest_phone || '').trim() || null
    const qCompany = (q.company_name || '').trim() || null
    const qLocation = (q.project_location || '').trim() || null
    const qGst = (q.gst_number || '').trim() || null
    const qActivityMs = Math.max(
      new Date(q.created_at).getTime(),
      q.updated_at ? new Date(q.updated_at).getTime() : 0
    )
    const issuedAmt =
      isConfirmedIssuedQuote(q.status) && Number(q.estimated_total) > 0
        ? Number(q.estimated_total)
        : 0

    const existing = grouped.get(email)
    if (!existing) {
      grouped.set(email, {
        id: q.customer_id || encodeEmailId(email),
        customerReference: q.customer_reference || null,
        name: qName || email,
        companyName: qCompany,
        email,
        phone: qPhone,
        location: qLocation,
        gstNumber: qGst,
        quotationsCount: 1,
        quotedValue: issuedAmt,
        lastActivityAt: new Date(qActivityMs).toISOString(),
        latestStatus: q.status || null,
        _lastMs: qActivityMs,
      })
    } else {
      existing.quotationsCount += 1
      existing.quotedValue += issuedAmt
      if (!existing.customerReference && q.customer_reference) {
        existing.customerReference = q.customer_reference
      }
      if (existing.name === existing.email && qName) existing.name = qName
      if (!existing.companyName && qCompany) existing.companyName = qCompany
      if (!existing.phone && qPhone) existing.phone = qPhone
      if (!existing.location && qLocation) existing.location = qLocation
      if (!existing.gstNumber && qGst) existing.gstNumber = qGst
      if (qActivityMs > existing._lastMs) {
        existing._lastMs = qActivityMs
        existing.lastActivityAt = new Date(qActivityMs).toISOString()
      }
    }
  }

  let allCustomers = Array.from(grouped.values()).map(({ _lastMs: _ignored, ...row }) => ({
    ...row,
    quotedValue: Math.round(row.quotedValue * 100) / 100,
  }))

  if (search.length > 0) {
    const qLower = search.toLowerCase()
    allCustomers = allCustomers.filter(
      (c) =>
        c.name.toLowerCase().includes(qLower) ||
        (c.companyName && c.companyName.toLowerCase().includes(qLower)) ||
        c.email.toLowerCase().includes(qLower) ||
        (c.phone && c.phone.toLowerCase().includes(qLower))
    )
  }

  allCustomers.sort(
    (a, b) => new Date(b.lastActivityAt).getTime() - new Date(a.lastActivityAt).getTime()
  )

  const total = allCustomers.length
  const start = (page - 1) * pageSize
  const paginated = allCustomers.slice(start, start + pageSize)

  return {
    success: true,
    customers: paginated,
    total,
    page,
    pageSize,
  }
}

/**
 * Customer Listing Page (CLP) query.
 * Strictly gated behind RBAC permission `customers.view`.
 */
export async function getAdminCustomersDirectory(params: {
  search?: string
  page?: number
  pageSize?: number
} = {}): Promise<{
  success: boolean
  customers?: CustomerDirectoryRow[]
  total?: number
  page?: number
  pageSize?: number
  error?: string
  status?: number
}> {
  const auth = await requirePermission('customers.view')
  if (!auth.authorized) {
    return { success: false, error: auth.error, status: auth.status }
  }

  try {
    const supabase = createAdminClient()
    const page = Math.max(1, Number(params.page) || 1)
    const pageSize = Math.min(100, Math.max(1, Number(params.pageSize) || 20))
    const search = sanitizePostgrestSearch(params.search || '')

    let query = supabase
      .from('customers')
      .select('*', { count: 'exact' })

    if (search.length > 0) {
      query = query.or(
        `name.ilike.%${search}%,company_name.ilike.%${search}%,email.ilike.%${search}%,phone.ilike.%${search}%`
      )
    }

    const { data: customerRows, error: customerError, count } = await query
      .order('updated_at', { ascending: false })
      .range((page - 1) * pageSize, page * pageSize - 1)

    // If customers table is not yet migrated or has not been backfilled yet,
    // transparently derive the customer directory directly from quotes grouped by normalized email.
    if (customerError) {
      console.warn(
        '[admin-customers] Falling back to quotes-derived directory:',
        customerError.message
      )
      return await buildDirectoryFromQuotesFallback(supabase, search, page, pageSize)
    }

    const rows = customerRows || []
    if (rows.length === 0 && search.length === 0) {
      // Check if quotes exist before migration backfill has been run
      const fallback = await buildDirectoryFromQuotesFallback(supabase, search, page, pageSize)
      if (fallback.success && (fallback.total || 0) > 0) {
        return fallback
      }
      return {
        success: true,
        customers: [],
        total: 0,
        page,
        pageSize,
      }
    }

    if (rows.length === 0) {
      return {
        success: true,
        customers: [],
        total: count || 0,
        page,
        pageSize,
      }
    }

    const customerIds = rows.map((c: any) => c.id)

    const { data: quoteRows, error: quoteError } = await supabase
      .from('quotes')
      .select(
        'id, customer_id, status, estimated_total, project_location, created_at, updated_at'
      )
      .in('customer_id', customerIds)
      .order('created_at', { ascending: false })

    if (quoteError) {
      console.warn('[admin-customers] Failed to fetch linked quotes:', quoteError.message)
    }

    const quotesByCustomer = new Map<string, any[]>()
    for (const q of quoteRows || []) {
      if (!q.customer_id) continue
      const list = quotesByCustomer.get(q.customer_id) || []
      list.push(q)
      quotesByCustomer.set(q.customer_id, list)
    }

    const mapped: CustomerDirectoryRow[] = rows.map((c: any) => {
      const custQuotes = quotesByCustomer.get(c.id) || []
      const latestQuote = custQuotes[0] || null

      let quotedValue = 0
      let latestActivityMs = new Date(
        c.last_activity_at || c.updated_at || c.created_at
      ).getTime()
      let fallbackLocation: string | null = null

      for (const q of custQuotes) {
        if (isConfirmedIssuedQuote(q.status)) {
          const amount = Number(q.estimated_total)
          if (Number.isFinite(amount) && amount > 0) {
            quotedValue += amount
          }
        }
        const qTime = Math.max(
          new Date(q.created_at).getTime(),
          q.updated_at ? new Date(q.updated_at).getTime() : 0
        )
        if (qTime > latestActivityMs) {
          latestActivityMs = qTime
        }
        if (!fallbackLocation && typeof q.project_location === 'string' && q.project_location.trim()) {
          fallbackLocation = q.project_location.trim()
        }
      }

      const lastActivityAt = Number.isFinite(latestActivityMs)
        ? new Date(latestActivityMs).toISOString()
        : c.updated_at || c.created_at

      return {
        id: c.id,
        customerReference: c.customer_reference || null,
        name: c.name?.trim() || c.email,
        companyName: c.company_name?.trim() || null,
        email: c.email,
        phone: c.phone?.trim() || null,
        location: c.location?.trim() || fallbackLocation,
        gstNumber: c.gst_number?.trim() || null,
        quotationsCount: custQuotes.length,
        quotedValue: Math.round(quotedValue * 100) / 100,
        lastActivityAt,
        latestStatus: latestQuote?.status || null,
      }
    })

    mapped.sort(
      (a, b) => new Date(b.lastActivityAt).getTime() - new Date(a.lastActivityAt).getTime()
    )

    return {
      success: true,
      customers: mapped,
      total: count ?? mapped.length,
      page,
      pageSize,
    }
  } catch (err) {
    console.error('[admin-customers] Unexpected CLP error:', err)
    return { success: false, error: 'Unable to load customers right now.' }
  }
}

/**
 * Customer Detail Page (CDP) query.
 * Strictly gated behind RBAC permission `customers.view`.
 */
export async function getAdminCustomerDetail(customerId: string): Promise<{
  success: boolean
  data?: CustomerDetailData
  error?: string
  status?: number
}> {
  const auth = await requirePermission('customers.view')
  if (!auth.authorized) {
    return { success: false, error: auth.error, status: auth.status }
  }

  const trimmedId = (customerId || '').trim()
  const decodedEmailFromId = decodeEmailId(trimmedId)
  const isUuid = UUID_REGEX.test(trimmedId)

  if (!isUuid && !decodedEmailFromId) {
    return { success: false, error: 'Customer not found.', status: 404 }
  }

  try {
    const supabase = createAdminClient()

    let customerRow: any = null
    if (isUuid) {
      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .eq('id', trimmedId)
        .maybeSingle()

      if (!error && data) {
        customerRow = data
      }
    }

    const normalizedEmail = (
      customerRow?.email ||
      decodedEmailFromId ||
      ''
    )
      .trim()
      .toLowerCase()

    if (!customerRow && !normalizedEmail) {
      return { success: false, error: 'Customer not found.', status: 404 }
    }

    const quoteFilter = customerRow && normalizedEmail
      ? `customer_id.eq.${customerRow.id},requester_email.ilike.${normalizedEmail},guest_email.ilike.${normalizedEmail}`
      : customerRow
        ? `customer_id.eq.${customerRow.id}`
        : `requester_email.ilike.${normalizedEmail},guest_email.ilike.${normalizedEmail}`

    const { data: linkedQuotes, error: quotesError } = await supabase
      .from('quotes')
      .select('*, quote_items(count)')
      .or(quoteFilter)
      .order('created_at', { ascending: false })

    if (quotesError) {
      console.error('[admin-customers] Failed to load customer quotes:', quotesError)
      return { success: false, error: 'Failed to load customer quotation history.' }
    }

    const seenQuoteIds = new Set<string>()
    const quotes = (linkedQuotes || []).filter((q: any) => {
      if (!q?.id || seenQuoteIds.has(q.id)) return false
      seenQuoteIds.add(q.id)
      return true
    })

    if (!customerRow && quotes.length === 0) {
      return { success: false, error: 'Customer not found.', status: 404 }
    }

    const quoteIds = quotes.map((q: any) => q.id)
    const quoteRefMap = new Map<string, string>()
    for (const q of quotes) {
      quoteRefMap.set(q.id, q.quote_number || q.enquiry_reference || '—')
    }

    let invoiceRows: any[] = []
    if (quoteIds.length > 0) {
      try {
        const { data: invData } = await supabase
          .from('quote_invoices')
          .select(
            'id, quote_id, invoice_number, invoice_date, currency, grand_total, amount_paid, outstanding_amount, payment_status, fulfilment_status, status'
          )
          .in('quote_id', quoteIds)
          .eq('status', 'issued')
          .order('invoice_date', { ascending: false })

        if (Array.isArray(invData)) {
          invoiceRows = invData
        }
      } catch {
        // Invoice table unavailable or empty — non-fatal
      }
    }

    const completedInvoiceQuoteIds = new Set<string>(
      invoiceRows
        .filter((inv) => inv.fulfilment_status === 'completed')
        .map((inv) => inv.quote_id)
    )

    let totalQuotedValue = 0
    let completedDeals = 0
    let firstEnquiryMs = customerRow?.first_enquiry_at
      ? new Date(customerRow.first_enquiry_at).getTime()
      : customerRow?.created_at
        ? new Date(customerRow.created_at).getTime()
        : Number.MAX_SAFE_INTEGER
    let lastActivityMs = customerRow?.last_activity_at
      ? new Date(customerRow.last_activity_at).getTime()
      : customerRow
        ? new Date(customerRow.updated_at || customerRow.created_at).getTime()
        : 0

    let fallbackName: string | null = null
    let fallbackPhone: string | null = null
    let fallbackCompany: string | null = null
    let fallbackRef: string | null = null
    let fallbackLocation: string | null = null
    let fallbackGst: string | null = null

    const quotations: CustomerDetailQuotation[] = quotes.map((q: any) => {
      const issued = isConfirmedIssuedQuote(q.status)
      const amount = Number(q.estimated_total)
      const issuedAmount = issued && Number.isFinite(amount) && amount > 0 ? amount : null

      if (issuedAmount !== null) {
        totalQuotedValue += issuedAmount
      }
      if (completedInvoiceQuoteIds.has(q.id) || q.status === 'converted') {
        completedDeals += 1
      }

      const createdMs = new Date(q.created_at).getTime()
      const updatedMs = q.updated_at ? new Date(q.updated_at).getTime() : createdMs
      if (Number.isFinite(createdMs) && createdMs < firstEnquiryMs) {
        firstEnquiryMs = createdMs
      }
      if (Number.isFinite(Math.max(createdMs, updatedMs)) && Math.max(createdMs, updatedMs) > lastActivityMs) {
        lastActivityMs = Math.max(createdMs, updatedMs)
      }

      if (!fallbackName) {
        const n = (q.requester_name || q.guest_name || '').trim()
        if (n) fallbackName = n
      }
      if (!fallbackPhone) {
        const p = (q.requester_phone || q.guest_phone || '').trim()
        if (p) fallbackPhone = p
      }
      if (!fallbackCompany && typeof q.company_name === 'string' && q.company_name.trim()) {
        fallbackCompany = q.company_name.trim()
      }
      if (!fallbackRef && typeof q.customer_reference === 'string' && q.customer_reference.trim()) {
        fallbackRef = q.customer_reference.trim()
      }
      if (!fallbackLocation && typeof q.project_location === 'string' && q.project_location.trim()) {
        fallbackLocation = q.project_location.trim()
      }
      if (!fallbackGst && typeof q.gst_number === 'string' && q.gst_number.trim()) {
        fallbackGst = q.gst_number.trim()
      }

      const itemsCount =
        Array.isArray(q.quote_items) && q.quote_items[0]?.count !== undefined
          ? Number(q.quote_items[0].count) || 0
          : 0

      return {
        id: q.id,
        reference: q.quote_number || q.enquiry_reference || '—',
        createdAt: q.created_at,
        itemsCount,
        status: q.status || 'submitted',
        issuedAmount,
      }
    })

    const invoices: CustomerDetailInvoice[] = invoiceRows.map((inv: any) => ({
      id: inv.id,
      quoteId: inv.quote_id,
      quoteReference: quoteRefMap.get(inv.quote_id) || '—',
      invoiceNumber: inv.invoice_number,
      invoiceDate: inv.invoice_date,
      currency: inv.currency || 'INR',
      grandTotal: Number(inv.grand_total) || 0,
      amountPaid: Number(inv.amount_paid) || 0,
      outstandingAmount: Number(inv.outstanding_amount) || 0,
      paymentStatus: inv.payment_status || 'unpaid',
      fulfilmentStatus: inv.fulfilment_status || 'pending',
    }))

    const nowIso = new Date().toISOString()
    const firstEnquiryAt =
      firstEnquiryMs !== Number.MAX_SAFE_INTEGER && Number.isFinite(firstEnquiryMs)
        ? new Date(firstEnquiryMs).toISOString()
        : nowIso
    const lastActivityAt =
      lastActivityMs > 0 && Number.isFinite(lastActivityMs)
        ? new Date(lastActivityMs).toISOString()
        : firstEnquiryAt

    const resolvedEmail = customerRow?.email || normalizedEmail

    return {
      success: true,
      data: {
        customer: {
          id: customerRow?.id || trimmedId,
          customerReference: customerRow?.customer_reference || fallbackRef,
          name: customerRow?.name?.trim() || fallbackName || resolvedEmail,
          companyName: customerRow?.company_name?.trim() || fallbackCompany,
          email: resolvedEmail,
          phone: customerRow?.phone?.trim() || fallbackPhone,
          location: customerRow?.location?.trim() || fallbackLocation,
          gstNumber: customerRow?.gst_number?.trim() || fallbackGst,
          firstEnquiryAt,
          lastActivityAt,
        },
        metrics: {
          totalQuotations: quotations.length,
          totalQuotedValue: Math.round(totalQuotedValue * 100) / 100,
          completedDeals,
          lastActivityAt,
        },
        quotations,
        invoices,
      },
    }
  } catch (err) {
    console.error('[admin-customers] Unexpected CDP error:', err)
    return { success: false, error: 'Unable to load customer details right now.' }
  }
}
