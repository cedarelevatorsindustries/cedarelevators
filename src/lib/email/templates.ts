import {
  CedarEmailLayout,
  EmailDetailsTable,
  EmailEyebrow,
  EmailHeading,
  EmailInfoCard,
  EmailParagraph,
  EmailPrimaryButton,
  EmailProductTable,
  EmailReferenceCard,
  EmailStatusBanner,
  EmailSummaryCard,
} from './components'
import {
  renderSecurityOtpTemplate,
  type RenderedEmailTemplate,
} from './templates/security-otp'
import { renderActionConfirmationTemplate } from './templates/action-confirmation'
import { renderCommercialDocumentTemplate } from './templates/commercial-document'
import {
  escapeHtml,
  formatEmailCurrencyInr,
  getPublicSiteUrl,
  normalizePlainText,
} from './tokens'

export type { RenderedEmailTemplate }
export {
  renderSecurityOtpTemplate,
  renderActionConfirmationTemplate,
  renderCommercialDocumentTemplate,
}

export type ActiveEmailTemplateId =
  | 'admin_login_otp'
  | 'admin_test_otp'
  | 'guest_tracking_otp'
  | 'admin_invite'
  | 'product_quote_confirmation'
  | 'service_enquiry_confirmation'
  | 'general_enquiry_confirmation'
  | 'quote_issued'
  | 'quote_rejected'
  | 'invoice_pdf'

export type EmailTemplateFamily =
  | 'Security & OTP'
  | 'Action & Confirmation'
  | 'Commercial Documents'

// ============================================================================
// TEMPLATE 01 — SECURITY & OTP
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
  if (input.isTestPreview) {
    return renderSecurityOtpTemplate({
      kind: 'admin_test_otp',
      otp: input.otp,
      adminName: input.adminName,
      expiresInMinutes: input.expiresInMinutes,
      subject: input.subject,
      supportContact: input.supportContact,
      isTestPreview: true,
    })
  }

  return renderSecurityOtpTemplate({
    kind: 'admin_login_otp',
    otp: input.otp,
    adminName: input.adminName,
    expiresInMinutes: input.expiresInMinutes,
    subject: input.subject,
    supportContact: input.supportContact,
    isTestPreview: false,
  })
}

export interface GuestTrackingOtpTemplateInput {
  code: string
  expiresInMinutes: number
  supportContact?: string
}

export function buildGuestOtpEmail(
  input: GuestTrackingOtpTemplateInput
): RenderedEmailTemplate {
  return renderSecurityOtpTemplate({
    kind: 'guest_tracking_otp',
    code: input.code,
    expiresInMinutes: input.expiresInMinutes,
    supportContact: input.supportContact,
  })
}

// ============================================================================
// TEMPLATE 02 — ACTION & CONFIRMATION
// ============================================================================

export interface AdminInviteTemplateInput {
  to: string
  role: string
  inviteLink: string
  invitedByEmail?: string
  invitedByName?: string
  expiresInLabel?: string
}

export function buildAdminInviteEmail(
  input: AdminInviteTemplateInput
): RenderedEmailTemplate {
  return renderActionConfirmationTemplate({
    kind: 'admin_invite',
    to: input.to,
    role: input.role,
    inviteLink: input.inviteLink,
    invitedByEmail: input.invitedByEmail,
    invitedByName: input.invitedByName,
    expiresInLabel: input.expiresInLabel,
  })
}

export interface EnquiryConfirmationTemplateInput {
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

export function buildQuoteSubmissionConfirmationEmail(
  input: EnquiryConfirmationTemplateInput
): RenderedEmailTemplate {
  return renderActionConfirmationTemplate({
    kind: 'enquiry_confirmation',
    quoteNumber: input.quoteNumber,
    customerName: input.customerName,
    companyName: input.companyName,
    submittedDate: input.submittedDate,
    requestType: input.requestType,
    items: input.items,
    summaryNote: input.summaryNote,
    viewUrl: input.viewUrl,
    trackUrl: input.trackUrl,
    supportEmail: input.supportEmail,
    supportPhone: input.supportPhone,
  })
}

// ============================================================================
// TEMPLATE 03 — COMMERCIAL DOCUMENTS
// ============================================================================

export interface QuoteIssuedTemplateInput {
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

export function buildQuoteIssuedEmail(
  input: QuoteIssuedTemplateInput
): RenderedEmailTemplate {
  return renderCommercialDocumentTemplate({
    kind: 'quote_issued',
    quoteNumber: input.quoteNumber,
    revisionNumber: input.revisionNumber,
    customerName: input.customerName,
    companyName: input.companyName,
    issuedDate: input.issuedDate,
    validUntil: input.validUntil,
    grandTotalFormatted: input.grandTotalFormatted,
    subtotalFormatted: input.subtotalFormatted,
    taxFormatted: input.taxFormatted,
    items: input.items,
    adminMessage: input.adminMessage,
    viewUrl: input.viewUrl,
    pdfUrl: input.pdfUrl,
    supportEmail: input.supportEmail,
    supportPhone: input.supportPhone,
  })
}

export interface QuoteRejectedTemplateInput {
  quoteNumber: string
  customerName: string
  companyName?: string | null
  reason?: string | null
  supportEmail?: string | null
  supportPhone?: string | null
}

export function buildQuoteRejectedEmail(
  input: QuoteRejectedTemplateInput
): RenderedEmailTemplate {
  return renderCommercialDocumentTemplate({
    kind: 'quote_rejected',
    quoteNumber: input.quoteNumber,
    customerName: input.customerName,
    companyName: input.companyName,
    reason: input.reason,
    supportEmail: input.supportEmail,
    supportPhone: input.supportPhone,
  })
}

export interface InvoiceEmailTemplateInput {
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

export function buildInvoiceEmail(
  input: InvoiceEmailTemplateInput
): RenderedEmailTemplate {
  return renderCommercialDocumentTemplate({
    kind: 'invoice_pdf',
    invoiceNumber: input.invoiceNumber,
    quoteNumber: input.quoteNumber,
    customerName: input.customerName,
    companyName: input.companyName,
    invoiceDate: input.invoiceDate,
    grandTotalFormatted: input.grandTotalFormatted,
    subtotalFormatted: input.subtotalFormatted,
    taxFormatted: input.taxFormatted,
    amountPaidFormatted: input.amountPaidFormatted,
    outstandingFormatted: input.outstandingFormatted,
    paymentStatusLabel: input.paymentStatusLabel,
    viewUrl: input.viewUrl,
    supportEmail: input.supportEmail,
    supportPhone: input.supportPhone,
  })
}

// ============================================================================
// FUTURE-PHASE BUILDERS (Preserved outside Phase 1 active scope)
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
// PHASE 1 EMAIL PREVIEW REGISTRY (8 Configurations across 3 Template Families)
// ============================================================================

export interface EmailPreviewDefinition {
  id: ActiveEmailTemplateId
  name: string
  category: EmailTemplateFamily
  triggerSummary: string
  rendered: RenderedEmailTemplate
}

export function getAllEmailTemplatePreviews(): EmailPreviewDefinition[] {
  const sampleBase = getPublicSiteUrl('/')

  return [
    // Template 01 — Security & OTP
    {
      id: 'admin_login_otp',
      name: '1. Admin Login OTP',
      category: 'Security & OTP',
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
      name: '2. Admin Test OTP',
      category: 'Security & OTP',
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
      id: 'guest_tracking_otp',
      name: '3. Guest Tracking OTP',
      category: 'Security & OTP',
      triggerSummary: 'Guest requests verification code on /quotes/track',
      rendered: buildGuestOtpEmail({
        code: '739204',
        expiresInMinutes: 10,
        supportContact: 'support@cedarelevators.in',
      }),
    },

    // Template 02 — Action & Confirmation
    {
      id: 'admin_invite',
      name: '4. Admin Team Invitation',
      category: 'Action & Confirmation',
      triggerSummary: 'Admin Team Invite & Resend Invite',
      rendered: buildAdminInviteEmail({
        to: 'engineer@example.com',
        role: 'sales_manager',
        inviteLink: `${sampleBase}/admin/accept-invite?token=sample-preview-token`,
        invitedByEmail: 'admin@cedarelevators.in',
      }),
    },
    {
      id: 'product_quote_confirmation',
      name: '5a. Product Quote Confirmation',
      category: 'Action & Confirmation',
      triggerSummary: 'Single or Bulk Product Quotation Submission',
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
      id: 'service_enquiry_confirmation',
      name: '5b. Service Enquiry Confirmation',
      category: 'Action & Confirmation',
      triggerSummary: 'Elevator Modernization / AMC Service Enquiry Submission',
      rendered: buildQuoteSubmissionConfirmationEmail({
        quoteNumber: 'CEQ-2026-0105',
        customerName: 'Karthik Nair',
        companyName: 'Skyline Towers Association',
        submittedDate: '09 Dec 2026',
        requestType: 'service',
        items: [
          {
            product_name: 'AMC Preventive Maintenance',
            variant_title: 'Infrastructure Service',
            quantity: 2,
          },
        ],
        viewUrl: `${sampleBase}/quotes/view/sample-token`,
        trackUrl: `${sampleBase}/quotes/track`,
        supportEmail: 'support@cedarelevators.in',
        supportPhone: '+91 00000 00000',
      }),
    },
    {
      id: 'general_enquiry_confirmation',
      name: '5c. General Enquiry Confirmation',
      category: 'Action & Confirmation',
      triggerSummary: 'General Technical / Contact Enquiry Submission',
      rendered: buildQuoteSubmissionConfirmationEmail({
        quoteNumber: 'CEQ-2026-0106',
        customerName: 'Meera Krishnan',
        companyName: 'Deccan Infrastructure',
        submittedDate: '09 Dec 2026',
        requestType: 'general',
        items: [],
        summaryNote: 'Requesting technical consultation for 12-floor passenger elevator shaft components.',
        viewUrl: `${sampleBase}/quotes/view/sample-token`,
        trackUrl: `${sampleBase}/quotes/track`,
        supportEmail: 'support@cedarelevators.in',
        supportPhone: '+91 00000 00000',
      }),
    },

    // Template 03 — Commercial Documents
    {
      id: 'quote_issued',
      name: '6. Quotation Issued',
      category: 'Commercial Documents',
      triggerSummary: 'Admin prices and issues a quotation',
      rendered: buildQuoteIssuedEmail({
        quoteNumber: 'CEQ-2026-0104',
        revisionNumber: 1,
        customerName: 'Raghavendra Rao',
        companyName: 'Apex Vertical Systems Pvt Ltd',
        issuedDate: '09 Dec 2026',
        validUntil: '08 Jan 2027',
        subtotalFormatted: '₹41,101.69',
        taxFormatted: '₹7,398.31',
        grandTotalFormatted: '₹48,500.00',
        items: [
          {
            product_name: 'Guide Shoe Assembly 100mm',
            variant_title: '100 x 20 x 8',
            quantity: 12,
            lineTotalFormatted: '₹28,800.00',
          },
          {
            product_name: 'SFT Door Sensor',
            variant_title: 'Standard IP54',
            quantity: 4,
            lineTotalFormatted: '₹12,301.69',
          },
        ],
        adminMessage: 'Includes standard packaging and ex-works dispatch timeline of 3 business days.',
        viewUrl: `${sampleBase}/quotes/view/sample-token`,
        pdfUrl: `${sampleBase}/api/quotes/view/sample-token/pdf`,
        supportEmail: 'support@cedarelevators.in',
      }),
    },
    {
      id: 'quote_rejected',
      name: '7. Quotation Rejected',
      category: 'Commercial Documents',
      triggerSummary: 'Admin rejects quotation with "Notify customer via email" checked',
      rendered: buildQuoteRejectedEmail({
        quoteNumber: 'CEQ-2026-0098',
        customerName: 'Raghavendra Rao',
        companyName: 'Apex Vertical Systems Pvt Ltd',
        reason: 'Requested custom shaft rail profile is currently outside standard production tolerances.',
        supportEmail: 'support@cedarelevators.in',
      }),
    },
    {
      id: 'invoice_pdf',
      name: '8. Invoice with PDF Attachment',
      category: 'Commercial Documents',
      triggerSummary: 'Admin sends official invoice PDF from a quotation',
      rendered: buildInvoiceEmail({
        invoiceNumber: 'INV-2026-0042',
        quoteNumber: 'CEQ-2026-0104',
        customerName: 'Raghavendra Rao',
        companyName: 'Apex Vertical Systems Pvt Ltd',
        invoiceDate: '09 Dec 2026',
        subtotalFormatted: '₹41,101.69',
        taxFormatted: '₹7,398.31',
        grandTotalFormatted: '₹48,500.00',
        amountPaidFormatted: '₹20,000.00',
        outstandingFormatted: '₹28,500.00',
        paymentStatusLabel: 'Partially Paid',
        supportEmail: 'support@cedarelevators.in',
      }),
    },
  ]
}
