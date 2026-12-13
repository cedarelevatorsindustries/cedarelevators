import { createAdminClient } from '@/lib/supabase/server'

export const PERSISTENT_SESSION_DAYS = 30
export const PERSISTENT_INACTIVITY_DAYS = 7

export interface AdminAuthSecuritySettings {
  id: string | null
  password_auth_enabled: boolean
  totp_auth_enabled: boolean
  email_otp_enabled: boolean
  totp_required_for_all_admins: boolean
  email_otp_required_for_all_admins: boolean
  public_admin_registration_enabled: boolean
  session_timeout_minutes: number
  otp_expiry_minutes: number
  otp_resend_cooldown_seconds: number
  otp_max_attempts: number
  otp_max_resends: number
  otp_sender_name: string
  otp_sender_email: string
  otp_reply_to_email: string | null
  otp_email_subject: string
  otp_support_contact: string | null
  updated_at: string | null
}

export const DEFAULT_ADMIN_AUTH_SECURITY_SETTINGS: AdminAuthSecuritySettings = {
  id: null,
  password_auth_enabled: true,
  totp_auth_enabled: true,
  email_otp_enabled: true,
  totp_required_for_all_admins: true,
  email_otp_required_for_all_admins: true,
  public_admin_registration_enabled: false,
  session_timeout_minutes: 30,
  otp_expiry_minutes: 5,
  otp_resend_cooldown_seconds: 60,
  otp_max_attempts: 5,
  otp_max_resends: 5,
  otp_sender_name: 'Cedar Elevators Security',
  otp_sender_email: 'noreply@cedarelevators.in',
  otp_reply_to_email: null,
  otp_email_subject: 'Your Cedar Elevators Admin Verification Code',
  otp_support_contact: 'support@cedarelevators.in',
  updated_at: null,
}

export interface ResendEnvStatus {
  apiKeyConfigured: boolean
  apiKeyMasked: string | null
  envFromAddress: string | null
  envReplyToAddress: string | null
  effectiveFrom: string
  effectiveReplyTo: string | null
  isReady: boolean
  warnings: string[]
}

/**
 * Parse sender address from either "Name <email@domain>" or "email@domain"
 */
export function parseFromAddress(raw: string | undefined | null): { name?: string; email?: string } {
  if (!raw || !raw.trim()) return {}
  const trimmed = raw.trim()
  const angleMatch = trimmed.match(/^(.*)<([^>]+)>$/)
  if (angleMatch) {
    return {
      name: angleMatch[1].trim().replace(/^"|"$/g, '') || undefined,
      email: angleMatch[2].trim(),
    }
  }
  return { email: trimmed }
}

/**
 * Retrieve server-side Resend environment configuration status.
 * NEVER returns the raw RESEND_API_KEY.
 */
export function getResendOtpEnvStatus(
  settings?: Pick<
    AdminAuthSecuritySettings,
    'otp_sender_name' | 'otp_sender_email' | 'otp_reply_to_email'
  >
): ResendEnvStatus {
  const apiKey = process.env.RESEND_API_KEY?.trim() || process.env.BREVO_API_KEY?.trim() || ''
  const apiKeyConfigured = apiKey.length > 0
  const apiKeyMasked = apiKeyConfigured
    ? `${apiKey.slice(0, 3)}${'•'.repeat(12)}${apiKey.slice(-4)}`
    : null

  const envFromRaw = process.env.ADMIN_OTP_FROM?.trim() || process.env.RESEND_FROM_EMAIL?.trim() || ''
  const envReplyTo = process.env.ADMIN_OTP_REPLY_TO?.trim() || null

  const senderName = (settings?.otp_sender_name || DEFAULT_ADMIN_AUTH_SECURITY_SETTINGS.otp_sender_name).trim()
  const senderEmail = (settings?.otp_sender_email || '').trim()

  let effectiveFrom = ''
  if (senderEmail) {
    effectiveFrom = senderName ? `${senderName} <${senderEmail}>` : senderEmail
  } else if (envFromRaw) {
    effectiveFrom = envFromRaw
  } else {
    effectiveFrom = `${DEFAULT_ADMIN_AUTH_SECURITY_SETTINGS.otp_sender_name} <${DEFAULT_ADMIN_AUTH_SECURITY_SETTINGS.otp_sender_email}>`
  }

  const effectiveReplyTo = settings?.otp_reply_to_email?.trim() || envReplyTo || null

  const warnings: string[] = []
  if (!apiKeyConfigured) {
    warnings.push('BREVO_API_KEY or RESEND_API_KEY is not configured in server environment variables.')
  }
  if (!envFromRaw && !senderEmail) {
    warnings.push('ADMIN_OTP_FROM or Sender Email is not configured.')
  }
  if (effectiveFrom.includes('onboarding@resend.dev')) {
    warnings.push('Using Resend sandbox sender (onboarding@resend.dev). Configure a verified domain in Resend for production.')
  }

  return {
    apiKeyConfigured,
    apiKeyMasked,
    envFromAddress: envFromRaw || null,
    envReplyToAddress: envReplyTo,
    effectiveFrom,
    effectiveReplyTo,
    isReady: apiKeyConfigured && effectiveFrom.includes('@'),
    warnings,
  }
}

const SETTINGS_CACHE_TTL_MS = 60_000
let cachedSecuritySettings: { value: AdminAuthSecuritySettings; expiresAt: number } | null = null

export function invalidateAdminAuthSecuritySettingsCache(): void {
  cachedSecuritySettings = null
}

/**
 * Fetch singleton admin authentication security settings (server-only).
 * Falls back safely to hardened defaults if the table is not yet migrated.
 */
export async function getAdminAuthSecuritySettings(): Promise<AdminAuthSecuritySettings> {
  if (cachedSecuritySettings && cachedSecuritySettings.expiresAt > Date.now()) {
    return cachedSecuritySettings.value
  }
  try {
    const supabaseAdmin = createAdminClient()
    const { data, error } = await supabaseAdmin
      .from('admin_auth_security_settings')
      .select('*')
      .eq('singleton_guard', true)
      .maybeSingle()

    if (error || !data) {
      return { ...DEFAULT_ADMIN_AUTH_SECURITY_SETTINGS }
    }

    const resolved: AdminAuthSecuritySettings = {
      id: data.id,
      // Mandatory three-layer policies are always enforced
      password_auth_enabled: true,
      totp_auth_enabled: true,
      email_otp_enabled: true,
      totp_required_for_all_admins: true,
      email_otp_required_for_all_admins: true,
      public_admin_registration_enabled: false,
      session_timeout_minutes: clampInt(data.session_timeout_minutes, 5, 480, 30),
      otp_expiry_minutes: clampInt(data.otp_expiry_minutes, 1, 15, 5),
      otp_resend_cooldown_seconds: clampInt(data.otp_resend_cooldown_seconds, 30, 300, 60),
      otp_max_attempts: clampInt(data.otp_max_attempts, 3, 10, 5),
      otp_max_resends: clampInt(data.otp_max_resends, 1, 10, 5),
      otp_sender_name: data.otp_sender_name || DEFAULT_ADMIN_AUTH_SECURITY_SETTINGS.otp_sender_name,
      otp_sender_email: data.otp_sender_email || DEFAULT_ADMIN_AUTH_SECURITY_SETTINGS.otp_sender_email,
      otp_reply_to_email: data.otp_reply_to_email || null,
      otp_email_subject: data.otp_email_subject || DEFAULT_ADMIN_AUTH_SECURITY_SETTINGS.otp_email_subject,
      otp_support_contact: data.otp_support_contact || null,
      updated_at: data.updated_at || null,
    }
    cachedSecuritySettings = {
      value: resolved,
      expiresAt: Date.now() + SETTINGS_CACHE_TTL_MS,
    }
    return resolved
  } catch {
    return { ...DEFAULT_ADMIN_AUTH_SECURITY_SETTINGS }
  }
}

export interface UpdateSecuritySettingsInput {
  session_timeout_minutes?: number
  otp_expiry_minutes?: number
  otp_resend_cooldown_seconds?: number
  otp_max_attempts?: number
  otp_max_resends?: number
  otp_sender_name?: string
  otp_sender_email?: string
  otp_reply_to_email?: string | null
  otp_email_subject?: string
  otp_support_contact?: string | null
}

export function validateSecuritySettingsInput(
  input: UpdateSecuritySettingsInput
): { valid: true; sanitized: UpdateSecuritySettingsInput } | { valid: false; error: string } {
  const sanitized: UpdateSecuritySettingsInput = {}
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

  if (input.session_timeout_minutes !== undefined) {
    const val = Number(input.session_timeout_minutes)
    if (!Number.isInteger(val) || val < 5 || val > 480) {
      return { valid: false, error: 'Session timeout must be between 5 and 480 minutes.' }
    }
    sanitized.session_timeout_minutes = val
  }

  if (input.otp_expiry_minutes !== undefined) {
    const val = Number(input.otp_expiry_minutes)
    if (!Number.isInteger(val) || val < 1 || val > 15) {
      return { valid: false, error: 'OTP expiration must be between 1 and 15 minutes.' }
    }
    sanitized.otp_expiry_minutes = val
  }

  if (input.otp_resend_cooldown_seconds !== undefined) {
    const val = Number(input.otp_resend_cooldown_seconds)
    if (!Number.isInteger(val) || val < 30 || val > 300) {
      return { valid: false, error: 'OTP resend cooldown must be between 30 and 300 seconds.' }
    }
    sanitized.otp_resend_cooldown_seconds = val
  }

  if (input.otp_max_attempts !== undefined) {
    const val = Number(input.otp_max_attempts)
    if (!Number.isInteger(val) || val < 3 || val > 10) {
      return { valid: false, error: 'Maximum OTP attempts must be between 3 and 10.' }
    }
    sanitized.otp_max_attempts = val
  }

  if (input.otp_max_resends !== undefined) {
    const val = Number(input.otp_max_resends)
    if (!Number.isInteger(val) || val < 1 || val > 10) {
      return { valid: false, error: 'Maximum OTP resends must be between 1 and 10.' }
    }
    sanitized.otp_max_resends = val
  }

  if (input.otp_sender_name !== undefined) {
    const name = input.otp_sender_name.trim()
    if (name.length < 2 || name.length > 100) {
      return { valid: false, error: 'Sender name must be between 2 and 100 characters.' }
    }
    sanitized.otp_sender_name = name
  }

  if (input.otp_sender_email !== undefined) {
    const email = input.otp_sender_email.trim().toLowerCase()
    if (!emailRegex.test(email)) {
      return { valid: false, error: 'Please enter a valid Sender Email address.' }
    }
    sanitized.otp_sender_email = email
  }

  if (input.otp_reply_to_email !== undefined) {
    const replyTo = (input.otp_reply_to_email || '').trim().toLowerCase()
    if (replyTo && !emailRegex.test(replyTo)) {
      return { valid: false, error: 'Please enter a valid Reply-To Email address.' }
    }
    sanitized.otp_reply_to_email = replyTo || null
  }

  if (input.otp_email_subject !== undefined) {
    const subject = input.otp_email_subject.trim()
    if (subject.length < 5 || subject.length > 160) {
      return { valid: false, error: 'Email subject must be between 5 and 160 characters.' }
    }
    sanitized.otp_email_subject = subject
  }

  if (input.otp_support_contact !== undefined) {
    const contact = (input.otp_support_contact || '').trim()
    if (contact.length > 160) {
      return { valid: false, error: 'Support contact must be 160 characters or fewer.' }
    }
    sanitized.otp_support_contact = contact || null
  }

  return { valid: true, sanitized }
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value)
  if (!Number.isFinite(num)) return fallback
  return Math.min(max, Math.max(min, Math.round(num)))
}
