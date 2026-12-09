import {
  CedarEmailLayout,
  EmailAttachmentCard,
  EmailDetailsTable,
  EmailDivider,
  EmailEyebrow,
  EmailHeading,
  EmailInfoCard,
  EmailOTPCard,
  EmailParagraph,
  EmailPrimaryButton,
  EmailProductTable,
  EmailReferenceCard,
  EmailSecondaryLink,
  EmailSecurityNotice,
  EmailStatusBanner,
  EmailSummaryCard,
} from './components'
import {
  escapeHtml,
  formatEmailCurrencyInr,
  getPublicSiteUrl,
  normalizePlainText,
} from './tokens'

export interface RenderedEmailTemplate {
  subject: string
  preheader: string
  html: string
  text: string
}

export type ActiveEmailTemplateId =
  | 'admin_login_otp'
  | 'admin_test_otp'
  | 'admin_invite'
  | 'enquiry_confirmation'
  | 'guest_tracking_otp'
  | 'quote_issued'
  | 'quote_rejected'
  | 'invoice_pdf'
  | 'business_verification_approved'
  | 'business_verification_rejected'
  | 'order_confirmation'

// ============================================================================
// 1 & 2. ADMIN LOGIN OTP & ADMIN TEST OTP PREVIEW
// ============================================================================

export interface AdminLoginOtpTemplateInput {
  otp: string
  adminName?: string
  expiresInMinutes: number
  subject?: string
  supportContact?: string
  isTestPreview?: boolean
}

export function buildAdminLoginOtpEmail(
  input: AdminLoginOtpTemplateInput
): RenderedEmailTemplate {
  const isTest = Boolean(input.isTestPreview)
  const greetingName = input.adminName?.trim() || 'Administrator'
  const minutes = Math.max(1, Math.round(input.expiresInMinutes))

  const subject = isTest
    ? '[TEST] Cedar Admin OTP delivery'
    : input.subject?.trim() || 'Your Cedar Admin verification code'

  const preheader = isTest
    ? 'Test email sent from Cedar Elevators Admin Security Settings.'
    : `Use your 6-digit single-use verification code (valid for ${minutes} minute${minutes === 1 ? '' : 's'}).`

  const heading = isTest ? 'Cedar Admin OTP delivery test' : 'Verify your admin login'

  const bodyHtml = [
    isTest
      ? EmailStatusBanner({
          tone: 'test',
          title: 'TEST EMAIL — Admin Security Settings',
          message:
            'This test preview was initiated from Security Settings. No actual admin login attempt occurred.',
        })
      : '',
    EmailEyebrow(isTest ? 'Security Delivery Test' : 'Admin Security'),
    EmailHeading(heading),
    EmailParagraph(`Hello ${escapeHtml(greetingName)},`),
    EmailParagraph(
      isTest
        ? 'Your email delivery settings are working. Below is the sample verification code format used during Step 2 admin sign-in:'
        : 'Enter the 6-digit verification code below on the Cedar Admin verification screen to complete your sign-in:',
      { muted: true }
    ),
    EmailOTPCard({
      code: input.otp,
      expiresInMinutes: minutes,
      label: isTest ? 'Sample Verification Code' : 'Verification Code',
    }),
    EmailSecurityNotice(
      'Never share this code with anyone. Cedar Elevators staff will never ask for your password, authenticator code, or email verification code.'
    ),
    EmailParagraph(
      isTest
        ? 'You can safely archive or delete this test message.'
        : 'If you did not initiate this admin login, ignore this email, change your password immediately, and notify a Super Administrator.',
      { muted: true, marginBottomPx: 0 }
    ),
  ].join('')

  const html = CedarEmailLayout({
    title: subject,
    preheader,
    bodyHtml,
    headerRightBadge: isTest ? 'TEST EMAIL' : 'SECURITY',
    supportEmail: input.supportContact || null,
    footerNote: 'Automated Admin Security Notification',
    maxWidthPx: 560,
  })

  const text = normalizePlainText([
    isTest ? '[TEST EMAIL] Cedar Admin OTP delivery' : 'CEDAR ELEVATORS — Admin Verification Code',
    '',
    `Hello ${greetingName},`,
    isTest
      ? 'This test preview was initiated from Admin Security Settings. No actual login attempt occurred.'
      : 'Enter this 6-digit verification code on the Cedar Admin verification screen to complete your sign-in:',
    '',
    `Verification Code: ${input.otp}`,
    `Expires in: ${minutes} minute${minutes === 1 ? '' : 's'} (single-use only)`,
    '',
    'Security notice: Never share this code with anyone.',
    !isTest && 'If you did not initiate this login, change your password and notify a Super Administrator.',
    input.supportContact && `Support: ${input.supportContact}`,
  ])

  return { subject, preheader, html, text }
}

// ============================================================================
// 3. ADMIN TEAM INVITATION
// ============================================================================

export interface AdminInviteTemplateInput {
  to: string
  role: string
  inviteLink: string
  invitedByEmail?: string
}

export function buildAdminInviteEmail(
  input: AdminInviteTemplateInput
): RenderedEmailTemplate {
  const roleLabel = input.role.replace(/_/g, ' ').toUpperCase()
  const subject = "You've been invited to Cedar Admin"
  const preheader = `Accept your invitation to join Cedar Elevators Admin as ${roleLabel}.`

  const bodyHtml = [
    EmailEyebrow('Team Invitation'),
    EmailHeading("You've been invited to Cedar Admin"),
    EmailParagraph(
      'You have been invited to access the Cedar Elevators Industries administrative workspace.'
    ),
    EmailDetailsTable([
      { label: 'Invited Email', value: input.to, mono: true },
      { label: 'Assigned Role', value: roleLabel },
      input.invitedByEmail ? { label: 'Invited By', value: input.invitedByEmail } : null,
      { label: 'Link Validity', value: '72 hours' },
    ]),
    `<div style="margin:22px 0;">${EmailPrimaryButton({
      label: 'Accept Invitation',
      href: input.inviteLink,
    })}</div>`,
    EmailParagraph(
      `If the button above does not work, copy and paste this URL into your browser:<br />${EmailSecondaryLink({
        label: input.inviteLink,
        href: input.inviteLink,
      })}`,
      { muted: true }
    ),
    EmailParagraph(
      'If you were not expecting this invitation, you can safely ignore this email.',
      { muted: true, marginBottomPx: 0 }
    ),
  ].join('')

  const html = CedarEmailLayout({
    title: subject,
    preheader,
    bodyHtml,
    headerRightBadge: 'INVITATION',
    footerNote: 'Cedar Elevators Admin Access',
  })

  const text = normalizePlainText([
    "You've been invited to Cedar Admin",
    '',
    `Invited Email: ${input.to}`,
    `Assigned Role: ${roleLabel}`,
    input.invitedByEmail && `Invited By: ${input.invitedByEmail}`,
    'Link Validity: 72 hours',
    '',
    `Accept Invitation: ${input.inviteLink}`,
    '',
    'If you were not expecting this invitation, you can safely ignore this email.',
  ])

  return { subject, preheader, html, text }
}

// ============================================================================
// 4. CUSTOMER QUOTE / SERVICE / GENERAL ENQUIRY CONFIRMATION
// ============================================================================

export interface EnquiryConfirmationTemplateInput {
  quoteNumber: string
  customerName: string
  companyName?: string | null
  submittedDate: string
  requestType: 'general' | 'single' | 'bulk'
  items: Array<{ product_name: string; variant_title?: string | null; quantity: number }>
  viewUrl: string
  trackUrl: string
  supportEmail?: string | null
  supportPhone?: string | null
}

export function buildQuoteSubmissionConfirmationEmail(
  input: EnquiryConfirmationTemplateInput
): RenderedEmailTemplate {
  const isService = input.items.some((i) => i.variant_title === 'Infrastructure Service')
  const requestLabel = isService
    ? 'Service Enquiry'
    : input.requestType === 'bulk'
      ? 'Bulk Quotation Request'
      : input.requestType === 'single'
        ? 'Product Quotation Request'
        : 'General Enquiry'

  const subject = `We've received your request – ${input.quoteNumber}`
  const preheader = `Reference ${input.quoteNumber} has been logged for technical and commercial review.`

  const productRows = input.items.map((item) => [
    {
      text: item.product_name,
      subtext: item.variant_title ? `Variant: ${item.variant_title}` : null,
      bold: true,
    },
    { text: String(item.quantity), align: 'center' as const, bold: true, mono: true },
  ])

  const bodyHtml = [
    EmailEyebrow(requestLabel),
    EmailHeading("We've received your request."),
    EmailParagraph(`Dear ${escapeHtml(input.customerName)},`),
    EmailParagraph(
      isService
        ? 'Thank you for contacting Cedar Elevators. Our engineering team has received your service enquiry and will review your requirements shortly. Please note this is an acknowledgement of receipt, not a confirmed quotation.'
        : input.requestType === 'general'
          ? 'Thank you for contacting Cedar Elevators. Our technical sales team has received your enquiry and will respond shortly. Please note this is an acknowledgement of receipt.'
          : 'Thank you for contacting Cedar Elevators. Our technical sales team has received your quotation request and is reviewing specifications and pricing. Please note this is an acknowledgement of receipt, not an approved quotation.',
      { muted: true }
    ),
    EmailReferenceCard({
      label: 'Reference Number',
      value: input.quoteNumber,
      sublabel: 'Keep this reference for future correspondence',
      accentValue: true,
    }),
    EmailDetailsTable([
      { label: 'Enquiry Type', value: requestLabel },
      { label: 'Submitted Date', value: input.submittedDate },
      input.companyName ? { label: 'Company', value: input.companyName } : null,
      { label: 'Current Status', value: 'Received (Pending Review)' },
    ]),
    EmailProductTable({
      columns: [
        { label: isService ? 'Service' : 'Item', align: 'left' },
        { label: 'Qty', align: 'center' },
      ],
      rows: productRows,
      emptyText: 'General elevator component / project enquiry',
    }),
    `<div style="margin:22px 0 14px 0;">${EmailPrimaryButton({
      label: 'View Request Status',
      href: input.viewUrl,
    })}</div>`,
    EmailParagraph(
      `Want to view all your requests? ${EmailSecondaryLink({
        label: 'Track your quotations',
        href: input.trackUrl,
      })}`,
      { muted: true, marginBottomPx: 0 }
    ),
  ].join('')

  const html = CedarEmailLayout({
    title: subject,
    preheader,
    bodyHtml,
    supportEmail: input.supportEmail,
    supportPhone: input.supportPhone,
  })

  const itemLines =
    input.items.length > 0
      ? input.items.map(
          (i) =>
            `- ${i.product_name}${i.variant_title ? ` (${i.variant_title})` : ''} x ${i.quantity}`
        )
      : ['- General elevator component / project enquiry']

  const text = normalizePlainText([
    "CEDAR ELEVATORS — We've received your request.",
    '',
    `Dear ${input.customerName},`,
    `Reference: ${input.quoteNumber}`,
    `Enquiry Type: ${requestLabel}`,
    `Submitted Date: ${input.submittedDate}`,
    input.companyName && `Company: ${input.companyName}`,
    'Status: Received (Pending Review)',
    '',
    'Submitted Summary:',
    ...itemLines,
    '',
    `View Request Status: ${input.viewUrl}`,
    `Track Quotations: ${input.trackUrl}`,
    input.supportEmail && `Support Email: ${input.supportEmail}`,
    input.supportPhone && `Support Phone: ${input.supportPhone}`,
  ])

  return { subject, preheader, html, text }
}

// ============================================================================
// 5. GUEST QUOTE TRACKING OTP
// ============================================================================

export interface GuestTrackingOtpTemplateInput {
  code: string
  expiresInMinutes: number
}

export function buildGuestOtpEmail(
  input: GuestTrackingOtpTemplateInput
): RenderedEmailTemplate {
  const minutes = Math.max(1, Math.round(input.expiresInMinutes))
  const subject = 'Your quotation tracking verification code'
  const preheader = `Use this 6-digit code to verify your email and view your Cedar Elevators quotations.`

  const bodyHtml = [
    EmailEyebrow('Quotation Access Verification'),
    EmailHeading('Verify your email to access your quotations'),
    EmailParagraph(
      'Enter the one-time verification code below on the Cedar Elevators quotation tracking page to view your quotation history:',
      { muted: true }
    ),
    EmailOTPCard({
      code: input.code,
      expiresInMinutes: minutes,
      label: 'Verification Code',
    }),
    EmailSecurityNotice(
      'Never share this code with anyone. Cedar Elevators staff will never ask you for your verification code.'
    ),
    EmailParagraph(
      'If you did not request access to quotation tracking, you can safely ignore this email.',
      { muted: true, marginBottomPx: 0 }
    ),
  ].join('')

  const html = CedarEmailLayout({
    title: subject,
    preheader,
    bodyHtml,
    headerRightBadge: 'VERIFICATION',
    maxWidthPx: 560,
  })

  const text = normalizePlainText([
    'CEDAR ELEVATORS — Verify your email to access your quotations',
    '',
    `Verification Code: ${input.code}`,
    `Expires in: ${minutes} minute${minutes === 1 ? '' : 's'} (single-use only)`,
    '',
    'Enter this code on the quotation tracking page to view your quotations.',
    'If you did not request this code, you can safely ignore this email.',
  ])

  return { subject, preheader, html, text }
}

// ============================================================================
// 6. QUOTATION ISSUED / SENT
// ============================================================================

export interface QuoteIssuedTemplateInput {
  quoteNumber: string
  revisionNumber: number
  customerName: string
  issuedDate: string
  validUntil: string
  grandTotalFormatted: string
  adminMessage?: string | null
  viewUrl: string
  pdfUrl: string
  supportEmail?: string | null
  supportPhone?: string | null
}

export function buildQuoteIssuedEmail(
  input: QuoteIssuedTemplateInput
): RenderedEmailTemplate {
  const revLabel = input.revisionNumber > 1 ? ` (Revision ${input.revisionNumber})` : ''
  const subject = `Your quotation is ready – ${input.quoteNumber}`
  const preheader = `Official quotation ${input.quoteNumber}${revLabel} (${input.grandTotalFormatted}) is ready to review.`

  const bodyHtml = [
    EmailEyebrow('Commercial Quotation'),
    EmailHeading('Your quotation is ready'),
    EmailParagraph(`Dear ${escapeHtml(input.customerName)},`),
    EmailParagraph(
      `We have prepared your official commercial quotation${escapeHtml(revLabel)}. You can review the itemized quotation online or download the PDF copy below.`,
      { muted: true }
    ),
    EmailReferenceCard({
      label: 'Quotation Reference',
      value: `${input.quoteNumber}${revLabel}`,
      sublabel: `Valid until ${input.validUntil}`,
      accentValue: true,
    }),
    EmailDetailsTable([
      { label: 'Issued Date', value: input.issuedDate },
      { label: 'Valid Until', value: input.validUntil },
      { label: 'Quoted Amount', value: input.grandTotalFormatted, mono: true, highlight: true },
    ]),
    input.adminMessage
      ? EmailInfoCard({
          title: 'Message from Cedar Elevators',
          bodyHtml: escapeHtml(input.adminMessage),
        })
      : '',
    `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:22px 0 14px 0;">
      <tr>
        <td class="cedar-cta-cell" style="padding-right:10px;">
          ${EmailPrimaryButton({ label: 'View Quotation', href: input.viewUrl })}
        </td>
        <td class="cedar-cta-cell">
          ${EmailPrimaryButton({ label: 'Download PDF', href: input.pdfUrl, variant: 'dark' })}
        </td>
      </tr>
    </table>`,
    EmailParagraph(
      `Direct link: ${EmailSecondaryLink({ label: input.viewUrl, href: input.viewUrl })}`,
      { muted: true, marginBottomPx: 0 }
    ),
  ].join('')

  const html = CedarEmailLayout({
    title: subject,
    preheader,
    bodyHtml,
    headerRightBadge: 'QUOTATION',
    supportEmail: input.supportEmail,
    supportPhone: input.supportPhone,
  })

  const text = normalizePlainText([
    `CEDAR ELEVATORS — Your quotation is ready (${input.quoteNumber}${revLabel})`,
    '',
    `Dear ${input.customerName},`,
    `Quotation Number: ${input.quoteNumber}${revLabel}`,
    `Issued Date: ${input.issuedDate}`,
    `Valid Until: ${input.validUntil}`,
    `Quoted Amount: ${input.grandTotalFormatted}`,
    input.adminMessage && '',
    input.adminMessage && `Message from Cedar Elevators: ${input.adminMessage}`,
    '',
    `View Quotation: ${input.viewUrl}`,
    `Download PDF: ${input.pdfUrl}`,
    input.supportEmail && `Support Email: ${input.supportEmail}`,
    input.supportPhone && `Support Phone: ${input.supportPhone}`,
  ])

  return { subject, preheader, html, text }
}

// ============================================================================
// 7. QUOTATION REJECTED (OPTIONAL)
// ============================================================================

export interface QuoteRejectedTemplateInput {
  quoteNumber: string
  customerName: string
  reason?: string | null
}

export function buildQuoteRejectedEmail(
  input: QuoteRejectedTemplateInput
): RenderedEmailTemplate {
  const subject = `An update regarding quotation ${input.quoteNumber}`
  const preheader = `Status update for Cedar Elevators quotation ${input.quoteNumber}.`
  const contactUrl = getPublicSiteUrl('/contact')
  const reason = input.reason?.trim()

  const bodyHtml = [
    EmailEyebrow('Quotation Update'),
    EmailHeading('An update regarding your quotation'),
    EmailParagraph(`Dear ${escapeHtml(input.customerName)},`),
    EmailParagraph(
      'We have reviewed your quotation request and are unable to proceed with it at this time.',
      { muted: true }
    ),
    EmailReferenceCard({
      label: 'Quotation Reference',
      value: input.quoteNumber,
    }),
    EmailStatusBanner({
      tone: 'error',
      title: 'Status: Declined',
      message: reason || undefined,
    }),
    EmailParagraph(
      'If you have questions or would like to submit an updated request with revised specifications, please contact our team.',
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
    bodyHtml,
  })

  const text = normalizePlainText([
    `CEDAR ELEVATORS — An update regarding quotation ${input.quoteNumber}`,
    '',
    `Dear ${input.customerName},`,
    `Quotation Number: ${input.quoteNumber}`,
    'Status: Declined',
    reason && `Reason: ${reason}`,
    '',
    `Contact Support: ${contactUrl}`,
  ])

  return { subject, preheader, html, text }
}

// ============================================================================
// 8. INVOICE EMAIL WITH PDF ATTACHMENT
// ============================================================================

export interface InvoiceEmailTemplateInput {
  invoiceNumber: string
  quoteNumber: string
  customerName: string
  invoiceDate: string
  grandTotalFormatted: string
  amountPaidFormatted: string
  outstandingFormatted: string
  paymentStatusLabel: string
  supportEmail?: string | null
  supportPhone?: string | null
}

export function buildInvoiceEmail(
  input: InvoiceEmailTemplateInput
): RenderedEmailTemplate {
  const filename = `${input.invoiceNumber}.pdf`
  const subject = `Invoice ${input.invoiceNumber} from Cedar Elevators`
  const preheader = `Invoice ${input.invoiceNumber} (${input.grandTotalFormatted}) for quotation ${input.quoteNumber} is attached.`

  const bodyHtml = [
    EmailEyebrow('Official Tax Invoice'),
    EmailHeading('Your invoice is attached'),
    EmailParagraph(`Dear ${escapeHtml(input.customerName)},`),
    EmailParagraph(
      `Please find attached your official invoice for quotation <strong>${escapeHtml(input.quoteNumber)}</strong>.`,
      { muted: true }
    ),
    EmailReferenceCard({
      label: 'Invoice Number',
      value: input.invoiceNumber,
      sublabel: `Related Quotation: ${input.quoteNumber}`,
      accentValue: true,
    }),
    EmailDetailsTable([
      { label: 'Invoice Date', value: input.invoiceDate },
      { label: 'Related Quotation', value: input.quoteNumber, mono: true },
      { label: 'Payment Status', value: input.paymentStatusLabel },
    ]),
    EmailSummaryCard({
      rows: [
        { label: 'Amount Paid', value: input.amountPaidFormatted },
        { label: 'Outstanding Balance', value: input.outstandingFormatted },
        { label: 'Invoice Total', value: input.grandTotalFormatted, emphasize: true },
      ],
    }),
    EmailAttachmentCard({
      filename,
      description: 'The official PDF invoice is attached to this email for your accounting records.',
    }),
  ].join('')

  const html = CedarEmailLayout({
    title: subject,
    preheader,
    bodyHtml,
    headerRightBadge: 'INVOICE',
    supportEmail: input.supportEmail,
    supportPhone: input.supportPhone,
  })

  const text = normalizePlainText([
    `CEDAR ELEVATORS — Invoice ${input.invoiceNumber}`,
    '',
    `Dear ${input.customerName},`,
    `Invoice Number: ${input.invoiceNumber}`,
    `Related Quotation: ${input.quoteNumber}`,
    `Invoice Date: ${input.invoiceDate}`,
    `Payment Status: ${input.paymentStatusLabel}`,
    `Amount Paid: ${input.amountPaidFormatted}`,
    `Outstanding Balance: ${input.outstandingFormatted}`,
    `Invoice Total: ${input.grandTotalFormatted}`,
    '',
    `Attached PDF: ${filename}`,
    input.supportEmail && `Support Email: ${input.supportEmail}`,
    input.supportPhone && `Support Phone: ${input.supportPhone}`,
  ])

  return { subject, preheader, html, text }
}

// ============================================================================
// 9. BUSINESS VERIFICATION STATUS
// ============================================================================

export interface BusinessVerificationTemplateInput {
  status: 'approved' | 'rejected'
  companyName: string
  notes?: string
}

export function buildBusinessVerificationEmail(
  input: BusinessVerificationTemplateInput
): RenderedEmailTemplate {
  const isApproved = input.status === 'approved'
  const subject = 'An update on your business verification'
  const preheader = isApproved
    ? `Your business account for ${input.companyName} has been verified.`
    : `Status update regarding your ${input.companyName} business verification.`

  const dashboardUrl = getPublicSiteUrl('/dashboard')
  const contactUrl = getPublicSiteUrl('/contact')
  const reason = input.notes?.trim()

  const bodyHtml = [
    EmailEyebrow('Business Verification'),
    EmailHeading(
      isApproved ? 'Your business has been verified' : 'An update on your business verification'
    ),
    EmailStatusBanner({
      tone: isApproved ? 'success' : 'error',
      title: isApproved ? 'Status: Verified' : 'Status: Not Approved',
      message: isApproved
        ? `${input.companyName} is now verified for Cedar Elevators business access.`
        : reason || 'We could not verify your business details at this time.',
    }),
    EmailDetailsTable([
      { label: 'Company Name', value: input.companyName },
      { label: 'Verification Status', value: isApproved ? 'Approved' : 'Rejected' },
    ]),
    EmailParagraph(
      isApproved
        ? 'Your account now has access to verified business features, including bulk quotation workflows and commercial documentation.'
        : 'Please review the note above or contact our support team for clarification.',
      { muted: true }
    ),
    `<div style="margin:20px 0 0 0;">${EmailPrimaryButton({
      label: isApproved ? 'Go to Dashboard' : 'Contact Support',
      href: isApproved ? dashboardUrl : contactUrl,
    })}</div>`,
  ].join('')

  const html = CedarEmailLayout({
    title: subject,
    preheader,
    bodyHtml,
  })

  const text = normalizePlainText([
    `CEDAR ELEVATORS — ${isApproved ? 'Your business has been verified' : 'An update on your business verification'}`,
    '',
    `Company Name: ${input.companyName}`,
    `Status: ${isApproved ? 'Approved' : 'Rejected'}`,
    !isApproved && reason && `Reason: ${reason}`,
    '',
    isApproved ? `Dashboard: ${dashboardUrl}` : `Contact Support: ${contactUrl}`,
  ])

  return { subject, preheader, html, text }
}

// ============================================================================
// 10. ORDER CONFIRMATION
// ============================================================================

export interface OrderConfirmationTemplateInput {
  orderNumber: string
  items: Array<{
    product_name: string
    quantity: number
    unit_price: number
    total_price: number
  }>
  total: number
  shippingAddress?: {
    name?: string
    address_line1?: string
    address_line2?: string
    city?: string
    state?: string
    postal_code?: string
    country?: string
    phone?: string
  } | null
}

export function buildOrderConfirmationEmail(
  input: OrderConfirmationTemplateInput
): RenderedEmailTemplate {
  const subject = `Order confirmed – ${input.orderNumber}`
  const preheader = `Order ${input.orderNumber} (${formatEmailCurrencyInr(input.total)}) has been confirmed.`

  const itemRows = input.items.map((item) => [
    { text: item.product_name, bold: true },
    { text: String(item.quantity), align: 'center' as const, mono: true },
    { text: formatEmailCurrencyInr(item.unit_price), align: 'right' as const, mono: true },
    { text: formatEmailCurrencyInr(item.total_price), align: 'right' as const, bold: true, mono: true },
  ])

  const addr = input.shippingAddress
  const addressLines = addr
    ? [
        addr.name,
        addr.address_line1,
        addr.address_line2,
        [addr.city, addr.state, addr.postal_code].filter(Boolean).join(', '),
        addr.country,
        addr.phone ? `Phone: ${addr.phone}` : null,
      ].filter((l): l is string => Boolean(l && l.trim()))
    : []

  const bodyHtml = [
    EmailEyebrow('Order Confirmation'),
    EmailHeading('Your order has been confirmed'),
    EmailParagraph(
      'Thank you for your order with Cedar Elevators Industries. Your order details are summarized below.',
      { muted: true }
    ),
    EmailReferenceCard({
      label: 'Order Reference',
      value: input.orderNumber,
      accentValue: true,
    }),
    EmailProductTable({
      columns: [
        { label: 'Product', align: 'left' },
        { label: 'Qty', align: 'center' },
        { label: 'Unit Price', align: 'right' },
        { label: 'Total', align: 'right' },
      ],
      rows: itemRows,
    }),
    EmailSummaryCard({
      rows: [{ label: 'Order Total', value: formatEmailCurrencyInr(input.total), emphasize: true }],
    }),
    addressLines.length > 0
      ? EmailInfoCard({
          title: 'Delivery Address',
          bodyHtml: addressLines.map((line) => escapeHtml(line)).join('<br />'),
        })
      : '',
  ].join('')

  const html = CedarEmailLayout({
    title: subject,
    preheader,
    bodyHtml,
    headerRightBadge: 'CONFIRMED',
  })

  const text = normalizePlainText([
    `CEDAR ELEVATORS — Order confirmed (${input.orderNumber})`,
    '',
    `Order Number: ${input.orderNumber}`,
    `Order Total: ${formatEmailCurrencyInr(input.total)}`,
    '',
    'Items:',
    ...input.items.map(
      (i) =>
        `- ${i.product_name} x ${i.quantity} (${formatEmailCurrencyInr(i.unit_price)} each) = ${formatEmailCurrencyInr(i.total_price)}`
    ),
    ...(addressLines.length > 0 ? ['', 'Delivery Address:', ...addressLines] : []),
  ])

  return { subject, preheader, html, text }
}

// ============================================================================
// SAFE SAMPLE PREVIEW REGISTRY (Super Admin Read-Only Preview)
// ============================================================================

export interface EmailPreviewDefinition {
  id: ActiveEmailTemplateId
  name: string
  category: 'Authentication' | 'Quotations' | 'Billing & Business' | 'Orders'
  triggerSummary: string
  rendered: RenderedEmailTemplate
}

export function getAllEmailTemplatePreviews(): EmailPreviewDefinition[] {
  const sampleBase = getPublicSiteUrl('/')

  return [
    {
      id: 'admin_login_otp',
      name: '1. Admin Login Verification OTP',
      category: 'Authentication',
      triggerSummary: 'Step 2 Admin Sign-In & Resend OTP',
      rendered: buildAdminLoginOtpEmail({
        otp: '482916',
        adminName: 'Sample Admin',
        expiresInMinutes: 5,
        supportContact: 'support@cedarelevators.in',
        isTestPreview: false,
      }),
    },
    {
      id: 'admin_test_otp',
      name: '2. Admin Test OTP Preview',
      category: 'Authentication',
      triggerSummary: 'Super Admin Security Settings Test Delivery',
      rendered: buildAdminLoginOtpEmail({
        otp: '482916',
        adminName: 'Super Admin',
        expiresInMinutes: 5,
        supportContact: 'support@cedarelevators.in',
        isTestPreview: true,
      }),
    },
    {
      id: 'admin_invite',
      name: '3. Admin Team Invitation',
      category: 'Authentication',
      triggerSummary: 'Admin Team Invite & Resend Invite',
      rendered: buildAdminInviteEmail({
        to: 'engineer@example.com',
        role: 'sales_manager',
        inviteLink: `${sampleBase}/admin/accept-invite?token=sample-preview-token`,
        invitedByEmail: 'admin@cedarelevators.in',
      }),
    },
    {
      id: 'enquiry_confirmation',
      name: '4. Customer Quote / Enquiry Confirmation',
      category: 'Quotations',
      triggerSummary: 'Product Quote, Service Enquiry & General Enquiry Submission',
      rendered: buildQuoteSubmissionConfirmationEmail({
        quoteNumber: 'CEQ-2026-0104',
        customerName: 'Raghavendra Rao',
        companyName: 'Apex Vertical Systems Pvt Ltd',
        submittedDate: '09 Dec 2026',
        requestType: 'bulk',
        items: [
          { product_name: 'Guide Shoe Assembly 100mm', variant_title: '100 x 20 x 8', quantity: 12 },
          { product_name: 'SFT Door Sensor', variant_title: null, quantity: 4 },
        ],
        viewUrl: `${sampleBase}/quotes/view/sample-token`,
        trackUrl: `${sampleBase}/quotes/track`,
        supportEmail: 'support@cedarelevators.in',
        supportPhone: '+91 00000 00000',
      }),
    },
    {
      id: 'guest_tracking_otp',
      name: '5. Guest Quote Tracking OTP',
      category: 'Quotations',
      triggerSummary: 'Guest requests verification code on /quotes/track',
      rendered: buildGuestOtpEmail({
        code: '739204',
        expiresInMinutes: 10,
      }),
    },
    {
      id: 'quote_issued',
      name: '6. Quotation Issued / Sent',
      category: 'Quotations',
      triggerSummary: 'Admin prices and issues a quotation',
      rendered: buildQuoteIssuedEmail({
        quoteNumber: 'CEQ-2026-0104',
        revisionNumber: 1,
        customerName: 'Raghavendra Rao',
        issuedDate: '09 Dec 2026',
        validUntil: '08 Jan 2027',
        grandTotalFormatted: '₹48,500.00',
        adminMessage: 'Includes standard packaging and ex-works dispatch timeline of 3 business days.',
        viewUrl: `${sampleBase}/quotes/view/sample-token`,
        pdfUrl: `${sampleBase}/api/quotes/view/sample-token/pdf`,
        supportEmail: 'support@cedarelevators.in',
      }),
    },
    {
      id: 'quote_rejected',
      name: '7. Quotation Rejected (Optional)',
      category: 'Quotations',
      triggerSummary: 'Admin rejects quotation with "Notify customer via email" checked',
      rendered: buildQuoteRejectedEmail({
        quoteNumber: 'CEQ-2026-0098',
        customerName: 'Raghavendra Rao',
        reason: 'Requested custom shaft rail profile is currently outside standard production tolerances.',
      }),
    },
    {
      id: 'invoice_pdf',
      name: '8. Invoice Email with PDF Attachment',
      category: 'Billing & Business',
      triggerSummary: 'Admin sends official invoice PDF from a quotation',
      rendered: buildInvoiceEmail({
        invoiceNumber: 'INV-2026-0042',
        quoteNumber: 'CEQ-2026-0104',
        customerName: 'Raghavendra Rao',
        invoiceDate: '09 Dec 2026',
        grandTotalFormatted: '₹48,500.00',
        amountPaidFormatted: '₹20,000.00',
        outstandingFormatted: '₹28,500.00',
        paymentStatusLabel: 'Partially Paid',
        supportEmail: 'support@cedarelevators.in',
      }),
    },
    {
      id: 'business_verification_approved',
      name: '9a. Business Verification — Approved',
      category: 'Billing & Business',
      triggerSummary: 'Admin approves customer business verification',
      rendered: buildBusinessVerificationEmail({
        status: 'approved',
        companyName: 'Apex Vertical Systems Pvt Ltd',
      }),
    },
    {
      id: 'business_verification_rejected',
      name: '9b. Business Verification — Rejected',
      category: 'Billing & Business',
      triggerSummary: 'Admin rejects customer business verification',
      rendered: buildBusinessVerificationEmail({
        status: 'rejected',
        companyName: 'Apex Vertical Systems Pvt Ltd',
        notes: 'Submitted GST certificate is illegible. Please provide a clear copy.',
      }),
    },
    {
      id: 'order_confirmation',
      name: '10. Order Confirmation',
      category: 'Orders',
      triggerSummary: 'Existing order placement flow',
      rendered: buildOrderConfirmationEmail({
        orderNumber: 'ORD-2026-0019',
        items: [
          {
            product_name: 'Pencil Reed Switch (NC)',
            quantity: 10,
            unit_price: 450,
            total_price: 4500,
          },
          {
            product_name: 'Magnet',
            quantity: 10,
            unit_price: 120,
            total_price: 1200,
          },
        ],
        total: 5700,
        shippingAddress: {
          name: 'Raghavendra Rao',
          address_line1: 'Plot 14, Industrial Estate',
          city: 'Hyderabad',
          state: 'Telangana',
          postal_code: '500018',
          country: 'India',
          phone: '+91 00000 00000',
        },
      }),
    },
  ]
}
