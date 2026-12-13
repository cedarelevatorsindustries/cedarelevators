'use server'

import { createServerSupabase, createAdminClient } from '@/lib/supabase/server'
import { requireAdmin, requireAdminStage, requirePermission, type AdminAuthStage, type AdminUserRecord } from '@/lib/auth/require-admin'
import { createClient } from '@supabase/supabase-js'
import { getAdminAuthOrigin } from '@/lib/config/urls'
import {
    getRequestClientMeta,
    maskEmailAddress,
    revokeAllEmailOtpSessionsForUser,
    revokeCurrentEmailOtpSession,
    setRememberMePreferenceCookie,
} from '@/lib/auth/admin-email-otp'
import { checkRateLimit } from '@/lib/services/rate-limit'
import {
    getAdminProfile,
    verifySetupKey,
    generateRecoveryKey,
    hashRecoveryKey,
    verifyRecoveryKey,
    isSuperAdmin,
    type AdminRole
} from '@/lib/admin-auth-client'
import {
    isSetupCompleted,
    createAdminUser,
    getAdminSettings,
    updateAdminSettings,
    approveAdminUser,
    revokeAdminAccess,
    getCurrentAdmin,
    updateAdminProfile,
    getAdminUsers,
    createAdminInvite,
    revokeAdminInvite,
    resendAdminInvite,
    getAdminInvites,
    acceptInvite,
    verifyInviteToken,
    deleteAdminUser,
    updateAdminRole
} from '@/lib/admin-auth-server'
import { logActivity, logSecurityEvent } from '@/lib/admin/activity-log'
import { revalidatePath } from 'next/cache'

/**
 * Resolve a username (or email) to a Supabase Auth email purely server-side.
 * NEVER exposed as a public endpoint and never reveals whether an account exists.
 */
async function resolveAdminLoginEmail(identifier: string): Promise<string | null> {
    const clean = identifier.trim().toLowerCase()
    if (!clean) return null

    // If the admin typed an email address directly, use it
    if (clean.includes('@')) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        return emailRegex.test(clean) ? clean : null
    }

    // Otherwise resolve username via public.admin_profiles -> auth.users
    try {
        const supabaseAdmin = createAdminClient()
        const { data: profile, error } = await supabaseAdmin
            .from('admin_profiles')
            .select('user_id')
            .ilike('username', clean)
            .maybeSingle()

        if (error || !profile?.user_id) {
            return null
        }

        const { data: userRes, error: userErr } = await supabaseAdmin.auth.admin.getUserById(
            profile.user_id
        )
        if (userErr || !userRes?.user?.email) {
            return null
        }

        return userRes.user.email.trim().toLowerCase()
    } catch {
        return null
    }
}

/**
 * Step 1: Admin Username + Password Login Action
 * Validates credentials via Supabase Auth (resolving username server-side),
 * verifies active admin_profiles record, and transitions to Step 2 (TOTP MFA).
 * NEVER grants Admin Dashboard access directly.
 */
export async function adminLoginAction(
    identifier: string,
    password: string,
    rememberMe: boolean = true
): Promise<{
    success: boolean
    nextStep?: 'email_otp'
    maskedEmail?: string
    role?: AdminRole
    userId?: string
    displayName?: string | null
    pending?: boolean
    error?: string
}> {
    try {
        // 1. Input Validation
        if (!identifier || typeof identifier !== 'string' || !identifier.trim()) {
            return {
                success: false,
                error: 'Username is required.'
            }
        }

        if (!password || typeof password !== 'string' || password.length === 0) {
            return {
                success: false,
                error: 'Password is required.'
            }
        }

        const cleanIdentifier = identifier.trim().toLowerCase()
        const { ipAddress, userAgent } = await getRequestClientMeta()

        // Rate limiting per IP and per normalized identifier
        const [ipRate, idRate] = await Promise.all([
            checkRateLimit(`admin-login:ip:${ipAddress}`, 20, 600),
            checkRateLimit(`admin-login:id:${cleanIdentifier}`, 10, 600),
        ])

        if (!ipRate.allowed || !idRate.allowed) {
            const wait = Math.max(ipRate.retryAfterSeconds, idRate.retryAfterSeconds)
            return {
                success: false,
                error: `Too many sign-in attempts. Please wait ${wait} seconds and try again.`
            }
        }

        // 2. Server-side username -> email resolution (no enumeration)
        const resolvedEmail = await resolveAdminLoginEmail(cleanIdentifier)
        if (!resolvedEmail) {
            await logSecurityEvent({
                admin_id: 'unknown',
                admin_email: cleanIdentifier,
                action: 'login_failed',
                details: { reason: 'invalid_credentials' },
                ip_address: ipAddress,
                user_agent: userAgent,
            })
            return {
                success: false,
                error: 'Invalid username or password.'
            }
        }

        const supabase = await createServerSupabase()

        // Clear any stale Step 3 Email OTP cookie before starting a fresh sign-in
        await revokeCurrentEmailOtpSession()
        await setRememberMePreferenceCookie(Boolean(rememberMe))

        // 3. Authenticate with Supabase Auth
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
            email: resolvedEmail,
            password
        })

        if (signInError || !data.user) {
            await logSecurityEvent({
                admin_id: 'unknown',
                admin_email: resolvedEmail,
                action: 'login_failed',
                details: { reason: 'invalid_credentials' },
                ip_address: ipAddress,
                user_agent: userAgent,
            })
            return {
                success: false,
                error: 'Invalid username or password.'
            }
        }

        // 4. Verify Layer 1 (active admin profile + RBAC existence)
        const stage1Check = await requireAdminStage('password_only', 'staff')

        if (!stage1Check.authorized) {
            // Immediately purge session to prevent lingering cookies for non-admins / suspended accounts
            await supabase.auth.signOut()
            await revokeCurrentEmailOtpSession(data.user.id)

            await logSecurityEvent({
                admin_id: data.user.id,
                admin_email: resolvedEmail,
                action: stage1Check.authStage === 'inactive' ? 'login_blocked_inactive' : 'login_blocked_unauthorized',
                details: { auth_stage: stage1Check.authStage },
                ip_address: ipAddress,
                user_agent: userAgent,
            })

            if (stage1Check.authStage === 'inactive') {
                return {
                    success: false,
                    error: 'Your administrator account is suspended or awaiting approval.',
                    pending: true
                }
            }

            return {
                success: false,
                error: 'Invalid username or password.'
            }
        }

        // 5. Proceed to Step 2: Email OTP verification
        await logSecurityEvent({
            admin_id: stage1Check.adminUser.user_id,
            admin_email: stage1Check.adminUser.email,
            action: 'login_password_verified',
            details: { next_step: 'email_otp' },
            ip_address: ipAddress,
            user_agent: userAgent,
        })

        return {
            success: true,
            nextStep: 'email_otp',
            maskedEmail: maskEmailAddress(stage1Check.adminUser.email),
            role: stage1Check.adminUser.role,
            userId: stage1Check.adminUser.user_id,
            displayName: stage1Check.adminUser.display_name
        }
    } catch (error: any) {
        console.error('[Admin Login] Login exception:', error?.message)
        return {
            success: false,
            error: 'An unexpected error occurred during login. Please try again.'
        }
    }
}


/**
 * Admin Setup Action (First-Time Only)
 * Creates super admin and sets up the system
 */
export async function adminSetupAction(
    email: string,
    password: string,
    setupKey: string
) {
    try {
        // Check if setup is already completed
        const setupCompleted = await isSetupCompleted()
        if (setupCompleted) {
            return {
                success: false,
                error: 'Setup has already been completed.'
            }
        }

        // Verify setup key
        if (!verifySetupKey(setupKey)) {
            return {
                success: false,
                error: 'Invalid setup key.'
            }
        }

        // Generate recovery key
        const recoveryKey = generateRecoveryKey()
        const recoveryKeyHash = hashRecoveryKey(recoveryKey)

        // Create super admin user (automatically active)
        const result = await createAdminUser(email, password, 'super_admin', '')

        if (!result.success) {
            return {
                success: false,
                error: result.error || 'Failed to create super admin.'
            }
        }

        // Update admin settings
        await updateAdminSettings({
            setup_completed: true,
            recovery_key_hash: recoveryKeyHash
        })

        return {
            success: true,
            recoveryKey, // Return recovery key to show once
            userId: result.userId
        }
    } catch (error: any) {
        console.error('Admin setup error:', error)
        return {
            success: false,
            error: 'An unexpected error occurred during setup.'
        }
    }
}

/**
 * Admin Recovery Action
 * Allows super admin to recover access
 */
export async function adminRecoveryAction(
    email: string,
    recoveryKey: string
) {
    try {
        // Get admin settings
        const settings = await getAdminSettings()

        if (!settings?.recovery_key_hash) {
            return {
                success: false,
                error: 'Recovery not configured.'
            }
        }

        // Verify recovery key
        if (!verifyRecoveryKey(recoveryKey, settings.recovery_key_hash)) {
            return {
                success: false,
                error: 'Invalid recovery key.'
            }
        }

        // Get user by email using service role
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
        const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
        const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey)

        // Find user by email
        const { data: { users }, error: usersError } = await supabaseAdmin.auth.admin.listUsers()

        if (usersError) {
            return {
                success: false,
                error: 'Failed to verify admin user.'
            }
        }

        const user = users.find(u => u.email === email)

        if (!user) {
            return {
                success: false,
                error: 'Admin user not found.'
            }
        }

        // Check if user is super admin
        const isSuperAdminUser = await isSuperAdmin(user.id)

        if (!isSuperAdminUser) {
            return {
                success: false,
                error: 'Recovery is only available for super admin users.'
            }
        }

        // Security: Dispatch recovery link to the verified email rather than exposing raw action link in HTTP response
        const adminOrigin = getAdminAuthOrigin()

        const supabase = await createServerSupabase()
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: `${adminOrigin}/api/admin/auth/callback?next=/admin/reset-password`
        })

        if (resetError) {
            console.error('Admin recovery email error:', resetError)
            return {
                success: false,
                error: 'Failed to send recovery email.'
            }
        }

        return {
            success: true,
            message: 'Recovery key verified. Password reset instructions have been dispatched to the super-admin email address.'
        }
    } catch (error: any) {
        console.error('Admin recovery error:', error)
        return {
            success: false,
            error: 'An unexpected error occurred during recovery.'
        }
    }
}

/**
 * Create Admin User Action
 * Only accessible to super admins
 */
export async function createAdminUserAction(
    email: string,
    role: AdminRole,
    temporaryPassword: string
) {
    try {
        const supabase = await createServerSupabase()

        // Get current user
        const { data: { user }, error: authError } = await supabase.auth.getUser()

        if (authError || !user) {
            return {
                success: false,
                error: 'Not authenticated.'
            }
        }

        // Check if current user is super admin
        const isSuperAdminUser = await isSuperAdmin(user.id)

        if (!isSuperAdminUser) {
            return {
                success: false,
                error: 'Only super admins can create admin users.'
            }
        }

        // Create admin user
        const result = await createAdminUser(email, temporaryPassword, role, user.id)

        if (!result.success) {
            return {
                success: false,
                error: result.error
            }
        }

        revalidatePath('/admin/settings/users')

        return {
            success: true,
            userId: result.userId,
            message: 'Admin user created successfully. They must be approved before accessing the system.'
        }
    } catch (error: any) {
        console.error('Create admin user error:', error)
        return {
            success: false,
            error: 'An unexpected error occurred.'
        }
    }
}

/**
 * Approve / Reactivate Admin User Action
 */
export async function approveAdminAction(userId: string) {
    try {
        const authCheck = await requireAdmin('super_admin')
        if (!authCheck.authorized) {
            return {
                success: false,
                error: authCheck.error || 'Only super admins can approve or reactivate admin users.'
            }
        }

        const result = await approveAdminUser(userId, authCheck.adminUser.user_id)

        if (!result.success) {
            return {
                success: false,
                error: result.error
            }
        }

        await logActivity({
            admin_id: authCheck.adminUser.user_id,
            admin_email: authCheck.adminUser.email,
            action: 'account_reactivated',
            resource_type: 'user',
            resource_id: userId,
            details: { target_user_id: userId }
        })

        revalidatePath('/admin/settings/users')

        return {
            success: true,
            message: 'Employee account activated successfully.'
        }
    } catch (error: any) {
        console.error('Approve admin error:', error)
        return {
            success: false,
            error: 'An unexpected error occurred.'
        }
    }
}

/**
 * Revoke / Deactivate Admin Access Action
 */
export async function revokeAdminAction(userId: string) {
    try {
        const authCheck = await requireAdmin('super_admin')
        if (!authCheck.authorized) {
            return {
                success: false,
                error: authCheck.error || 'Only super admins can deactivate admin access.'
            }
        }

        // Prevent self-deactivation
        if (authCheck.adminUser.user_id === userId) {
            return {
                success: false,
                error: 'You cannot deactivate your own account.'
            }
        }

        const result = await revokeAdminAccess(userId)

        if (!result.success) {
            return {
                success: false,
                error: result.error
            }
        }

        await logActivity({
            admin_id: authCheck.adminUser.user_id,
            admin_email: authCheck.adminUser.email,
            action: 'account_deactivated',
            resource_type: 'user',
            resource_id: userId,
            details: { target_user_id: userId }
        })

        revalidatePath('/admin/settings/users')

        return {
            success: true,
            message: 'Employee account deactivated successfully.'
        }
    } catch (error: any) {
        console.error('Revoke admin error:', error)
        return {
            success: false,
            error: 'An unexpected error occurred.'
        }
    }
}

/**
 * Update Admin Role Action
 */
export async function updateAdminRoleAction(userId: string, newRole: AdminRole) {
    try {
        const authCheck = await requireAdmin('super_admin')
        if (!authCheck.authorized) {
            return {
                success: false,
                error: authCheck.error || 'Only super admins can change employee roles.'
            }
        }

        if (authCheck.adminUser.user_id === userId && newRole !== 'super_admin') {
            return {
                success: false,
                error: 'You cannot demote your own Super Admin account.'
            }
        }

        const result = await updateAdminRole(userId, newRole)

        if (!result.success) {
            return {
                success: false,
                error: result.error
            }
        }

        await logActivity({
            admin_id: authCheck.adminUser.user_id,
            admin_email: authCheck.adminUser.email,
            action: 'role_changed',
            resource_type: 'user',
            resource_id: userId,
            details: {
                target_user_id: userId,
                previous_role: result.previousRole,
                new_role: newRole
            }
        })

        revalidatePath('/admin/settings/users')

        return {
            success: true,
            message: 'Employee role updated successfully.'
        }
    } catch (error: any) {
        console.error('Update admin role error:', error)
        return {
            success: false,
            error: 'An unexpected error occurred.'
        }
    }
}

/**
 * Get Current Admin Action
 * Enforces full 3-layer authentication before returning admin profile details.
 */
export async function getCurrentAdminAction() {
    try {
        const authCheck = await requireAdmin('staff')
        if (!authCheck.authorized) {
            return {
                success: false,
                error: authCheck.error || 'Not authenticated'
            }
        }

        const admin = await getCurrentAdmin()

        if (!admin) {
            return {
                success: false,
                error: 'Not authenticated'
            }
        }

        return {
            success: true,
            user: admin.user,
            profile: admin.profile
        }
    } catch (error: any) {
        console.error('Get current admin error:', error)
        return {
            success: false,
            error: 'An unexpected error occurred.'
        }
    }
}

/**
 * Authoritative Server Session Verification for Admin Portal
 * Enforces ALL THREE authentication layers via requireAdmin('staff'):
 *   1. Supabase Auth session + active admin_profiles + RBAC
 *   2. Supabase native TOTP MFA (AAL2)
 *   3. Server-side Resend Email OTP transaction bound to current session
 */
export async function checkAdminSessionAction(): Promise<{
    status: AdminAuthStage
    maskedEmail?: string
    user?: {
        id: string
        email: string
    }
    admin?: {
        id: string
        role: AdminRole
        display_name: string | null
        is_active: boolean
    }
    error?: string
}> {
    try {
        const res = await requireAdmin('staff')
        if (res.authorized) {
            return {
                status: 'authenticated',
                user: {
                    id: res.adminUser.user_id,
                    email: res.adminUser.email
                },
                admin: {
                    id: res.adminUser.id,
                    role: res.adminUser.role,
                    display_name: res.adminUser.display_name,
                    is_active: res.adminUser.is_active
                }
            }
        }

        return {
            status: res.authStage,
            maskedEmail: res.maskedEmail,
            error: res.error
        }
    } catch (err: any) {
        console.error('[checkAdminSessionAction] error:', err)
        return {
            status: 'unauthenticated',
            error: err.message
        }
    }
}

/**
 * Admin Logout Action
 * Revokes the server-side Email OTP transaction, clears HttpOnly MFA cookie,
 * logs the logout security event, and signs out of Supabase Auth.
 */
export async function adminLogoutAction() {
    try {
        const supabase = await createServerSupabase()
        const { data: { user } } = await supabase.auth.getUser()

        await revokeCurrentEmailOtpSession(user?.id)

        if (user) {
            const { ipAddress, userAgent } = await getRequestClientMeta()
            await logSecurityEvent({
                admin_id: user.id,
                admin_email: user.email || 'unknown',
                action: 'logout',
                ip_address: ipAddress,
                user_agent: userAgent,
            })
        }

        await supabase.auth.signOut()
        return { success: true }
    } catch (err: any) {
        console.error('[adminLogoutAction] error:', err)
        return { success: false, error: err.message }
    }
}

/**
 * Request Administrator Password Recovery via Email
 * Sends a password reset email using Supabase Auth.
 * Generic response prevents email enumeration attacks.
 */
export async function adminRequestPasswordRecoveryAction(email: string) {
    try {
        if (!email || typeof email !== 'string' || !email.trim()) {
            return {
                success: false,
                error: 'Email address is required.'
            }
        }

        const cleanEmail = email.trim().toLowerCase()
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        if (!emailRegex.test(cleanEmail)) {
            return {
                success: false,
                error: 'Please enter a valid email address.'
            }
        }

        // Determine base URL dynamically based on environment configuration
        const adminOrigin = getAdminAuthOrigin()

        const redirectTo = `${adminOrigin}/api/admin/auth/callback?next=/admin/reset-password`

        const supabase = await createServerSupabase()
        const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
            redirectTo
        })

        if (error) {
            console.error('[adminRequestPasswordRecoveryAction] Supabase error:', error.message)
        }

        // Generic response: Never expose whether the email exists or belongs to an administrator
        return {
            success: true,
            message: 'If an administrator account exists with this email address, password reset instructions have been sent.'
        }
    } catch (err: any) {
        console.error('[adminRequestPasswordRecoveryAction] Exception:', err)
        return {
            success: true,
            message: 'If an administrator account exists with this email address, password reset instructions have been sent.'
        }
    }
}

/**
 * Reset Administrator Password
 * Updates the authenticated recovery session with a new password via Supabase Auth.
 */
export async function adminResetPasswordAction(password: string) {
    try {
        if (!password || typeof password !== 'string' || password.length < 8) {
            return {
                success: false,
                error: 'Password must be at least 8 characters long.'
            }
        }

        const supabase = await createServerSupabase()
        const { data: { user }, error: userError } = await supabase.auth.getUser()

        if (userError || !user) {
            return {
                success: false,
                error: 'Your password reset session is invalid or has expired. Please request a new recovery link.'
            }
        }

        // Update the user's password in Supabase Auth
        const { error: updateError } = await supabase.auth.updateUser({
            password
        })

        if (updateError) {
            return {
                success: false,
                error: updateError.message || 'Failed to update password.'
            }
        }

        // Revoke all Email OTP sessions and sign out of recovery session so admin logs in cleanly with new credentials
        await revokeAllEmailOtpSessionsForUser(user.id)
        await revokeCurrentEmailOtpSession(user.id)
        await supabase.auth.signOut()

        return {
            success: true,
            message: 'Your password has been successfully updated. You can now sign in with your new password.'
        }
    } catch (err: any) {
        console.error('[adminResetPasswordAction] Exception:', err)
        return {
            success: false,
            error: 'An unexpected error occurred while resetting your password.'
        }
    }
}

/**
 * Check Setup Status Action
 */
export async function checkSetupStatusAction() {
    try {
        const completed = await isSetupCompleted()
        return { success: true, setupCompleted: completed }
    } catch (error) {
        return { success: false, setupCompleted: false }
    }
}

/**
 * Update Admin Profile Action
 */
export async function updateAdminProfileAction(
    data: { display_name?: string; avatar_url?: string }
) {
    try {
        const authCheck = await requireAdmin('staff')
        if (!authCheck.authorized) {
            return { success: false, error: authCheck.error || 'Not authenticated' }
        }

        const result = await updateAdminProfile(authCheck.adminUser.user_id, data)
        if (!result.success) {
            return { success: false, error: result.error }
        }

        revalidatePath('/admin/settings/profile')
        return { success: true }
    } catch (error: any) {
        return { success: false, error: error.message }
    }
}

/**
 * Upload Admin Avatar Action
 */
export async function uploadAdminAvatarAction(formData: FormData) {
    try {
        const file = formData.get('file') as File
        if (!file) return { success: false, error: 'No file uploaded' }

        const authCheck = await requireAdmin('staff')
        if (!authCheck.authorized) {
            return { success: false, error: authCheck.error || 'Not authenticated' }
        }

        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
        const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
        const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey)

        const fileExt = file.name.split('.').pop()
        const fileName = `${authCheck.adminUser.user_id}-${Date.now()}.${fileExt}`
        const filePath = `${fileName}`

        const { error: uploadError } = await supabaseAdmin
            .storage
            .from('avatars')
            .upload(filePath, file, {
                contentType: file.type,
                upsert: true
            })

        if (uploadError) {
            return { success: false, error: uploadError.message }
        }

        const { data: { publicUrl } } = supabaseAdmin
            .storage
            .from('avatars')
            .getPublicUrl(filePath)

        return { success: true, publicUrl }
    } catch (error: any) {
        return { success: false, error: error.message }
    }
}

/**
 * Get Admin Users List Action
 * Enforces team.view permission (Super Admin or delegated viewer)
 */
export async function getAdminUsersAction() {
    try {
        const authCheck = await requirePermission('team.view')
        if (!authCheck.authorized) {
            return { success: false, error: authCheck.error || 'Unauthorized to view employee directory' }
        }

        return await getAdminUsers()
    } catch (error: any) {
        return { success: false, error: error.message }
    }
}

// ==========================================
// Admin Invite Actions
// ==========================================

/**
 * Invite Admin User Action
 * Enforces team.invite permission and server-side assignable role scope
 */
export async function inviteAdminUserAction(
    email: string,
    roleSlug: string,
    fullName?: string
) {
    try {
        const authCheck = await requirePermission('team.invite')
        if (!authCheck.authorized) {
            return { success: false, error: authCheck.error || 'You do not have permission to invite employees.' }
        }

        if (!roleSlug || roleSlug === 'super_admin' || roleSlug === 'staff') {
            return { success: false, error: 'Selected role cannot be assigned through invitations.' }
        }

        const allowedRoles = authCheck.access.assignableRoleSlugs || []
        if (!allowedRoles.includes(roleSlug)) {
            return {
                success: false,
                error: 'Forbidden: Selected role is outside your permitted invitation scope.'
            }
        }

        const result = await createAdminInvite(email, roleSlug, authCheck.adminUser.user_id)

        if (result.success) {
            await logActivity({
                admin_id: authCheck.adminUser.user_id,
                admin_email: authCheck.adminUser.email,
                action: 'invite_created',
                resource_type: 'user',
                resource_id: result.invite?.id,
                details: {
                    invited_email: email.trim().toLowerCase(),
                    invited_name: fullName?.trim() || null,
                    role: roleSlug,
                    delegated: !authCheck.access.isSuperAdmin,
                    email_sent: result.emailSent ?? false
                }
            })
            revalidatePath('/admin/settings/users')
        }

        return result
    } catch (error: any) {
        return { success: false, error: error.message }
    }
}

/**
 * Get Admin Invites Action
 * Enforces team.invites.manage or team.invite permission
 */
export async function getAdminInvitesAction() {
    try {
        const authCheck = await requireAdmin('staff')
        if (!authCheck.authorized) {
            return { success: false, error: authCheck.error || 'Not authenticated' }
        }

        const permCheck = await requirePermission('team.invites.manage')
        const invitePermCheck = permCheck.authorized
            ? permCheck
            : await requirePermission('team.invite')

        if (!invitePermCheck.authorized) {
            return { success: false, error: 'Unauthorized to view invites' }
        }

        const res = await getAdminInvites()
        if (!res.success || !res.data || invitePermCheck.access.isSuperAdmin) {
            return res
        }

        // Delegated inviters only see invitations within their assignable role scope or created by them
        const allowedSet = new Set(invitePermCheck.access.assignableRoleSlugs)
        const scopedInvites = res.data.filter((inv) => {
            const targetSlug = inv.target_role_slug || inv.role
            return (
                inv.invited_by === invitePermCheck.adminUser.user_id ||
                allowedSet.has(targetSlug)
            )
        })
        return { success: true, data: scopedInvites }
    } catch (error: any) {
        return { success: false, error: error.message }
    }
}

/**
 * Revoke Admin Invite Action
 */
export async function revokeAdminInviteAction(inviteId: string) {
    try {
        const authCheck = await requirePermission('team.invites.manage')
        if (!authCheck.authorized) {
            return { success: false, error: authCheck.error || 'Unauthorized to revoke invites' }
        }

        const result = await revokeAdminInvite(inviteId)

        if (result.success) {
            await logActivity({
                admin_id: authCheck.adminUser.user_id,
                admin_email: authCheck.adminUser.email,
                action: 'invite_revoked',
                resource_type: 'user',
                resource_id: inviteId,
                details: { invited_email: result.email || null }
            })
            revalidatePath('/admin/settings/users')
        }

        return result
    } catch (error: any) {
        return { success: false, error: error.message }
    }
}

/**
 * Resend Admin Invite Action
 */
export async function resendAdminInviteAction(inviteId: string) {
    try {
        const authCheck = await requirePermission('team.invites.manage')
        if (!authCheck.authorized) {
            return { success: false, error: authCheck.error || 'Unauthorized to resend invites' }
        }

        const result = await resendAdminInvite(inviteId)

        if (result.success) {
            await logActivity({
                admin_id: authCheck.adminUser.user_id,
                admin_email: authCheck.adminUser.email,
                action: 'invite_resent',
                resource_type: 'user',
                resource_id: inviteId,
                details: {
                    invited_email: result.email || null,
                    email_sent: result.emailSent ?? false
                }
            })
            revalidatePath('/admin/settings/users')
        }

        return result
    } catch (error: any) {
        return { success: false, error: error.message }
    }
}

/**
 * Accept Admin Invite Action
 * Public access - no auth required
 */
export async function acceptAdminInviteAction(
    token: string,
    password: string,
    name: string
) {
    try {
        const result = await acceptInvite(token, password, name)
        return result
    } catch (error: any) {
        return { success: false, error: error.message }
    }
}

export async function deleteAdminUserAction(userId: string) {
    const authCheck = await requireAdmin('super_admin')
    if (!authCheck.authorized) {
        return { success: false, error: authCheck.error || 'Unauthorized: Only Super Admins can remove employees' }
    }

    if (authCheck.adminUser.user_id === userId) {
        return { success: false, error: 'You cannot remove your own account.' }
    }

    try {
        const result = await deleteAdminUser(userId)
        if (result.success) {
            await logActivity({
                admin_id: authCheck.adminUser.user_id,
                admin_email: authCheck.adminUser.email,
                action: 'account_removed',
                resource_type: 'user',
                resource_id: userId,
                details: { target_user_id: userId }
            })
            revalidatePath('/admin/settings/users')
        }
        return result
    } catch (error: any) {
        return { success: false, error: error.message }
    }
}

