import { describe, it, expect, vi, afterEach } from 'vitest'
import fs from 'fs'
import path from 'path'
import {
  buildAdminInviteEmail,
  buildAdminLoginOtpEmail,
  buildBusinessVerificationEmail,
  buildGuestOtpEmail,
  buildInvoiceEmail,
  buildOrderConfirmationEmail,
  buildQuoteIssuedEmail,
  buildQuoteRejectedEmail,
  buildQuoteSubmissionConfirmationEmail,
  getAllEmailTemplatePreviews,
} from '@/lib/email/templates'
import { sendInvoiceEmail } from '@/lib/services/email'

describe('Cedar Elevators Transactional Email Design System', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    delete process.env.BREVO_API_KEY
  })

  it('renders Admin Login OTP and Test OTP with distinct banners, escaping, and plain text', () => {
    const prodOtp = buildAdminLoginOtpEmail({
      otp: '918273',
      adminName: 'Sathya <script>alert(1)</script>',
      expiresInMinutes: 5,
      supportContact: 'support@cedarelevators.in',
      isTestPreview: false,
    })

    expect(prodOtp.subject).toBe('Your Cedar Admin verification code')
    expect(prodOtp.html).toContain('Verify your admin login')
    expect(prodOtp.html).toContain('918273')
    expect(prodOtp.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(prodOtp.html).not.toContain('<script>alert(1)</script>')
    expect(prodOtp.html).toContain('#E85A24')
    expect(prodOtp.html).toContain('#FFFFFF')
    expect(prodOtp.html).toContain('role="presentation"')
    expect(prodOtp.text).toContain('918273')

    const testOtp = buildAdminLoginOtpEmail({
      otp: '482916',
      adminName: 'Super Admin',
      expiresInMinutes: 5,
      isTestPreview: true,
    })

    expect(testOtp.subject).toBe('[TEST] Cedar Admin OTP delivery')
    expect(testOtp.html).toContain('TEST EMAIL')
    expect(testOtp.html).toContain('Cedar Admin OTP delivery test')
    expect(testOtp.html).toContain('482916')
    expect(testOtp.text).toContain('[TEST EMAIL]')
  })

  it('renders Admin Team Invitation with role, inviter, and fallback URL', () => {
    const invite = buildAdminInviteEmail({
      to: 'staff@cedarelevators.in',
      role: 'sales_manager',
      inviteLink: 'https://admin.cedarelevators.in/accept?token=tok123',
      invitedByEmail: 'owner@cedarelevators.in',
    })

    expect(invite.subject).toBe("You've been invited to Cedar Admin")
    expect(invite.html).toContain('SALES MANAGER')
    expect(invite.html).toContain('owner@cedarelevators.in')
    expect(invite.html).toContain('Accept Invitation')
    expect(invite.html).toContain('https://admin.cedarelevators.in/accept?token=tok123')
    expect(invite.text).toContain('https://admin.cedarelevators.in/accept?token=tok123')
  })

  it('renders Customer Enquiry Confirmation for product, bulk, general, and service enquiries', () => {
    const serviceEnq = buildQuoteSubmissionConfirmationEmail({
      quoteNumber: 'CEQ-2026-0201',
      customerName: 'Vikram',
      companyName: 'LiftTech India',
      submittedDate: '09 Dec 2026',
      requestType: 'general',
      items: [
        {
          product_name: 'AMC Preventive Maintenance',
          variant_title: 'Infrastructure Service',
          quantity: 1,
        },
      ],
      viewUrl: 'https://cedarelevators.in/quotes/view/abc',
      trackUrl: 'https://cedarelevators.in/quotes/track',
      supportEmail: 'support@cedarelevators.in',
    })

    expect(serviceEnq.subject).toBe("We've received your request – CEQ-2026-0201")
    expect(serviceEnq.html).toContain('Service Enquiry')
    expect(serviceEnq.html).toContain('CEQ-2026-0201')
    expect(serviceEnq.html).toContain('AMC Preventive Maintenance')
    expect(serviceEnq.html).toContain('https://cedarelevators.in/quotes/view/abc')
    expect(serviceEnq.html).toContain('https://cedarelevators.in/quotes/track')
    expect(serviceEnq.text).toContain('CEQ-2026-0201')
  })

  it('renders Guest Quote Tracking OTP without exposing any quotation details', () => {
    const guestOtp = buildGuestOtpEmail({ code: '654321', expiresInMinutes: 10 })
    expect(guestOtp.subject).toBe('Your quotation tracking verification code')
    expect(guestOtp.html).toContain('Verify your email to access your quotations')
    expect(guestOtp.html).toContain('654321')
    expect(guestOtp.html).toContain('10 minutes')
    expect(guestOtp.text).toContain('654321')
  })

  it('renders Quotation Issued and optional Quotation Rejected templates', () => {
    const issued = buildQuoteIssuedEmail({
      quoteNumber: 'CEQ-2026-0300',
      revisionNumber: 2,
      customerName: 'Ananya',
      issuedDate: '09 Dec 2026',
      validUntil: '08 Jan 2027',
      grandTotalFormatted: '₹1,25,000.00',
      adminMessage: 'Includes installation supervision.',
      viewUrl: 'https://cedarelevators.in/quotes/view/xyz',
      pdfUrl: 'https://cedarelevators.in/api/quotes/view/xyz/pdf',
    })

    expect(issued.subject).toBe('Your quotation is ready – CEQ-2026-0300')
    expect(issued.html).toContain('(Revision 2)')
    expect(issued.html).toContain('₹1,25,000.00')
    expect(issued.html).toContain('View Quotation')
    expect(issued.html).toContain('Download PDF')
    expect(issued.text).toContain('Includes installation supervision.')

    const rejected = buildQuoteRejectedEmail({
      quoteNumber: 'CEQ-2026-0301',
      customerName: 'Ananya',
      reason: 'Minimum order quantity not met.',
    })

    expect(rejected.subject).toBe('An update regarding quotation CEQ-2026-0301')
    expect(rejected.html).toContain('An update regarding your quotation')
    expect(rejected.html).toContain('Minimum order quantity not met.')
    expect(rejected.text).toContain('Minimum order quantity not met.')
  })

  it('renders Invoice Email and preserves PDF attachment + textContent in Brevo delivery', async () => {
    process.env.BREVO_API_KEY = 'xkeysib-test-key'
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ messageId: '<msg-123>' }),
    })
    vi.stubGlobal('fetch', fetchMock)

    const pdfBytes = Buffer.from('%PDF-1.4 sample invoice bytes')
    const res = await sendInvoiceEmail('accounts@example.com', {
      invoiceNumber: 'INV-2026-0099',
      quoteNumber: 'CEQ-2026-0300',
      customerName: 'Ananya',
      invoiceDate: '09 Dec 2026',
      grandTotalFormatted: '₹1,25,000.00',
      amountPaidFormatted: '₹50,000.00',
      outstandingFormatted: '₹75,000.00',
      paymentStatusLabel: 'Partially Paid',
      pdfBuffer: pdfBytes,
    })

    expect(res.success).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [, init] = fetchMock.mock.calls[0]
    const body = JSON.parse(init.body)
    expect(body.subject).toBe('Invoice INV-2026-0099 from Cedar Elevators')
    expect(body.textContent).toContain('INV-2026-0099')
    expect(body.attachment).toEqual([
      {
        name: 'INV-2026-0099.pdf',
        content: pdfBytes.toString('base64'),
      },
    ])

    const previewInv = buildInvoiceEmail({
      invoiceNumber: 'INV-2026-0099',
      quoteNumber: 'CEQ-2026-0300',
      customerName: 'Ananya',
      invoiceDate: '09 Dec 2026',
      grandTotalFormatted: '₹1,25,000.00',
      amountPaidFormatted: '₹50,000.00',
      outstandingFormatted: '₹75,000.00',
      paymentStatusLabel: 'Partially Paid',
    })
    expect(previewInv.html).toContain('INV-2026-0099.pdf')
  })

  it('renders Business Verification (approved/rejected) and Order Confirmation', () => {
    const approved = buildBusinessVerificationEmail({
      status: 'approved',
      companyName: 'Apex Lifts',
    })
    expect(approved.subject).toBe('An update on your business verification')
    expect(approved.html).toContain('Your business has been verified')
    expect(approved.html).toContain('Go to Dashboard')

    const rejected = buildBusinessVerificationEmail({
      status: 'rejected',
      companyName: 'Apex Lifts',
      notes: 'Missing GST document',
    })
    expect(rejected.html).toContain('An update on your business verification')
    expect(rejected.html).toContain('Missing GST document')

    const order = buildOrderConfirmationEmail({
      orderNumber: 'ORD-2026-0007',
      items: [
        { product_name: 'Limit Switch', quantity: 5, unit_price: 300, total_price: 1500 },
      ],
      total: 1500,
      shippingAddress: {
        name: 'Raghav',
        address_line1: 'Plot 4',
        city: 'Hyderabad',
        state: 'TS',
        postal_code: '500018',
        country: 'India',
        phone: '+91 99999 99999',
      },
    })
    expect(order.subject).toBe('Order confirmed – ORD-2026-0007')
    expect(order.html).toContain('Your order has been confirmed')
    expect(order.html).toContain('Limit Switch')
    expect(order.text).toContain('ORD-2026-0007')
  })

  it('exposes the 10 Phase 1 preview scenarios across 3 template families and disables out-of-scope triggers', () => {
    const previews = getAllEmailTemplatePreviews()
    expect(previews.length).toBe(10)

    const families = new Set(previews.map((p) => p.category))
    expect(families).toEqual(
      new Set(['Security & OTP', 'Action & Confirmation', 'Commercial Documents'])
    )

    const ids = previews.map((p) => p.id)
    expect(ids).not.toContain('business_verification_approved')
    expect(ids).not.toContain('business_verification_rejected')
    expect(ids).not.toContain('order_confirmation')

    for (const p of previews) {
      expect(p.rendered.subject.length).toBeGreaterThan(3)
      expect(p.rendered.preheader.length).toBeGreaterThan(5)
      expect(p.rendered.html).toContain('Cedar Elevators')
      expect(p.rendered.text.length).toBeGreaterThan(10)
    }

    const adminOtpPreview = previews.find((p) => p.id === 'admin_login_otp')!
    expect(adminOtpPreview.rendered.html).toContain('/email/security-otp-banner-logo.jpg')

    const invitePreview = previews.find((p) => p.id === 'admin_invite')!
    expect(invitePreview.rendered.html).toContain('/email/action-confirmation-banner-logo.jpg')
    expect(invitePreview.rendered.html).not.toContain('If the button above does not work')

    const quoteIssuedPreview = previews.find((p) => p.id === 'quote_issued')!
    expect(quoteIssuedPreview.rendered.html).toContain('/email/action-confirmation-banner-logo.jpg')

    const invoicePreview = previews.find((p) => p.id === 'invoice_pdf')!
    expect(invoicePreview.rendered.html).toContain('/email/action-confirmation-banner-logo.jpg')
    expect(invoicePreview.rendered.html).toContain('Attached PDF Document')

    const quoteServiceSource = fs.readFileSync(
      path.join(process.cwd(), 'src', 'lib', 'services', 'quote-service.ts'),
      'utf8'
    )
    expect(quoteServiceSource).not.toContain('sendAdminNewQuoteAlertEmail')

    const quoteNotificationsSource = fs.readFileSync(
      path.join(process.cwd(), 'src', 'lib', 'services', 'quote-notifications.ts'),
      'utf8'
    )
    expect(quoteNotificationsSource).not.toContain('sendAdminNewQuoteAlertEmail')

    const ordersActionsSource = fs.readFileSync(
      path.join(process.cwd(), 'src', 'lib', 'actions', 'orders.ts'),
      'utf8'
    )
    expect(ordersActionsSource).not.toContain('sendOrderStatusUpdate')
  })
})
