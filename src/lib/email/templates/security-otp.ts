import {
  CedarEmailLayout,
  EmailEyebrow,
  EmailHeading,
  EmailHeroBanner,
  EmailOTPCard,
  EmailParagraph,
  EmailSecurityNotice,
  EmailStatusBanner,
} from '../components'
import {
  EMAIL_BANNER_ASSETS,
  escapeHtml,
  getEmailAssetUrl,
  normalizePlainText,
} from '../tokens'

export interface RenderedEmailTemplate {
  subject: string
  preheader: string
  html: string
  text: string
}

export type SecurityOtpVariant =
  | {
      kind: 'admin_login_otp'
      otp: string
      adminName?: string
      expiresInMinutes: number
      subject?: string
      supportContact?: string
      isTestPreview?: false
    }
  | {
      kind: 'admin_test_otp'
      otp: string
      adminName?: string
      expiresInMinutes: number
      subject?: string
      supportContact?: string
      isTestPreview: true
    }
  | {
      kind: 'guest_tracking_otp'
      code: string
      expiresInMinutes: number
      supportContact?: string
    }

/**
 * Template 01 — Security & OTP
 * Supports: Admin Login Verification OTP, Admin Test OTP Preview, Guest Quote Tracking OTP.
 */
export function renderSecurityOtpTemplate(
  variant: SecurityOtpVariant
): RenderedEmailTemplate {
  const banner = EMAIL_BANNER_ASSETS.securityOtp
  const heroBannerHtml = EmailHeroBanner({
    src: getEmailAssetUrl(banner.path),
    alt: banner.alt,
    fallbackBg: banner.fallbackBg,
    heightPx: banner.heightPx,
  })

  if (variant.kind === 'guest_tracking_otp') {
    const minutes = Math.max(1, Math.round(variant.expiresInMinutes))
    const subject = 'Your quotation tracking verification code'
    const preheader =
      'Use this 6-digit code to verify your email and view your Cedar Elevators quotations.'

    const bodyHtml = [
      EmailEyebrow('Account Security'),
      EmailHeading('Verify your email to access your quotations'),
      EmailParagraph(
        'Enter the one-time verification code below on the Cedar Elevators quotation tracking page to view your quotation history:',
        { muted: true }
      ),
      EmailOTPCard({
        code: variant.code,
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
      heroBannerHtml,
      bodyHtml,
      supportEmail: variant.supportContact || null,
      footerNote: 'Automated verification email for Cedar Elevators quotation tracking.',
      maxWidthPx: 600,
    })

    const text = normalizePlainText([
      'CEDAR ELEVATORS — Verify your email to access your quotations',
      '',
      `Verification Code: ${variant.code}`,
      `Expires in: ${minutes} minute${minutes === 1 ? '' : 's'} (single-use only)`,
      '',
      'Never share this code with anyone. Cedar Elevators staff will never ask you for your verification code.',
      'If you did not request this code, you can safely ignore this email.',
    ])

    return { subject, preheader, html, text }
  }

  const isTest = variant.kind === 'admin_test_otp' || Boolean(variant.isTestPreview)
  const greetingName = variant.adminName?.trim() || 'Administrator'
  const minutes = Math.max(1, Math.round(variant.expiresInMinutes))

  const subject = isTest
    ? '[TEST] Cedar Admin OTP delivery'
    : variant.subject?.trim() || 'Your Cedar Admin verification code'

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
    EmailEyebrow(isTest ? 'Account Security • Delivery Test' : 'Account Security'),
    EmailHeading(heading),
    EmailParagraph(`Hello ${escapeHtml(greetingName)},`),
    EmailParagraph(
      isTest
        ? 'Your email delivery settings are working. Below is the sample verification code format used during Cedar Admin sign-in:'
        : 'Use the verification code below to securely access Cedar Admin:',
      { muted: true }
    ),
    EmailOTPCard({
      code: variant.otp,
      expiresInMinutes: minutes,
      label: isTest ? 'Sample Verification Code' : 'Verification Code',
    }),
    !isTest
      ? EmailSecurityNotice(
          'Never share this code with anyone. Cedar Elevators staff will never ask for your verification code.'
        )
      : '',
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
    heroBannerHtml,
    bodyHtml,
    supportEmail: variant.supportContact || null,
    footerNote: 'Automated Admin Security Notification',
    maxWidthPx: 600,
  })

  const text = normalizePlainText([
    isTest ? '[TEST EMAIL] Cedar Admin OTP delivery' : 'CEDAR ELEVATORS — Admin Verification Code',
    '',
    `Hello ${greetingName},`,
    isTest
      ? 'This test preview was initiated from Admin Security Settings. No actual login attempt occurred.'
      : 'Use the verification code below to securely access Cedar Admin:',
    '',
    `Verification Code: ${variant.otp}`,
    `Expires in: ${minutes} minute${minutes === 1 ? '' : 's'} (single-use only)`,
    '',
    !isTest && 'Never share this code with anyone.',
    !isTest && 'If you did not initiate this login, change your password and notify a Super Administrator.',
    variant.supportContact && `Support: ${variant.supportContact}`,
  ])

  return { subject, preheader, html, text }
}
