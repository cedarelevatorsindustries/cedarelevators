'use server'

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/server'
import { requireAdmin } from '@/lib/auth/require-admin'
import { isIssuedQuoteStatus } from '@/lib/quote-state-machine'
import { calculateQuoteTotals } from '@/lib/utils/quote-pricing'
import { getVerifiedCompanyConfig } from '@/lib/services/quote-notifications'
import {
  generateInvoicePdfBuffer,
  uploadInvoicePdfToPrivateStorage,
  type InvoicePdfPayload,
} from '@/lib/services/quote-invoice-pdf'
import { logQuoteAction } from './quote-audit'
import type {
  QuoteInvoice,
  QuotePaymentMethod,
  StockCheckPreviewItem,
} from '@/types/b2b/quote'

export interface InvoicePreviewData {
  quoteId: string
  quoteNumber: string
  currency: string
  company: InvoicePdfPayload['company']
  customer: InvoicePdfPayload['customer']
  items: Array<{
    quoteItemId: string
    productId: string | null
    variantId: string | null
    productName: string
    sku: string | null
    variantTitle: string | null
    unit: string
    specifications: Record<string, any> | null
    quantity: number
    unitPrice: number
    discountPercentage: number
    discountAmount: number
    lineTotal: number
  }>
  subtotal: number
  discountTotal: number
  taxableAmount: number
  taxEnabled: boolean
  taxRate: number
  taxTotal: number
  grandTotal: number
  termsAndConditions: string | null
  missingCompanyFields: string[]
}

function getISTDateString(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
}

function formatISTYYMMDD(): string {
  const iso = getISTDateString() // YYYY-MM-DD
  return `${iso.slice(2, 4)}${iso.slice(5, 7)}${iso.slice(8, 10)}`
}

async function generateUniqueInvoiceNumber(): Promise<string> {
  const supabase = createAdminClient()
  const istDate = getISTDateString()
  const yymmdd = formatISTYYMMDD()
  const { data: seq, error } = await supabase.rpc('increment_invoice_counter', {
    p_date: istDate,
  })

  if (error || !seq) {
    throw new Error(`Failed to generate invoice number: ${error?.message || 'Unknown error'}`)
  }

  return `CED-INV-${yymmdd}-${String(seq).padStart(4, '0')}`
}

async function buildInvoicePreviewFromQuote(quoteId: string): Promise<{
  quote: any
  preview: InvoicePreviewData
}> {
  const supabase = createAdminClient()
  const [{ data: quote, error }, { storeSettings, taxSettings }] = await Promise.all([
    supabase
      .from('quotes')
      .select('*, items:quote_items(*)')
      .eq('id', quoteId)
      .single(),
    getVerifiedCompanyConfig(),
  ])

  if (error || !quote) {
    throw new Error('Quotation not found')
  }

  if (!isIssuedQuoteStatus(quote.status)) {
    throw new Error('Quotation must be finalized (Quoted) before generating an invoice.')
  }

  const rawItems = Array.isArray(quote.items) ? quote.items : []
  const taxEnabled =
    quote.tax_enabled !== undefined && quote.tax_enabled !== null
      ? Boolean(quote.tax_enabled)
      : Boolean(taxSettings?.gst_enabled)
  const taxRate =
    Number(quote.tax_rate) > 0
      ? Number(quote.tax_rate)
      : Number(taxSettings?.default_gst_percentage || 0)

  const summaryInputs =
    rawItems.length > 0
      ? rawItems.map((i: any) => ({
          id: i.id,
          quantity: Number(i.quantity) || 1,
          unit_price: Number(i.unit_price) || 0,
          discount_percentage: Number(i.discount_percentage) || 0,
        }))
      : [
          {
            quantity: 1,
            unit_price: Number(quote.subtotal || quote.estimated_total || 0),
            discount_percentage: 0,
          },
        ]

  const totals = calculateQuoteTotals({
    items: summaryInputs,
    overallDiscountType: (quote.overall_discount_type as any) || 'fixed',
    overallDiscountValue: Number(quote.overall_discount_value || 0),
    taxEnabled,
    taxRate,
  })

  const items =
    rawItems.length > 0
      ? rawItems.map((item: any, idx: number) => {
          const calc = totals.items[idx]
          const unit =
            typeof item.specifications?.unit === 'string' && item.specifications.unit.trim()
              ? item.specifications.unit.trim()
              : 'Unit'
          return {
            quoteItemId: item.id,
            productId: item.product_id || null,
            variantId: item.variant_id || null,
            productName: item.product_name,
            sku: item.variant_sku || item.product_sku || null,
            variantTitle: item.variant_title || null,
            unit,
            specifications: item.specifications || null,
            quantity: Number(item.quantity) || 1,
            unitPrice: Number(item.unit_price) || 0,
            discountPercentage: Number(item.discount_percentage) || 0,
            discountAmount: calc ? calc.discount_amount : Number(item.discount_amount || 0),
            lineTotal: calc ? calc.net_amount : Number(item.line_total || 0),
          }
        })
      : [
          {
            quoteItemId: '',
            productId: null,
            variantId: null,
            productName: 'Custom Engineering / General Quotation',
            sku: null,
            variantTitle: null,
            unit: 'Unit',
            specifications: null,
            quantity: 1,
            unitPrice: totals.subtotal,
            discountPercentage: 0,
            discountAmount: 0,
            lineTotal: totals.subtotal,
          },
        ]

  const companyName = (storeSettings?.store_name || '').trim()
  const gstin = (taxSettings?.store_gstin || storeSettings?.gst_number || '').trim() || null
  const addressLine1 = (storeSettings?.address_line1 || '').trim() || null
  const addressLine2 = (storeSettings?.address_line2 || '').trim() || null
  const cityStatePin = [storeSettings?.city, storeSettings?.state, storeSettings?.postal_code]
    .filter(Boolean)
    .join(', ') || null
  const phone = [storeSettings?.support_phone, storeSettings?.secondary_phone]
    .filter(Boolean)
    .join(', ') || null

  const missingCompanyFields: string[] = []
  if (!companyName) missingCompanyFields.push('Store Name')
  if (!addressLine1) missingCompanyFields.push('Business Address')
  if (taxEnabled && !gstin) missingCompanyFields.push('GSTIN')

  return {
    quote,
    preview: {
      quoteId: quote.id,
      quoteNumber: quote.quote_number,
      currency: quote.currency || 'INR',
      company: {
        name: companyName || 'CEDAR ELEVATORS INDUSTRIES',
        addressLine1,
        addressLine2,
        cityStatePin,
        phone,
        email: storeSettings?.support_email || null,
        gstin,
      },
      customer: {
        name: quote.requester_name || quote.guest_name || 'Customer',
        email: quote.requester_email || quote.guest_email || null,
        phone: quote.requester_phone || quote.guest_phone || null,
        companyName: quote.company_name || quote.company_details?.company_name || null,
        gstNumber: quote.gst_number || quote.company_details?.gst_number || null,
        projectName: quote.project_name || null,
        projectLocation: quote.project_location || null,
      },
      items,
      subtotal: totals.subtotal,
      discountTotal: totals.discount_total,
      taxableAmount: totals.taxable_amount,
      taxEnabled,
      taxRate: totals.tax_rate,
      taxTotal: totals.tax_total,
      grandTotal: totals.grand_total,
      termsAndConditions: quote.terms_and_conditions || storeSettings?.quote_terms_and_conditions || null,
      missingCompanyFields,
    },
  }
}

export async function getQuoteInvoiceDetails(quoteId: string): Promise<{
  success: boolean
  invoice: QuoteInvoice | null
  error?: string
}> {
  try {
    const authCheck = await requireAdmin('staff')
    if (!authCheck.authorized) {
      return { success: false, invoice: null, error: authCheck.error }
    }

    const supabase = createAdminClient()
    const { data: invoice, error } = await supabase
      .from('quote_invoices')
      .select('*, items:quote_invoice_items(*), payments:quote_invoice_payments(*)')
      .eq('quote_id', quoteId)
      .eq('status', 'issued')
      .maybeSingle()

    if (error) {
      return { success: false, invoice: null, error: error.message }
    }

    if (invoice && Array.isArray(invoice.payments)) {
      invoice.payments.sort(
        (a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      )
    }

    return { success: true, invoice: (invoice as QuoteInvoice) || null }
  } catch (err: any) {
    return { success: false, invoice: null, error: err?.message || 'Failed to load invoice' }
  }
}

export async function previewQuoteInvoice(quoteId: string): Promise<{
  success: boolean
  preview?: InvoicePreviewData
  error?: string
}> {
  try {
    const authCheck = await requireAdmin('staff')
    if (!authCheck.authorized) {
      return { success: false, error: authCheck.error }
    }

    const { preview } = await buildInvoicePreviewFromQuote(quoteId)
    return { success: true, preview }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to prepare invoice preview' }
  }
}

export async function issueQuoteInvoice(
  quoteId: string,
  notes?: string
): Promise<{
  success: boolean
  invoice?: QuoteInvoice
  error?: string
}> {
  try {
    const authCheck = await requireAdmin('manager')
    if (!authCheck.authorized) {
      return { success: false, error: authCheck.error }
    }

    const supabase = createAdminClient()

    // Check if an active issued invoice already exists
    const { data: existing } = await supabase
      .from('quote_invoices')
      .select('id, invoice_number')
      .eq('quote_id', quoteId)
      .eq('status', 'issued')
      .maybeSingle()

    if (existing) {
      return {
        success: false,
        error: `Invoice ${existing.invoice_number} has already been issued for this quotation.`,
      }
    }

    const { quote, preview } = await buildInvoicePreviewFromQuote(quoteId)
    if (preview.grandTotal <= 0) {
      return {
        success: false,
        error: 'Invoice total must be greater than zero before issuing.',
      }
    }

    const invoiceNumber = await generateUniqueInvoiceNumber()
    const issuedAt = new Date().toISOString()

    // Generate PDF buffer from snapshot before persisting
    const pdfBuffer = generateInvoicePdfBuffer({
      invoiceNumber,
      invoiceDate: issuedAt,
      quoteNumber: preview.quoteNumber,
      currency: preview.currency,
      company: preview.company,
      customer: preview.customer,
      items: preview.items.map((it) => ({
        productName: it.productName,
        sku: it.sku,
        variantTitle: it.variantTitle,
        unit: it.unit,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        discountPercentage: it.discountPercentage,
        lineTotal: it.lineTotal,
      })),
      subtotal: preview.subtotal,
      discountTotal: preview.discountTotal,
      taxableAmount: preview.taxableAmount,
      taxEnabled: preview.taxEnabled,
      taxRate: preview.taxRate,
      taxTotal: preview.taxTotal,
      grandTotal: preview.grandTotal,
      amountPaid: 0,
      outstandingAmount: preview.grandTotal,
      paymentStatus: 'unpaid',
      termsAndConditions: preview.termsAndConditions,
      notes: notes?.trim() || null,
    })

    const uploaded = await uploadInvoicePdfToPrivateStorage({
      quoteId,
      invoiceNumber,
      pdfBuffer,
    })

    const { data: createdInvoice, error: insertError } = await supabase
      .from('quote_invoices')
      .insert({
        quote_id: quoteId,
        invoice_number: invoiceNumber,
        status: 'issued',
        invoice_date: issuedAt,
        currency: preview.currency,
        subtotal: preview.subtotal,
        discount_total: preview.discountTotal,
        taxable_amount: preview.taxableAmount,
        tax_enabled: preview.taxEnabled,
        tax_rate: preview.taxRate,
        tax_total: preview.taxTotal,
        grand_total: preview.grandTotal,
        amount_paid: 0,
        outstanding_amount: preview.grandTotal,
        payment_status: 'unpaid',
        fulfilment_status: 'pending',
        company_snapshot: preview.company,
        customer_snapshot: preview.customer,
        terms_and_conditions: preview.termsAndConditions,
        notes: notes?.trim() || null,
        pdf_storage_path: uploaded.path,
        issued_by: authCheck.admin.clerk_user_id,
        issued_by_name: authCheck.admin.full_name || authCheck.admin.email,
        issued_at: issuedAt,
      })
      .select()
      .single()

    if (insertError || !createdInvoice) {
      return {
        success: false,
        error: insertError?.message || 'Failed to create invoice record',
      }
    }

    const itemRows = preview.items.map((it) => ({
      invoice_id: createdInvoice.id,
      quote_item_id: it.quoteItemId || null,
      product_id: it.productId,
      variant_id: it.variantId,
      product_name: it.productName,
      sku: it.sku,
      variant_title: it.variantTitle,
      unit: it.unit,
      specifications: it.specifications,
      quantity: it.quantity,
      unit_price: it.unitPrice,
      discount_percentage: it.discountPercentage,
      discount_amount: it.discountAmount,
      line_total: it.lineTotal,
    }))

    const { error: itemsError } = await supabase.from('quote_invoice_items').insert(itemRows)
    if (itemsError) {
      // Rollback invoice header if snapshot items fail
      await supabase.from('quote_invoices').delete().eq('id', createdInvoice.id)
      return { success: false, error: `Failed to store invoice items: ${itemsError.message}` }
    }

    await logQuoteAction({
      quoteId,
      actionType: 'invoice_issued',
      oldStatus: quote.status,
      newStatus: quote.status,
      newTotal: preview.grandTotal,
      notes: `Issued invoice ${invoiceNumber}`,
      metadata: {
        invoice_id: createdInvoice.id,
        invoice_number: invoiceNumber,
        grand_total: preview.grandTotal,
      },
    })

    revalidatePath(`/admin/quotes/${quoteId}`)

    const refreshed = await getQuoteInvoiceDetails(quoteId)
    return {
      success: true,
      invoice: refreshed.invoice || (createdInvoice as QuoteInvoice),
    }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to issue invoice' }
  }
}

export async function recordQuoteInvoicePayment(input: {
  invoiceId: string
  amountReceived: number
  paymentDate: string
  paymentMethod: QuotePaymentMethod
  referenceId?: string
  internalNote?: string
  idempotencyKey?: string
}): Promise<{
  success: boolean
  invoice?: QuoteInvoice
  duplicate?: boolean
  error?: string
}> {
  try {
    const authCheck = await requireAdmin('manager')
    if (!authCheck.authorized) {
      return { success: false, error: authCheck.error }
    }

    const amount = Number(input.amountReceived)
    if (!Number.isFinite(amount) || amount <= 0) {
      return { success: false, error: 'Payment amount must be greater than zero.' }
    }

    const allowedMethods: QuotePaymentMethod[] = [
      'UPI',
      'Bank Transfer',
      'Cash',
      'Cheque',
      'Other',
    ]
    if (!allowedMethods.includes(input.paymentMethod)) {
      return { success: false, error: 'Invalid payment method selected.' }
    }

    const supabase = createAdminClient()
    const { data: rpcResult, error } = await supabase.rpc('record_quote_invoice_payment', {
      p_invoice_id: input.invoiceId,
      p_amount_received: Math.round(amount * 100) / 100,
      p_payment_date: input.paymentDate || getISTDateString(),
      p_payment_method: input.paymentMethod,
      p_reference_id: input.referenceId?.trim() || null,
      p_internal_note: input.internalNote?.trim() || null,
      p_idempotency_key: input.idempotencyKey?.trim() || null,
      p_recorded_by: authCheck.admin.clerk_user_id,
      p_recorded_by_name: authCheck.admin.full_name || authCheck.admin.email,
    })

    if (error) {
      return { success: false, error: error.message }
    }

    if (!rpcResult?.success) {
      return { success: false, error: rpcResult?.error || 'Failed to record payment' }
    }

    const updatedInvoice = rpcResult.invoice
    if (!rpcResult.duplicate && updatedInvoice?.quote_id) {
      await logQuoteAction({
        quoteId: updatedInvoice.quote_id,
        actionType: 'payment_recorded',
        newTotal: Number(updatedInvoice.amount_paid),
        notes: `Recorded ${input.paymentMethod} payment of ${amount} on ${updatedInvoice.invoice_number}`,
        metadata: {
          invoice_id: input.invoiceId,
          invoice_number: updatedInvoice.invoice_number,
          amount_received: amount,
          payment_method: input.paymentMethod,
          payment_status: updatedInvoice.payment_status,
        },
      })
      revalidatePath(`/admin/quotes/${updatedInvoice.quote_id}`)
    }

    const refreshed = await getQuoteInvoiceDetails(updatedInvoice.quote_id)
    return {
      success: true,
      duplicate: Boolean(rpcResult.duplicate),
      invoice: refreshed.invoice || (updatedInvoice as QuoteInvoice),
    }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to record payment' }
  }
}

export async function previewDealCompletionStock(invoiceId: string): Promise<{
  success: boolean
  items?: StockCheckPreviewItem[]
  allSufficient?: boolean
  error?: string
}> {
  try {
    const authCheck = await requireAdmin('staff')
    if (!authCheck.authorized) {
      return { success: false, error: authCheck.error }
    }

    const supabase = createAdminClient()
    const { data: invoiceItems, error } = await supabase
      .from('quote_invoice_items')
      .select('*')
      .eq('invoice_id', invoiceId)

    if (error || !invoiceItems) {
      return { success: false, error: error?.message || 'Invoice items not found' }
    }

    const productIds = Array.from(
      new Set(invoiceItems.map((i: any) => i.product_id).filter(Boolean))
    ) as string[]
    const variantIds = Array.from(
      new Set(invoiceItems.map((i: any) => i.variant_id).filter(Boolean))
    ) as string[]

    const [productsRes, variantsRes] = await Promise.all([
      productIds.length > 0
        ? supabase
            .from('products')
            .select('id, track_inventory, stock_quantity')
            .in('id', productIds)
        : Promise.resolve({ data: [] as any[] }),
      variantIds.length > 0
        ? supabase
            .from('product_variants')
            .select('id, inventory_quantity')
            .in('id', variantIds)
        : Promise.resolve({ data: [] as any[] }),
    ])

    const prodMap = new Map<string, any>((productsRes.data || []).map((p: any) => [p.id, p]))
    const varMap = new Map<string, any>((variantsRes.data || []).map((v: any) => [v.id, v]))

    const previewItems: StockCheckPreviewItem[] = invoiceItems.map((it: any) => {
      if (!it.product_id) {
        return {
          product_id: null,
          variant_id: null,
          product_name: it.product_name,
          variant_title: it.variant_title,
          sku: it.sku,
          track_inventory: false,
          available: null,
          required: it.quantity,
          remaining: null,
          sufficient: true,
        }
      }

      const prod = prodMap.get(it.product_id)
      if (!prod) {
        return {
          product_id: it.product_id,
          variant_id: it.variant_id,
          product_name: it.product_name,
          variant_title: it.variant_title,
          sku: it.sku,
          track_inventory: true,
          available: 0,
          required: it.quantity,
          remaining: -it.quantity,
          sufficient: false,
          reason: 'Product record not found',
        }
      }

      const trackInventory = prod.track_inventory !== false
      if (!trackInventory) {
        return {
          product_id: it.product_id,
          variant_id: it.variant_id,
          product_name: it.product_name,
          variant_title: it.variant_title,
          sku: it.sku,
          track_inventory: false,
          available: null,
          required: it.quantity,
          remaining: null,
          sufficient: true,
        }
      }

      let available = Number(prod.stock_quantity || 0)
      if (it.variant_id) {
        const variant = varMap.get(it.variant_id)
        if (!variant) {
          return {
            product_id: it.product_id,
            variant_id: it.variant_id,
            product_name: it.product_name,
            variant_title: it.variant_title,
            sku: it.sku,
            track_inventory: true,
            available: 0,
            required: it.quantity,
            remaining: -it.quantity,
            sufficient: false,
            reason: 'Variant record not found',
          }
        }
        available = Number(variant.inventory_quantity || 0)
      }

      return {
        product_id: it.product_id,
        variant_id: it.variant_id,
        product_name: it.product_name,
        variant_title: it.variant_title,
        sku: it.sku,
        track_inventory: true,
        available,
        required: it.quantity,
        remaining: available - it.quantity,
        sufficient: available >= it.quantity,
      }
    })

    return {
      success: true,
      items: previewItems,
      allSufficient: previewItems.every((i) => i.sufficient),
    }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to check stock availability' }
  }
}

export async function completeQuoteInvoiceDeal(invoiceId: string): Promise<{
  success: boolean
  invoice?: QuoteInvoice
  insufficientStock?: boolean
  shortages?: Array<{
    product_name: string
    variant_title?: string | null
    available: number
    required: number
  }>
  error?: string
}> {
  try {
    const authCheck = await requireAdmin('manager')
    if (!authCheck.authorized) {
      return { success: false, error: authCheck.error }
    }

    const supabase = createAdminClient()
    const { data: rpcResult, error } = await supabase.rpc('complete_quote_invoice_deal', {
      p_invoice_id: invoiceId,
      p_admin_id: authCheck.admin.clerk_user_id,
      p_admin_name: authCheck.admin.full_name || authCheck.admin.email,
    })

    if (error) {
      return { success: false, error: error.message }
    }

    if (!rpcResult?.success) {
      return {
        success: false,
        insufficientStock: Boolean(rpcResult?.insufficient_stock),
        shortages: rpcResult?.shortages || [],
        error: rpcResult?.error || 'Failed to complete deal',
      }
    }

    const completedInvoice = rpcResult.invoice
    await logQuoteAction({
      quoteId: completedInvoice.quote_id,
      actionType: 'deal_completed',
      notes: `Deal marked completed and stock deducted for ${completedInvoice.invoice_number}`,
      metadata: {
        invoice_id: invoiceId,
        invoice_number: completedInvoice.invoice_number,
        deductions: rpcResult.deductions || [],
      },
    })

    revalidatePath(`/admin/quotes/${completedInvoice.quote_id}`)
    revalidatePath('/admin/products')

    const refreshed = await getQuoteInvoiceDetails(completedInvoice.quote_id)
    return {
      success: true,
      invoice: refreshed.invoice || (completedInvoice as QuoteInvoice),
    }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to complete deal' }
  }
}
