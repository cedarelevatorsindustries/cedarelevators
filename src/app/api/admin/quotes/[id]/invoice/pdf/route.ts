import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth/require-admin'
import { createAdminClient } from '@/lib/supabase/server'
import {
  downloadInvoicePdfFromStorage,
  generateInvoicePdfBuffer,
  type InvoicePdfPayload,
} from '@/lib/services/quote-invoice-pdf'
import { resolveQuotePdfItemThumbnails } from '@/lib/services/quote-pdf'
import { previewQuoteInvoice } from '@/lib/actions/admin-quotes/quote-invoice'

/**
 * Admin Quote Invoice PDF Route (Private - Admin Only):
 * - Default: streams the issued invoice PDF from private Supabase storage (or reproduces from stored snapshot).
 * - ?preview=1: generates a live preview invoice PDF from the finalized quotation before issuing.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authCheck = await requireAdmin('staff')
    if (!authCheck.authorized) {
      return NextResponse.json({ error: authCheck.error }, { status: authCheck.status })
    }

    const { id: quoteId } = await params
    const preview = request.nextUrl.searchParams.get('preview') === '1'

    if (preview) {
      const result = await previewQuoteInvoice(quoteId)
      if (!result.success || !result.preview) {
        return NextResponse.json(
          { error: result.error || 'Unable to preview invoice' },
          { status: 400 }
        )
      }

      const p = result.preview
      const resolvedItems = await resolveQuotePdfItemThumbnails(
        p.items.map((it) => ({
          productId: it.productId,
          productName: it.productName,
          sku: it.sku,
          variantTitle: it.variantTitle,
          thumbnailUrl: it.thumbnailUrl,
          unit: it.unit,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          discountPercentage: it.discountPercentage,
          lineTotal: it.lineTotal,
        }))
      )

      const pdfBuffer = generateInvoicePdfBuffer({
        invoiceNumber: 'PREVIEW',
        invoiceDate: new Date().toISOString(),
        quoteNumber: p.quoteNumber,
        currency: p.currency,
        company: p.company,
        customer: p.customer,
        items: resolvedItems,
        subtotal: p.subtotal,
        discountTotal: p.discountTotal,
        taxableAmount: p.taxableAmount,
        taxEnabled: p.taxEnabled,
        taxRate: p.taxRate,
        taxTotal: p.taxTotal,
        grandTotal: p.grandTotal,
        amountPaid: 0,
        outstandingAmount: p.grandTotal,
        paymentStatus: 'unpaid',
        termsAndConditions: p.termsAndConditions,
      })

      return new NextResponse(new Uint8Array(pdfBuffer), {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `inline; filename="${p.quoteNumber}-INVOICE-PREVIEW.pdf"`,
          'Cache-Control': 'private, no-store',
        },
      })
    }

    const supabase = createAdminClient()
    const { data: invoice, error } = await supabase
      .from('quote_invoices')
      .select('*, items:quote_invoice_items(*), quote:quotes(quote_number)')
      .eq('quote_id', quoteId)
      .eq('status', 'issued')
      .maybeSingle()

    if (error || !invoice) {
      return NextResponse.json({ error: 'Issued invoice not found' }, { status: 404 })
    }

    let pdfBuffer: Buffer
    if (invoice.pdf_storage_path) {
      try {
        pdfBuffer = await downloadInvoicePdfFromStorage(invoice.pdf_storage_path)
      } catch {
        pdfBuffer = await reproducePdfFromSnapshot(invoice, quoteId)
      }
    } else {
      pdfBuffer = await reproducePdfFromSnapshot(invoice, quoteId)
    }

    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${invoice.invoice_number}.pdf"`,
        'Cache-Control': 'private, no-store',
      },
    })
  } catch (err: any) {
    console.error('Invoice PDF route error:', err)
    return NextResponse.json(
      { error: err?.message || 'Failed to generate invoice PDF' },
      { status: 500 }
    )
  }
}

async function reproducePdfFromSnapshot(invoice: any, quoteId: string): Promise<Buffer> {
  const company = invoice.company_snapshot || {}
  const customer = invoice.customer_snapshot || {}
  const items = Array.isArray(invoice.items) ? invoice.items : []

  const resolvedItems = await resolveQuotePdfItemThumbnails<InvoicePdfPayload['items'][number]>(
    items.map((it: any) => ({
      productId: it.product_id || null,
      productName: it.product_name,
      sku: it.sku,
      variantTitle: it.variant_title,
      thumbnailUrl: it.product_thumbnail || null,
      unit: it.unit || 'Unit',
      quantity: Number(it.quantity) || 1,
      unitPrice: Number(it.unit_price) || 0,
      discountPercentage: Number(it.discount_percentage) || 0,
      lineTotal: Number(it.line_total) || 0,
    }))
  )

  return generateInvoicePdfBuffer({
    invoiceNumber: invoice.invoice_number,
    invoiceDate: invoice.invoice_date || invoice.issued_at,
    quoteNumber: invoice.quote?.quote_number || quoteId,
    currency: invoice.currency || 'INR',
    company: {
      name: company.name || 'CEDAR ELEVATORS INDUSTRIES',
      addressLine1: company.addressLine1 || null,
      addressLine2: company.addressLine2 || null,
      cityStatePin: company.cityStatePin || null,
      phone: company.phone || null,
      email: company.email || null,
      gstin: company.gstin || null,
    },
    customer: {
      name: customer.name || 'Customer',
      email: customer.email || null,
      phone: customer.phone || null,
      companyName: customer.companyName || null,
      gstNumber: customer.gstNumber || null,
      projectName: customer.projectName || null,
      projectLocation: customer.projectLocation || null,
    },
    items: resolvedItems,
    subtotal: Number(invoice.subtotal || 0),
    discountTotal: Number(invoice.discount_total || 0),
    taxableAmount: Number(invoice.taxable_amount || 0),
    taxEnabled: Boolean(invoice.tax_enabled),
    taxRate: Number(invoice.tax_rate || 0),
    taxTotal: Number(invoice.tax_total || 0),
    grandTotal: Number(invoice.grand_total || 0),
    amountPaid: Number(invoice.amount_paid || 0),
    outstandingAmount: Number(invoice.outstanding_amount || 0),
    paymentStatus: invoice.payment_status || 'unpaid',
    termsAndConditions: invoice.terms_and_conditions || null,
    notes: invoice.notes || null,
  })
}
