import crypto from 'crypto'
import { cookies, headers } from 'next/headers'
import { after } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { checkRateLimit } from '@/lib/services/rate-limit'
import { sendAdminLoginOtpEmail } from '@/lib/services/email'
import { logSecurityEvent } from '@/lib/admin/activity-log'
import {
  getAdminAuthSecuritySettings,
  getResendOtpEnvStatus,
  PERSISTENT_SESSION_DAYS,
  PERSISTENT_INACTIVITY_DAYS,
} from '@/lib/auth/admin-security-settings'

export const ADMIN_EMAIL_OTP_COOKIE_NAME = 'cedar_admin_mfa_tx'
export const ADMIN_REMEMBER_COOKIE_NAME = 'cedar_admin_remember'
export const ADMIN_ACTIVITY_COOKIE_NAME = 'cedar_admin_mfa_active'

export const PERSISTENT_SESSION_MAX_AGE_SECONDS = PERSISTENT_SESSION_DAYS * 24 * 60 * 60
export const PERSISTENT_INACTIVITY_MAX_AGE_SECONDS = PERSISTENT_INACTIVITY_DAYS * 24 * 60 * 60

/**
 * Persist the administrator's Remember Me choice in an HttpOnly cookie during Step 1.
 * - Enabled: 30-day persistent cookie
 * - Disabled: browser session cookie (no maxAge)
 */
export async function setRememberMePreferenceCookie(rememberMe: boolean): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.set(ADMIN_REMEMBER_COOKIE_NAME, rememberMe ? '1' : '0', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    ...(rememberMe ? { maxAge: PERSISTENT_SESSION_MAX_AGE_SECONDS } : {}),
  })
}

export async function isRememberMePreferenceEnabled(): Promise<boolean> {
  try {
    const cookieStore = await cookies()
    return cookieStore.get(ADMIN_REMEMBER_COOKIE_NAME)?.value === '1'
  } catch {
    return false
  }
}

/**
 * Mask an email address for safe UI display (e.g., "m*****@cedarelevators.in").
 */
export function maskEmailAddress(email: string): string {
  const clean = (email || '').trim()
  const atIndex = clean.indexOf('@')
  if (atIndex <= 0) return 'your registered email'

  const local = clean.slice(0, atIndex)
  const domain = clean.slice(atIndex + 1)

  if (local.length <= 1) {
    return `${local}***@${domain}`
  }
  if (local.length <= 3) {
    return `${local[0]}***@${domain}`
  }
  return `${local[0]}${'*'.repeat(Math.min(5, local.length - 1))}@${domain}`
}

/**
 * Extract the stable Supabase session_id claim from an access token JWT payload.
 * Supabase GoTrue preserves `session_id` across access token refreshes for the same session.
 * Never logs the token.
 */
export function extractSupabaseSessionId(accessToken?: string | null): string | null {
  if (!accessToken || typeof accessToken !== 'string') return null
  try {
    const parts = accessToken.split('.')
    if (parts.length !== 3) return null
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'))
    return typeof payload?.session_id === 'string' && payload.session_id.length > 0
      ? payload.session_id
      : null
  } catch {
    return null
  }
}

/**
 * Extract client IP and User-Agent from Next.js request headers safely.
 */
export async function getRequestClientMeta(): Promise<{ ipAddress: string; userAgent: string }> {
  try {
    const hdrs = await headers()
    const forwardedFor = hdrs.get('x-forwarded-for')
    const realIp = hdrs.get('x-real-ip')
    const ipAddress = forwardedFor
      ? forwardedFor.split(',')[0].trim()
      : realIp?.trim() || 'unknown'
    const userAgent = hdrs.get('user-agent') || 'unknown'
    return { ipAddress, userAgent }
  } catch {
    return { ipAddress: 'unknown', userAgent: 'unknown' }
  }
}

/**
 * Cryptographically secure 6-digit numeric OTP.
 */
export function generateSixDigitOtp(): string {
  return crypto.randomInt(100000, 1000000).toString()
}

/**
 * Derive a one-way SHA-256 hash of the OTP bound to salt and userId.
 */
export function hashOtpCode(otp: string, salt: string, userId: string): string {
  return crypto
    .createHash('sha256')
    .update(`cedar-admin-otp:${userId}:${salt}:${otp}`)
    .digest('hex')
}

/**
 * Constant-time OTP verification.
 */
export function verifyOtpCodeHash(
  otp: string,
  salt: string,
  userId: string,
  expectedHash: string
): boolean {
  const actual = Buffer.from(hashOtpCode(otp, salt, userId), 'hex')
  const expected = Buffer.from(expectedHash, 'hex')
  if (actual.length !== expected.length) return false
  return crypto.timingSafeEqual(actual, expected)
}

/**
 * One-way SHA-256 hash for opaque server-side session verification tokens.
 */
export function hashSessionVerificationToken(token: string): string {
  return crypto.createHash('sha256').update(`cedar-admin-tx:${token}`).digest('hex')
}

export interface SendEmailOtpResult {
  success: boolean
  maskedEmail?: string
  expiresInSeconds?: number
  resendCooldownSeconds?: number
  retryAfterSeconds?: number
  error?: string
}

/**
 * Create a new single-use hashed Email OTP transaction and deliver via Resend.
 * Enforces rate limits, resend cooldown, max resends, and invalidates prior unconsumed OTPs.
 */
export async function createAndSendAdminEmailOtp(params: {
  userId: string
  email: string
  displayName?: string | null
  supabaseSessionId: string | null
  isResend?: boolean
}): Promise<SendEmailOtpResult> {
  const { userId, email, displayName, supabaseSessionId, isResend = false } = params
  const { ipAddress, userAgent } = await getRequestClientMeta()
  const supabaseAdmin = createAdminClient()

  const [settings, adminRate, ipRate, { data: latestTx }] = await Promise.all([
    getAdminAuthSecuritySettings(),
    checkRateLimit(`admin-otp-send:user:${userId}`, 10, 900),
    checkRateLimit(`admin-otp-send:ip:${ipAddress}`, 20, 900),
    supabaseAdmin
      .from('admin_email_otp_transactions')
      .select('id, last_sent_at, resend_count, otp_expires_at, verified_at, revoked_at')
      .eq('user_id', userId)
      .is('verified_at', null)
      .is('revoked_at', null)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ])

  const resendStatus = getResendOtpEnvStatus(settings)

  if (!resendStatus.isReady) {
    await logSecurityEvent({
      admin_id: userId,
      admin_email: email,
      action: 'email_otp_delivery_failed',
      details: {
        reason: 'resend_not_configured',
        is_resend: isResend,
      },
      ip_address: ipAddress,
      user_agent: userAgent,
    })
    return {
      success: false,
      error:
        'Email verification service is not configured. Please contact a Super Admin to verify Resend configuration.',
    }
  }

  if (!adminRate.allowed || !ipRate.allowed) {
    const retryAfterSeconds = Math.max(adminRate.retryAfterSeconds, ipRate.retryAfterSeconds)
    await logSecurityEvent({
      admin_id: userId,
      admin_email: email,
      action: 'email_otp_rate_limited',
      details: { is_resend: isResend, retry_after_seconds: retryAfterSeconds },
      ip_address: ipAddress,
      user_agent: userAgent,
    })
    return {
      success: false,
      retryAfterSeconds,
      error: `Too many verification code requests. Please wait ${retryAfterSeconds} seconds before trying again.`,
    }
  }

  const now = Date.now()
  let nextResendCount = 0

  if (latestTx) {
    const elapsedSeconds = Math.floor((now - new Date(latestTx.last_sent_at).getTime()) / 1000)
    const cooldown = settings.otp_resend_cooldown_seconds

    // If not explicitly resending and an unexpired OTP was just sent within cooldown,
    // reuse the active OTP window without spamming the inbox.
    const stillValid = new Date(latestTx.otp_expires_at).getTime() > now + 15_000
    if (!isResend && stillValid && elapsedSeconds < cooldown) {
      return {
        success: true,
        maskedEmail: maskEmailAddress(email),
        expiresInSeconds: Math.max(
          1,
          Math.floor((new Date(latestTx.otp_expires_at).getTime() - now) / 1000)
        ),
        resendCooldownSeconds: Math.max(0, cooldown - elapsedSeconds),
      }
    }

    if (elapsedSeconds < cooldown) {
      const waitSeconds = Math.max(1, cooldown - elapsedSeconds)
      return {
        success: false,
        retryAfterSeconds: waitSeconds,
        error: `Please wait ${waitSeconds} seconds before requesting a new verification code.`,
      }
    }

    if (isResend && (latestTx.resend_count || 0) >= settings.otp_max_resends) {
      await logSecurityEvent({
        admin_id: userId,
        admin_email: email,
        action: 'email_otp_max_resends_reached',
        details: { max_resends: settings.otp_max_resends },
        ip_address: ipAddress,
        user_agent: userAgent,
      })
      return {
        success: false,
        error: 'Maximum resend limit reached for this sign-in session. Please sign in again.',
      }
    }

    nextResendCount = isResend ? (latestTx.resend_count || 0) + 1 : 0
  }

  // Generate CSPRNG 6-digit OTP and store ONLY its salted SHA-256 hash
  const txId = crypto.randomUUID()
  const otp = generateSixDigitOtp()
  const otpSalt = crypto.randomBytes(16).toString('hex')
  const otpHash = hashOtpCode(otp, otpSalt, userId)
  const expiresAt = new Date(now + settings.otp_expiry_minutes * 60 * 1000)

  const [{ data: insertedTx, error: insertError }] = await Promise.all([
    supabaseAdmin
      .from('admin_email_otp_transactions')
      .insert({
        id: txId,
        user_id: userId,
        supabase_session_id: supabaseSessionId,
        purpose: 'admin_login',
        otp_hash: otpHash,
        otp_salt: otpSalt,
        otp_expires_at: expiresAt.toISOString(),
        attempts: 0,
        max_attempts: settings.otp_max_attempts,
        resend_count: nextResendCount,
        last_sent_at: new Date(now).toISOString(),
        ip_address: ipAddress,
        user_agent: userAgent,
      })
      .select('id')
      .single(),
    latestTx
      ? supabaseAdmin
          .from('admin_email_otp_transactions')
          .update({ revoked_at: new Date(now).toISOString() })
          .eq('user_id', userId)
          .neq('id', txId)
          .is('verified_at', null)
          .is('revoked_at', null)
      : Promise.resolve({ error: null }),
  ])

  if (insertError || !insertedTx) {
    console.error('[admin-email-otp] Failed to persist OTP transaction:', insertError?.message)
    return {
      success: false,
      error: 'Unable to initiate email verification. Please try again.',
    }
  }

  // Send via Resend (never log the OTP!)
  const emailResult = await sendAdminLoginOtpEmail(email, {
    otp,
    adminName: displayName || undefined,
    expiresInMinutes: settings.otp_expiry_minutes,
    from: resendStatus.effectiveFrom,
    replyTo: resendStatus.effectiveReplyTo || undefined,
    subject: settings.otp_email_subject,
    supportContact: settings.otp_support_contact || undefined,
  })

  if (!emailResult.success) {
    // Revoke the transaction since delivery failed
    await supabaseAdmin
      .from('admin_email_otp_transactions')
      .update({ revoked_at: new Date().toISOString() })
      .eq('id', insertedTx.id)

    await logSecurityEvent({
      admin_id: userId,
      admin_email: email,
      action: 'email_otp_delivery_failed',
      details: {
        transaction_id: insertedTx.id,
        is_resend: isResend,
        provider_error: emailResult.error || 'Unknown delivery error',
      },
      ip_address: ipAddress,
      user_agent: userAgent,
    })

    return {
      success: false,
      error: 'Failed to deliver verification email. Please try again or contact a Super Admin.',
    }
  }

  const scheduleAudit = () =>
    logSecurityEvent({
      admin_id: userId,
      admin_email: email,
      action: isResend ? 'email_otp_resent' : 'email_otp_sent',
      details: {
        transaction_id: insertedTx.id,
        resend_count: nextResendCount,
        expires_in_minutes: settings.otp_expiry_minutes,
      },
      ip_address: ipAddress,
      user_agent: userAgent,
    })

  try {
    after(scheduleAudit)
  } catch {
    void scheduleAudit().catch(() => {})
  }

  return {
    success: true,
    maskedEmail: maskEmailAddress(email),
    expiresInSeconds: settings.otp_expiry_minutes * 60,
    resendCooldownSeconds: settings.otp_resend_cooldown_seconds,
  }
}

export interface VerifyEmailOtpResult {
  success: boolean
  error?: string
  remainingAttempts?: number
}

/**
 * Verify a 6-digit Email OTP on the server, consume it atomically,
 * bind a server-verifiable session token to the Supabase session, and set HttpOnly cookie.
 */
export async function verifyAdminEmailOtpTransaction(params: {
  userId: string
  email: string
  code: string
  supabaseSessionId: string | null
}): Promise<VerifyEmailOtpResult> {
  const { userId, email, supabaseSessionId } = params
  const cleanCode = (params.code || '').replace(/\s+/g, '')
  const { ipAddress, userAgent } = await getRequestClientMeta()

  if (!/^\d{6}$/.test(cleanCode)) {
    return {
      success: false,
      error: 'Please enter a valid 6-digit verification code.',
    }
  }

  // Rate-limit verification attempts per admin and per IP
  const [adminRate, ipRate] = await Promise.all([
    checkRateLimit(`admin-otp-verify:user:${userId}`, 15, 600),
    checkRateLimit(`admin-otp-verify:ip:${ipAddress}`, 30, 600),
  ])

  if (!adminRate.allowed || !ipRate.allowed) {
    return {
      success: false,
      error: 'Too many verification attempts. Please wait a few minutes and try again.',
    }
  }

  const supabaseAdmin = createAdminClient()
  const settings = await getAdminAuthSecuritySettings()

  const { data: tx, error: fetchError } = await supabaseAdmin
    .from('admin_email_otp_transactions')
    .select('*')
    .eq('user_id', userId)
    .is('consumed_at', null)
    .is('revoked_at', null)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (fetchError || !tx) {
    await logSecurityEvent({
      admin_id: userId,
      admin_email: email,
      action: 'email_otp_verification_failed',
      details: { reason: 'no_active_transaction' },
      ip_address: ipAddress,
      user_agent: userAgent,
    })
    return {
      success: false,
      error: 'Verification code is invalid or has expired. Please request a new code.',
    }
  }

  // Verify session binding if both have a session_id
  if (supabaseSessionId && tx.supabase_session_id && tx.supabase_session_id !== supabaseSessionId) {
    await logSecurityEvent({
      admin_id: userId,
      admin_email: email,
      action: 'email_otp_verification_failed',
      details: { transaction_id: tx.id, reason: 'session_mismatch' },
      ip_address: ipAddress,
      user_agent: userAgent,
    })
    return {
      success: false,
      error: 'Your sign-in session changed. Please request a new verification code.',
    }
  }

  const now = new Date()

  // Check expiration
  if (new Date(tx.otp_expires_at).getTime() <= now.getTime()) {
    await supabaseAdmin
      .from('admin_email_otp_transactions')
      .update({ revoked_at: now.toISOString() })
      .eq('id', tx.id)

    await logSecurityEvent({
      admin_id: userId,
      admin_email: email,
      action: 'email_otp_verification_failed',
      details: { transaction_id: tx.id, reason: 'expired' },
      ip_address: ipAddress,
      user_agent: userAgent,
    })
    return {
      success: false,
      error: 'Verification code has expired. Please request a new code.',
    }
  }

  // Check max attempts
  if ((tx.attempts || 0) >= (tx.max_attempts || settings.otp_max_attempts)) {
    await supabaseAdmin
      .from('admin_email_otp_transactions')
      .update({ revoked_at: now.toISOString() })
      .eq('id', tx.id)

    await logSecurityEvent({
      admin_id: userId,
      admin_email: email,
      action: 'email_otp_verification_failed',
      details: { transaction_id: tx.id, reason: 'max_attempts_exceeded' },
      ip_address: ipAddress,
      user_agent: userAgent,
    })
    return {
      success: false,
      error: 'Maximum verification attempts exceeded. Please request a new code.',
    }
  }

  // Constant-time hash comparison
  const isValid = verifyOtpCodeHash(cleanCode, tx.otp_salt, userId, tx.otp_hash)

  if (!isValid) {
    const nextAttempts = (tx.attempts || 0) + 1
    const maxAttempts = tx.max_attempts || settings.otp_max_attempts
    const exhausted = nextAttempts >= maxAttempts

    await supabaseAdmin
      .from('admin_email_otp_transactions')
      .update({
        attempts: nextAttempts,
        ...(exhausted ? { revoked_at: now.toISOString() } : {}),
      })
      .eq('id', tx.id)

    await logSecurityEvent({
      admin_id: userId,
      admin_email: email,
      action: 'email_otp_verification_failed',
      details: {
        transaction_id: tx.id,
        reason: exhausted ? 'invalid_code_exhausted' : 'invalid_code',
        attempts: nextAttempts,
        max_attempts: maxAttempts,
      },
      ip_address: ipAddress,
      user_agent: userAgent,
    })

    return {
      success: false,
      remainingAttempts: Math.max(0, maxAttempts - nextAttempts),
      error: exhausted
        ? 'Maximum verification attempts exceeded. Please request a new code.'
        : 'Invalid verification code. Please check your email and try again.',
    }
  }

  // OTP is valid! Atomically consume it and issue a server-verifiable session-bound token
  const cookieStore = await cookies()
  const rememberMe = cookieStore.get(ADMIN_REMEMBER_COOKIE_NAME)?.value === '1'
  const rawSessionToken = crypto.randomBytes(32).toString('hex')
  const sessionTokenHash = hashSessionVerificationToken(rawSessionToken)
  const sessionMaxAgeSeconds = rememberMe
    ? PERSISTENT_SESSION_MAX_AGE_SECONDS
    : settings.session_timeout_minutes * 60
  const sessionExpiresAt = new Date(now.getTime() + sessionMaxAgeSeconds * 1000)

  const { data: consumedRow, error: consumeError } = await supabaseAdmin
    .from('admin_email_otp_transactions')
    .update({
      consumed_at: now.toISOString(),
      verified_at: now.toISOString(),
      session_token_hash: sessionTokenHash,
      session_expires_at: sessionExpiresAt.toISOString(),
      supabase_session_id: supabaseSessionId || tx.supabase_session_id,
    })
    .eq('id', tx.id)
    .is('consumed_at', null)
    .is('revoked_at', null)
    .select('id')
    .maybeSingle()

  if (consumeError || !consumedRow) {
    return {
      success: false,
      error: 'Verification code has already been used. Please request a new code.',
    }
  }

  // Set secure HttpOnly cookie:
  // - Remember Me ON: 30-day persistent cookie + 7-day sliding inactivity cookie
  // - Remember Me OFF: browser session cookie (no maxAge)
  cookieStore.set(ADMIN_EMAIL_OTP_COOKIE_NAME, rawSessionToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    ...(rememberMe ? { maxAge: PERSISTENT_SESSION_MAX_AGE_SECONDS } : {}),
  })

  if (rememberMe) {
    cookieStore.set(ADMIN_ACTIVITY_COOKIE_NAME, String(now.getTime()), {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: PERSISTENT_INACTIVITY_MAX_AGE_SECONDS,
    })
  } else {
    cookieStore.set(ADMIN_ACTIVITY_COOKIE_NAME, '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    })
  }

  // Update non-sensitive timestamp on admin_profiles
  await supabaseAdmin
    .from('admin_profiles')
    .update({
      last_email_otp_verified_at: now.toISOString(),
    })
    .eq('user_id', userId)

  await logSecurityEvent({
    admin_id: userId,
    admin_email: email,
    action: 'email_otp_verified',
    details: {
      transaction_id: tx.id,
      remember_me: rememberMe,
      session_max_age_seconds: sessionMaxAgeSeconds,
    },
    ip_address: ipAddress,
    user_agent: userAgent,
  })

  return { success: true }
}

/**
 * Server-side check that the current request carries a valid, unexpired,
 * non-revoked Step 3 Email OTP verification bound to the authenticated Supabase user & session.
 */
export async function verifyActiveEmailOtpSession(
  userId: string,
  supabaseSessionId: string | null
): Promise<{ verified: boolean; transactionId?: string; reason?: string }> {
  try {
    const cookieStore = await cookies()
    const rawToken = cookieStore.get(ADMIN_EMAIL_OTP_COOKIE_NAME)?.value

    if (!rawToken || rawToken.length < 32) {
      return { verified: false, reason: 'missing_cookie' }
    }

    const tokenHash = hashSessionVerificationToken(rawToken)
    const supabaseAdmin = createAdminClient()

    const { data: tx, error } = await supabaseAdmin
      .from('admin_email_otp_transactions')
      .select('id, user_id, supabase_session_id, verified_at, consumed_at, revoked_at, session_expires_at')
      .eq('session_token_hash', tokenHash)
      .maybeSingle()

    if (error || !tx) {
      return { verified: false, reason: 'not_found' }
    }

    if (tx.user_id !== userId) {
      return { verified: false, reason: 'user_mismatch' }
    }

    if (supabaseSessionId && tx.supabase_session_id && tx.supabase_session_id !== supabaseSessionId) {
      return { verified: false, reason: 'session_mismatch' }
    }

    if (!tx.verified_at || !tx.consumed_at || tx.revoked_at) {
      return { verified: false, reason: 'invalid_state' }
    }

    if (!tx.session_expires_at || new Date(tx.session_expires_at).getTime() <= Date.now()) {
      return { verified: false, reason: 'expired' }
    }

    // Enforce 7-day sliding inactivity timeout for persistent (Remember Me) sessions
    const isPersistent = cookieStore.get(ADMIN_REMEMBER_COOKIE_NAME)?.value === '1'
    if (isPersistent) {
      const lastActiveRaw = cookieStore.get(ADMIN_ACTIVITY_COOKIE_NAME)?.value
      if (!lastActiveRaw) {
        return { verified: false, reason: 'inactivity_expired' }
      }
      const lastActiveMs = Number(lastActiveRaw)
      const nowMs = Date.now()
      if (!Number.isFinite(lastActiveMs) || nowMs - lastActiveMs > PERSISTENT_INACTIVITY_MAX_AGE_SECONDS * 1000) {
        return { verified: false, reason: 'inactivity_expired' }
      }
      // Slide the inactivity cookie forward at most once per hour (ignored safely in Server Components)
      if (nowMs - lastActiveMs > 60 * 60 * 1000) {
        try {
          cookieStore.set(ADMIN_ACTIVITY_COOKIE_NAME, String(nowMs), {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            path: '/',
            maxAge: PERSISTENT_INACTIVITY_MAX_AGE_SECONDS,
          })
        } catch {
          // Server Components cannot mutate cookies; next Server Action / API call will refresh it.
        }
      }
    }

    return { verified: true, transactionId: tx.id }
  } catch (err) {
    console.error('[verifyActiveEmailOtpSession] Verification error:', err)
    return { verified: false, reason: 'internal_error' }
  }
}

/**
 * Keep the active verified Email OTP cookie transaction synced with the current
 * Supabase session_id after an AAL1 -> AAL2 elevation.
 */
export async function syncEmailOtpSessionBinding(
  userId: string,
  newSupabaseSessionId: string | null
): Promise<void> {
  if (!newSupabaseSessionId) return
  try {
    const cookieStore = await cookies()
    const rawToken = cookieStore.get(ADMIN_EMAIL_OTP_COOKIE_NAME)?.value
    if (!rawToken || rawToken.length < 32) return

    const tokenHash = hashSessionVerificationToken(rawToken)
    const supabaseAdmin = createAdminClient()
    await supabaseAdmin
      .from('admin_email_otp_transactions')
      .update({ supabase_session_id: newSupabaseSessionId })
      .eq('session_token_hash', tokenHash)
      .eq('user_id', userId)
      .is('revoked_at', null)
  } catch (err) {
    console.warn('[syncEmailOtpSessionBinding] Sync warning:', err)
  }
}

/**
 * Revoke the current Email OTP transaction and clear the HttpOnly cookie.
 */
export async function revokeCurrentEmailOtpSession(userId?: string): Promise<void> {
  try {
    const cookieStore = await cookies()
    const rawToken = cookieStore.get(ADMIN_EMAIL_OTP_COOKIE_NAME)?.value

    if (rawToken) {
      const tokenHash = hashSessionVerificationToken(rawToken)
      const supabaseAdmin = createAdminClient()
      await supabaseAdmin
        .from('admin_email_otp_transactions')
        .update({ revoked_at: new Date().toISOString() })
        .eq('session_token_hash', tokenHash)
        .is('revoked_at', null)
    }

    if (userId) {
      const supabaseAdmin = createAdminClient()
      await supabaseAdmin
        .from('admin_email_otp_transactions')
        .update({ revoked_at: new Date().toISOString() })
        .eq('user_id', userId)
        .is('verified_at', null)
        .is('revoked_at', null)
    }

    const clearOptions = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax' as const,
      path: '/',
      maxAge: 0,
    }
    cookieStore.set(ADMIN_EMAIL_OTP_COOKIE_NAME, '', clearOptions)
    cookieStore.set(ADMIN_REMEMBER_COOKIE_NAME, '', clearOptions)
    cookieStore.set(ADMIN_ACTIVITY_COOKIE_NAME, '', clearOptions)
  } catch (err) {
    console.warn('[revokeCurrentEmailOtpSession] Cleanup warning:', err)
  }
}

/**
 * Revoke all Email OTP transactions (both pending and active sessions) for a given admin user.
 * Used when deactivating an account, resetting password, or performing Super Admin recovery.
 */
export async function revokeAllEmailOtpSessionsForUser(userId: string): Promise<void> {
  try {
    const supabaseAdmin = createAdminClient()
    await supabaseAdmin
      .from('admin_email_otp_transactions')
      .update({ revoked_at: new Date().toISOString() })
      .eq('user_id', userId)
      .is('revoked_at', null)
  } catch (err) {
    console.warn('[revokeAllEmailOtpSessionsForUser] Revoke warning:', err)
  }
}
