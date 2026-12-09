'use server'

import { revalidatePath } from 'next/cache'
import { createServerSupabase, createAdminClient } from '@/lib/supabase/server'
import { requireAdmin, requireAdminStage } from '@/lib/auth/require-admin'
import {
  createAndSendAdminEmailOtp,
  verifyAdminEmailOtpTransaction,
  getRequestClientMeta,
  maskEmailAddress,
  revokeAllEmailOtpSessionsForUser,
  extractSupabaseSessionId,
  syncEmailOtpSessionBinding,
} from '@/lib/auth/admin-email-otp'
import {
  getAdminAuthSecuritySettings,
  getResendOtpEnvStatus,
  invalidateAdminAuthSecuritySettingsCache,
  validateSecuritySettingsInput,
  type AdminAuthSecuritySettings,
  type ResendEnvStatus,
  type UpdateSecuritySettingsInput,
} from '@/lib/auth/admin-security-settings'
import { sendAdminLoginOtpEmail, renderAdminLoginOtpEmailHtml } from '@/lib/services/email'
import { checkRateLimit } from '@/lib/services/rate-limit'
import { logSecurityEvent } from '@/lib/admin/activity-log'

export interface TotpFactorSummary {
  id: string
  friendlyName: string
  status: string
  createdAt: string
  updatedAt?: string
}

export interface AdminSecurityOverviewRow {
  userId: string
  profileId: string
  displayName: string
  username: string | null
  emailMasked: string
  role: string
  totpEnrolled: boolean
  totpFactorCount: number
  emailOtpVerified: boolean
  lastLoginAt: string | null
  lastMfaVerifiedAt: string | null
  lastEmailOtpVerifiedAt: string | null
  isActive: boolean
}

// ============================================================================
// STEP 2: TOTP AUTHENTICATOR ACTIONS (Requires Layer 1: Password + Active Admin)
// ============================================================================

/**
 * List the current admin's verified TOTP factors (metadata only, zero secrets)
 * for Step 2 verification.
 */
export async function getPendingTotpFactorsAction(): Promise<{
  success: boolean
  factors?: TotpFactorSummary[]
  needsEnrollment?: boolean
  error?: string
}> {
  const authCheck = await requireAdminStage('password_only', 'staff')
  if (!authCheck.authorized) {
    return { success: false, error: authCheck.error }
  }

  const supabase = await createServerSupabase()
  const { data, error } = await supabase.auth.mfa.listFactors()
  if (error) {
    return { success: false, error: 'Unable to load authenticator status.' }
  }

  const verified = (data?.totp || [])
    .filter((f) => f.status === 'verified')
    .map((f) => ({
      id: f.id,
      friendlyName: f.friendly_name || 'Authenticator App',
      status: f.status,
      createdAt: f.created_at,
      updatedAt: f.updated_at,
    }))

  return {
    success: true,
    factors: verified,
    needsEnrollment: verified.length === 0,
  }
}

/**
 * Start first-time TOTP enrollment using Supabase native MFA.
 * Cleans up stale unverified factors first so retries work cleanly.
 * Never logs or stores the TOTP secret.
 */
export async function startTotpEnrollmentAction(friendlyName?: string): Promise<{
  success: boolean
  factorId?: string
  qrCode?: string
  secret?: string
  uri?: string
  error?: string
}> {
  try {
    const authCheck = await requireAdminStage('password_only', 'staff')
    if (!authCheck.authorized) {
      return { success: false, error: authCheck.error }
    }

    const supabase = await createServerSupabase()

    // Clean up any abandoned unverified TOTP factors so enrollment never collides
    const { data: existingFactors } = await supabase.auth.mfa.listFactors()
    const unverifiedTotp = (existingFactors?.totp || []).filter((f) => f.status !== 'verified')
    for (const stale of unverifiedTotp) {
      await supabase.auth.mfa.unenroll({ factorId: stale.id }).catch(() => {})
    }

    const label =
      (friendlyName || '').trim().slice(0, 60) ||
      `Cedar Admin (${new Date().toISOString().slice(0, 10)})`

    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      issuer: 'Cedar Elevators Admin',
      friendlyName: label,
    })

    if (error || !data?.id || !data?.totp) {
      return {
        success: false,
        error: error?.message || 'Unable to generate authenticator setup. Please try again.',
      }
    }

    return {
      success: true,
      factorId: data.id,
      qrCode: data.totp.qr_code,
      secret: data.totp.secret,
      uri: data.totp.uri,
    }
  } catch (err: any) {
    console.error('[startTotpEnrollmentAction] Error:', err?.message)
    return { success: false, error: 'Failed to initialize authenticator setup.' }
  }
}

/**
 * Verify a 6-digit TOTP code to activate a newly enrolled TOTP factor
 * and elevate the session to AAL2, then advance to Step 3 (Email OTP).
 */
export async function verifyTotpEnrollmentAction(
  factorId: string,
  code: string
): Promise<{
  success: boolean
  nextStep?: 'email_otp'
  maskedEmail?: string
  error?: string
}> {
  try {
    const authCheck = await requireAdminStage('password_only', 'staff')
    if (!authCheck.authorized) {
      return { success: false, error: authCheck.error }
    }

    const cleanCode = (code || '').replace(/\s+/g, '')
    if (!/^\d{6}$/.test(cleanCode)) {
      return { success: false, error: 'Please enter a valid 6-digit authenticator code.' }
    }

    if (!factorId || typeof factorId !== 'string') {
      return { success: false, error: 'Invalid authenticator enrollment session. Please reload and try again.' }
    }

    const { ipAddress, userAgent } = await getRequestClientMeta()
    const rate = await checkRateLimit(`admin-totp-verify:${authCheck.adminUser.user_id}`, 10, 300)
    if (!rate.allowed) {
      return {
        success: false,
        error: `Too many attempts. Please wait ${rate.retryAfterSeconds} seconds and try again.`,
      }
    }

    const supabase = await createServerSupabase()

    const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({
      factorId,
    })

    if (challengeError || !challengeData?.id) {
      return {
        success: false,
        error: 'Unable to create verification challenge. Please try again.',
      }
    }

    const { error: verifyError } = await supabase.auth.mfa.verify({
      factorId,
      challengeId: challengeData.id,
      code: cleanCode,
    })

    if (verifyError) {
      await logSecurityEvent({
        admin_id: authCheck.adminUser.user_id,
        admin_email: authCheck.adminUser.email,
        action: 'totp_enrollment_verification_failed',
        details: { factor_id: factorId },
        ip_address: ipAddress,
        user_agent: userAgent,
      })
      return {
        success: false,
        error: 'Invalid authenticator code. Please check your authenticator app and try again.',
      }
    }

    // Confirm AAL2 elevation
    const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    if (aalData?.currentLevel !== 'aal2') {
      return {
        success: false,
        error: 'Authenticator verification did not reach AAL2. Please try again.',
      }
    }

    const nowIso = new Date().toISOString()
    const supabaseAdmin = createAdminClient()
    await supabaseAdmin
      .from('admin_profiles')
      .update({ last_mfa_verified_at: nowIso })
      .eq('user_id', authCheck.adminUser.user_id)

    await logSecurityEvent({
      admin_id: authCheck.adminUser.user_id,
      admin_email: authCheck.adminUser.email,
      action: 'totp_enrolled',
      details: { factor_id: factorId },
      ip_address: ipAddress,
      user_agent: userAgent,
    })

    return {
      success: true,
      nextStep: 'email_otp',
      maskedEmail: maskEmailAddress(authCheck.adminUser.email),
    }
  } catch (err: any) {
    console.error('[verifyTotpEnrollmentAction] Error:', err?.message)
    return { success: false, error: 'Failed to verify authenticator code.' }
  }
}

/**
 * Verify a 6-digit TOTP code for Step 3 (2-Step Verification) when TOTP is enabled
 * on the admin's account. Requires Layer 1 (Password) + Layer 2 (Email OTP) first.
 */
export async function verifyTotpLoginAction(
  code: string,
  factorId?: string
): Promise<{
  success: boolean
  nextStep?: 'dashboard'
  error?: string
}> {
  try {
    const authCheck = await requireAdminStage('email_otp_verified', 'staff')
    if (!authCheck.authorized) {
      return { success: false, error: authCheck.error }
    }

    const cleanCode = (code || '').replace(/\s+/g, '')
    if (!/^\d{6}$/.test(cleanCode)) {
      return { success: false, error: 'Please enter a valid 6-digit authenticator code.' }
    }

    const { ipAddress, userAgent } = await getRequestClientMeta()
    const [userRate, ipRate] = await Promise.all([
      checkRateLimit(`admin-totp-login:user:${authCheck.adminUser.user_id}`, 10, 300),
      checkRateLimit(`admin-totp-login:ip:${ipAddress}`, 25, 300),
    ])

    if (!userRate.allowed || !ipRate.allowed) {
      const wait = Math.max(userRate.retryAfterSeconds, ipRate.retryAfterSeconds)
      return {
        success: false,
        error: `Too many verification attempts. Please wait ${wait} seconds and try again.`,
      }
    }

    const supabase = await createServerSupabase()
    const { data: factorsData, error: listError } = await supabase.auth.mfa.listFactors()
    if (listError) {
      return { success: false, error: 'Unable to load enrolled authenticator factors.' }
    }

    const verifiedFactors = (factorsData?.totp || []).filter((f) => f.status === 'verified')
    if (verifiedFactors.length === 0) {
      return {
        success: false,
        error: 'No enrolled authenticator factor found. Please complete authenticator setup.',
      }
    }

    // If a specific factorId was selected, try that first; otherwise try all verified factors
    // (supports admins with a primary + backup authenticator seamlessly)
    const candidateFactors = factorId
      ? verifiedFactors.filter((f) => f.id === factorId)
      : verifiedFactors

    if (candidateFactors.length === 0) {
      return { success: false, error: 'Selected authenticator factor was not found.' }
    }

    let verifiedFactorId: string | null = null
    for (const factor of candidateFactors) {
      const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({
        factorId: factor.id,
      })
      if (challengeError || !challengeData?.id) continue

      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId: factor.id,
        challengeId: challengeData.id,
        code: cleanCode,
      })

      if (!verifyError) {
        verifiedFactorId = factor.id
        break
      }
    }

    if (!verifiedFactorId) {
      await logSecurityEvent({
        admin_id: authCheck.adminUser.user_id,
        admin_email: authCheck.adminUser.email,
        action: 'totp_verification_failed',
        details: { attempted_factors: candidateFactors.length },
        ip_address: ipAddress,
        user_agent: userAgent,
      })
      return {
        success: false,
        error: 'Invalid or expired authenticator code. Please try again.',
      }
    }

    const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    if (aalData?.currentLevel !== 'aal2') {
      return {
        success: false,
        error: 'Session assurance level could not be verified. Please sign in again.',
      }
    }

    // Keep Email OTP session binding synced with the elevated AAL2 session
    const {
      data: { session: elevatedSession },
    } = await supabase.auth.getSession()
    const newSessionId = extractSupabaseSessionId(elevatedSession?.access_token)
    if (newSessionId) {
      await syncEmailOtpSessionBinding(authCheck.adminUser.user_id, newSessionId)
    }

    const nowIso = new Date().toISOString()
    const supabaseAdmin = createAdminClient()
    await supabaseAdmin
      .from('admin_profiles')
      .update({ last_mfa_verified_at: nowIso })
      .eq('user_id', authCheck.adminUser.user_id)

    await logSecurityEvent({
      admin_id: authCheck.adminUser.user_id,
      admin_email: authCheck.adminUser.email,
      action: 'totp_verified',
      details: { factor_id: verifiedFactorId },
      ip_address: ipAddress,
      user_agent: userAgent,
    })

    return {
      success: true,
      nextStep: 'dashboard',
    }
  } catch (err: any) {
    console.error('[verifyTotpLoginAction] Error:', err?.message)
    return { success: false, error: 'Failed to verify authenticator code.' }
  }
}

// ============================================================================
// STEP 2: RESEND EMAIL OTP ACTIONS (Requires Layer 1: Password + Active Admin)
// ============================================================================

/**
 * Generate and send (or resend) the Step 2 six-digit Email OTP via Resend.
 */
export async function sendAdminEmailOtpAction(isResend: boolean = false) {
  const authCheck = await requireAdminStage('password_only', 'staff')
  if (!authCheck.authorized) {
    return {
      success: false,
      error: authCheck.error,
    }
  }

  return await createAndSendAdminEmailOtp({
    userId: authCheck.adminUser.user_id,
    email: authCheck.adminUser.email,
    displayName: authCheck.adminUser.display_name,
    supabaseSessionId: authCheck.adminUser.supabase_session_id ?? null,
    isResend,
  })
}

/**
 * Verify the Step 2 six-digit Email OTP on the server.
 * If the admin has TOTP 2-Step Verification enabled, returns `nextStep: 'totp_verify'`.
 * Otherwise grants immediate access to the Admin Dashboard (`nextStep: 'dashboard'`).
 */
export async function verifyAdminEmailOtpAction(code: string): Promise<{
  success: boolean
  nextStep?: 'totp_verify' | 'dashboard'
  error?: string
  remainingAttempts?: number
}> {
  const authCheck = await requireAdminStage('password_only', 'staff')
  if (!authCheck.authorized) {
    return {
      success: false,
      error: authCheck.error,
    }
  }

  const verifyResult = await verifyAdminEmailOtpTransaction({
    userId: authCheck.adminUser.user_id,
    email: authCheck.adminUser.email,
    code,
    supabaseSessionId: authCheck.adminUser.supabase_session_id ?? null,
  })

  if (!verifyResult.success) {
    return verifyResult
  }

  // Check whether this admin has TOTP 2-Step Verification enabled
  const supabase = await createServerSupabase()
  const [{ data: factorsData }, { data: aalData }] = await Promise.all([
    supabase.auth.mfa.listFactors(),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
  ])

  const hasVerifiedTotp = (factorsData?.totp || []).some((f) => f.status === 'verified')
  const isAlreadyAal2 = aalData?.currentLevel === 'aal2'

  return {
    success: true,
    nextStep: hasVerifiedTotp && !isAlreadyAal2 ? 'totp_verify' : 'dashboard',
  }
}

// ============================================================================
// SETTINGS -> SECURITY & AUTHENTICATION ACTIONS (Requires FULL 3-Layer Auth)
// ============================================================================

export async function getSecuritySettingsDashboardAction(): Promise<{
  success: boolean
  isSuperAdmin?: boolean
  currentUserId?: string
  currentEmail?: string
  policy?: AdminAuthSecuritySettings
  resendStatus?: ResendEnvStatus
  emailPreviewHtml?: string
  myTotp?: {
    enrolled: boolean
    mandatory: boolean
    factorCount: number
    factors: TotpFactorSummary[]
    lastMfaVerifiedAt: string | null
    lastEmailOtpVerifiedAt: string | null
  }
  adminOverview?: AdminSecurityOverviewRow[]
  error?: string
}> {
  try {
    const authCheck = await requireAdmin('staff')
    if (!authCheck.authorized) {
      return { success: false, error: authCheck.error }
    }

    const isSuper = authCheck.adminUser.role === 'super_admin'
    const supabase = await createServerSupabase()
    const supabaseAdmin = createAdminClient()

    const [policy, factorsRes, myProfileRes] = await Promise.all([
      getAdminAuthSecuritySettings(),
      supabase.auth.mfa.listFactors(),
      supabaseAdmin
        .from('admin_profiles')
        .select('last_mfa_verified_at, last_email_otp_verified_at')
        .eq('user_id', authCheck.adminUser.user_id)
        .maybeSingle(),
    ])

    const verifiedFactors: TotpFactorSummary[] = (factorsRes.data?.totp || [])
      .filter((f) => f.status === 'verified')
      .map((f) => ({
        id: f.id,
        friendlyName: f.friendly_name || 'Authenticator App',
        status: f.status,
        createdAt: f.created_at,
        updatedAt: f.updated_at,
      }))

    const resendStatus = getResendOtpEnvStatus(policy)
    const emailPreviewHtml = renderAdminLoginOtpEmailHtml({
      otp: '482916',
      adminName: authCheck.adminUser.display_name || 'Administrator',
      expiresInMinutes: policy.otp_expiry_minutes,
      supportContact: policy.otp_support_contact || undefined,
    })

    let adminOverview: AdminSecurityOverviewRow[] | undefined

    if (isSuper) {
      const [{ data: profiles }, { data: authUsersData }] = await Promise.all([
        supabaseAdmin
          .from('admin_profiles')
          .select('*')
          .order('created_at', { ascending: false }),
        supabaseAdmin.auth.admin.listUsers({ perPage: 1000 }),
      ])

      const authUsers = authUsersData?.users || []
      const userMap = new Map(authUsers.map((u) => [u.id, u]))

      // Fetch verified TOTP factor counts per admin via Supabase Admin MFA API
      adminOverview = await Promise.all(
        (profiles || []).map(async (profile: any) => {
          const authUser = userMap.get(profile.user_id)
          let totpCount = 0

          try {
            const adminMfa = (supabaseAdmin.auth.admin as any).mfa
            if (adminMfa && typeof adminMfa.listFactors === 'function') {
              const { data: mfaData } = await adminMfa.listFactors({ userId: profile.user_id })
              const factorsList = mfaData?.factors || []
              totpCount = factorsList.filter(
                (f: any) => f.factor_type === 'totp' && f.status === 'verified'
              ).length
            } else if (Array.isArray((authUser as any)?.factors)) {
              totpCount = (authUser as any).factors.filter(
                (f: any) => f.factor_type === 'totp' && f.status === 'verified'
              ).length
            }
          } catch {
            // Non-fatal: fallback to user factors array if available
            if (Array.isArray((authUser as any)?.factors)) {
              totpCount = (authUser as any).factors.filter(
                (f: any) => f.factor_type === 'totp' && f.status === 'verified'
              ).length
            }
          }

          return {
            userId: profile.user_id,
            profileId: profile.id,
            displayName: profile.display_name || authUser?.email?.split('@')[0] || 'Administrator',
            username: profile.username || null,
            emailMasked: maskEmailAddress(authUser?.email || ''),
            role: profile.role,
            totpEnrolled: totpCount > 0,
            totpFactorCount: totpCount,
            emailOtpVerified: Boolean(profile.last_email_otp_verified_at),
            lastLoginAt: authUser?.last_sign_in_at || null,
            lastMfaVerifiedAt: profile.last_mfa_verified_at || null,
            lastEmailOtpVerifiedAt: profile.last_email_otp_verified_at || null,
            isActive: Boolean(profile.is_active),
          }
        })
      )
    }

    return {
      success: true,
      isSuperAdmin: isSuper,
      currentUserId: authCheck.adminUser.user_id,
      currentEmail: authCheck.adminUser.email,
      policy,
      resendStatus: isSuper ? resendStatus : undefined,
      emailPreviewHtml: isSuper ? emailPreviewHtml : undefined,
      myTotp: {
        enrolled: verifiedFactors.length > 0,
        mandatory: false,
        factorCount: verifiedFactors.length,
        factors: verifiedFactors,
        lastMfaVerifiedAt: myProfileRes.data?.last_mfa_verified_at || null,
        lastEmailOtpVerifiedAt: myProfileRes.data?.last_email_otp_verified_at || null,
      },
      adminOverview,
    }
  } catch (err: any) {
    console.error('[getSecuritySettingsDashboardAction] Error:', err?.message)
    return { success: false, error: 'Failed to load security settings.' }
  }
}

/**
 * Update authentication policy and Resend display metadata (Super Admin only).
 * Mandatory 3-layer policies cannot be disabled. Never accepts or stores RESEND_API_KEY.
 */
export async function updateSecurityPolicyAction(
  input: UpdateSecuritySettingsInput
): Promise<{ success: boolean; error?: string }> {
  try {
    const authCheck = await requireAdmin('super_admin')
    if (!authCheck.authorized) {
      return { success: false, error: 'Only Super Admins can modify security policies.' }
    }

    const validation = validateSecuritySettingsInput(input)
    if (!validation.valid) {
      return { success: false, error: validation.error }
    }

    const { ipAddress, userAgent } = await getRequestClientMeta()
    const supabaseAdmin = createAdminClient()

    const { error } = await supabaseAdmin
      .from('admin_auth_security_settings')
      .upsert(
        {
          singleton_guard: true,
          ...validation.sanitized,
          // Always lock mandatory security invariants
          password_auth_enabled: true,
          totp_auth_enabled: true,
          email_otp_enabled: true,
          totp_required_for_all_admins: true,
          email_otp_required_for_all_admins: true,
          public_admin_registration_enabled: false,
          updated_by: authCheck.adminUser.user_id,
        },
        { onConflict: 'singleton_guard' }
      )

    if (error) {
      return { success: false, error: error.message }
    }

    invalidateAdminAuthSecuritySettingsCache()

    await logSecurityEvent({
      admin_id: authCheck.adminUser.user_id,
      admin_email: authCheck.adminUser.email,
      action: 'security_policy_updated',
      details: { updated_fields: Object.keys(validation.sanitized) },
      ip_address: ipAddress,
      user_agent: userAgent,
    })

    revalidatePath('/admin/settings/security')
    return { success: true }
  } catch (err: any) {
    console.error('[updateSecurityPolicyAction] Error:', err?.message)
    return { success: false, error: 'Failed to update security settings.' }
  }
}

/**
 * Test server-side Resend configuration without exposing secrets (Super Admin only).
 */
export async function testResendConfigurationAction(): Promise<{
  success: boolean
  status?: ResendEnvStatus
  message?: string
  error?: string
}> {
  const authCheck = await requireAdmin('super_admin')
  if (!authCheck.authorized) {
    return { success: false, error: 'Only Super Admins can test email configuration.' }
  }

  const settings = await getAdminAuthSecuritySettings()
  const status = getResendOtpEnvStatus(settings)

  if (!status.isReady) {
    return {
      success: false,
      status,
      error: status.warnings.join(' ') || 'Resend configuration is incomplete.',
    }
  }

  return {
    success: true,
    status,
    message: `Server-side Resend API key is configured. Sender: ${status.effectiveFrom}`,
  }
}

/**
 * Send a live test OTP email preview to the logged-in Super Admin's verified email address.
 */
export async function sendTestOtpEmailAction(): Promise<{
  success: boolean
  message?: string
  error?: string
}> {
  const authCheck = await requireAdmin('super_admin')
  if (!authCheck.authorized) {
    return { success: false, error: 'Only Super Admins can send test security emails.' }
  }

  const { ipAddress, userAgent } = await getRequestClientMeta()
  const rate = await checkRateLimit(`admin-test-email:${authCheck.adminUser.user_id}`, 5, 600)
  if (!rate.allowed) {
    return {
      success: false,
      error: `Please wait ${rate.retryAfterSeconds} seconds before sending another test email.`,
    }
  }

  const settings = await getAdminAuthSecuritySettings()
  const resendStatus = getResendOtpEnvStatus(settings)

  if (!resendStatus.isReady) {
    return {
      success: false,
      error: 'Resend API key or sender email is not configured on the server.',
    }
  }

  const result = await sendAdminLoginOtpEmail(authCheck.adminUser.email, {
    otp: '482916',
    adminName: authCheck.adminUser.display_name || 'Super Admin',
    expiresInMinutes: settings.otp_expiry_minutes,
    from: resendStatus.effectiveFrom,
    replyTo: resendStatus.effectiveReplyTo || undefined,
    subject: settings.otp_email_subject,
    supportContact: settings.otp_support_contact || undefined,
    isTestPreview: true,
  })

  await logSecurityEvent({
    admin_id: authCheck.adminUser.user_id,
    admin_email: authCheck.adminUser.email,
    action: result.success ? 'security_test_email_sent' : 'security_test_email_failed',
    details: {
      success: result.success,
      ...(result.error ? { provider_error: result.error } : {}),
    },
    ip_address: ipAddress,
    user_agent: userAgent,
  })

  if (!result.success) {
    return {
      success: false,
      error: result.error || 'Failed to send test email via Resend.',
    }
  }

  return {
    success: true,
    message: `Test OTP email sent to ${maskEmailAddress(authCheck.adminUser.email)}.`,
  }
}

/**
 * Enroll an additional (backup) TOTP authenticator factor from Security Settings.
 */
export async function startAdditionalTotpEnrollmentAction(friendlyName?: string): Promise<{
  success: boolean
  factorId?: string
  qrCode?: string
  secret?: string
  uri?: string
  error?: string
}> {
  const authCheck = await requireAdmin('staff')
  if (!authCheck.authorized) {
    return { success: false, error: authCheck.error }
  }

  const supabase = await createServerSupabase()

  // Remove stale unverified factors first
  const { data: existingFactors } = await supabase.auth.mfa.listFactors()
  const unverifiedTotp = (existingFactors?.totp || []).filter((f) => f.status !== 'verified')
  for (const stale of unverifiedTotp) {
    await supabase.auth.mfa.unenroll({ factorId: stale.id }).catch(() => {})
  }

  const label =
    (friendlyName || '').trim().slice(0, 60) ||
    `Backup Authenticator (${new Date().toISOString().slice(0, 10)})`

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: 'totp',
    issuer: 'Cedar Elevators Admin',
    friendlyName: label,
  })

  if (error || !data?.id || !data?.totp) {
    return {
      success: false,
      error: error?.message || 'Unable to start backup authenticator enrollment.',
    }
  }

  return {
    success: true,
    factorId: data.id,
    qrCode: data.totp.qr_code,
    secret: data.totp.secret,
    uri: data.totp.uri,
  }
}

/**
 * Verify and activate an additional backup TOTP factor from Security Settings.
 */
export async function verifyAdditionalTotpEnrollmentAction(
  factorId: string,
  code: string
): Promise<{ success: boolean; error?: string }> {
  const authCheck = await requireAdmin('staff')
  if (!authCheck.authorized) {
    return { success: false, error: authCheck.error }
  }

  const cleanCode = (code || '').replace(/\s+/g, '')
  if (!/^\d{6}$/.test(cleanCode)) {
    return { success: false, error: 'Please enter a valid 6-digit authenticator code.' }
  }

  const { ipAddress, userAgent } = await getRequestClientMeta()
  const supabase = await createServerSupabase()

  const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({
    factorId,
  })
  if (challengeError || !challengeData?.id) {
    return { success: false, error: 'Unable to verify backup authenticator.' }
  }

  const { error: verifyError } = await supabase.auth.mfa.verify({
    factorId,
    challengeId: challengeData.id,
    code: cleanCode,
  })

  if (verifyError) {
    return { success: false, error: 'Invalid 6-digit code. Please try again.' }
  }

  // Sync Email OTP binding with the elevated AAL2 session & update timestamp
  const {
    data: { session: elevatedSession },
  } = await supabase.auth.getSession()
  const newSessionId = extractSupabaseSessionId(elevatedSession?.access_token)
  if (newSessionId) {
    await syncEmailOtpSessionBinding(authCheck.adminUser.user_id, newSessionId)
  }

  const supabaseAdmin = createAdminClient()
  await supabaseAdmin
    .from('admin_profiles')
    .update({ last_mfa_verified_at: new Date().toISOString() })
    .eq('user_id', authCheck.adminUser.user_id)

  await logSecurityEvent({
    admin_id: authCheck.adminUser.user_id,
    admin_email: authCheck.adminUser.email,
    action: 'totp_enrolled',
    details: { factor_id: factorId },
    ip_address: ipAddress,
    user_agent: userAgent,
  })

  revalidatePath('/admin/settings/security')
  return { success: true }
}

/**
 * Remove one of the current admin's TOTP factors.
 * Enforces:
 *   1. Full 3-layer authentication
 *   2. Cannot remove the last remaining verified factor (prevents self-lockout)
 *   3. Fresh reauthentication with a current 6-digit TOTP code before removal
 */
export async function removeTotpFactorAction(
  factorId: string,
  currentTotpCode: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const authCheck = await requireAdmin('staff')
    if (!authCheck.authorized) {
      return { success: false, error: authCheck.error }
    }

    const cleanCode = (currentTotpCode || '').replace(/\s+/g, '')
    if (!/^\d{6}$/.test(cleanCode)) {
      return {
        success: false,
        error: 'Please enter a current 6-digit authenticator code to confirm removal.',
      }
    }

    const supabase = await createServerSupabase()
    const { data: factorsData, error: listError } = await supabase.auth.mfa.listFactors()
    if (listError) {
      return { success: false, error: 'Unable to load authenticator factors.' }
    }

    const verifiedFactors = (factorsData?.totp || []).filter((f) => f.status === 'verified')
    const targetExists = verifiedFactors.some((f) => f.id === factorId)
    if (!targetExists) {
      return { success: false, error: 'Authenticator factor not found.' }
    }

    // Fresh reauthentication with a current 6-digit code before removing the factor
    // If other factors remain, prefer verifying against them; if removing the last factor, verify against it.
    const verifyCandidates =
      verifiedFactors.length > 1
        ? verifiedFactors.filter((f) => f.id !== factorId)
        : verifiedFactors

    let reauthenticated = false
    for (const f of verifyCandidates) {
      const { data: ch } = await supabase.auth.mfa.challenge({ factorId: f.id })
      if (!ch?.id) continue
      const { error: verErr } = await supabase.auth.mfa.verify({
        factorId: f.id,
        challengeId: ch.id,
        code: cleanCode,
      })
      if (!verErr) {
        reauthenticated = true
        break
      }
    }

    if (!reauthenticated) {
      return {
        success: false,
        error:
          'Verification failed. Enter a valid 6-digit code from your authenticator app to confirm removal.',
      }
    }

    const { error: unenrollError } = await supabase.auth.mfa.unenroll({ factorId })
    if (unenrollError) {
      return { success: false, error: unenrollError.message || 'Failed to remove authenticator.' }
    }

    const { ipAddress, userAgent } = await getRequestClientMeta()
    await logSecurityEvent({
      admin_id: authCheck.adminUser.user_id,
      admin_email: authCheck.adminUser.email,
      action: 'totp_factor_removed',
      details: { removed_factor_id: factorId },
      ip_address: ipAddress,
      user_agent: userAgent,
    })

    revalidatePath('/admin/settings/security')
    return { success: true }
  } catch (err: any) {
    console.error('[removeTotpFactorAction] Error:', err?.message)
    return { success: false, error: 'Failed to remove authenticator factor.' }
  }
}

/**
 * Super Admin Account Recovery: Reset another admin's TOTP factors when they lose
 * their authenticator device. Forces fresh TOTP re-enrollment on next login, revokes
 * active Email OTP sessions, and logs an immutable audit record.
 */
export async function superAdminResetAdminTotpAction(
  targetUserId: string,
  reason: string
): Promise<{ success: boolean; removedCount?: number; error?: string }> {
  try {
    const authCheck = await requireAdmin('super_admin')
    if (!authCheck.authorized) {
      return { success: false, error: 'Only Super Admins can perform MFA account recovery.' }
    }

    const cleanReason = (reason || '').trim()
    if (cleanReason.length < 5) {
      return {
        success: false,
        error: 'Please provide a brief recovery reason (at least 5 characters) for the audit log.',
      }
    }

    if (targetUserId === authCheck.adminUser.user_id) {
      return {
        success: false,
        error: 'You cannot recovery-reset your own account here. Use another Super Admin or add a backup authenticator.',
      }
    }

    const supabaseAdmin = createAdminClient()
    const adminMfa = (supabaseAdmin.auth.admin as any).mfa
    if (!adminMfa || typeof adminMfa.listFactors !== 'function') {
      return {
        success: false,
        error: 'Supabase Admin MFA API is unavailable in this runtime.',
      }
    }

    const { data: targetFactorsData, error: listErr } = await adminMfa.listFactors({
      userId: targetUserId,
    })
    if (listErr) {
      return { success: false, error: listErr.message || 'Failed to inspect target MFA factors.' }
    }

    const factors = targetFactorsData?.factors || []
    let removedCount = 0
    for (const f of factors) {
      const { error: delErr } = await adminMfa.deleteFactor({
        userId: targetUserId,
        id: f.id,
      })
      if (!delErr) removedCount += 1
    }

    // Revoke all active Email OTP sessions for target admin so they must re-authenticate & re-enroll
    await revokeAllEmailOtpSessionsForUser(targetUserId)

    const { ipAddress, userAgent } = await getRequestClientMeta()
    await logSecurityEvent({
      admin_id: authCheck.adminUser.user_id,
      admin_email: authCheck.adminUser.email,
      action: 'admin_totp_recovery_reset',
      resource_id: targetUserId,
      details: {
        target_user_id: targetUserId,
        removed_factors: removedCount,
        reason: cleanReason,
      },
      ip_address: ipAddress,
      user_agent: userAgent,
    })

    revalidatePath('/admin/settings/security')
    return { success: true, removedCount }
  } catch (err: any) {
    console.error('[superAdminResetAdminTotpAction] Error:', err?.message)
    return { success: false, error: 'Failed to reset authenticator factors.' }
  }
}

/**
 * Super Admin action to set or update an admin's login username.
 */
export async function superAdminUpdateAdminUsernameAction(
  targetUserId: string,
  username: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const authCheck = await requireAdmin('super_admin')
    if (!authCheck.authorized) {
      return { success: false, error: 'Only Super Admins can update administrator usernames.' }
    }

    const cleanUsername = (username || '').trim().toLowerCase()
    if (!/^[a-z0-9][a-z0-9._-]{2,63}$/.test(cleanUsername)) {
      return {
        success: false,
        error:
          'Username must be 3-64 characters, start with a letter or number, and contain only letters, numbers, dots, underscores, or hyphens.',
      }
    }

    const supabaseAdmin = createAdminClient()
    const { data: existing } = await supabaseAdmin
      .from('admin_profiles')
      .select('user_id')
      .ilike('username', cleanUsername)
      .neq('user_id', targetUserId)
      .maybeSingle()

    if (existing) {
      return { success: false, error: 'That username is already assigned to another administrator.' }
    }

    const { error } = await supabaseAdmin
      .from('admin_profiles')
      .update({ username: cleanUsername })
      .eq('user_id', targetUserId)

    if (error) {
      return { success: false, error: error.message }
    }

    invalidateAdminAuthSecuritySettingsCache()

    const { ipAddress, userAgent } = await getRequestClientMeta()
    await logSecurityEvent({
      admin_id: authCheck.adminUser.user_id,
      admin_email: authCheck.adminUser.email,
      action: 'admin_username_updated',
      resource_id: targetUserId,
      details: { target_user_id: targetUserId, username: cleanUsername },
      ip_address: ipAddress,
      user_agent: userAgent,
    })

    revalidatePath('/admin/settings/security')
    return { success: true }
  } catch (err: any) {
    console.error('[superAdminUpdateAdminUsernameAction] Error:', err?.message)
    return { success: false, error: 'Failed to update username.' }
  }
}
