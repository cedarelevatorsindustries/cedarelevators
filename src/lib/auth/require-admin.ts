import crypto from 'crypto'
import type { User } from '@supabase/supabase-js'
import { createServerSupabase, createAdminClient } from '@/lib/supabase/server'
import {
  extractSupabaseSessionId,
  maskEmailAddress,
  verifyActiveEmailOtpSession,
} from '@/lib/auth/admin-email-otp'
import type { AdminRole } from '@/types/b2b/quote'

export type { AdminRole }

/**
 * Authoritative admin role hierarchy
 */
export const ROLE_HIERARCHY: Record<AdminRole, number> = {
  staff: 1,
  manager: 2,
  admin: 3,
  super_admin: 4,
}

/**
 * Check if user's role meets or exceeds the required role in the hierarchy
 */
export function hasRolePermission(userRole: AdminRole, requiredRole: AdminRole): boolean {
  return (ROLE_HIERARCHY[userRole] ?? 0) >= (ROLE_HIERARCHY[requiredRole] ?? 0)
}

export type AdminAuthStage =
  | 'authenticated'
  | 'unauthenticated'
  | 'unauthorized'
  | 'inactive'
  | 'email_otp'
  | 'totp_verify'

export interface AdminUserRecord {
  id: string                  // Profile UUID (admin_profiles.id)
  user_id: string             // Supabase Auth UUID (auth.users.id)
  username: string | null     // Unique admin username
  email: string               // Verified email from auth.users
  full_name: string | null    // display_name
  display_name: string | null
  name?: string | null        // Compatibility alias for full_name / display_name
  clerk_user_id?: string      // Legacy compatibility alias mapping to Supabase user_id
  role: AdminRole
  is_active: boolean
  avatar_url?: string | null
  aal?: 'aal1' | 'aal2' | null
  supabase_session_id?: string | null
}

export type RequireAdminResult =
  | { authorized: true; adminUser: AdminUserRecord; authStage: 'authenticated' }
  | {
      authorized: false
      error: string
      status: number
      authStage: Exclude<AdminAuthStage, 'authenticated'>
      maskedEmail?: string
    }

export type AdminVerificationRequirement = 'password_only' | 'email_otp_verified' | 'full'

/**
 * Validates that the current request is from an authenticated Supabase Auth administrator
 * who possesses an active record in public.admin_profiles and satisfies the required
 * authentication flow:
 *
 *   Layer 1: Valid Supabase Auth session + active admin_profiles record + RBAC role check
 *   Layer 2: Server-side Resend Email OTP verified & bound to the current session
 *   Layer 3: Supabase native TOTP MFA (AAL2) — enforced whenever the admin has TOTP enabled
 *
 * TOTP setup/enrollment is performed inside Admin Settings -> Security & Authentication.
 */
const AUTH_VERIFY_CACHE_TTL_MS = 5000
const verifiedUserCache = new Map<string, { user: User; cachedUntil: number }>()
const inFlightUserLookups = new Map<
  string,
  Promise<{ user: User | null; error: { status?: number; message?: string } | null }>
>()

async function getVerifiedSupabaseUser(
  supabase: Awaited<ReturnType<typeof createServerSupabase>>
): Promise<{ user: User | null; error: { status?: number; message?: string } | null }> {
  const {
    data: { session },
  } = await supabase.auth.getSession()

  const accessToken = session?.access_token
  if (!accessToken) {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser()
    return { user: user ?? null, error: error ?? null }
  }

  const tokenHash = crypto.createHash('sha256').update(accessToken).digest('hex')
  const now = Date.now()
  const cached = verifiedUserCache.get(tokenHash)
  if (cached && cached.cachedUntil > now) {
    return { user: cached.user, error: null }
  }

  const existingInFlight = inFlightUserLookups.get(tokenHash)
  if (existingInFlight) {
    return existingInFlight
  }

  const lookupPromise = (async () => {
    try {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser()

      if (user && !error) {
        const tokenExpMs = session?.expires_at ? session.expires_at * 1000 : now + AUTH_VERIFY_CACHE_TTL_MS
        const cachedUntil = Math.min(now + AUTH_VERIFY_CACHE_TTL_MS, tokenExpMs)
        if (cachedUntil > now) {
          if (verifiedUserCache.size > 200) {
            verifiedUserCache.clear()
          }
          verifiedUserCache.set(tokenHash, { user, cachedUntil })
        }
      }

      return { user: user ?? null, error: error ?? null }
    } finally {
      inFlightUserLookups.delete(tokenHash)
    }
  })()

  inFlightUserLookups.set(tokenHash, lookupPromise)
  return lookupPromise
}

export async function requireAdminStage(
  requirement: AdminVerificationRequirement,
  minRole: AdminRole = 'staff'
): Promise<RequireAdminResult> {
  try {
    // ------------------------------------------------------------------
    // Layer 1: Valid Supabase Auth session + active admin_profiles + RBAC
    // ------------------------------------------------------------------
    const supabase = await createServerSupabase()
    const { user, error: authError } = await getVerifiedSupabaseUser(supabase)

    if (authError || !user) {
      return {
        authorized: false,
        error: 'Unauthorized: Authentication required',
        status: 401,
        authStage: 'unauthenticated',
      }
    }

    // Fetch admin profile by cryptographically verified user.id
    let profile: any = null
    const adminClient = createAdminClient()

    const { data: userProfile, error: profileError } = await supabase
      .from('admin_profiles')
      .select('id, user_id, username, role, is_active, display_name, avatar_url')
      .eq('user_id', user.id)
      .maybeSingle()

    if (profileError) {
      // Fallback to service role for the verified user.id (also handles pre-migration missing column safely)
      const { data: serviceProfile, error: serviceError } = await adminClient
        .from('admin_profiles')
        .select('id, user_id, username, role, is_active, display_name, avatar_url')
        .eq('user_id', user.id)
        .maybeSingle()

      if (serviceError) {
        // Fallback if username column not yet migrated
        const { data: legacyProfile, error: legacyError } = await adminClient
          .from('admin_profiles')
          .select('id, user_id, role, is_active, display_name, avatar_url')
          .eq('user_id', user.id)
          .maybeSingle()

        if (legacyError) {
          console.error('[requireAdmin] Database error querying admin profile:', legacyError)
          return {
            authorized: false,
            error: 'Internal authorization error',
            status: 500,
            authStage: 'unauthorized',
          }
        }
        profile = legacyProfile
      } else {
        profile = serviceProfile
      }
    } else {
      profile = userProfile
    }

    if (!profile) {
      return {
        authorized: false,
        error: 'Forbidden: Admin privileges required',
        status: 403,
        authStage: 'unauthorized',
      }
    }

    if (!profile.is_active) {
      return {
        authorized: false,
        error: 'Forbidden: Administrator account is inactive',
        status: 403,
        authStage: 'inactive',
      }
    }

    const userRole = profile.role as AdminRole
    if (!hasRolePermission(userRole, minRole)) {
      return {
        authorized: false,
        error: 'Forbidden: Insufficient administrator privileges',
        status: 403,
        authStage: 'unauthorized',
      }
    }

    // Extract session_id from active Supabase session JWT for Step 3 binding
    const {
      data: { session },
    } = await supabase.auth.getSession()
    const supabaseSessionId = extractSupabaseSessionId(session?.access_token)

    // Check AAL & MFA factors
    const [aalRes, factorsRes] = await Promise.all([
      supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
      supabase.auth.mfa.listFactors(),
    ])

    const currentLevel = (aalRes.data?.currentLevel as 'aal1' | 'aal2' | null) ?? null
    const verifiedTotpFactors = (factorsRes.data?.totp || []).filter(
      (f) => f.status === 'verified'
    )

    const adminUser: AdminUserRecord = {
      id: profile.id,
      user_id: profile.user_id,
      username: profile.username ?? null,
      email: user.email || '',
      full_name: profile.display_name || null,
      display_name: profile.display_name || null,
      name: profile.display_name || null,
      clerk_user_id: profile.user_id,
      role: userRole,
      is_active: profile.is_active,
      avatar_url: profile.avatar_url || null,
      aal: currentLevel,
      supabase_session_id: supabaseSessionId,
    }

    if (requirement === 'password_only') {
      return {
        authorized: true,
        adminUser,
        authStage: 'authenticated',
      }
    }

    // ------------------------------------------------------------------
    // Layer 2: Server-Side Resend Email OTP Session Verification
    // ------------------------------------------------------------------
    const emailOtpCheck = await verifyActiveEmailOtpSession(user.id, supabaseSessionId)
    if (!emailOtpCheck.verified) {
      return {
        authorized: false,
        error: 'Email verification required: Please enter the 6-digit code sent to your email.',
        status: 403,
        authStage: 'email_otp',
        maskedEmail: maskEmailAddress(user.email || ''),
      }
    }

    if (requirement === 'email_otp_verified') {
      return {
        authorized: true,
        adminUser,
        authStage: 'authenticated',
      }
    }

    // ------------------------------------------------------------------
    // Layer 3: Supabase Native TOTP MFA Enforcement (ONLY when enabled)
    // ------------------------------------------------------------------
    if (verifiedTotpFactors.length > 0 && currentLevel !== 'aal2') {
      return {
        authorized: false,
        error: '2-Step Verification required: Please enter the code from your authenticator app.',
        status: 403,
        authStage: 'totp_verify',
        maskedEmail: maskEmailAddress(user.email || ''),
      }
    }

    return {
      authorized: true,
      adminUser,
      authStage: 'authenticated',
    }
  } catch (err: any) {
    console.error('[requireAdmin] Error verifying admin access:', err)
    return {
      authorized: false,
      error: 'Internal authorization error',
      status: 500,
      authStage: 'unauthenticated',
    }
  }
}

/**
 * Authoritative full three-layer admin guard for all protected admin pages,
 * server actions, and API routes.
 */
export async function requireAdmin(minRole: AdminRole = 'staff'): Promise<RequireAdminResult> {
  return requireAdminStage('full', minRole)
}

export { requirePermission, resolveAdminAccess } from './rbac-server'
export type { RequirePermissionResult, ResolvedAdminAccess } from './rbac-server'
