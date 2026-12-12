import fs from 'fs'
import path from 'path'
import { Resend } from 'resend'
import { getAbsoluteUrl } from '@/lib/config/urls'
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
} from '@/lib/email/templates'

if (!process.env.BREVO_API_KEY && !process.env.RESEND_API_KEY) {
  console.warn('Email API key missing from environment variables (BREVO_API_KEY / RESEND_API_KEY)')
}

const FROM_EMAIL =
  process.env.BREVO_FROM_EMAIL ||
  process.env.RESEND_FROM_EMAIL ||
  'Cedar Elevators <noreply@updates.cedarelevators.in>'

interface EmailSendPayload {
  from?: string
  to: string | string[]
  subject: string
  html: string
  text?: string
  replyTo?: string
  attachments?: Array<{ filename: string; content: Buffer | string }>
}

function parseSender(rawFrom: string): { name?: string; email: string } {
  const match = rawFrom.match(/^(.*?)\s*<([^>]+)>$/)
  if (match) {
    return {
      name: match[1].trim().replace(/^["']|["']$/g, '') || undefined,
      email: match[2].trim(),
    }
  }
  return { email: rawFrom.trim() }
}

function isDevSinkEnabled(): boolean {
  return process.env.NODE_ENV !== 'production' && process.env.EMAIL_DEV_SINK === 'true'
}

async function deliverEmail(
  payload: EmailSendPayload
): Promise<{ data: { id: string } | null; error: { message: string } | null }> {
  const from = payload.from?.trim() || FROM_EMAIL

  if (isDevSinkEnabled()) {
    try {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
      const slug = payload.subject
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 48)
      const outDir = path.join(process.cwd(), '.tmp', 'sent-emails', `${timestamp}-${slug || 'email'}`)
      fs.mkdirSync(outDir, { recursive: true })
      fs.writeFileSync(path.join(outDir, 'email.html'), payload.html, 'utf8')
      if (payload.text) {
        fs.writeFileSync(path.join(outDir, 'email.txt'), payload.text, 'utf8')
      }
      fs.writeFileSync(
        path.join(outDir, 'meta.json'),
        JSON.stringify(
          {
            from,
            to: payload.to,
            replyTo: payload.replyTo,
            subject: payload.subject,
            attachments: payload.attachments?.map((a) => a.filename) || [],
            savedAt: new Date().toISOString(),
          },
          null,
          2
        ),
        'utf8'
      )
      if (Array.isArray(payload.attachments)) {
        for (const att of payload.attachments) {
          const safeName = path.basename(att.filename)
          const content = Buffer.isBuffer(att.content)
            ? att.content
            : Buffer.from(String(att.content))
          fs.writeFileSync(path.join(outDir, safeName), content)
        }
      }
      console.info(`[email:dev-sink] Captured "${payload.subject}" -> ${outDir}`)
      return { data: { id: `dev-sink-${timestamp}` }, error: null }
    } catch (err: any) {
      return { data: null, error: { message: err?.message || 'Failed to write dev-sink email' } }
    }
  }

  const brevoApiKey = process.env.BREVO_API_KEY?.trim()
  const resendApiKey = process.env.RESEND_API_KEY?.trim()
  let brevoError: string | null = null

  if (brevoApiKey) {
    try {
      const sender = parseSender(from)
      const brevoDefaultFrom = process.env.BREVO_FROM_EMAIL?.trim()
      if (
        brevoDefaultFrom &&
        (sender.email.endsWith('@updates.cedarelevators.in') ||
          sender.email === 'onboarding@resend.dev')
      ) {
        const brevoSender = parseSender(brevoDefaultFrom)
        sender.email = brevoSender.email
        if (!sender.name && brevoSender.name) {
          sender.name = brevoSender.name
        }
      }
      const recipients = (Array.isArray(payload.to) ? payload.to : [payload.to])
        .map((e) => e.trim())
        .filter(Boolean)
        .map((email) => ({ email }))

      const brevoBody: Record<string, unknown> = {
        sender,
        to: recipients,
        subject: payload.subject,
        htmlContent: payload.html,
      }

      if (payload.text?.trim()) {
        brevoBody.textContent = payload.text
      }

      if (payload.replyTo?.trim()) {
        brevoBody.replyTo = parseSender(payload.replyTo.trim())
      }

      if (Array.isArray(payload.attachments) && payload.attachments.length > 0) {
        brevoBody.attachment = payload.attachments.map((att) => ({
          name: att.filename,
          content: Buffer.isBuffer(att.content)
            ? att.content.toString('base64')
            : Buffer.from(String(att.content)).toString('base64'),
        }))
      }

      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': brevoApiKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(brevoBody),
        signal: AbortSignal.timeout(8000),
      })

      const json = await response.json().catch(() => ({}))
      if (response.ok) {
        return {
          data: { id: (json as { messageId?: string })?.messageId || 'brevo-sent' },
          error: null,
        }
      }

      brevoError =
        (json as { message?: string })?.message ||
        `Brevo API error (${response.status})`
    } catch (err: any) {
      brevoError = err?.message || 'Failed to send email via Brevo'
    }

    if (!resendApiKey) {
      return {
        data: null,
        error: { message: brevoError || 'Failed to send email via Brevo' },
      }
    }

    console.warn('[email] Brevo delivery failed, falling back to Resend:', brevoError)
  }

  if (!resendApiKey) {
    return {
      data: null,
      error: { message: 'Email service not configured (BREVO_API_KEY / RESEND_API_KEY missing)' },
    }
  }

  const resendFrom = process.env.RESEND_FROM_EMAIL?.trim() || from
  const client = new Resend(resendApiKey)
  const { data, error } = await client.emails.send({
    from: resendFrom,
    to: payload.to,
    ...(payload.replyTo ? { replyTo: payload.replyTo } : {}),
    subject: payload.subject,
    html: payload.html,
    ...(payload.text ? { text: payload.text } : {}),
    ...(payload.attachments ? { attachments: payload.attachments } : {}),
  })
  if (error) {
    return {
      data: null,
      error: {
        message: brevoError ? `Brevo: ${brevoError}; Resend: ${error.message}` : error.message,
      },
    }
  }
  return { data: data ? { id: data.id } : null, error: null }
}

const isEmailConfigured = () =>
  isDevSinkEnabled() ||
  Boolean(process.env.BREVO_API_KEY?.trim() || process.env.RESEND_API_KEY?.trim())

const resend = {
  emails: {
    send: deliverEmail,
  },
}

/**
 * Send order confirmation email
 */
export async function sendOrderConfirmation(
  to: string,
  orderData: {
    orderNumber: string
    items: any[]
    total: number
    shippingAddress: any
  }
) {
  try {
    if (!isEmailConfigured()) {
      console.warn('Email service not configured, skipping email')
      return { success: false, error: 'Email service not configured' }
    }

    const rendered = buildOrderConfirmationEmail({
      orderNumber: orderData.orderNumber,
      items: orderData.items,
      total: orderData.total,
      shippingAddress: orderData.shippingAddress,
    })

    const { data, error } = await resend.emails.send({
      from: FROM_EMAIL,
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    })

    if (error) {
      console.error('Error sending order confirmation:', error)
      return { success: false, error: error.message }
    }

    return { success: true, data }
  } catch (error: any) {
    console.error('Error in sendOrderConfirmation:', error)
    return { success: false, error: error.message || 'Failed to send email' }
  }
}

/**
 * Send order status update email
 */
export async function sendOrderStatusUpdate(
  to: string,
  orderNumber: string,
  status: string,
  trackingInfo?: {
    carrier: string
    trackingNumber: string
    trackingUrl?: string
  }
) {
  try {
    if (!isEmailConfigured()) {
      console.warn('Email service not configured, skipping email')
      return { success: false, error: 'Email service not configured' }
    }

    const statusMessages: Record<string, string> = {
      confirmed: 'Your order has been confirmed and is being processed.',
      processing: 'Your order is currently being processed.',
      shipped: 'Your order has been shipped!',
      delivered: 'Your order has been delivered.',
      cancelled: 'Your order has been cancelled.',
    }

    const message = statusMessages[status] || 'Your order status has been updated.'

    const trackingHtml = trackingInfo
      ? `
        <div style="background-color: white; padding: 15px; margin: 20px 0; border-radius: 5px;">
          <h3>Tracking Information</h3>
          <p><strong>Carrier:</strong> ${trackingInfo.carrier}</p>
          <p><strong>Tracking Number:</strong> ${trackingInfo.trackingNumber}</p>
          ${trackingInfo.trackingUrl ? `<p><a href="${trackingInfo.trackingUrl}" style="color: #f97316;">Track Your Package</a></p>` : ''}
        </div>
      `
      : ''

    const { data, error } = await resend.emails.send({
      from: FROM_EMAIL,
      to,
      subject: `Order ${status.charAt(0).toUpperCase() + status.slice(1)} - ${orderNumber}`,
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
          </head>
          <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="background-color: #f97316; padding: 20px; text-align: center;">
              <h1 style="color: white; margin: 0;">Cedar Elevators</h1>
            </div>
            
            <div style="padding: 20px; background-color: #f9f9f9;">
              <h2>Order Status Update</h2>
              <p>${message}</p>
              
              <div style="background-color: white; padding: 15px; margin: 20px 0; border-radius: 5px;">
                <p style="margin: 0;"><strong>Order Number:</strong> ${orderNumber}</p>
                <p style="margin: 10px 0 0 0;"><strong>Status:</strong> <span style="color: #f97316; text-transform: capitalize;">${status}</span></p>
              </div>
              
              ${trackingHtml}
              
              <p style="margin-top: 30px; text-align: center; color: #666;">
                Thank you for choosing Cedar Elevators!
              </p>
            </div>
            
            <div style="background-color: #333; color: white; padding: 20px; text-align: center; margin-top: 20px;">
              <p style="margin: 0;">© ${new Date().getFullYear()} Cedar Elevators. All rights reserved.</p>
            </div>
          </body>
        </html>
      `,
    })

    if (error) {
      console.error('Error sending order status update:', error)
      return { success: false, error: error.message }
    }

    return { success: true, data }
  } catch (error: any) {
    console.error('Error in sendOrderStatusUpdate:', error)
    return { success: false, error: error.message || 'Failed to send email' }
  }
}

/**
 * Send business verification status email
 */
export async function sendVerificationStatus(
  to: string,
  status: 'approved' | 'rejected',
  companyName: string,
  notes?: string
) {
  try {
    if (!isEmailConfigured()) {
      console.warn('Email service not configured, skipping email')
      return { success: false, error: 'Email service not configured' }
    }

    const rendered = buildBusinessVerificationEmail({
      status,
      companyName,
      notes,
    })

    const { data, error } = await resend.emails.send({
      from: FROM_EMAIL,
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    })

    if (error) {
      console.error('Error sending verification status:', error)
      return { success: false, error: error.message }
    }

    return { success: true, data }
  } catch (error: any) {
    console.error('Error in sendVerificationStatus:', error)
    return { success: false, error: error.message || 'Failed to send email' }
  }
}

/**
 * Send welcome email to new users
 */
export async function sendWelcomeEmail(to: string, name: string) {
  try {
    if (!isEmailConfigured()) {
      console.warn('Email service not configured, skipping email')
      return { success: false, error: 'Email service not configured' }
    }

    const { data, error } = await resend.emails.send({
      from: FROM_EMAIL,
      to,
      subject: 'Welcome to Cedar Elevators',
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
          </head>
          <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="background-color: #f97316; padding: 20px; text-align: center;">
              <h1 style="color: white; margin: 0;">Cedar Elevators</h1>
            </div>
            
            <div style="padding: 20px; background-color: #f9f9f9;">
              <h2>Welcome, ${name}!</h2>
              <p>Thank you for joining Cedar Elevators. We're excited to have you as part of our community.</p>
              
              <div style="background-color: white; padding: 20px; margin: 20px 0; border-radius: 5px;">
                <h3>Get Started</h3>
                <ul style="line-height: 2;">
                  <li>Browse our extensive catalog of elevator products</li>
                  <li>Add items to your cart and checkout securely</li>
                  <li>Track your orders in real-time</li>
                  <li>Access exclusive deals and promotions</li>
                </ul>
              </div>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${getAbsoluteUrl('/products')}" 
                   style="display: inline-block; background-color: #f97316; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px;">
                  Start Shopping
                </a>
              </div>
              
              <p style="margin-top: 30px; text-align: center; color: #666;">
                If you have any questions, our support team is here to help.
              </p>
            </div>
            
            <div style="background-color: #333; color: white; padding: 20px; text-align: center; margin-top: 20px;">
              <p style="margin: 0;">© ${new Date().getFullYear()} Cedar Elevators. All rights reserved.</p>
            </div>
          </body>
        </html>
      `,
    })

    if (error) {
      console.error('Error sending welcome email:', error)
      return { success: false, error: error.message }
    }

    return { success: true, data }
  } catch (error: any) {
    console.error('Error in sendWelcomeEmail:', error)
    return { success: false, error: error.message || 'Failed to send email' }
  }
}

/**
 * Send admin invite email
 */
export async function sendAdminInviteEmail(to: string, role: string, inviteLink: string, invitedByEmail?: string) {
  try {
    if (!isEmailConfigured()) {
      console.warn('Email service not configured, skipping email')
      return { success: false, error: 'Email service not configured' }
    }

    const rendered = buildAdminInviteEmail({
      to,
      role,
      inviteLink,
      invitedByEmail,
    })

    const { data, error } = await resend.emails.send({
      from: FROM_EMAIL,
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    })

    if (error) {
      console.error('Error sending admin invite email:', error)
      return { success: false, error: error.message }
    }

    return { success: true, data }
  } catch (error: any) {
    console.error('Error in sendAdminInviteEmail:', error)
    return { success: false, error: error.message || 'Failed to send email' }
  }
}

/**
 * Send quote approved email
 */
export async function sendQuoteApprovedEmail(
  to: string,
  quoteData: {
    quoteId: string
    quoteNumber: string
    customerName: string
    total: number
    validUntil: string
    adminMessage?: string
  }
) {
  try {
    if (!isEmailConfigured()) {
      console.warn('Email service not configured, skipping email')
      return { success: false, error: 'Email service not configured' }
    }

    const { data, error } = await resend.emails.send({
      from: FROM_EMAIL,
      to,
      subject: `Quote ${quoteData.quoteNumber} Approved - Cedar Elevators`,
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
          </head>
          <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="background-color: #f97316; padding: 20px; text-align: center;">
              <h1 style="color: white; margin: 0;">Cedar Elevators</h1>
            </div>
            
            <div style="padding: 20px; background-color: #f9f9f9;">
              <h2 style="color: #16a34a;">✅ Your Quote Has Been Approved!</h2>
              <p>Dear ${quoteData.customerName},</p>
              <p>Great news! Your quote request has been approved and is ready for you to review.</p>
              
              <div style="background-color: white; padding: 15px; margin: 20px 0; border-radius: 5px; border-left: 4px solid #16a34a;">
                <p style="margin: 0;"><strong>Quote Number:</strong> ${quoteData.quoteNumber}</p>
                <p style="margin: 10px 0 0 0;"><strong>Total:</strong> ₹${quoteData.total.toLocaleString()}</p>
                <p style="margin: 10px 0 0 0;"><strong>Valid Until:</strong> ${quoteData.validUntil}</p>
              </div>
              
              ${quoteData.adminMessage ? `
                <div style="background-color: #eff6ff; padding: 15px; margin: 20px 0; border-radius: 5px;">
                  <p style="margin: 0; color: #1e40af;"><strong>Message from Cedar Team:</strong></p>
                  <p style="margin: 10px 0 0 0;">${quoteData.adminMessage}</p>
                </div>
              ` : ''}
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${getAbsoluteUrl('/quotes/track')}" 
                   style="display: inline-block; background-color: #f97316; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px;">
                  View Quote & Place Order
                </a>
              </div>
              
              <p style="margin-top: 30px; text-align: center; color: #666;">
                Thank you for choosing Cedar Elevators!
              </p>
            </div>
            
            <div style="background-color: #333; color: white; padding: 20px; text-align: center; margin-top: 20px;">
              <p style="margin: 0;">© ${new Date().getFullYear()} Cedar Elevators. All rights reserved.</p>
            </div>
          </body>
        </html>
      `,
    })

    if (error) {
      console.error('Error sending quote approved email:', error)
      return { success: false, error: error.message }
    }

    return { success: true, data }
  } catch (error: any) {
    console.error('Error in sendQuoteApprovedEmail:', error)
    return { success: false, error: error.message || 'Failed to send email' }
  }
}

/**
 * Send quote rejected email
 */
export async function sendQuoteRejectedEmail(
  to: string,
  quoteData: {
    quoteNumber: string
    customerName: string
    companyName?: string | null
    reason?: string | null
    supportEmail?: string | null
    supportPhone?: string | null
  }
) {
  try {
    if (!isEmailConfigured()) {
      console.warn('Email service not configured, skipping email')
      return { success: false, error: 'Email service not configured' }
    }

    const rendered = buildQuoteRejectedEmail({
      quoteNumber: quoteData.quoteNumber,
      customerName: quoteData.customerName,
      companyName: quoteData.companyName,
      reason: quoteData.reason,
      supportEmail: quoteData.supportEmail,
      supportPhone: quoteData.supportPhone,
    })

    const { data, error } = await resend.emails.send({
      from: FROM_EMAIL,
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    })

    if (error) {
      console.error('Error sending quote rejected email:', error)
      return { success: false, error: error.message }
    }

    return { success: true, data }
  } catch (error: any) {
    console.error('Error in sendQuoteRejectedEmail:', error)
    return { success: false, error: error.message || 'Failed to send email' }
  }
}

/**
 * Send quote expired email
 */
export async function sendQuoteExpiredEmail(
  to: string,
  quoteData: {
    quoteNumber: string
    customerName: string
  }
) {
  try {
    if (!isEmailConfigured()) {
      console.warn('Email service not configured, skipping email')
      return { success: false, error: 'Email service not configured' }
    }

    const { data, error } = await resend.emails.send({
      from: FROM_EMAIL,
      to,
      subject: `Quote ${quoteData.quoteNumber} Expired - Cedar Elevators`,
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
          </head>
          <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="background-color: #f97316; padding: 20px; text-align: center;">
              <h1 style="color: white; margin: 0;">Cedar Elevators</h1>
            </div>
            
            <div style="padding: 20px; background-color: #f9f9f9;">
              <h2>Quote Expired</h2>
              <p>Dear ${quoteData.customerName},</p>
              <p>Your quote has expired and is no longer valid for conversion to an order.</p>
              
              <div style="background-color: white; padding: 15px; margin: 20px 0; border-radius: 5px;">
                <p style="margin: 0;"><strong>Quote Number:</strong> ${quoteData.quoteNumber}</p>
              </div>
              
              <p>If you're still interested, please submit a new quote request and we'll be happy to assist you.</p>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${getAbsoluteUrl('/quotes/new')}" 
                   style="display: inline-block; background-color: #f97316; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px;">
                  Request New Quote
                </a>
              </div>
            </div>
            
            <div style="background-color: #333; color: white; padding: 20px; text-align: center; margin-top: 20px;">
              <p style="margin: 0;">© ${new Date().getFullYear()} Cedar Elevators. All rights reserved.</p>
            </div>
          </body>
        </html>
      `,
    })

    if (error) {
      console.error('Error sending quote expired email:', error)
      return { success: false, error: error.message }
    }

    return { success: true, data }
  } catch (error: any) {
    console.error('Error in sendQuoteExpiredEmail:', error)
    return { success: false, error: error.message || 'Failed to send email' }
  }
}

function escapeHtml(value: string | null | undefined): string {
  if (!value) return ''
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * Send Phase 1 customer quotation request confirmation email (no unissued prices)
 */
export async function sendQuoteSubmissionConfirmationEmail(
  to: string,
  data: {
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
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  try {
    if (!resend) {
      return { success: false, error: 'Resend email service not configured' }
    }

    const rendered = buildQuoteSubmissionConfirmationEmail(data)

    const { data: result, error } = await resend.emails.send({
      from: FROM_EMAIL,
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    })

    if (error) {
      return { success: false, error: error.message }
    }
    return { success: true, messageId: result?.id }
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to send confirmation email' }
  }
}

/**
 * Send admin new quotation alert email
 */
export async function sendAdminNewQuoteAlertEmail(
  to: string,
  data: {
    quoteId: string
    quoteNumber: string
    customerName: string
    companyName?: string | null
    email: string
    phone: string
    requestType: 'general' | 'single' | 'bulk'
    itemsCount: number
    submittedDate: string
    adminQuoteUrl: string
  }
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  try {
    if (!resend) {
      return { success: false, error: 'Resend email service not configured' }
    }

    const requestLabel =
      data.requestType === 'bulk'
        ? 'Bulk Multi-Product Quote'
        : data.requestType === 'single'
          ? 'Single Product Quote'
          : 'General Enquiry'

    const { data: result, error } = await resend.emails.send({
      from: FROM_EMAIL,
      to,
      subject: `New Quotation Request - ${data.quoteNumber} (${requestLabel})`,
      html: `
        <!DOCTYPE html>
        <html>
          <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
          <body style="font-family: Arial, Helvetica, sans-serif; line-height: 1.6; color: #1f2937; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f3f4f6;">
            <div style="background-color: #111827; padding: 20px; border-radius: 8px 8px 0 0; border-bottom: 4px solid #ea580c;">
              <h1 style="color: #ffffff; margin: 0; font-size: 18px;">New Quotation Request Alert</h1>
            </div>
            <div style="background-color: #ffffff; padding: 24px; border-radius: 0 0 8px 8px; border: 1px solid #e5e7eb; border-top: none;">
              <p style="margin-top: 0;">A new quotation enquiry has been submitted on Cedar Elevators:</p>
              <table style="width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px;">
                <tr><td style="padding: 8px; border-bottom: 1px solid #f3f4f6; color: #6b7280; width: 150px;">Quote Number</td><td style="padding: 8px; border-bottom: 1px solid #f3f4f6; font-weight: 700;">${escapeHtml(data.quoteNumber)}</td></tr>
                <tr><td style="padding: 8px; border-bottom: 1px solid #f3f4f6; color: #6b7280;">Request Type</td><td style="padding: 8px; border-bottom: 1px solid #f3f4f6;">${escapeHtml(requestLabel)}</td></tr>
                <tr><td style="padding: 8px; border-bottom: 1px solid #f3f4f6; color: #6b7280;">Customer Name</td><td style="padding: 8px; border-bottom: 1px solid #f3f4f6;">${escapeHtml(data.customerName)}</td></tr>
                <tr><td style="padding: 8px; border-bottom: 1px solid #f3f4f6; color: #6b7280;">Company</td><td style="padding: 8px; border-bottom: 1px solid #f3f4f6;">${escapeHtml(data.companyName || 'Not specified')}</td></tr>
                <tr><td style="padding: 8px; border-bottom: 1px solid #f3f4f6; color: #6b7280;">Email</td><td style="padding: 8px; border-bottom: 1px solid #f3f4f6;">${escapeHtml(data.email)}</td></tr>
                <tr><td style="padding: 8px; border-bottom: 1px solid #f3f4f6; color: #6b7280;">Phone</td><td style="padding: 8px; border-bottom: 1px solid #f3f4f6;">${escapeHtml(data.phone)}</td></tr>
                <tr><td style="padding: 8px; border-bottom: 1px solid #f3f4f6; color: #6b7280;">Line Items</td><td style="padding: 8px; border-bottom: 1px solid #f3f4f6;">${data.itemsCount}</td></tr>
                <tr><td style="padding: 8px; color: #6b7280;">Submitted</td><td style="padding: 8px;">${escapeHtml(data.submittedDate)}</td></tr>
              </table>

              <div style="text-align: center; margin: 24px 0 8px 0;">
                <a href="${escapeHtml(data.adminQuoteUrl)}" style="display: inline-block; background-color: #ea580c; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 14px;">
                  Open Quotation in Admin Workspace
                </a>
              </div>
            </div>
          </body>
        </html>
      `,
    })

    if (error) {
      return { success: false, error: error.message }
    }
    return { success: true, messageId: result?.id }
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to send admin alert email' }
  }
}

/**
 * Send official Quotation Issued email to customer (after PDF generation & storage verified)
 */
export async function sendQuoteIssuedEmail(
  to: string,
  data: {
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
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  try {
    if (!resend) {
      return { success: false, error: 'Resend email service not configured' }
    }

    const rendered = buildQuoteIssuedEmail(data)

    const { data: result, error } = await resend.emails.send({
      from: FROM_EMAIL,
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    })

    if (error) {
      return { success: false, error: error.message }
    }
    return { success: true, messageId: result?.id }
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to send quotation issued email' }
  }
}

/**
 * Send 6-digit passwordless OTP verification code for guest quotation history
 */
export async function sendGuestOtpEmail(
  to: string,
  data: {
    code: string
    expiresInMinutes: number
  }
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  try {
    if (!resend) {
      return { success: false, error: 'Resend email service not configured' }
    }

    const rendered = buildGuestOtpEmail(data)

    const { data: result, error } = await resend.emails.send({
      from: FROM_EMAIL,
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    })

    if (error) {
      return { success: false, error: error.message }
    }
    return { success: true, messageId: result?.id }
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to send verification code email' }
  }
}

export async function sendInvoiceEmail(
  to: string,
  data: {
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
    pdfBuffer: Buffer
    supportEmail?: string | null
    supportPhone?: string | null
  }
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  try {
    if (!resend) {
      return { success: false, error: 'Resend email service not configured' }
    }

    const rendered = buildInvoiceEmail(data)

    const { data: result, error } = await resend.emails.send({
      from: FROM_EMAIL,
      to,
      subject: rendered.subject,
      attachments: [
        {
          filename: `${data.invoiceNumber}.pdf`,
          content: data.pdfBuffer,
        },
      ],
      html: rendered.html,
      text: rendered.text,
    })

    if (error) {
      return { success: false, error: error.message }
    }
    return { success: true, messageId: result?.id }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to send invoice email' }
  }
}

export interface AdminLoginOtpEmailOptions {
  otp: string
  adminName?: string
  expiresInMinutes: number
  from?: string
  replyTo?: string
  subject?: string
  supportContact?: string
  isTestPreview?: boolean
}

/**
 * Render the minimal, responsive Cedar Elevators branded Admin Login OTP email HTML.
 * Never includes passwords, TOTP secrets, or session tokens.
 */
export function renderAdminLoginOtpEmailHtml(options: {
  otp: string
  adminName?: string
  expiresInMinutes: number
  supportContact?: string
  isTestPreview?: boolean
}): string {
  return buildAdminLoginOtpEmail(options).html
}

/**
 * Send Step 3 Admin Login Email OTP using Brevo/Resend.
 * Never logs the OTP value.
 */
export async function sendAdminLoginOtpEmail(
  to: string,
  options: AdminLoginOtpEmailOptions
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  try {
    if (!isEmailConfigured()) {
      return { success: false, error: 'Email API key (BREVO_API_KEY / RESEND_API_KEY) is not configured on the server.' }
    }

    const from =
      options.from?.trim() ||
      process.env.ADMIN_OTP_FROM?.trim() ||
      FROM_EMAIL
    const replyTo =
      options.replyTo?.trim() ||
      process.env.ADMIN_OTP_REPLY_TO?.trim() ||
      undefined

    const rendered = buildAdminLoginOtpEmail({
      otp: options.otp,
      adminName: options.adminName,
      expiresInMinutes: options.expiresInMinutes,
      subject: options.subject,
      supportContact: options.supportContact,
      isTestPreview: options.isTestPreview,
    })

    const { data, error } = await deliverEmail({
      from,
      to,
      ...(replyTo ? { replyTo } : {}),
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    })

    if (error) {
      return { success: false, error: error.message }
    }

    return { success: true, messageId: data?.id }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to deliver OTP email' }
  }
}
