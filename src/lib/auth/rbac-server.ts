import { createAdminClient } from "@/lib/supabase/server"
import {
  ALL_PERMISSION_KEYS,
  BUILTIN_ROLE_DEFAULTS,
  PROTECTED_SYSTEM_PERMISSIONS,
} from "@/lib/auth/permissions"
import { requireAdmin, type AdminUserRecord } from "@/lib/auth/require-admin"

export interface ResolvedAdminAccess {
  roleId: string | null
  roleSlug: string
  roleName: string
  roleDescription: string
  isSystemRole: boolean
  isSuperAdmin: boolean
  permissions: string[]
  assignableRoleSlugs: string[]
}

/**
 * Resolves the authenticated admin's effective role, permissions, and delegated invite scope.
 * Falls back safely to built-in role defaults if additive RBAC tables are not yet migrated.
 */
export async function resolveAdminAccess(
  adminUser: AdminUserRecord
): Promise<ResolvedAdminAccess> {
  const builtinDefault =
    BUILTIN_ROLE_DEFAULTS[adminUser.role] || BUILTIN_ROLE_DEFAULTS.staff

  if (adminUser.role === "super_admin") {
    let assignableRoleSlugs: string[] = ["admin", "manager"]
    try {
      const adminClient = createAdminClient()
      const { data: rolesData } = await (adminClient as any)
        .from("admin_roles")
        .select("slug, is_active")
        .eq("is_active", true)
        .neq("slug", "super_admin")
        .neq("slug", "staff")
      if (rolesData && Array.isArray(rolesData) && rolesData.length > 0) {
        assignableRoleSlugs = rolesData.map((r: any) => r.slug)
      }
    } catch {
      // Fallback to built-in assignable roles
    }

    return {
      roleId: null,
      roleSlug: "super_admin",
      roleName: "Super Admin",
      roleDescription: BUILTIN_ROLE_DEFAULTS.super_admin.description,
      isSystemRole: true,
      isSuperAdmin: true,
      permissions: ALL_PERMISSION_KEYS,
      assignableRoleSlugs,
    }
  }

  try {
    const adminClient = createAdminClient()

    // 1. Look up explicit profile -> role assignment
    const { data: profileRole, error: prError } = await (adminClient as any)
      .from("admin_profile_roles")
      .select(
        `
        role_id,
        admin_roles (
          id,
          name,
          slug,
          description,
          is_system,
          is_active,
          assignable_role_slugs
        )
      `
      )
      .eq("admin_profile_id", adminUser.id)
      .maybeSingle()

    if (prError) {
      // Additive tables not yet created or unavailable -> safe built-in fallback
      return {
        roleId: null,
        roleSlug: builtinDefault.slug,
        roleName: builtinDefault.name,
        roleDescription: builtinDefault.description,
        isSystemRole: true,
        isSuperAdmin: false,
        permissions: builtinDefault.permissions,
        assignableRoleSlugs: [],
      }
    }

    let roleRow = profileRole?.admin_roles
    if (!roleRow) {
      // Fall back to matching built-in role row by slug
      const { data: fallbackRole } = await (adminClient as any)
        .from("admin_roles")
        .select("id, name, slug, description, is_system, is_active, assignable_role_slugs")
        .eq("slug", adminUser.role)
        .maybeSingle()
      roleRow = fallbackRole
    }

    if (!roleRow || !roleRow.is_active) {
      return {
        roleId: null,
        roleSlug: builtinDefault.slug,
        roleName: builtinDefault.name,
        roleDescription: builtinDefault.description,
        isSystemRole: true,
        isSuperAdmin: false,
        permissions: builtinDefault.permissions,
        assignableRoleSlugs: [],
      }
    }

    // 2. Fetch granted permissions for this role
    const { data: rpRows, error: rpError } = await (adminClient as any)
      .from("admin_role_permissions")
      .select("admin_permissions ( key )")
      .eq("role_id", roleRow.id)

    if (rpError) {
      return {
        roleId: roleRow.id,
        roleSlug: roleRow.slug,
        roleName: roleRow.name,
        roleDescription: roleRow.description || "",
        isSystemRole: Boolean(roleRow.is_system),
        isSuperAdmin: false,
        permissions: builtinDefault.permissions,
        assignableRoleSlugs: [],
      }
    }

    const grantedKeys: string[] = (rpRows || [])
      .map((row: any) => row?.admin_permissions?.key)
      .filter(
        (key: unknown): key is string =>
          typeof key === "string" && !PROTECTED_SYSTEM_PERMISSIONS.has(key)
      )

    const hasInvitePermission = grantedKeys.includes("team.invite")
    const rawScope: string[] = Array.isArray(roleRow.assignable_role_slugs)
      ? roleRow.assignable_role_slugs
      : []

    const safeAssignableSlugs = hasInvitePermission
      ? rawScope.filter((slug) => slug && slug !== "super_admin")
      : []

    return {
      roleId: roleRow.id,
      roleSlug: roleRow.slug,
      roleName: roleRow.name,
      roleDescription: roleRow.description || "",
      isSystemRole: Boolean(roleRow.is_system),
      isSuperAdmin: false,
      permissions: grantedKeys,
      assignableRoleSlugs: safeAssignableSlugs,
    }
  } catch {
    return {
      roleId: null,
      roleSlug: builtinDefault.slug,
      roleName: builtinDefault.name,
      roleDescription: builtinDefault.description,
      isSystemRole: true,
      isSuperAdmin: false,
      permissions: builtinDefault.permissions,
      assignableRoleSlugs: [],
    }
  }
}

export type RequirePermissionResult =
  | {
      authorized: true
      adminUser: AdminUserRecord
      access: ResolvedAdminAccess
    }
  | {
      authorized: false
      error: string
      status: number
    }

/**
 * Authoritative server-side permission guard.
 * Validates session, active admin profile, and effective permission grant.
 */
export async function requirePermission(
  permissionKey: string
): Promise<RequirePermissionResult> {
  const authCheck = await requireAdmin("staff")
  if (!authCheck.authorized) {
    return authCheck
  }

  const access = await resolveAdminAccess(authCheck.adminUser)

  if (access.isSuperAdmin || access.permissions.includes(permissionKey)) {
    return {
      authorized: true,
      adminUser: authCheck.adminUser,
      access,
    }
  }

  return {
    authorized: false,
    error: `Forbidden: Missing required permission (${permissionKey})`,
    status: 403,
  }
}
