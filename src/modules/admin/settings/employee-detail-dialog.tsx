"use client"

import { AdminRole } from "@/lib/admin-auth-client"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Mail, Calendar, Clock, Shield, UserCheck, UserX, Trash2, Loader2 } from "lucide-react"

export interface DirectoryEmployee {
  id: string
  user_id: string
  role: AdminRole
  roleSlug: string
  roleName: string
  is_active: boolean
  approved_by: string | null
  approved_at: string | null
  created_at: string
  last_sign_in_at?: string | null
  email: string
  displayName: string
  initials: string
}

interface EmployeeDetailDialogProps {
  employee: DirectoryEmployee | null
  open: boolean
  onOpenChange: (open: boolean) => void
  isCurrentUser: boolean
  isLastSuperAdmin: boolean
  getRoleLabel: (role: AdminRole | string) => string
  getRoleBadgeColor: (role: AdminRole | string) => string
  formatDate: (iso?: string | null) => string
  onOpenChangeRole: (employee: DirectoryEmployee) => void
  onToggleStatus: (employee: DirectoryEmployee) => void
  onRemoveAccount: (employee: DirectoryEmployee) => void
}

export function EmployeeDetailDialog({
  employee,
  open,
  onOpenChange,
  isCurrentUser,
  isLastSuperAdmin,
  getRoleLabel,
  getRoleBadgeColor,
  formatDate,
  onOpenChangeRole,
  onToggleStatus,
  onRemoveAccount,
}: EmployeeDetailDialogProps) {
  if (!employee) return null

  const canModifyAccess = !isCurrentUser && !isLastSuperAdmin

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-white border-[#EAE8E2]">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold text-[#171717]">
            Employee Details
          </DialogTitle>
          <DialogDescription className="text-xs text-[#77736D]">
            Account profile, access role, and lifecycle controls.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 pt-1">
          {/* Identity header */}
          <div className="flex items-center gap-3.5 p-3.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E2]">
            <div className="h-11 w-11 rounded-full bg-[#FFF4EE] border border-[#F5D0BE] text-[#E85A24] font-semibold text-sm flex items-center justify-center shrink-0">
              {employee.initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-sm font-semibold text-[#171717] truncate">
                  {employee.displayName}
                </p>
                {isCurrentUser && (
                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-stone-200 text-[#171717]">
                    You
                  </span>
                )}
              </div>
              <p className="text-xs text-[#77736D] truncate mt-0.5">
                {employee.email}
              </p>
            </div>
          </div>

          {/* Metadata grid */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl border border-[#EAE8E2] bg-white">
              <span className="text-[11px] text-[#8E8B85] flex items-center gap-1.5 mb-1">
                <Shield className="w-3.5 h-3.5" />
                Role
              </span>
              <span
                className={`inline-flex px-2.5 py-0.5 text-[11px] font-semibold rounded-full border ${getRoleBadgeColor(
                  employee.roleSlug
                )}`}
              >
                {employee.roleName || getRoleLabel(employee.roleSlug)}
              </span>
            </div>

            <div className="p-3 rounded-xl border border-[#EAE8E2] bg-white">
              <span className="text-[11px] text-[#8E8B85] flex items-center gap-1.5 mb-1">
                <UserCheck className="w-3.5 h-3.5" />
                Account Status
              </span>
              {employee.is_active ? (
                <span className="inline-flex items-center px-2.5 py-0.5 text-[11px] font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Active
                </span>
              ) : (
                <span className="inline-flex items-center px-2.5 py-0.5 text-[11px] font-semibold rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                  Suspended
                </span>
              )}
            </div>

            <div className="p-3 rounded-xl border border-[#EAE8E2] bg-white">
              <span className="text-[11px] text-[#8E8B85] flex items-center gap-1.5 mb-1">
                <Calendar className="w-3.5 h-3.5" />
                Joined
              </span>
              <p className="font-medium text-[#171717]">
                {formatDate(employee.created_at)}
              </p>
            </div>

            <div className="p-3 rounded-xl border border-[#EAE8E2] bg-white">
              <span className="text-[11px] text-[#8E8B85] flex items-center gap-1.5 mb-1">
                <Clock className="w-3.5 h-3.5" />
                Last Sign-In
              </span>
              <p className="font-medium text-[#171717]">
                {employee.last_sign_in_at ? formatDate(employee.last_sign_in_at) : "Not recorded"}
              </p>
            </div>
          </div>

          {/* Protection notice */}
          {!canModifyAccess && (
            <div className="rounded-xl bg-[#FAF9F6] border border-[#EAE8E2] p-3 text-xs text-[#6B6760] flex items-start gap-2">
              <Mail className="w-4 h-4 text-[#8E8B85] shrink-0 mt-0.5" />
              <span>
                {isCurrentUser
                  ? "You cannot demote, suspend, or remove your own active Super Admin session."
                  : "This is the last active Super Admin account and cannot be suspended or demoted."}
              </span>
            </div>
          )}

          {/* Authorized Actions & Footer */}
          <div className="pt-3 border-t border-[#EAE8E2] flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {canModifyAccess && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onOpenChange(false)
                      onOpenChangeRole(employee)
                    }}
                    className="px-3 py-1.5 rounded-lg border border-[#EAE8E2] bg-white hover:bg-[#FAF9F6] text-xs font-medium text-[#171717] transition-colors cursor-pointer"
                  >
                    Change Role
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onOpenChange(false)
                      onToggleStatus(employee)
                    }}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      employee.is_active
                        ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                        : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                    }`}
                  >
                    {employee.is_active ? (
                      <>
                        <UserX className="w-3.5 h-3.5" />
                        Deactivate
                      </>
                    ) : (
                      <>
                        <UserCheck className="w-3.5 h-3.5" />
                        Reactivate
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onOpenChange(false)
                      onRemoveAccount(employee)
                    }}
                    className="px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="px-3.5 py-1.5 rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] hover:bg-[#F0EDE6] text-xs font-medium text-[#57534E] transition-colors cursor-pointer ml-auto"
            >
              Close
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

interface ChangeRoleDialogProps {
  employee: DirectoryEmployee | null
  open: boolean
  onOpenChange: (open: boolean) => void
  selectedRole: string
  onRoleChange: (roleSlug: string) => void
  availableRoles: Array<{ slug: string; name: string }>
  isSubmitting: boolean
  onConfirm: () => void
  getRoleLabel: (role: string) => string
}

export function ChangeRoleDialog({
  employee,
  open,
  onOpenChange,
  selectedRole,
  onRoleChange,
  availableRoles,
  isSubmitting,
  onConfirm,
  getRoleLabel,
}: ChangeRoleDialogProps) {
  if (!employee) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-white border-[#EAE8E2]">
        <DialogHeader>
          <DialogTitle className="text-base font-medium text-[#171717]">
            Change Employee Role
          </DialogTitle>
          <DialogDescription className="text-xs text-[#6B6760]">
            Changing an employee&apos;s role immediately updates their administrative access across the portal.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-1">
          <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#EAE8E2] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#171717] truncate">
                {employee.displayName}
              </p>
              <p className="text-[11px] text-[#6B6760] truncate">
                {employee.email}
              </p>
            </div>
            <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-white border border-[#EAE8E2] text-[#57534E] shrink-0">
              Current: {employee.roleName || getRoleLabel(employee.roleSlug)}
            </span>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#57534E] mb-1.5">
              New Role
            </label>
            <Select
              value={selectedRole}
              onValueChange={onRoleChange}
              disabled={isSubmitting}
            >
              <SelectTrigger className="w-full h-11 rounded-xl border-[#EAE8E2] bg-white text-sm">
                <SelectValue placeholder="Select role" />
              </SelectTrigger>
              <SelectContent position="popper" align="start">
                {availableRoles.map((role) => (
                  <SelectItem key={role.slug} value={role.slug}>
                    {role.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedRole === "super_admin" && employee.roleSlug !== "super_admin" && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <strong>High-Privilege Promotion:</strong> Promoting this employee to Super Admin grants unrestricted access to Team &amp; Access, custom roles, and all system settings.
            </div>
          )}

          <div className="flex gap-2.5 pt-2 justify-end border-t border-[#EAE8E2]">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl border border-[#EAE8E2] text-xs font-medium text-[#57534E] hover:bg-[#FAF9F6] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={isSubmitting || selectedRole === employee.roleSlug}
              className="cedar-admin-btn-primary px-4 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Confirm Role Change
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
