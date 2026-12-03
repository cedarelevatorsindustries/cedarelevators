"use client"

import { useState } from "react"
import {
  PERMISSION_GROUPS,
  PROTECTED_SYSTEM_PERMISSIONS,
} from "@/lib/auth/permissions"
import {
  createCustomRoleAction,
  updateCustomRolePermissionsAction,
  deleteCustomRoleAction,
  type RoleRecord,
} from "@/lib/actions/admin-rbac"
import {
  Shield,
  ShieldCheck,
  Plus,
  Pencil,
  Trash2,
  Lock,
  ChevronDown,
  ChevronUp,
  Check,
  X,
  AlertCircle,
} from "lucide-react"
import { toast } from "sonner"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

interface ManageRolesPanelProps {
  roles: RoleRecord[]
  onRolesUpdated: () => Promise<void> | void
  onClose?: () => void
}

export function ManageRolesPanel({
  roles,
  onRolesUpdated,
  onClose,
}: ManageRolesPanelProps) {
  const [editingRole, setEditingRole] = useState<RoleRecord | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [viewingRole, setViewingRole] = useState<RoleRecord | null>(null)

  const [roleName, setRoleName] = useState("")
  const [roleDescription, setRoleDescription] = useState("")
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([])
  const [assignableRoleSlugs, setAssignableRoleSlugs] = useState<string[]>([])
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({})
  const [isSaving, setIsSaving] = useState(false)

  // Reassignment & Confirmation state for deleting a custom role
  const [deleteTarget, setDeleteTarget] = useState<RoleRecord | null>(null)
  const [confirmDeleteRole, setConfirmDeleteRole] = useState<RoleRecord | null>(null)
  const [confirmSaveBuiltIn, setConfirmSaveBuiltIn] = useState(false)
  const [reassignSlug, setReassignSlug] = useState<string>("manager")
  const [isDeleting, setIsDeleting] = useState(false)

  const startCreate = () => {
    setViewingRole(null)
    setEditingRole(null)
    setIsCreating(true)
    setRoleName("")
    setRoleDescription("")
    setSelectedPermissions(["dashboard.view", "quotes.view", "products.view"])
    setAssignableRoleSlugs([])
  }

  const startEdit = (role: RoleRecord) => {
    setViewingRole(null)
    setIsCreating(false)
    setEditingRole(role)
    setRoleName(role.name)
    setRoleDescription(role.description)
    setSelectedPermissions([...role.permissions])
    setAssignableRoleSlugs([...role.assignable_role_slugs])
  }

  const cancelEditor = () => {
    setIsCreating(false)
    setEditingRole(null)
  }

  const togglePermission = (key: string) => {
    if (PROTECTED_SYSTEM_PERMISSIONS.has(key)) return
    setSelectedPermissions((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    )
  }

  const toggleGroup = (groupKeys: string[], selectAll: boolean) => {
    const editableKeys = groupKeys.filter((k) => !PROTECTED_SYSTEM_PERMISSIONS.has(k))
    setSelectedPermissions((prev) => {
      if (selectAll) {
        return Array.from(new Set([...prev, ...editableKeys]))
      }
      return prev.filter((k) => !editableKeys.includes(k))
    })
  }

  const toggleAssignableSlug = (slug: string) => {
    setAssignableRoleSlugs((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    )
  }

  const executeSaveRole = async () => {
    if (isSaving) return
    setIsSaving(true)

    try {
      if (isCreating) {
        const res = await createCustomRoleAction({
          name: roleName,
          description: roleDescription,
          permissionKeys: selectedPermissions,
          assignableRoleSlugs,
        })
        if (!res.success) {
          toast.error(res.error || "Failed to create role")
          return
        }
        toast.success(`Custom role "${roleName.trim()}" created`)
        setIsCreating(false)
        await onRolesUpdated()
      } else if (editingRole) {
        const res = await updateCustomRolePermissionsAction({
          roleId: editingRole.id,
          name: editingRole.is_system ? undefined : roleName,
          description: roleDescription,
          permissionKeys: selectedPermissions,
          assignableRoleSlugs,
        })
        if (!res.success) {
          toast.error(res.error || "Failed to update role")
          return
        }
        toast.success(`Permissions updated for "${editingRole.name}"`)
        setEditingRole(null)
        await onRolesUpdated()
      }
    } finally {
      setIsSaving(false)
      setConfirmSaveBuiltIn(false)
    }
  }

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isSaving) return
    if (editingRole?.is_system || selectedPermissions.includes("team.invite")) {
      setConfirmSaveBuiltIn(true)
      return
    }
    await executeSaveRole()
  }

  const handleDeleteRole = async (role: RoleRecord, replacementSlug?: string) => {
    if (isDeleting) return
    setIsDeleting(true)
    try {
      const res = await deleteCustomRoleAction(role.id, replacementSlug)
      if (!res.success) {
        if (res.requiresReassignment) {
          setDeleteTarget(role)
          const fallback = roles.find(
            (r) => r.id !== role.id && r.slug !== "super_admin" && r.slug !== "staff"
          )
          setReassignSlug(fallback?.slug || "manager")
          return
        }
        toast.error(res.error || "Failed to delete custom role")
        return
      }
      toast.success(`Custom role "${role.name}" deleted`)
      setDeleteTarget(null)
      await onRolesUpdated()
    } finally {
      setIsDeleting(false)
    }
  }

  const hasInvitePerm = selectedPermissions.includes("team.invite")
  const delegatableRoles = roles.filter(
    (r) => r.is_active && r.slug !== "super_admin" && r.slug !== "staff"
  )

  return (
    <section className="cedar-settings-card space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#EAE8E2] pb-4">
        <div>
          <h2 className="text-[15px] font-medium text-[#171717]">
            Roles &amp; Permissions
          </h2>
          <p className="text-xs text-[#6B6760] mt-0.5">
            Configure built-in roles, create custom roles, and delegate invitation scope.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!isCreating && !editingRole && (
            <button
              type="button"
              onClick={startCreate}
              className="cedar-admin-btn-primary h-9 px-3.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Create Custom Role
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-3.5 rounded-xl border border-[#EAE8E2] bg-[#FAF9F6] hover:bg-[#F0EDE6] text-xs font-medium text-[#57534E] cursor-pointer"
            >
              Back to Directory
            </button>
          )}
        </div>
      </div>

      {/* Inline Role Editor (Create or Edit) */}
      {(isCreating || editingRole) && (
        <form
          onSubmit={handleSaveRole}
          className="rounded-xl border border-[#EAE8E2] bg-[#FAF9F6] p-4 sm:p-5 space-y-5"
        >
          <div className="flex items-center justify-between gap-3 border-b border-[#EAE8E2] pb-3">
            <div>
              <h3 className="text-sm font-medium text-[#171717]">
                {isCreating
                  ? "Create Custom Role"
                  : `Edit Role: ${editingRole?.name}`}
              </h3>
              <p className="text-[11px] text-[#6B6760] mt-0.5">
                {editingRole?.is_system
                  ? "Built-in role name is locked. Select module permissions below."
                  : "Define role identity and granular module permissions."}
              </p>
            </div>
            <button
              type="button"
              onClick={cancelEditor}
              className="h-8 w-8 rounded-lg border border-[#EAE8E2] bg-white text-[#57534E] inline-flex items-center justify-center cursor-pointer"
              aria-label="Cancel role editor"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[#57534E] mb-1.5">
                Role Name <span className="text-[#E85A24]">*</span>
              </label>
              <input
                type="text"
                value={roleName}
                onChange={(e) => setRoleName(e.target.value)}
                placeholder="e.g. Catalogue Manager"
                disabled={isSaving || Boolean(editingRole?.is_system)}
                required
                className="w-full h-10 px-3 rounded-xl border border-[#EAE8E2] bg-white text-xs text-[#171717] disabled:bg-[#F4F2EC] focus:outline-none focus:border-[#E85A24]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#57534E] mb-1.5">
                Description
              </label>
              <input
                type="text"
                value={roleDescription}
                onChange={(e) => setRoleDescription(e.target.value)}
                placeholder="Short summary of responsibilities"
                disabled={isSaving}
                className="w-full h-10 px-3 rounded-xl border border-[#EAE8E2] bg-white text-xs text-[#171717] focus:outline-none focus:border-[#E85A24]"
              />
            </div>
          </div>

          {/* Grouped Permission Checkboxes */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#171717]">
                Module Permissions ({selectedPermissions.length} selected)
              </span>
              <span className="text-[11px] text-[#8E8B85]">
                System-protected permissions require Super Admin
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {PERMISSION_GROUPS.map((group) => {
                const isCollapsed = Boolean(collapsedGroups[group.id])
                const editableInGroup = group.permissions.filter(
                  (p) => !PROTECTED_SYSTEM_PERMISSIONS.has(p.key)
                )
                const allSelected =
                  editableInGroup.length > 0 &&
                  editableInGroup.every((p) => selectedPermissions.includes(p.key))

                return (
                  <div
                    key={group.id}
                    className="rounded-xl border border-[#EAE8E2] bg-white overflow-hidden"
                  >
                    <div className="px-3.5 py-2.5 bg-[#FAF9F6]/70 border-b border-[#EAE8E2] flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setCollapsedGroups((prev) => ({
                            ...prev,
                            [group.id]: !prev[group.id],
                          }))
                        }
                        className="text-left min-w-0 flex items-center gap-1.5 cursor-pointer"
                      >
                        {isCollapsed ? (
                          <ChevronDown className="w-3.5 h-3.5 text-[#6B6760] shrink-0" />
                        ) : (
                          <ChevronUp className="w-3.5 h-3.5 text-[#6B6760] shrink-0" />
                        )}
                        <div>
                          <p className="text-xs font-medium text-[#171717]">
                            {group.title}
                          </p>
                          <p className="text-[10px] text-[#8E8B85] truncate">
                            {group.description}
                          </p>
                        </div>
                      </button>

                      {editableInGroup.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            toggleGroup(
                              editableInGroup.map((p) => p.key),
                              !allSelected
                            )
                          }
                          className="text-[11px] font-medium text-[#E85A24] hover:underline shrink-0 cursor-pointer"
                        >
                          {allSelected ? "Deselect All" : "Select All"}
                        </button>
                      )}
                    </div>

                    {!isCollapsed && (
                      <div className="p-3 space-y-2">
                        {group.permissions.map((perm) => {
                          const isProtected = Boolean(perm.systemProtected)
                          const checked = selectedPermissions.includes(perm.key)
                          return (
                            <label
                              key={perm.key}
                              className={`flex items-start gap-2.5 text-xs ${
                                isProtected
                                  ? "opacity-60 cursor-not-allowed"
                                  : "cursor-pointer"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={isProtected || isSaving}
                                onChange={() => togglePermission(perm.key)}
                                className="mt-0.5 rounded border-[#D6D3CD] text-[#E85A24] focus:ring-[#E85A24]"
                              />
                              <div className="min-w-0 flex-1">
                                <span className="font-medium text-[#171717] flex items-center gap-1.5">
                                  {perm.name}
                                  {isProtected && (
                                    <Lock className="w-3 h-3 text-[#8E8B85]" />
                                  )}
                                </span>
                                <span className="block text-[11px] text-[#6B6760]">
                                  {perm.description}
                                </span>
                              </div>
                            </label>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {/* Delegated Invitation Scope */}
          {hasInvitePerm && (
            <div className="rounded-xl border border-[#E85A24]/30 bg-white p-3.5 space-y-2.5">
              <div>
                <p className="text-xs font-medium text-[#171717]">
                  Delegated Invitation Scope (team.invite)
                </p>
                <p className="text-[11px] text-[#6B6760]">
                  Select which roles employees with this role are allowed to invite. Super Admin can never be delegated.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {delegatableRoles.map((r) => {
                  const active = assignableRoleSlugs.includes(r.slug)
                  return (
                    <button
                      key={r.slug}
                      type="button"
                      onClick={() => toggleAssignableSlug(r.slug)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        active
                          ? "border-[#E85A24] bg-[#FFF4EE] text-[#C2410C]"
                          : "border-[#EAE8E2] bg-[#FAF9F6] text-[#57534E]"
                      }`}
                    >
                      {active && <Check className="w-3 h-3" />}
                      {r.name}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2 border-t border-[#EAE8E2]">
            <button
              type="button"
              onClick={cancelEditor}
              disabled={isSaving}
              className="h-9 px-4 rounded-xl border border-[#EAE8E2] bg-white text-xs font-medium text-[#57534E] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="cedar-admin-btn-primary h-9 px-4 rounded-xl text-xs font-medium cursor-pointer disabled:opacity-50"
            >
              {isSaving
                ? "Saving..."
                : isCreating
                  ? "Save Custom Role"
                  : "Save Changes"}
            </button>
          </div>
        </form>
      )}

      {/* Reassignment Warning for Deleting Custom Role */}
      {deleteTarget && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-3">
          <div className="flex items-start gap-2 text-xs text-amber-900">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">
                Reassign employees before deleting &ldquo;{deleteTarget.name}&rdquo;
              </p>
              <p className="mt-0.5">
                {deleteTarget.assigned_count} employee(s) currently have this role. Choose a replacement role:
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Select value={reassignSlug} onValueChange={setReassignSlug}>
              <SelectTrigger className="h-9 w-52 bg-white border-amber-300 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {roles
                  .filter(
                    (r) =>
                      r.id !== deleteTarget.id &&
                      r.is_active &&
                      r.slug !== "super_admin" &&
                      r.slug !== "staff"
                  )
                  .map((r) => (
                    <SelectItem key={r.slug} value={r.slug}>
                      {r.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>

            <button
              type="button"
              disabled={isDeleting}
              onClick={() => handleDeleteRole(deleteTarget, reassignSlug)}
              className="h-9 px-3.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium cursor-pointer"
            >
              {isDeleting ? "Reassigning..." : "Reassign & Delete Role"}
            </button>
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="h-9 px-3 rounded-lg border border-amber-300 bg-white text-xs font-medium text-amber-900 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Role List Table */}
      <div className="border border-[#EAE8E2] rounded-xl overflow-hidden bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#FAF9F6] border-b border-[#EAE8E2]">
              <tr>
                <th className="px-4 py-2.5 text-[11px] font-medium text-[#6B6760] uppercase tracking-wider">
                  Role
                </th>
                <th className="px-4 py-2.5 text-[11px] font-medium text-[#6B6760] uppercase tracking-wider">
                  Type
                </th>
                <th className="px-4 py-2.5 text-[11px] font-medium text-[#6B6760] uppercase tracking-wider">
                  Employees
                </th>
                <th className="px-4 py-2.5 text-[11px] font-medium text-[#6B6760] uppercase tracking-wider">
                  Permissions
                </th>
                <th className="px-4 py-2.5 text-right text-[11px] font-medium text-[#6B6760] uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE8E2]">
              {roles
                .filter((r) => r.slug !== "staff")
                .map((role) => (
                  <tr key={role.id} className="hover:bg-[#FAF9F6]/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {role.slug === "super_admin" ? (
                          <ShieldCheck className="w-4 h-4 text-[#E85A24] shrink-0" />
                        ) : (
                          <Shield className="w-4 h-4 text-[#6B6760] shrink-0" />
                        )}
                        <div>
                          <p className="text-[13px] font-medium text-[#171717]">
                            {role.name}
                          </p>
                          <p className="text-[11px] text-[#6B6760]">
                            {role.description || "Custom administrative role"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 text-[11px] font-medium rounded-md border ${
                          role.is_system
                            ? "bg-[#FAF9F6] text-[#57534E] border-[#EAE8E2]"
                            : "bg-orange-50 text-[#C2410C] border-orange-200"
                        }`}
                      >
                        {role.is_system ? "Built-in" : "Custom"}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-[#171717] tabular-nums">
                      {role.assigned_count}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-[#6B6760] tabular-nums">
                      {role.permissions.length}
                      {role.permissions.includes("team.invite") && (
                        <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Can Invite
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setViewingRole(
                              viewingRole?.id === role.id ? null : role
                            )
                          }
                          className="px-2.5 py-1 rounded-lg border border-[#EAE8E2] bg-white hover:bg-[#FAF9F6] text-[11px] font-medium text-[#171717] cursor-pointer"
                        >
                          {viewingRole?.id === role.id ? "Hide" : "View"}
                        </button>
                        {role.slug !== "super_admin" && (
                          <button
                            type="button"
                            onClick={() => startEdit(role)}
                            className="p-1.5 rounded-lg border border-[#EAE8E2] bg-white hover:bg-[#FAF9F6] text-[#57534E] cursor-pointer"
                            title="Edit Role Permissions"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {!role.is_system && (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteRole(role)}
                            className="p-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer"
                            title="Delete Custom Role"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inline Read-only Permission Viewer */}
      {viewingRole && (
        <div className="rounded-xl border border-[#EAE8E2] bg-[#FAF9F6] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-medium text-[#171717]">
              Permissions for {viewingRole.name} ({viewingRole.permissions.length})
            </h4>
            <button
              type="button"
              onClick={() => setViewingRole(null)}
              className="text-xs text-[#6B6760] hover:text-[#171717] cursor-pointer"
            >
              Close
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {viewingRole.permissions.map((key) => (
              <span
                key={key}
                className="px-2 py-0.5 rounded-md bg-white border border-[#EAE8E2] text-[11px] text-[#57534E]"
              >
                {key}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Confirmation Dialog: Delete Custom Role */}
      <AlertDialog
        open={Boolean(confirmDeleteRole)}
        onOpenChange={(open) => !isDeleting && !open && setConfirmDeleteRole(null)}
      >
        <AlertDialogContent className="bg-white border-[#EAE8E2]">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Custom Role</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete the custom role{" "}
              <strong>{confirmDeleteRole?.name}</strong>?{" "}
              {confirmDeleteRole && confirmDeleteRole.assigned_count > 0
                ? `${confirmDeleteRole.assigned_count} assigned employee(s) will need to be reassigned first.`
                : "This action cannot be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={isDeleting}
              onClick={async () => {
                if (!confirmDeleteRole) return
                const target = confirmDeleteRole
                setConfirmDeleteRole(null)
                await handleDeleteRole(target)
              }}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {isDeleting ? "Deleting..." : "Delete Role"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirmation Dialog: Built-in Role / Delegated Invite Permission Update */}
      <AlertDialog
        open={confirmSaveBuiltIn}
        onOpenChange={(open) => !isSaving && setConfirmSaveBuiltIn(open)}
      >
        <AlertDialogContent className="bg-white border-[#EAE8E2]">
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Sensitive Role Update</AlertDialogTitle>
            <AlertDialogDescription>
              {editingRole?.is_system
                ? `You are modifying permissions for the built-in "${editingRole.name}" role. All employees assigned to this role will be affected immediately.`
                : "This role includes delegated employee invitation permissions (team.invite). Verify the selected assignable roles before saving."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSaving}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={isSaving}
              onClick={executeSaveRole}
              className="bg-[#E85A24] hover:bg-[#D14E1B] text-white"
            >
              {isSaving ? "Saving..." : "Confirm & Save"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
