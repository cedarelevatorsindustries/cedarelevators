"use server"

import { revalidatePath } from "next/cache"
import { createAdminClient } from "@/lib/supabase/server"
import {
  requireAdmin,
  requirePermission,
  resolveAdminAccess,
  type ResolvedAdminAccess,
} from "@/lib/auth/require-admin"
import {
  ALL_PERMISSION_KEYS,
  BUILTIN_ROLE_DEFAULTS,
  PROTECTED_SYSTEM_PERMISSIONS,
} from "@/lib/auth/permissions"
import { logActivity } from "@/lib/admin/activity-log"
import type { AdminRole } from "@/types/b2b/quote"

export interface RoleRecord {
  id: string
  name: string
  slug: string
  description: string
  is_system: boolean
  is_active: boolean
  assignable_role_slugs: string[]
  permissions: string[]
  assigned_count: number
}

function slugifyRoleName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48)
}

/**
 * Returns the authenticated admin's resolved workspace permissions & assignable roles.
 */
export async function getMyWorkspaceAccessAction(): Promise<{
  success: boolean
  user?: {
    id: string
    user_id: string
    email: string
    display_name: string | null
    avatar_url: string | null
    role: AdminRole
    is_active: boolean
  }
  access?: ResolvedAdminAccess
  assignableRoles?: Array<{ slug: string; name: string; description: string }>
  error?: string
}> {
  try {
    const authCheck = await requireAdmin("staff")
    if (!authCheck.authorized) {
      return { success: false, error: authCheck.error }
    }

    const access = await resolveAdminAccess(authCheck.adminUser)

    let assignableRoles: Array<{ slug: string; name: string; description: string }> = []
    if (access.isSuperAdmin || access.permissions.includes("team.invite")) {
      const rolesRes = await getAllRolesInternal()
      const allowedSet = new Set(access.assignableRoleSlugs)
      assignableRoles = rolesRes
        .filter((r) => r.is_active && r.slug !== "super_admin" && allowedSet.has(r.slug))
        .map((r) => ({
          slug: r.slug,
          name: r.name,
          description: r.description,
        }))
    }

    return {
      success: true,
      user: {
        id: authCheck.adminUser.id,
        user_id: authCheck.adminUser.user_id,
        email: authCheck.adminUser.email,
        display_name: authCheck.adminUser.display_name,
        avatar_url: authCheck.adminUser.avatar_url || null,
        role: authCheck.adminUser.role,
        is_active: authCheck.adminUser.is_active,
      },
      access,
      assignableRoles,
    }
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to load workspace access" }
  }
}

async function getAllRolesInternal(): Promise<RoleRecord[]> {
  try {
    const adminClient = createAdminClient()
    const { data: roles, error } = await (adminClient as any)
      .from("admin_roles")
      .select("*")
      .order("is_system", { ascending: false })
      .order("name", { ascending: true })

    if (error || !roles) {
      throw error || new Error("No roles")
    }

    const { data: rpRows } = await (adminClient as any)
      .from("admin_role_permissions")
      .select("role_id, admin_permissions ( key )")

    const { data: profileRoleRows } = await (adminClient as any)
      .from("admin_profile_roles")
      .select("role_id")

    const permsByRole = new Map<string, string[]>()
    for (const row of rpRows || []) {
      const key = row?.admin_permissions?.key
      if (!key) continue
      const list = permsByRole.get(row.role_id) || []
      list.push(key)
      permsByRole.set(row.role_id, list)
    }

    const countByRole = new Map<string, number>()
    for (const row of profileRoleRows || []) {
      countByRole.set(row.role_id, (countByRole.get(row.role_id) || 0) + 1)
    }

    return roles.map((r: any) => ({
      id: r.id,
      name: r.name,
      slug: r.slug,
      description: r.description || "",
      is_system: Boolean(r.is_system),
      is_active: Boolean(r.is_active),
      assignable_role_slugs: Array.isArray(r.assignable_role_slugs)
        ? r.assignable_role_slugs
        : [],
      permissions:
        r.slug === "super_admin"
          ? ALL_PERMISSION_KEYS
          : permsByRole.get(r.id) || [],
      assigned_count: countByRole.get(r.id) || 0,
    }))
  } catch {
    // Built-in fallback if additive RBAC tables are not yet applied
    return (["super_admin", "admin", "manager"] as AdminRole[]).map((slug) => {
      const def = BUILTIN_ROLE_DEFAULTS[slug]
      return {
        id: slug,
        name: def.name,
        slug: def.slug,
        description: def.description,
        is_system: true,
        is_active: true,
        assignable_role_slugs: slug === "super_admin" ? ["admin", "manager"] : [],
        permissions: def.permissions,
        assigned_count: 0,
      }
    })
  }
}

export async function getAllRolesAction(): Promise<{
  success: boolean
  roles?: RoleRecord[]
  error?: string
}> {
  const authCheck = await requireAdmin("staff")
  if (!authCheck.authorized) {
    return { success: false, error: authCheck.error }
  }

  const access = await resolveAdminAccess(authCheck.adminUser)
  if (
    !access.isSuperAdmin &&
    !access.permissions.includes("team.view") &&
    !access.permissions.includes("team.invite")
  ) {
    return { success: false, error: "Forbidden: Insufficient permissions to view roles." }
  }

  const roles = await getAllRolesInternal()
  return { success: true, roles }
}

export async function createCustomRoleAction(input: {
  name: string
  description: string
  permissionKeys: string[]
  assignableRoleSlugs?: string[]
}): Promise<{ success: boolean; role?: RoleRecord; error?: string }> {
  const authCheck = await requirePermission("team.roles.create")
  if (!authCheck.authorized || !authCheck.access.isSuperAdmin) {
    return {
      success: false,
      error: "Forbidden: Only Super Admins can create custom roles.",
    }
  }

  const cleanName = input.name.trim()
  if (cleanName.length < 2 || cleanName.length > 50) {
    return { success: false, error: "Role name must be between 2 and 50 characters." }
  }

  const slug = slugifyRoleName(cleanName)
  if (!slug || ["super_admin", "admin", "manager", "staff"].includes(slug)) {
    return {
      success: false,
      error: "Please choose a different name that does not conflict with a built-in role.",
    }
  }

  const validKeys = new Set(ALL_PERMISSION_KEYS)
  const safePermissions = input.permissionKeys.filter(
    (k) => validKeys.has(k) && !PROTECTED_SYSTEM_PERMISSIONS.has(k)
  )

  const safeAssignable = safePermissions.includes("team.invite")
    ? (input.assignableRoleSlugs || []).filter((s) => s && s !== "super_admin")
    : []

  try {
    const adminClient = createAdminClient()

    const { data: existing } = await (adminClient as any)
      .from("admin_roles")
      .select("id")
      .eq("slug", slug)
      .maybeSingle()

    if (existing) {
      return { success: false, error: "A role with this name already exists." }
    }

    const { data: createdRole, error: createError } = await (adminClient as any)
      .from("admin_roles")
      .insert({
        name: cleanName,
        slug,
        description: input.description.trim(),
        is_system: false,
        is_active: true,
        assignable_role_slugs: safeAssignable,
        created_by: authCheck.adminUser.user_id,
      })
      .select("*")
      .single()

    if (createError || !createdRole) {
      return {
        success: false,
        error: createError?.message || "Failed to create custom role. Ensure RBAC migration is applied.",
      }
    }

    if (safePermissions.length > 0) {
      const { data: permRows } = await (adminClient as any)
        .from("admin_permissions")
        .select("id, key")
        .in("key", safePermissions)

      if (permRows && permRows.length > 0) {
        await (adminClient as any).from("admin_role_permissions").insert(
          permRows.map((p: any) => ({
            role_id: createdRole.id,
            permission_id: p.id,
          }))
        )
      }
    }

    await logActivity({
      admin_id: authCheck.adminUser.user_id,
      admin_email: authCheck.adminUser.email,
      action: "custom_role_created",
      resource_type: "setting",
      resource_id: createdRole.id,
      details: {
        role_name: cleanName,
        role_slug: slug,
        permission_count: safePermissions.length,
        delegated_invite: safePermissions.includes("team.invite"),
        assignable_role_slugs: safeAssignable,
      },
    })

    revalidatePath("/admin/settings/users")
    return {
      success: true,
      role: {
        id: createdRole.id,
        name: createdRole.name,
        slug: createdRole.slug,
        description: createdRole.description || "",
        is_system: false,
        is_active: true,
        assignable_role_slugs: safeAssignable,
        permissions: safePermissions,
        assigned_count: 0,
      },
    }
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to create custom role." }
  }
}

export async function updateCustomRolePermissionsAction(input: {
  roleId: string
  name?: string
  description?: string
  permissionKeys: string[]
  assignableRoleSlugs?: string[]
}): Promise<{ success: boolean; error?: string }> {
  const authCheck = await requirePermission("team.roles.manage_permissions")
  if (!authCheck.authorized || !authCheck.access.isSuperAdmin) {
    return {
      success: false,
      error: "Forbidden: Only Super Admins can manage role permissions.",
    }
  }

  try {
    const adminClient = createAdminClient()

    const { data: roleRow, error: fetchError } = await (adminClient as any)
      .from("admin_roles")
      .select("*")
      .eq("id", input.roleId)
      .maybeSingle()

    if (fetchError || !roleRow) {
      return { success: false, error: "Role not found." }
    }

    if (roleRow.slug === "super_admin") {
      return {
        success: false,
        error: "Super Admin permissions are system-protected and cannot be modified.",
      }
    }

    const validKeys = new Set(ALL_PERMISSION_KEYS)
    const safePermissions = input.permissionKeys.filter(
      (k) => validKeys.has(k) && !PROTECTED_SYSTEM_PERMISSIONS.has(k)
    )

    const safeAssignable = safePermissions.includes("team.invite")
      ? (input.assignableRoleSlugs || []).filter((s) => s && s !== "super_admin")
      : []

    const updatePayload: Record<string, any> = {
      assignable_role_slugs: safeAssignable,
      updated_at: new Date().toISOString(),
    }

    if (!roleRow.is_system && input.name && input.name.trim().length >= 2) {
      updatePayload.name = input.name.trim()
    }
    if (typeof input.description === "string") {
      updatePayload.description = input.description.trim()
    }

    const { error: updateError } = await (adminClient as any)
      .from("admin_roles")
      .update(updatePayload)
      .eq("id", input.roleId)

    if (updateError) {
      return { success: false, error: updateError.message }
    }

    // Replace permissions
    await (adminClient as any)
      .from("admin_role_permissions")
      .delete()
      .eq("role_id", input.roleId)

    if (safePermissions.length > 0) {
      const { data: permRows } = await (adminClient as any)
        .from("admin_permissions")
        .select("id, key")
        .in("key", safePermissions)

      if (permRows && permRows.length > 0) {
        await (adminClient as any).from("admin_role_permissions").insert(
          permRows.map((p: any) => ({
            role_id: input.roleId,
            permission_id: p.id,
          }))
        )
      }
    }

    await logActivity({
      admin_id: authCheck.adminUser.user_id,
      admin_email: authCheck.adminUser.email,
      action: "role_permissions_updated",
      resource_type: "setting",
      resource_id: input.roleId,
      details: {
        role_slug: roleRow.slug,
        permission_count: safePermissions.length,
        delegated_invite: safePermissions.includes("team.invite"),
        assignable_role_slugs: safeAssignable,
      },
    })

    revalidatePath("/admin/settings/users")
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to update role permissions." }
  }
}

export async function deleteCustomRoleAction(
  roleId: string,
  reassignToRoleSlug?: string
): Promise<{
  success: boolean
  requiresReassignment?: boolean
  assignedCount?: number
  error?: string
}> {
  const authCheck = await requirePermission("team.roles.create")
  if (!authCheck.authorized || !authCheck.access.isSuperAdmin) {
    return {
      success: false,
      error: "Forbidden: Only Super Admins can delete custom roles.",
    }
  }

  try {
    const adminClient = createAdminClient()

    const { data: roleRow, error: fetchError } = await (adminClient as any)
      .from("admin_roles")
      .select("id, name, slug, is_system")
      .eq("id", roleId)
      .maybeSingle()

    if (fetchError || !roleRow) {
      return { success: false, error: "Custom role not found." }
    }

    if (roleRow.is_system) {
      return { success: false, error: "Built-in system roles cannot be deleted." }
    }

    const { data: assignedRows } = await (adminClient as any)
      .from("admin_profile_roles")
      .select("admin_profile_id")
      .eq("role_id", roleId)

    const assignedCount = assignedRows?.length || 0

    if (assignedCount > 0) {
      if (!reassignToRoleSlug) {
        return {
          success: false,
          requiresReassignment: true,
          assignedCount,
          error: `${assignedCount} employee(s) are currently assigned to this role. Select a replacement role first.`,
        }
      }

      const { data: targetRole } = await (adminClient as any)
        .from("admin_roles")
        .select("id, slug, is_active")
        .eq("slug", reassignToRoleSlug)
        .maybeSingle()

      if (!targetRole || !targetRole.is_active || targetRole.id === roleId) {
        return { success: false, error: "Invalid replacement role selected." }
      }

      const profileIds = assignedRows.map((r: any) => r.admin_profile_id)
      const compatEnumRole: AdminRole =
        targetRole.slug === "super_admin" ||
        targetRole.slug === "admin" ||
        targetRole.slug === "manager" ||
        targetRole.slug === "staff"
          ? (targetRole.slug as AdminRole)
          : "manager"

      await (adminClient as any)
        .from("admin_profile_roles")
        .update({
          role_id: targetRole.id,
          assigned_by: authCheck.adminUser.user_id,
          assigned_at: new Date().toISOString(),
        })
        .in("admin_profile_id", profileIds)

      await (adminClient as any)
        .from("admin_profiles")
        .update({ role: compatEnumRole, updated_at: new Date().toISOString() })
        .in("id", profileIds)
    }

    const { error: deleteError } = await (adminClient as any)
      .from("admin_roles")
      .delete()
      .eq("id", roleId)

    if (deleteError) {
      return { success: false, error: deleteError.message }
    }

    await logActivity({
      admin_id: authCheck.adminUser.user_id,
      admin_email: authCheck.adminUser.email,
      action: "custom_role_deleted",
      resource_type: "setting",
      resource_id: roleId,
      details: {
        role_name: roleRow.name,
        role_slug: roleRow.slug,
        reassigned_count: assignedCount,
        reassigned_to: reassignToRoleSlug || null,
      },
    })

    revalidatePath("/admin/settings/users")
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to delete custom role." }
  }
}

export async function assignEmployeeRoleAction(
  targetUserId: string,
  roleSlug: string
): Promise<{ success: boolean; error?: string }> {
  const authCheck = await requirePermission("team.roles.assign")
  if (!authCheck.authorized || !authCheck.access.isSuperAdmin) {
    return {
      success: false,
      error: "Forbidden: Only Super Admins can change employee roles.",
    }
  }

  if (authCheck.adminUser.user_id === targetUserId && roleSlug !== "super_admin") {
    return {
      success: false,
      error: "You cannot demote your own Super Admin account.",
    }
  }

  try {
    const adminClient = createAdminClient()

    const { data: targetProfile, error: profErr } = await (adminClient as any)
      .from("admin_profiles")
      .select("id, user_id, role, is_active")
      .eq("user_id", targetUserId)
      .maybeSingle()

    if (profErr || !targetProfile) {
      return { success: false, error: "Employee profile not found." }
    }

    if (
      targetProfile.role === "super_admin" &&
      targetProfile.is_active &&
      roleSlug !== "super_admin"
    ) {
      const { count } = await (adminClient as any)
        .from("admin_profiles")
        .select("id", { count: "exact", head: true })
        .eq("role", "super_admin")
        .eq("is_active", true)

      if ((count ?? 0) <= 1) {
        return {
          success: false,
          error: "Cannot demote the last remaining active Super Admin.",
        }
      }
    }

    const compatEnumRole: AdminRole =
      roleSlug === "super_admin" ||
      roleSlug === "admin" ||
      roleSlug === "manager" ||
      roleSlug === "staff"
        ? (roleSlug as AdminRole)
        : "manager"

    const { data: roleRow } = await (adminClient as any)
      .from("admin_roles")
      .select("id, slug, name, is_active")
      .eq("slug", roleSlug)
      .maybeSingle()

    if (roleRow && !roleRow.is_active) {
      return { success: false, error: "Selected role is inactive." }
    }

    const { error: updErr } = await (adminClient as any)
      .from("admin_profiles")
      .update({
        role: compatEnumRole,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", targetUserId)

    if (updErr) {
      return { success: false, error: updErr.message }
    }

    if (roleRow?.id) {
      await (adminClient as any)
        .from("admin_profile_roles")
        .upsert(
          {
            admin_profile_id: targetProfile.id,
            role_id: roleRow.id,
            assigned_by: authCheck.adminUser.user_id,
            assigned_at: new Date().toISOString(),
          },
          { onConflict: "admin_profile_id" }
        )
    }

    await logActivity({
      admin_id: authCheck.adminUser.user_id,
      admin_email: authCheck.adminUser.email,
      action: "role_changed",
      resource_type: "user",
      resource_id: targetUserId,
      details: {
        target_user_id: targetUserId,
        previous_role: targetProfile.role,
        new_role_slug: roleSlug,
      },
    })

    revalidatePath("/admin/settings/users")
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to assign role." }
  }
}
