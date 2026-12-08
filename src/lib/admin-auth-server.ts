import { createServerSupabase } from './supabase/server'
import { createClient } from '@supabase/supabase-js'
import { getAdminInviteUrl } from '@/lib/config/urls'
import { getAdminProfile, type AdminProfile, type AdminSettings, type AdminRole } from './admin-auth-client'
import crypto from 'crypto'
import { sendAdminInviteEmail } from './services/email'
import { revokeAllEmailOtpSessionsForUser } from '@/lib/auth/admin-email-otp'

/**
 * Generate a clean, unique username derived from an admin email address.
 */
async function generateUniqueAdminUsername(
    supabaseAdmin: ReturnType<typeof createClient>,
    email: string
): Promise<string> {
    let base = (email.split('@')[0] || 'admin')
        .toLowerCase()
        .replace(/[^a-z0-9._-]/g, '')
    if (base.length < 3) base = `admin_${crypto.randomBytes(2).toString('hex')}`
    if (!/^[a-z0-9]/.test(base)) base = `a${base}`
    base = base.slice(0, 56)

    let candidate = base
    let suffix = 1
    while (suffix <= 50) {
        const { data, error } = await supabaseAdmin
            .from('admin_profiles')
            .select('id')
            .ilike('username', candidate)
            .maybeSingle()

        // If username column isn't migrated yet or no collision found, return candidate
        if (error || !data) return candidate
        suffix += 1
        candidate = `${base.slice(0, 56)}_${suffix}`
    }
    return `${base.slice(0, 50)}_${crypto.randomBytes(3).toString('hex')}`
}

/**
 * Check if admin setup is completed (server-only)
 */
export async function isSetupCompleted(): Promise<boolean> {
    try {
        const supabase = await createServerSupabase()

        const { data, error } = await supabase
            .from('admin_settings' as any)
            .select('setup_completed')
            .single()

        if (error) {
            console.error('Error checking setup status:', error)
            return false
        }

        return (data as any)?.setup_completed || false
    } catch (error) {
        console.error('Error in isSetupCompleted:', error)
        return false
    }
}

/**
 * Get current admin user (server-only)
 */
export async function getCurrentAdmin(): Promise<{
    user: any
    profile: AdminProfile | null
} | null> {
    try {
        const supabase = await createServerSupabase()

        const { data: { user }, error } = await supabase.auth.getUser()

        if (error || !user) {
            return null
        }

        const profile = await getAdminProfile(user.id)

        return { user, profile }
    } catch (error) {
        console.error('Error getting current admin:', error)
        return null
    }
}

/**
 * Create admin user using service role (server-only)
 * This bypasses RLS policies
 */
export async function createAdminUser(
    email: string,
    password: string,
    role: AdminRole,
    createdBy: string
): Promise<{ success: boolean; userId?: string; error?: string }> {
    try {
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
        const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

        if (!serviceRoleKey) {
            return { success: false, error: 'Service role key not configured' }
        }

        // Create Supabase admin client with service role
        const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
            auth: {
                autoRefreshToken: false,
                persistSession: false
            }
        })

        // Create auth user
        const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
            email,
            password,
            email_confirm: true,
            user_metadata: {
                role: 'admin',
                is_admin: true
            }
        })

        if (authError || !authData.user) {
            console.error('Error creating auth user:', authError)
            return { success: false, error: authError?.message || 'Failed to create user' }
        }

        // Create admin profile with auto-generated unique username
        const generatedUsername = await generateUniqueAdminUsername(supabaseAdmin as any, email)
        let profileError: any = null
        const insertWithUsername = await supabaseAdmin
            .from('admin_profiles')
            .insert({
                user_id: authData.user.id,
                username: generatedUsername,
                role,
                is_active: role === 'super_admin' ? true : false, // Super admin is active immediately, others require approval
                approved_by: role === 'super_admin' ? authData.user.id : createdBy,
                approved_at: role === 'super_admin' ? new Date().toISOString() : null
            })

        if (insertWithUsername.error && insertWithUsername.error.message?.includes('username')) {
            const fallbackInsert = await supabaseAdmin
                .from('admin_profiles')
                .insert({
                    user_id: authData.user.id,
                    role,
                    is_active: role === 'super_admin' ? true : false,
                    approved_by: role === 'super_admin' ? authData.user.id : createdBy,
                    approved_at: role === 'super_admin' ? new Date().toISOString() : null
                })
            profileError = fallbackInsert.error
        } else {
            profileError = insertWithUsername.error
        }

        if (profileError) {
            console.error('Error creating admin profile:', profileError)
            // Rollback: delete auth user
            await supabaseAdmin.auth.admin.deleteUser(authData.user.id)
            return { success: false, error: 'Failed to create admin profile' }
        }

        return { success: true, userId: authData.user.id }
    } catch (error: any) {
        console.error('Error in createAdminUser:', error)
        return { success: false, error: error.message || 'Unknown error' }
    }
}

/**
 * Approve admin user (server-only)
 */
export async function approveAdminUser(
    userId: string,
    approvedBy: string
): Promise<{ success: boolean; error?: string }> {
    try {
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
        const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

        const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey)

        const { error } = await supabaseAdmin
            .from('admin_profiles')
            .update({
                is_active: true,
                approved_by: approvedBy,
                approved_at: new Date().toISOString()
            })
            .eq('user_id', userId)

        if (error) {
            console.error('Error approving admin:', error)
            return { success: false, error: error.message }
        }

        return { success: true }
    } catch (error: any) {
        console.error('Error in approveAdminUser:', error)
        return { success: false, error: error.message }
    }
}

/**
 * Create a Supabase admin client using the service role key (server-only)
 */
function getSupabaseAdmin() {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
    return createClient(supabaseUrl, serviceRoleKey, {
        auth: {
            autoRefreshToken: false,
            persistSession: false
        }
    })
}

/**
 * Count active super_admin accounts to protect the last remaining Super Admin
 */
async function countActiveSuperAdmins(supabaseAdmin: ReturnType<typeof getSupabaseAdmin>): Promise<number> {
    const { count, error } = await supabaseAdmin
        .from('admin_profiles')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'super_admin')
        .eq('is_active', true)

    if (error) {
        console.error('[countActiveSuperAdmins] Error:', error)
        return 0
    }
    return count ?? 0
}

/**
 * Revoke admin access (server-only)
 */
export async function revokeAdminAccess(userId: string): Promise<{ success: boolean; error?: string }> {
    try {
        const supabaseAdmin = getSupabaseAdmin()

        const { data: targetProfile, error: fetchError } = await supabaseAdmin
            .from('admin_profiles')
            .select('role, is_active')
            .eq('user_id', userId)
            .maybeSingle()

        if (fetchError || !targetProfile) {
            return { success: false, error: 'Administrator profile not found' }
        }

        if (targetProfile.role === 'super_admin' && targetProfile.is_active) {
            const superAdminCount = await countActiveSuperAdmins(supabaseAdmin)
            if (superAdminCount <= 1) {
                return { success: false, error: 'Cannot deactivate the last remaining active Super Admin.' }
            }
        }

        const { error } = await supabaseAdmin
            .from('admin_profiles')
            .update({ is_active: false })
            .eq('user_id', userId)

        if (error) {
            console.error('Error revoking admin access:', error)
            return { success: false, error: error.message }
        }

        // Revoke all active Email OTP verification sessions for the deactivated admin
        await revokeAllEmailOtpSessionsForUser(userId)

        // Best-effort session/refresh-token revocation
        try {
            if (typeof (supabaseAdmin.auth.admin as any).signOut === 'function') {
                await (supabaseAdmin.auth.admin as any).signOut(userId)
            }
        } catch {
            // Non-fatal: requireAdmin() enforces is_active on every server request
        }

        return { success: true }
    } catch (error: any) {
        console.error('Error in revokeAdminAccess:', error)
        return { success: false, error: error.message }
    }
}

/**
 * Update an administrator's role (server-only)
 */
export async function updateAdminRole(
    userId: string,
    newRole: AdminRole
): Promise<{ success: boolean; previousRole?: AdminRole; error?: string }> {
    try {
        const validRoles: AdminRole[] = ['super_admin', 'admin', 'manager', 'staff']
        if (!validRoles.includes(newRole)) {
            return { success: false, error: 'Invalid administrator role.' }
        }

        const supabaseAdmin = getSupabaseAdmin()

        const { data: targetProfile, error: fetchError } = await supabaseAdmin
            .from('admin_profiles')
            .select('role, is_active')
            .eq('user_id', userId)
            .maybeSingle()

        if (fetchError || !targetProfile) {
            return { success: false, error: 'Administrator profile not found.' }
        }

        const previousRole = targetProfile.role as AdminRole
        if (previousRole === newRole) {
            return { success: true, previousRole }
        }

        if (previousRole === 'super_admin' && targetProfile.is_active && newRole !== 'super_admin') {
            const superAdminCount = await countActiveSuperAdmins(supabaseAdmin)
            if (superAdminCount <= 1) {
                return { success: false, error: 'Cannot demote the last remaining active Super Admin.' }
            }
        }

        const { error } = await supabaseAdmin
            .from('admin_profiles')
            .update({ role: newRole, updated_at: new Date().toISOString() })
            .eq('user_id', userId)

        if (error) {
            return { success: false, error: error.message }
        }

        return { success: true, previousRole }
    } catch (error: any) {
        console.error('Error in updateAdminRole:', error)
        return { success: false, error: error.message }
    }
}

/**
 * Delete admin user (server-only)
 * Removes the admin profile (and cascades to auth.users via trigger)
 */
export async function deleteAdminUser(userId: string): Promise<{ success: boolean; error?: string }> {
    try {
        const supabaseAdmin = getSupabaseAdmin()

        const { data: targetProfile } = await supabaseAdmin
            .from('admin_profiles')
            .select('role, is_active')
            .eq('user_id', userId)
            .maybeSingle()

        if (targetProfile?.role === 'super_admin' && targetProfile.is_active) {
            const superAdminCount = await countActiveSuperAdmins(supabaseAdmin)
            if (superAdminCount <= 1) {
                return { success: false, error: 'Cannot remove the last remaining active Super Admin.' }
            }
        }

        const { error } = await supabaseAdmin
            .from('admin_profiles')
            .delete()
            .eq('user_id', userId)

        if (error) {
            console.error('Error deleting admin user:', error)
            return { success: false, error: error.message }
        }

        return { success: true }
    } catch (error: any) {
        console.error('Error in deleteAdminUser:', error)
        return { success: false, error: error.message }
    }
}

/**
 * Get admin settings (server-only)
 */
export async function getAdminSettings(): Promise<AdminSettings | null> {
    try {
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
        const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

        const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey)

        const { data, error } = await supabaseAdmin
            .from('admin_settings')
            .select('*')
            .single()

        if (error) {
            console.error('Error getting admin settings:', error)
            return null
        }

        return data as AdminSettings
    } catch (error) {
        console.error('Error in getAdminSettings:', error)
        return null
    }
}

/**
 * Update admin settings (server-only)
 */
export async function updateAdminSettings(
    updates: Partial<AdminSettings>
): Promise<{ success: boolean; error?: string }> {
    try {
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
        const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

        const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey)

        const { error } = await supabaseAdmin
            .from('admin_settings')
            .update(updates)
            .eq('id', (await getAdminSettings())?.id)

        if (error) {
            console.error('Error updating admin settings:', error)
            return { success: false, error: error.message }
        }

        return { success: true }
    } catch (error: any) {
        console.error('Error in updateAdminSettings:', error)
        return { success: false, error: error.message }
    }
}

/**
 * Update admin profile (server-only)
 */
export async function updateAdminProfile(
    userId: string,
    updates: { display_name?: string; avatar_url?: string }
): Promise<{ success: boolean; error?: string }> {
    try {
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
        const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
        const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey)

        const { error } = await supabaseAdmin
            .from('admin_profiles')
            .update(updates)
            .eq('user_id', userId)

        if (error) {
            console.error('Error updating admin profile:', error)
            return { success: false, error: error.message }
        }

        return { success: true }
    } catch (error: any) {
        console.error('Error in updateAdminProfile:', error)
        return { success: false, error: error.message }
    }
}

/**
 * Get all admin users with their profile and auth data (server-only)
 */
export async function getAdminUsers(): Promise<{
    success: boolean
    data?: any[]
    error?: string
}> {
    try {
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
        const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
        const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey)

        // 1. Get all admin profiles
        const { data: profiles, error: profilesError } = await supabaseAdmin
            .from('admin_profiles')
            .select('*')
            .order('created_at', { ascending: false })

        if (profilesError) {
            console.error('Error fetching admin profiles:', profilesError)
            return { success: false, error: profilesError.message }
        }

        // 2. Fetch custom role mappings if additive RBAC tables exist
        const roleMap = new Map<string, { slug: string; name: string }>()
        try {
            const { data: profileRoles } = await supabaseAdmin
                .from('admin_profile_roles')
                .select('admin_profile_id, admin_roles ( slug, name )')
            for (const row of (profileRoles || []) as any[]) {
                if (row?.admin_roles?.slug) {
                    roleMap.set(row.admin_profile_id, {
                        slug: row.admin_roles.slug,
                        name: row.admin_roles.name || row.admin_roles.slug
                    })
                }
            }
        } catch {
            // Additive RBAC tables may not exist yet
        }

        // 3. Get all auth users
        const { data: { users }, error: usersError } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 })

        if (usersError) {
            console.error('Error fetching auth users:', usersError)
            // Fallback: return profiles with placeholders
            return {
                success: true,
                data: profiles.map(profile => {
                    const mapped = roleMap.get(profile.id)
                    return {
                        ...profile,
                        role_slug: mapped?.slug || profile.role,
                        role_name: mapped?.name || null,
                        email: 'Unknown',
                        raw_user_meta_data: {}
                    }
                })
            }
        }

        // 4. Merge data
        const mergedUsers = profiles.map(profile => {
            const user = users.find(u => u.id === profile.user_id)
            const mapped = roleMap.get(profile.id)
            return {
                ...profile,
                role_slug: mapped?.slug || profile.role,
                role_name: mapped?.name || null,
                email: user?.email || 'Unknown',
                last_sign_in_at: user?.last_sign_in_at,
                raw_user_meta_data: user?.user_metadata || {}
            }
        })

        return { success: true, data: mergedUsers }
    } catch (error: any) {
        console.error('Error in getAdminUsers:', error)
        return { success: false, error: error.message }
    }
}

// ==========================================
// Admin Invite System
// ==========================================

export interface AdminInvite {
    id: string
    email: string
    role: AdminRole
    target_role_slug?: string | null
    invited_by: string
    expires_at: string
    created_at: string
    updated_at?: string
    used_at?: string | null
    token?: string // Only present when just created
    inviter_email?: string
}

/**
 * Generate a secure random token
 */
function generateInviteToken(): string {
    return crypto.randomBytes(32).toString('hex')
}

/**
 * Hash token for storage
 */
function hashInviteToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex')
}

/**
 * Build admin invite URL consistently
 */
function buildAdminInviteLink(token: string): string {
    return getAdminInviteUrl(token)
}

/**
 * Create an admin invite
 */
export async function createAdminInvite(
    email: string,
    roleSlug: string,
    invitedByUserId: string
): Promise<{
    success: boolean
    error?: string
    token?: string
    invite?: AdminInvite
    emailSent?: boolean
    emailError?: string
}> {
    const cleanEmail = email.trim().toLowerCase()
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(cleanEmail)) {
        return { success: false, error: 'Please enter a valid email address.' }
    }

    if (!roleSlug || roleSlug === 'super_admin' || roleSlug === 'staff') {
        return { success: false, error: 'Selected role cannot be assigned through invitations.' }
    }

    const compatEnumRole: AdminRole = roleSlug === 'admin' ? 'admin' : 'manager'
    const supabaseAdmin = getSupabaseAdmin()

    // Verify custom role exists & is active if not built-in admin/manager
    if (roleSlug !== 'admin' && roleSlug !== 'manager') {
        const { data: customRole } = await supabaseAdmin
            .from('admin_roles')
            .select('id, slug, is_active')
            .eq('slug', roleSlug)
            .maybeSingle()

        if (!customRole || !customRole.is_active) {
            return { success: false, error: 'Selected custom role is invalid or inactive.' }
        }
    }

    // 1. Check if user already exists in auth.users with an admin profile
    const { data: { users }, error: usersError } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 })
    if (usersError) return { success: false, error: 'System error checking existing employees.' }

    const existingUser = users.find(u => u.email?.toLowerCase() === cleanEmail)
    if (existingUser) {
        const { data: profile } = await supabaseAdmin
            .from('admin_profiles')
            .select('id')
            .eq('user_id', existingUser.id)
            .maybeSingle()

        if (profile) return { success: false, error: 'An employee account with this email already exists.' }
    }

    // 2. Check if a valid unused invite already exists (case-insensitive)
    const { data: existingInvites } = await supabaseAdmin
        .from('admin_invites')
        .select('id, email, expires_at, used_at')
        .ilike('email', cleanEmail)
        .is('used_at', null)
        .gt('expires_at', new Date().toISOString())

    if (existingInvites && existingInvites.length > 0) {
        return { success: false, error: 'An active pending invitation already exists for this email.' }
    }

    // 3. Generate Token
    const token = generateInviteToken()
    const tokenHash = hashInviteToken(token)
    const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000) // 72 hours

    // 4. Store Invite (include target_role_slug if column exists, fallback otherwise)
    let invite: any = null
    let createError: any = null
    const insertWithSlug = await supabaseAdmin
        .from('admin_invites')
        .insert({
            email: cleanEmail,
            role: compatEnumRole,
            target_role_slug: roleSlug,
            token_hash: tokenHash,
            invited_by: invitedByUserId,
            expires_at: expiresAt.toISOString()
        })
        .select('id, email, role, target_role_slug, invited_by, expires_at, created_at, updated_at, used_at')
        .single()

    if (insertWithSlug.error && insertWithSlug.error.message?.includes('target_role_slug')) {
        const fallbackInsert = await supabaseAdmin
            .from('admin_invites')
            .insert({
                email: cleanEmail,
                role: compatEnumRole,
                token_hash: tokenHash,
                invited_by: invitedByUserId,
                expires_at: expiresAt.toISOString()
            })
            .select('id, email, role, invited_by, expires_at, created_at, updated_at, used_at')
            .single()
        invite = fallbackInsert.data
        createError = fallbackInsert.error
    } else {
        invite = insertWithSlug.data
        createError = insertWithSlug.error
    }

    if (createError) {
        console.error('Create invite error:', createError)
        return { success: false, error: 'Failed to create invite record.' }
    }

    // 5. Send Email and track delivery status honestly
    const inviteLink = buildAdminInviteLink(token)

    let inviterEmail = 'Admin'
    if (invitedByUserId) {
        const { data: inviterUser } = await supabaseAdmin.auth.admin.getUserById(invitedByUserId)
        if (inviterUser?.user?.email) inviterEmail = inviterUser.user.email
    }

    let emailSent = false
    let emailError: string | undefined
    try {
        const emailResult = await sendAdminInviteEmail(cleanEmail, roleSlug, inviteLink, inviterEmail)
        emailSent = Boolean(emailResult?.success)
        if (!emailSent) {
            emailError = emailResult?.error || 'Failed to deliver invitation email.'
        }
    } catch (err: any) {
        emailSent = false
        emailError = err?.message || 'Failed to deliver invitation email.'
        console.error('Failed to send invite email:', err)
    }

    return {
        success: true,
        token,
        invite: invite as AdminInvite,
        emailSent,
        emailError
    }
}

/**
 * Revoke/Delete an invite
 */
export async function revokeAdminInvite(inviteId: string): Promise<{ success: boolean; email?: string; error?: string }> {
    const supabaseAdmin = getSupabaseAdmin()

    const { data: existing } = await supabaseAdmin
        .from('admin_invites')
        .select('id, email')
        .eq('id', inviteId)
        .maybeSingle()

    const { error } = await supabaseAdmin
        .from('admin_invites')
        .delete()
        .eq('id', inviteId)

    if (error) return { success: false, error: error.message }
    return { success: true, email: existing?.email }
}

/**
 * Resend an invite (regenerate token and expiry)
 */
export async function resendAdminInvite(inviteId: string): Promise<{
    success: boolean
    error?: string
    token?: string
    email?: string
    emailSent?: boolean
    emailError?: string
}> {
    const supabaseAdmin = getSupabaseAdmin()

    // 1. Get existing invite to verify it exists and has not been used
    const { data: existingInvite, error: fetchError } = await supabaseAdmin
        .from('admin_invites')
        .select('id, email, role, invited_by, used_at')
        .eq('id', inviteId)
        .maybeSingle()

    if (fetchError || !existingInvite) return { success: false, error: 'Invitation not found.' }
    if (existingInvite.used_at) return { success: false, error: 'This invitation has already been accepted.' }

    // 2. Generate New Token
    const token = generateInviteToken()
    const tokenHash = hashInviteToken(token)
    const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000) // 72 hours

    // 3. Update Invite
    const { error: updateError } = await supabaseAdmin
        .from('admin_invites')
        .update({
            token_hash: tokenHash,
            expires_at: expiresAt.toISOString(),
            updated_at: new Date().toISOString()
        })
        .eq('id', inviteId)
        .is('used_at', null)

    if (updateError) return { success: false, error: 'Failed to update invitation.' }

    // 4. Send Email
    const inviteLink = buildAdminInviteLink(token)

    let inviterEmail = 'Admin'
    if (existingInvite.invited_by) {
        const { data: inviterUser } = await supabaseAdmin.auth.admin.getUserById(existingInvite.invited_by)
        if (inviterUser?.user?.email) inviterEmail = inviterUser.user.email
    }

    let emailSent = false
    let emailError: string | undefined
    try {
        const emailResult = await sendAdminInviteEmail(existingInvite.email, existingInvite.role, inviteLink, inviterEmail)
        emailSent = Boolean(emailResult?.success)
        if (!emailSent) {
            emailError = emailResult?.error || 'Failed to deliver invitation email.'
        }
    } catch (err: any) {
        emailSent = false
        emailError = err?.message || 'Failed to deliver invitation email.'
        console.error('Failed to send resend email:', err)
    }

    return {
        success: true,
        token,
        email: existingInvite.email,
        emailSent,
        emailError
    }
}

/**
 * Verify an invite token
 */
export async function verifyInviteToken(token: string): Promise<{ success: boolean; invite?: AdminInvite; error?: string }> {
    if (!token || typeof token !== 'string') {
        return { success: false, error: 'Invalid invitation link.' }
    }

    const supabaseAdmin = getSupabaseAdmin()
    const tokenHash = hashInviteToken(token)

    let invite: any = null
    let error: any = null

    const resWithSlug = await supabaseAdmin
        .from('admin_invites')
        .select('id, email, role, target_role_slug, invited_by, expires_at, created_at, used_at')
        .eq('token_hash', tokenHash)
        .maybeSingle()

    if (resWithSlug.error && resWithSlug.error.message?.includes('target_role_slug')) {
        const resFallback = await supabaseAdmin
            .from('admin_invites')
            .select('id, email, role, invited_by, expires_at, created_at, used_at')
            .eq('token_hash', tokenHash)
            .maybeSingle()
        invite = resFallback.data
        error = resFallback.error
    } else {
        invite = resWithSlug.data
        error = resWithSlug.error
    }

    if (error || !invite) {
        return { success: false, error: 'This invitation link is invalid or has been revoked.' }
    }

    if (invite.used_at) {
        return { success: false, error: 'This invitation has already been accepted.' }
    }

    if (new Date(invite.expires_at).getTime() <= Date.now()) {
        return { success: false, error: 'This invitation link has expired. Please request a new invitation.' }
    }

    return { success: true, invite: invite as AdminInvite }
}

/**
 * Accept an invite and create the admin user
 */
export async function acceptInvite(token: string, password: string, name: string): Promise<{ success: boolean; error?: string }> {
    const cleanName = name.trim()
    if (cleanName.length < 2) {
        return { success: false, error: 'Please enter your full name (at least 2 characters).' }
    }
    if (!password || password.length < 8) {
        return { success: false, error: 'Password must be at least 8 characters long.' }
    }

    const supabaseAdmin = getSupabaseAdmin()

    // 1. Verify token
    const { success, invite, error: verifyError } = await verifyInviteToken(token)
    if (!success || !invite) {
        return { success: false, error: verifyError || 'Invalid or expired invite' }
    }

    // 2. Atomically claim invite so concurrent requests cannot reuse it
    const usedTimestamp = new Date().toISOString()
    const { data: claimedInvite, error: claimError } = await supabaseAdmin
        .from('admin_invites')
        .update({
            used_at: usedTimestamp,
            updated_at: usedTimestamp
        })
        .eq('id', invite.id)
        .is('used_at', null)
        .gt('expires_at', usedTimestamp)
        .select('id, email, role, invited_by')
        .maybeSingle()

    if (claimError || !claimedInvite) {
        return { success: false, error: 'This invitation has already been used or expired.' }
    }

    const cleanEmail = claimedInvite.email.trim().toLowerCase()

    // 3. Handle Auth User
    let userId: string
    const { data: { users } } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 })
    const existingUser = users.find(u => u.email?.toLowerCase() === cleanEmail)

    if (existingUser) {
        const { data: existingProfile } = await supabaseAdmin
            .from('admin_profiles')
            .select('id')
            .eq('user_id', existingUser.id)
            .maybeSingle()

        if (existingProfile) {
            return { success: false, error: 'An administrator account already exists for this email.' }
        }

        const { data: userData, error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
            existingUser.id,
            {
                password,
                user_metadata: { full_name: cleanName },
                email_confirm: true
            }
        )

        if (updateError || !userData.user) {
            return { success: false, error: updateError?.message || 'Failed to update existing user' }
        }
        userId = userData.user.id
    } else {
        const { data: userData, error: createUserError } = await supabaseAdmin.auth.admin.createUser({
            email: cleanEmail,
            password,
            email_confirm: true,
            user_metadata: { full_name: cleanName }
        })

        if (createUserError || !userData.user) {
            return { success: false, error: createUserError?.message || 'Failed to create user' }
        }
        userId = userData.user.id
    }

    // 4. Create Admin Profile (activated only upon successful invitation acceptance)
    const generatedUsername = await generateUniqueAdminUsername(supabaseAdmin as any, cleanEmail)
    let createdProfile: any = null
    let profileError: any = null

    const profileInsertWithUsername = await supabaseAdmin
        .from('admin_profiles')
        .insert({
            user_id: userId,
            username: generatedUsername,
            role: claimedInvite.role,
            display_name: cleanName,
            is_active: true,
            approved_by: claimedInvite.invited_by || null,
            approved_at: usedTimestamp,
            created_at: usedTimestamp
        })
        .select('id')
        .single()

    if (profileInsertWithUsername.error && profileInsertWithUsername.error.message?.includes('username')) {
        const fallbackProfileInsert = await supabaseAdmin
            .from('admin_profiles')
            .insert({
                user_id: userId,
                role: claimedInvite.role,
                display_name: cleanName,
                is_active: true,
                approved_by: claimedInvite.invited_by || null,
                approved_at: usedTimestamp,
                created_at: usedTimestamp
            })
            .select('id')
            .single()
        createdProfile = fallbackProfileInsert.data
        profileError = fallbackProfileInsert.error
    } else {
        createdProfile = profileInsertWithUsername.data
        profileError = profileInsertWithUsername.error
    }

    if (profileError) {
        console.error('Failed to create admin profile:', profileError)
        return { success: false, error: profileError.message || 'Failed to create admin profile' }
    }

    // 4b. Assign custom/built-in role in admin_profile_roles if additive RBAC tables exist
    const effectiveRoleSlug = (invite as any).target_role_slug || claimedInvite.role
    try {
        const { data: roleRow } = await supabaseAdmin
            .from('admin_roles')
            .select('id')
            .eq('slug', effectiveRoleSlug)
            .maybeSingle()

        if (roleRow?.id && createdProfile?.id) {
            await supabaseAdmin.from('admin_profile_roles').upsert(
                {
                    admin_profile_id: createdProfile.id,
                    role_id: roleRow.id,
                    assigned_by: claimedInvite.invited_by || null,
                    assigned_at: usedTimestamp
                },
                { onConflict: 'admin_profile_id' }
            )
        }
    } catch {
        // Additive RBAC tables may not exist yet
    }

    // 5. Audit log (non-sensitive metadata only)
    try {
        await supabaseAdmin.from('admin_activity_logs').insert({
            admin_id: userId,
            admin_email: cleanEmail,
            action: 'invite_accepted',
            resource_type: 'user',
            resource_id: userId,
            details: {
                role: claimedInvite.role,
                invited_by: claimedInvite.invited_by
            }
        })
    } catch {
        // Non-fatal audit logging failure
    }

    return { success: true }
}

/**
 * Get all unused invites (pending and expired), stripping token_hash
 */
export async function getAdminInvites(): Promise<{ success: boolean; data?: AdminInvite[]; error?: string }> {
    const supabaseAdmin = getSupabaseAdmin()

    let invites: any[] | null = null
    let error: any = null

    const resWithSlug = await supabaseAdmin
        .from('admin_invites')
        .select('id, email, role, target_role_slug, invited_by, expires_at, created_at, updated_at, used_at')
        .is('used_at', null)
        .order('created_at', { ascending: false })

    if (resWithSlug.error && resWithSlug.error.message?.includes('target_role_slug')) {
        const resFallback = await supabaseAdmin
            .from('admin_invites')
            .select('id, email, role, invited_by, expires_at, created_at, updated_at, used_at')
            .is('used_at', null)
            .order('created_at', { ascending: false })
        invites = resFallback.data
        error = resFallback.error
    } else {
        invites = resWithSlug.data
        error = resWithSlug.error
    }

    if (error) return { success: false, error: error.message }

    const { data: { users } } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 })

    const enrichedInvites = (invites || []).map(invite => ({
        ...invite,
        inviter_email: users?.find(u => u.id === invite.invited_by)?.email
    }))

    return { success: true, data: enrichedInvites as AdminInvite[] }
}
