import {
  CedarEmailLayout,
  EmailAttachmentCard,
  EmailDetailsTable,
  EmailEyebrow,
  EmailHeading,
  EmailHeroBanner,
  EmailInfoCard,
  EmailParagraph,
  EmailPrimaryButton,
  EmailProductTable,
  EmailReferenceCard,
  EmailSecondaryLink,
  EmailStatusBanner,
  EmailSummaryCard,
} from '../components'
import {
  EMAIL_BANNER_ASSETS,
  escapeHtml,
  getEmailAssetUrl,
  getPublicSiteUrl,
  normalizePlainText,
} from '../tokens'
import type { RenderedEmailTemplate } from './security-otp'

export type CommercialDocumentVariant =
  | {
      kind: 'quote_issued'
      quoteNumber: string
      revisionNumber: number
      customerName: string
      companyName?: string | null
      issuedDate: string
      validUntil?: string | null
      grandTotalFormatted: string
      subtotalFormatted?: string | null
      taxFormatted?: string | null
      items?: Array<{
        product_name: string
        variant_title?: string | null
        quantity: number
        lineTotalFormatted?: string | null
      }>
      adminMessage?: string | null
      viewUrl: string
      pdfUrl?: string | null
      supportEmail?: string | null
      supportPhone?: string | null
    }
  | {
      kind: 'quote_rejected'
      quoteNumber: string
      customerName: string
      companyName?: string | null
      reason?: string | null
      supportEmail?: string | null
      supportPhone?: string | null
    }
  | {
      kind: 'invoice_pdf'
      invoiceNumber: string
      quoteNumber: string
      customerName: string
      companyName?: string | null
      invoiceDate: string
      grandTotalFormatted: string
      subtotalFormatted?: string | null
      taxFormatted?: string | null
      amountPaidFormatted: string
      outstandingFormatted: string
      paymentStatusLabel: string
      viewUrl?: string | null
      supportEmail?: string | null
      supportPhone?: string | null
    }

/**
 * Template 03 — Commercial Documents
 * Supports: Quotation Issued / Sent, Quotation Rejected (opt-in), Invoice Email with PDF Attachment.
 */
export function renderCommercialDocumentTemplate(
  variant: CommercialDocumentVariant
): RenderedEmailTemplate {
  const banner = EMAIL_BANNER_ASSETS.commercialDocument
  const quotationBannerHtml = EmailHeroBanner({
    src: getEmailAssetUrl(banner.path),
    alt: banner.alt,
    fallbackBg: banner.fallbackBg,
    heightPx: banner.heightPx,
  })

  if (variant.kind === 'quote_issued') {
    const revLabel = variant.revisionNumber > 1 ? ` (Revision ${variant.revisionNumber})` : ''
    const subject = `Your quotation is ready – ${variant.quoteNumber}`
    const preheader = `Official quotation ${variant.quoteNumber}${revLabel} (${variant.grandTotalFormatted}) is ready to review.`

    const hasItems = Array.isArray(variant.items) && variant.items.length > 0
    const showLinePrices = Boolean(variant.items?.some((i) => i.lineTotalFormatted))

    const itemsTableHtml = hasItems
      ? EmailProductTable({
          columns: showLinePrices
            ? [
                { label: 'Item / Specification', align: 'left' },
                { label: 'Qty', align: 'center' },
                { label: 'Amount', align: 'right' },
              ]
            : [
                { label: 'Item / Specification', align: 'left' },
                { label: 'Qty', align: 'center' },
              ],
          rows: variant.items!.map((item) => {
            const baseCells: Array<{
              text: string
              subtext?: string | null
              align?: 'left' | 'center' | 'right'
              bold?: boolean
              mono?: boolean
            }> = [
              {
                text: item.product_name,
                subtext: item.variant_title ? `Variant: ${item.variant_title}` : null,
                bold: true,
              },
              { text: String(item.quantity), align: 'center', bold: true, mono: true },
            ]
            if (showLinePrices) {
              baseCells.push({
                text: item.lineTotalFormatted || '—',
                align: 'right',
                bold: true,
                mono: true,
              })
            }
            return baseCells
          }),
        })
      : ''

    const summaryRows = [
      variant.subtotalFormatted ? { label: 'Subtotal', value: variant.subtotalFormatted } : null,
      variant.taxFormatted ? { label: 'Applicable Taxes', value: variant.taxFormatted } : null,
      { label: 'Quotation Total', value: variant.grandTotalFormatted, emphasize: true },
    ]

    const bodyHtml = [
      EmailEyebrow('Commercial Quotation'),
      EmailHeading('Your quotation is ready.'),
      EmailParagraph(`Dear ${escapeHtml(variant.customerName)},`),
      EmailParagraph(
        `We have prepared your official commercial quotation${escapeHtml(revLabel)}. You can review the full quotation online${variant.pdfUrl ? ' or download the PDF copy below' : ''}.`,
        { muted: true }
      ),
      EmailReferenceCard({
        label: 'Quotation Reference',
        value: `${variant.quoteNumber}${revLabel}`,
        sublabel: variant.validUntil ? `Valid until ${variant.validUntil}` : undefined,
        accentValue: true,
      }),
      EmailDetailsTable([
        variant.companyName ? { label: 'Customer / Company', value: variant.companyName } : null,
        { label: 'Quotation Date', value: variant.issuedDate },
        variant.validUntil ? { label: 'Valid Until', value: variant.validUntil } : null,
      ]),
      itemsTableHtml,
      EmailSummaryCard({ rows: summaryRows }),
      variant.adminMessage
        ? EmailInfoCard({
            title: 'Message from Cedar Elevators',
            bodyHtml: escapeHtml(variant.adminMessage),
          })
        : '',
      `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:22px 0 14px 0;">
        <tr>
          <td class="cedar-cta-cell" style="padding-right:10px;">
            ${EmailPrimaryButton({ label: 'View Quotation', href: variant.viewUrl })}
          </td>
          ${
            variant.pdfUrl
              ? `<td class="cedar-cta-cell">
                  ${EmailPrimaryButton({ label: 'Download PDF', href: variant.pdfUrl, variant: 'dark' })}
                </td>`
              : ''
          }
        </tr>
      </table>`,
      EmailParagraph(
        `Direct link: ${EmailSecondaryLink({ label: variant.viewUrl, href: variant.viewUrl })}`,
        { muted: true, marginBottomPx: 0 }
      ),
    ].join('')

    const html = CedarEmailLayout({
      title: subject,
      preheader,
      heroBannerHtml: quotationBannerHtml,
      bodyHtml,
      supportEmail: variant.supportEmail,
      supportPhone: variant.supportPhone,
    })

    const text = normalizePlainText([
      `CEDAR ELEVATORS — Your quotation is ready (${variant.quoteNumber}${revLabel})`,
      '',
      `Dear ${variant.customerName},`,
      variant.companyName && `Company: ${variant.companyName}`,
      `Quotation Reference: ${variant.quoteNumber}${revLabel}`,
      `Quotation Date: ${variant.issuedDate}`,
      variant.validUntil && `Valid Until: ${variant.validUntil}`,
      variant.subtotalFormatted && `Subtotal: ${variant.subtotalFormatted}`,
      variant.taxFormatted && `Taxes: ${variant.taxFormatted}`,
      `Quoted Total: ${variant.grandTotalFormatted}`,
      variant.adminMessage && '',
      variant.adminMessage && `Message from Cedar Elevators: ${variant.adminMessage}`,
      '',
      `View Quotation: ${variant.viewUrl}`,
      variant.pdfUrl && `Download PDF: ${variant.pdfUrl}`,
      variant.supportEmail && `Support Email: ${variant.supportEmail}`,
      variant.supportPhone && `Support Phone: ${variant.supportPhone}`,
    ])

    return { subject, preheader, html, text }
  }

  if (variant.kind === 'quote_rejected') {
    const subject = `An update regarding quotation ${variant.quoteNumber}`
    const preheader = `Status update for Cedar Elevators quotation ${variant.quoteNumber}.`
    const contactUrl = getPublicSiteUrl('/contact')
    const reason = variant.reason?.trim()

    const bodyHtml = [
      EmailEyebrow('Commercial Correspondence'),
      EmailHeading('An update regarding your quotation'),
      EmailParagraph(`Dear ${escapeHtml(variant.customerName)},`),
      EmailParagraph(
        'We have reviewed your quotation request and are unable to proceed with it at this time.',
        { muted: true }
      ),
      EmailReferenceCard({
        label: 'Quotation Reference',
        value: variant.quoteNumber,
        sublabel: variant.companyName || undefined,
      }),
      EmailStatusBanner({
        tone: 'error',
        title: 'Status: Declined',
        message: reason || undefined,
      }),
      EmailParagraph(
        'If you have questions or would like to submit an updated request with revised specifications, please reach out to our engineering sales team.',
        { muted: true }
      ),
      `<div style="margin:20px 0 0 0;">${EmailPrimaryButton({
        label: 'Contact Support',
        href: contactUrl,
      })}</div>`,
    ].join('')

    const html = CedarEmailLayout({
      title: subject,
      preheader,
      heroBannerHtml: quotationBannerHtml,
      bodyHtml,
      supportEmail: variant.supportEmail,
      supportPhone: variant.supportPhone,
    })

    const text = normalizePlainText([
      `CEDAR ELEVATORS — An update regarding quotation ${variant.quoteNumber}`,
      '',
      `Dear ${variant.customerName},`,
      `Quotation Reference: ${variant.quoteNumber}`,
      'Status: Declined',
      reason && `Reason: ${reason}`,
      '',
      `Contact Support: ${contactUrl}`,
      variant.supportEmail && `Support Email: ${variant.supportEmail}`,
      variant.supportPhone && `Support Phone: ${variant.supportPhone}`,
    ])

    return { subject, preheader, html, text }
  }

  // Invoice Email with PDF Attachment (document-focused, no competing hero image)
  const filename = `${variant.invoiceNumber}.pdf`
  const subject = `Invoice ${variant.invoiceNumber} from Cedar Elevators`
  const preheader = `Invoice ${variant.invoiceNumber} (${variant.grandTotalFormatted}) for quotation ${variant.quoteNumber} is attached.`

  const bodyHtml = [
    EmailEyebrow('Official Tax Invoice'),
    EmailHeading('Your invoice is attached.'),
    EmailParagraph(`Dear ${escapeHtml(variant.customerName)},`),
    EmailParagraph(
      `Please find attached your official invoice for quotation <strong>${escapeHtml(variant.quoteNumber)}</strong>.`,
      { muted: true }
    ),
    EmailReferenceCard({
      label: 'Invoice Reference',
      value: variant.invoiceNumber,
      sublabel: `Related Quotation: ${variant.quoteNumber}`,
      accentValue: true,
    }),
    EmailDetailsTable([
      variant.companyName ? { label: 'Customer / Business', value: variant.companyName } : null,
      { label: 'Invoice Date', value: variant.invoiceDate },
      { label: 'Related Quotation', value: variant.quoteNumber, mono: true },
      { label: 'Payment Status', value: variant.paymentStatusLabel },
    ]),
    EmailSummaryCard({
      rows: [
        variant.subtotalFormatted ? { label: 'Subtotal', value: variant.subtotalFormatted } : null,
        variant.taxFormatted ? { label: 'Applicable Taxes', value: variant.taxFormatted } : null,
        { label: 'Amount Paid', value: variant.amountPaidFormatted },
        { label: 'Outstanding Balance', value: variant.outstandingFormatted },
        { label: 'Invoice Total', value: variant.grandTotalFormatted, emphasize: true },
      ],
    }),
    EmailAttachmentCard({
      filename,
      formatLabel: 'PDF',
      description: 'The official PDF invoice is attached to this email for your accounting records.',
    }),
    variant.viewUrl
      ? `<div style="margin:20px 0 0 0;">${EmailPrimaryButton({
          label: 'View Invoice',
          href: variant.viewUrl,
        })}</div>`
      : '',
  ].join('')

  const html = CedarEmailLayout({
    title: subject,
    preheader,
    heroBannerHtml: quotationBannerHtml,
    bodyHtml,
    supportEmail: variant.supportEmail,
    supportPhone: variant.supportPhone,
  })

  const text = normalizePlainText([
    `CEDAR ELEVATORS — Invoice ${variant.invoiceNumber}`,
    '',
    `Dear ${variant.customerName},`,
    variant.companyName && `Customer / Business: ${variant.companyName}`,
    `Invoice Reference: ${variant.invoiceNumber}`,
    `Related Quotation: ${variant.quoteNumber}`,
    `Invoice Date: ${variant.invoiceDate}`,
    `Payment Status: ${variant.paymentStatusLabel}`,
    variant.subtotalFormatted && `Subtotal: ${variant.subtotalFormatted}`,
    variant.taxFormatted && `Taxes: ${variant.taxFormatted}`,
    `Amount Paid: ${variant.amountPaidFormatted}`,
    `Outstanding Balance: ${variant.outstandingFormatted}`,
    `Invoice Total: ${variant.grandTotalFormatted}`,
    '',
    `Attached PDF: ${filename}`,
    variant.viewUrl && `View Invoice: ${variant.viewUrl}`,
    variant.supportEmail && `Support Email: ${variant.supportEmail}`,
    variant.supportPhone && `Support Phone: ${variant.supportPhone}`,
  ])

  return { subject, preheader, html, text }
}
