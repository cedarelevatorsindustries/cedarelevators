import {
  CedarEmailLayout,
  EmailDetailsTable,
  EmailEyebrow,
  EmailHeading,
  EmailHeroBanner,
  EmailParagraph,
  EmailPrimaryButton,
  EmailProductTable,
  EmailReferenceCard,
  EmailSecondaryLink,
} from '../components'
import {
  EMAIL_BANNER_ASSETS,
  escapeHtml,
  getEmailAssetUrl,
  normalizePlainText,
} from '../tokens'
import type { RenderedEmailTemplate } from './security-otp'

export type ActionConfirmationVariant =
  | {
      kind: 'admin_invite'
      to: string
      role: string
      inviteLink: string
      invitedByEmail?: string
      invitedByName?: string
      expiresInLabel?: string
    }
  | {
      kind: 'enquiry_confirmation'
      quoteNumber: string
      customerName: string
      companyName?: string | null
      submittedDate: string
      requestType: 'general' | 'single' | 'bulk' | 'service'
      items: Array<{ product_name: string; variant_title?: string | null; quantity: number }>
      summaryNote?: string | null
      viewUrl: string
      trackUrl: string
      supportEmail?: string | null
      supportPhone?: string | null
    }

/**
 * Template 02 — Action & Confirmation
 * Supports: Admin Team Invitation, Customer Product Quote / Service Enquiry / General Enquiry Confirmation.
 */
export function renderActionConfirmationTemplate(
  variant: ActionConfirmationVariant
): RenderedEmailTemplate {
  const banner = EMAIL_BANNER_ASSETS.actionConfirmation
  const heroBannerHtml = EmailHeroBanner({
    src: getEmailAssetUrl(banner.path),
    alt: banner.alt,
    fallbackBg: banner.fallbackBg,
    heightPx: banner.heightPx,
  })

  if (variant.kind === 'admin_invite') {
    const roleLabel = variant.role.replace(/_/g, ' ').toUpperCase()
    const subject = "You've been invited to Cedar Admin"
    const preheader = `Accept your invitation to join Cedar Elevators Admin as ${roleLabel}.`
    const inviterDisplay = variant.invitedByName?.trim()
      ? variant.invitedByEmail
        ? `${variant.invitedByName.trim()} (${variant.invitedByEmail})`
        : variant.invitedByName.trim()
      : variant.invitedByEmail

    const bodyHtml = [
      EmailEyebrow('Team Invitation'),
      EmailHeading("You've been invited to Cedar Admin"),
      EmailParagraph(
        'You have been invited to access the Cedar Elevators Industries administrative workspace.'
      ),
      EmailDetailsTable([
        { label: 'Invited Email', value: variant.to, mono: true },
        { label: 'Assigned Role', value: roleLabel },
        inviterDisplay ? { label: 'Invited By', value: inviterDisplay } : null,
        { label: 'Link Validity', value: variant.expiresInLabel || '72 hours' },
      ]),
      `<div style="margin:22px 0;">${EmailPrimaryButton({
        label: 'Accept Invitation',
        href: variant.inviteLink,
      })}</div>`,
      EmailParagraph(
        'If you were not expecting this invitation, you can safely ignore this email.',
        { muted: true, marginBottomPx: 0 }
      ),
    ].join('')

    const html = CedarEmailLayout({
      title: subject,
      preheader,
      heroBannerHtml,
      bodyHtml,
      footerNote: 'Cedar Elevators Admin Access',
    })

    const text = normalizePlainText([
      "You've been invited to Cedar Admin",
      '',
      `Invited Email: ${variant.to}`,
      `Assigned Role: ${roleLabel}`,
      inviterDisplay && `Invited By: ${inviterDisplay}`,
      `Link Validity: ${variant.expiresInLabel || '72 hours'}`,
      '',
      `Accept Invitation: ${variant.inviteLink}`,
      '',
      'If you were not expecting this invitation, you can safely ignore this email.',
    ])

    return { subject, preheader, html, text }
  }

  const isService =
    variant.requestType === 'service' ||
    variant.items.some((i) => i.variant_title === 'Infrastructure Service')

  const requestLabel = isService
    ? 'Service Enquiry'
    : variant.requestType === 'bulk'
      ? 'Bulk Quotation Request'
      : variant.requestType === 'single'
        ? 'Product Quotation Request'
        : 'General Enquiry'

  const subject = `We've received your request – ${variant.quoteNumber}`
  const preheader = `Reference ${variant.quoteNumber} has been logged for technical and commercial review.`

  const introMessage = isService
    ? 'Thank you for contacting Cedar Elevators. Our engineering team has received your service enquiry and will review your requirements shortly. Please note this is an acknowledgement of receipt, not a confirmed quotation.'
    : variant.requestType === 'general'
      ? 'Thank you for contacting Cedar Elevators. Our technical sales team has received your general enquiry and will respond shortly. Please note this is an acknowledgement of receipt.'
      : 'Thank you for contacting Cedar Elevators. Our technical sales team has received your product quotation request and is reviewing specifications and pricing. Please note this is an acknowledgement of receipt, not an approved quotation.'

  const productRows = variant.items.map((item) => [
    {
      text: item.product_name,
      subtext: item.variant_title ? `Specification: ${item.variant_title}` : null,
      bold: true,
    },
    { text: String(item.quantity), align: 'center' as const, bold: true, mono: true },
  ])

  const bodyHtml = [
    EmailEyebrow(requestLabel),
    EmailHeading("We've received your request."),
    EmailParagraph(`Dear ${escapeHtml(variant.customerName)},`),
    EmailParagraph(introMessage, { muted: true }),
    EmailReferenceCard({
      label: 'Reference Number',
      value: variant.quoteNumber,
      sublabel: 'Keep this reference for future correspondence',
      accentValue: true,
    }),
    EmailDetailsTable([
      { label: 'Enquiry Type', value: requestLabel },
      { label: 'Submitted Date', value: variant.submittedDate },
      variant.companyName ? { label: 'Company', value: variant.companyName } : null,
      { label: 'Status', value: 'Received (Pending Review)' },
    ]),
    variant.items.length > 0 || variant.requestType !== 'general'
      ? EmailProductTable({
          columns: [
            { label: isService ? 'Service' : 'Item', align: 'left' },
            { label: 'Qty', align: 'center' },
          ],
          rows: productRows,
          emptyText: variant.summaryNote || 'General elevator component / project enquiry',
        })
      : variant.summaryNote
        ? EmailParagraph(escapeHtml(variant.summaryNote), { muted: true })
        : '',
    `<div style="margin:22px 0 14px 0;">${EmailPrimaryButton({
      label: 'View / Track Your Request',
      href: variant.viewUrl,
    })}</div>`,
    EmailParagraph(
      `Want to review all your requests? ${EmailSecondaryLink({
        label: 'Track your quotations',
        href: variant.trackUrl,
      })}`,
      { muted: true, marginBottomPx: 0 }
    ),
  ].join('')

  const html = CedarEmailLayout({
    title: subject,
    preheader,
    heroBannerHtml,
    bodyHtml,
    supportEmail: variant.supportEmail,
    supportPhone: variant.supportPhone,
  })

  const itemLines =
    variant.items.length > 0
      ? variant.items.map(
          (i) =>
            `- ${i.product_name}${i.variant_title ? ` (${i.variant_title})` : ''} x ${i.quantity}`
        )
      : [variant.summaryNote ? `- ${variant.summaryNote}` : '- General elevator component / project enquiry']

  const text = normalizePlainText([
    "CEDAR ELEVATORS — We've received your request.",
    '',
    `Dear ${variant.customerName},`,
    `Reference: ${variant.quoteNumber}`,
    `Enquiry Type: ${requestLabel}`,
    `Submitted Date: ${variant.submittedDate}`,
    variant.companyName && `Company: ${variant.companyName}`,
    'Status: Received (Pending Review)',
    '',
    'Request Summary:',
    ...itemLines,
    '',
    `View / Track Your Request: ${variant.viewUrl}`,
    `Track Quotations: ${variant.trackUrl}`,
    variant.supportEmail && `Support Email: ${variant.supportEmail}`,
    variant.supportPhone && `Support Phone: ${variant.supportPhone}`,
  ])

  return { subject, preheader, html, text }
}
