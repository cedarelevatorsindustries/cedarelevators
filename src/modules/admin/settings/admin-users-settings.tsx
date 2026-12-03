"use client"

import { useState, useEffect, useMemo } from "react"
import {
  approveAdminAction,
  revokeAdminAction,
  getAdminUsersAction,
  getAdminInvitesAction,
  revokeAdminInviteAction,
  resendAdminInviteAction,
  deleteAdminUserAction,
} from "@/lib/actions/admin-auth"
import {
  getAllRolesAction,
  assignEmployeeRoleAction,
  type RoleRecord,
} from "@/lib/actions/admin-rbac"
import { AdminInvite } from "@/lib/admin-auth-server"
import {
  Shield,
  ShieldCheck,
  UserPlus,
  Mail,
  AlertCircle,
  Trash2,
  RefreshCw,
  Search,
  MoreHorizontal,
  Eye,
  UserCog,
  UserX,
  UserCheck,
  X,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
} from "lucide-react"
import { toast } from "sonner"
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  RolesPermissionsDialog,
  SUPPORTED_ROLES,
} from "@/modules/admin/settings/roles-permissions-card"
import { TeamMetricsStrip } from "@/modules/admin/settings/team-metrics-strip"
import {
  InlineInvitePanel,
  type AssignableRoleOption,
} from "@/modules/admin/settings/inline-invite-panel"
import { ManageRolesPanel } from "@/modules/admin/settings/manage-roles-panel"
import {
  EmployeeDetailDialog,
  ChangeRoleDialog,
  type DirectoryEmployee,
} from "@/modules/admin/settings/employee-detail-dialog"

interface AdminUsersSettingsProps {
  currentUserId?: string
  assignableRoles?: AssignableRoleOption[]
}

function deriveFallbackName(email: string): string {
  if (!email || email === "Unknown" || !email.includes("@")) return "Team Member"
  const local = email.split("@")[0]
  return (
    local
      .replace(/[._-]+/g, " ")
      .trim()
      .split(/\s+/)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ") || "Team Member"
  )
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "TM"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function formatDate(iso?: string | null): string {
  if (!iso) return "—"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "—"
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

function DirectorySkeletonRows() {
  return (
    <div className="divide-y divide-[#EAE8E2]">
      {[1, 2, 3, 4].map((row) => (
        <div
          key={row}
          className="px-4 py-3.5 flex items-center justify-between gap-4 animate-pulse"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="h-9 w-9 rounded-full bg-[#F0EDE6] shrink-0" />
            <div className="space-y-1.5 min-w-0 flex-1">
              <div className="h-3.5 w-36 rounded bg-[#EAE8E2]" />
              <div className="h-3 w-48 max-w-full rounded bg-[#F5F3EE]" />
            </div>
          </div>
          <div className="hidden sm:block h-5 w-20 rounded-full bg-[#F0EDE6]" />
          <div className="hidden sm:block h-5 w-16 rounded-full bg-[#F0EDE6]" />
          <div className="hidden md:block h-3.5 w-20 rounded bg-[#F5F3EE]" />
          <div className="h-7 w-7 rounded-lg bg-[#F5F3EE]" />
        </div>
      ))}
    </div>
  )
}

export function AdminUsersSettings({
  currentUserId,
  assignableRoles: initialAssignableRoles,
}: AdminUsersSettingsProps) {
  const [adminUsers, setAdminUsers] = useState<DirectoryEmployee[]>([])
  const [pendingInvites, setPendingInvites] = useState<AdminInvite[]>([])
  const [roles, setRoles] = useState<RoleRecord[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [invitesError, setInvitesError] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<"active" | "pending">("active")

  // Search & Filter state (preserved across tab switches)
  const [searchQuery, setSearchQuery] = useState("")
  const [roleFilter, setRoleFilter] = useState<string>("all")
  const [statusFilter, setStatusFilter] = useState<string>("all")

  // Mobile expandable row state
  const [expandedMobileIds, setExpandedMobileIds] = useState<Record<string, boolean>>({})

  // Panels & Dialogs
  const [showInvitePanel, setShowInvitePanel] = useState(false)
  const [showManageRoles, setShowManageRoles] = useState(false)
  const [showPermissionsDialog, setShowPermissionsDialog] = useState(false)

  const [detailEmployee, setDetailEmployee] = useState<DirectoryEmployee | null>(null)
  const [inviteDetail, setInviteDetail] = useState<AdminInvite | null>(null)
  const [roleTarget, setRoleTarget] = useState<DirectoryEmployee | null>(null)
  const [selectedNewRole, setSelectedNewRole] = useState<string>("manager")
  const [isUpdatingRole, setIsUpdatingRole] = useState(false)

  // Confirmation dialog state
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean
    type:
      | "reactivate"
      | "deactivate"
      | "delete"
      | "revoke_invite"
      | "resend_invite"
      | null
    userId?: string
    inviteId?: string
    displayName?: string
    email?: string
  }>({
    open: false,
    type: null,
  })
  const [isConfirming, setIsConfirming] = useState(false)

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    setIsLoading(true)
    setLoadError(null)
    setInvitesError(null)
    await Promise.all([loadAdminUsers(), loadPendingInvites(), loadRoles()])
    setIsLoading(false)
  }

  const loadRoles = async () => {
    try {
      const res = await getAllRolesAction()
      if (res.success && res.roles) {
        setRoles(res.roles)
      }
    } catch {
      // Non-fatal
    }
  }

  const loadAdminUsers = async () => {
    try {
      const result = await getAdminUsersAction()
      if (!result.success || !(result as any).data) {
        setLoadError(result.error || "Failed to load employee directory.")
        return
      }

      const users: DirectoryEmployee[] = (result as any).data.map((profile: any) => {
        const metadata = profile.raw_user_meta_data || {}
        const resolvedEmail = profile.email || "Unknown"
        const rawName =
          profile.display_name ||
          metadata.full_name ||
          metadata.name ||
          (metadata.first_name
            ? `${metadata.first_name} ${metadata.last_name || ""}`.trim()
            : null)
        const displayName =
          rawName &&
          rawName.trim() &&
          rawName.trim().toLowerCase() !== resolvedEmail.toLowerCase()
            ? rawName.trim()
            : deriveFallbackName(resolvedEmail)

        const roleSlug = profile.role_slug || profile.role
        const roleName = profile.role_name || getRoleLabel(roleSlug)

        return {
          id: profile.id,
          user_id: profile.user_id,
          role: profile.role,
          roleSlug,
          roleName,
          is_active: Boolean(profile.is_active),
          approved_by: profile.approved_by,
          approved_at: profile.approved_at,
          created_at: profile.created_at,
          last_sign_in_at: profile.last_sign_in_at || null,
          email: resolvedEmail,
          displayName,
          initials: getInitials(displayName),
        }
      })
      setAdminUsers(users)
    } catch (error: any) {
      setLoadError(error?.message || "Failed to load employee directory.")
    }
  }

  const loadPendingInvites = async () => {
    try {
      const result = await getAdminInvitesAction()
      if (result.success && (result as any).data) {
        setPendingInvites((result as any).data as AdminInvite[])
      } else if (result.error) {
        setInvitesError(result.error)
      }
    } catch (error: any) {
      setInvitesError(error?.message || "Failed to load pending invitations.")
    }
  }

  const activeMembersCount = useMemo(
    () => adminUsers.filter((u) => u.is_active).length,
    [adminUsers]
  )

  const validPendingInvitesCount = useMemo(
    () =>
      pendingInvites.filter(
        (inv) => new Date(inv.expires_at).getTime() > Date.now()
      ).length,
    [pendingInvites]
  )

  const activeSuperAdminCount = useMemo(
    () => adminUsers.filter((u) => u.role === "super_admin" && u.is_active).length,
    [adminUsers]
  )

  const configuredRolesCount = useMemo(() => {
    const active = roles.filter((r) => r.is_active && r.slug !== "staff")
    return active.length > 0 ? active.length : SUPPORTED_ROLES.length
  }, [roles])

  const assignableRoleOptions: AssignableRoleOption[] = useMemo(() => {
    const activeNonSuper = roles
      .filter((r) => r.is_active && r.slug !== "super_admin" && r.slug !== "staff")
      .map((r) => ({ slug: r.slug, name: r.name, description: r.description }))

    if (activeNonSuper.length > 0) return activeNonSuper
    if (initialAssignableRoles && initialAssignableRoles.length > 0) {
      return initialAssignableRoles
    }
    return [
      { slug: "manager", name: "Manager" },
      { slug: "admin", name: "Admin" },
    ]
  }, [roles, initialAssignableRoles])

  const allAssignableForChangeRole = useMemo(() => {
    const active = roles
      .filter((r) => r.is_active && r.slug !== "staff")
      .map((r) => ({ slug: r.slug, name: r.name }))
    if (active.length > 0) return active
    return [
      { slug: "manager", name: "Manager" },
      { slug: "admin", name: "Admin" },
      { slug: "super_admin", name: "Super Admin" },
    ]
  }, [roles])

  const roleFilterOptions = useMemo(() => {
    const map = new Map<string, string>()
    for (const r of roles) {
      if (r.slug !== "staff") map.set(r.slug, r.name)
    }
    if (map.size === 0) {
      map.set("super_admin", "Super Admin")
      map.set("admin", "Admin")
      map.set("manager", "Manager")
    }
    for (const emp of adminUsers) {
      if (!map.has(emp.roleSlug)) {
        map.set(emp.roleSlug, emp.roleName)
      }
    }
    return Array.from(map.entries()).map(([slug, name]) => ({ slug, name }))
  }, [roles, adminUsers])

  const filteredEmployees = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    return adminUsers.filter((emp) => {
      if (query) {
        const matchesName = emp.displayName.toLowerCase().includes(query)
        const matchesEmail = emp.email.toLowerCase().includes(query)
        if (!matchesName && !matchesEmail) return false
      }
      if (roleFilter !== "all" && emp.roleSlug !== roleFilter) return false
      if (statusFilter === "active" && !emp.is_active) return false
      if (statusFilter === "suspended" && emp.is_active) return false
      return true
    })
  }, [adminUsers, searchQuery, roleFilter, statusFilter])

  const filteredInvites = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    return pendingInvites.filter((inv) => {
      const derivedName = deriveFallbackName(inv.email).toLowerCase()
      const inviteRoleSlug = inv.target_role_slug || inv.role
      if (query) {
        const matchesName = derivedName.includes(query)
        const matchesEmail = inv.email.toLowerCase().includes(query)
        if (!matchesName && !matchesEmail) return false
      }
      if (roleFilter !== "all" && inviteRoleSlug !== roleFilter) return false
      return true
    })
  }, [pendingInvites, searchQuery, roleFilter])

  const hasActiveFilters =
    searchQuery.trim() !== "" || roleFilter !== "all" || statusFilter !== "all"

  const clearFilters = () => {
    setSearchQuery("")
    setRoleFilter("all")
    setStatusFilter("all")
  }

  const toggleMobileExpand = (id: string) => {
    setExpandedMobileIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const executeConfirmAction = async () => {
    if (!confirmDialog.type || isConfirming) return
    setIsConfirming(true)

    try {
      if (confirmDialog.type === "resend_invite" && confirmDialog.inviteId) {
        const result = await resendAdminInviteAction(confirmDialog.inviteId)
        if (!result.success) {
          toast.error(result.error || "Failed to resend invitation")
          return
        }

        const emailSent = (result as any).emailSent
        const emailError = (result as any).emailError
        const token = (result as any).token

        if (emailSent) {
          toast.success("Invitation email resent successfully")
        } else {
          toast.warning(
            `Invitation token refreshed, but email delivery failed${
              emailError ? `: ${emailError}` : "."
            }`
          )
        }

        if (token) {
          const inviteLink = `${window.location.origin}/admin/invite/${token}`
          toast.message("Updated Invite Link", {
            description: "Copy this refreshed single-use link if needed.",
            action: {
              label: "Copy Link",
              onClick: () => {
                navigator.clipboard.writeText(inviteLink)
                toast.success("Invite link copied!")
              },
            },
            duration: 10000,
          })
        }
        await loadPendingInvites()
      } else if (confirmDialog.type === "revoke_invite" && confirmDialog.inviteId) {
        const result = await revokeAdminInviteAction(confirmDialog.inviteId)
        if (!result.success) {
          toast.error(result.error || "Failed to revoke invitation")
          return
        }
        toast.success("Invitation revoked")
        await loadPendingInvites()
      } else if (confirmDialog.type === "reactivate" && confirmDialog.userId) {
        const result = await approveAdminAction(confirmDialog.userId)
        if (!result.success) {
          toast.error(result.error || "Failed to reactivate account")
          return
        }
        toast.success("Employee account reactivated")
        await loadAdminUsers()
      } else if (confirmDialog.type === "deactivate" && confirmDialog.userId) {
        const result = await revokeAdminAction(confirmDialog.userId)
        if (!result.success) {
          toast.error(result.error || "Failed to deactivate account")
          return
        }
        toast.success("Employee account deactivated")
        await loadAdminUsers()
      } else if (confirmDialog.type === "delete" && confirmDialog.userId) {
        const result = await deleteAdminUserAction(confirmDialog.userId)
        if (!result.success) {
          toast.error(result.error || "Failed to remove employee")
          return
        }
        toast.success("Employee account removed")
        await Promise.all([loadAdminUsers(), loadRoles()])
      }
    } catch {
      toast.error("An unexpected error occurred")
    } finally {
      setIsConfirming(false)
      setConfirmDialog({ open: false, type: null })
    }
  }

  const handleConfirmRoleChange = async () => {
    if (!roleTarget || isUpdatingRole) return
    setIsUpdatingRole(true)
    try {
      const result = await assignEmployeeRoleAction(
        roleTarget.user_id,
        selectedNewRole
      )
      if (!result.success) {
        toast.error(result.error || "Failed to update role")
        return
      }
      toast.success(`Role updated to ${getRoleLabel(selectedNewRole)}`)
      setRoleTarget(null)
      await Promise.all([loadAdminUsers(), loadRoles()])
    } catch {
      toast.error("An unexpected error occurred")
    } finally {
      setIsUpdatingRole(false)
    }
  }

  const getRoleBadgeColor = (roleSlug: string) => {
    switch (roleSlug) {
      case "super_admin":
        return "bg-orange-50/80 text-[#C2410C] border-orange-200/80"
      case "admin":
        return "bg-[#FAF9F6] text-[#171717] border-[#D6D3CD]"
      case "manager":
        return "bg-slate-50 text-slate-700 border-slate-200"
      case "staff":
        return "bg-stone-50 text-stone-600 border-stone-200"
      default:
        return "bg-orange-50/40 text-[#9A3412] border-orange-200/60"
    }
  }

  const getRoleLabel = (roleSlug: string) => {
    const found = roles.find((r) => r.slug === roleSlug)
    if (found) return found.name
    return roleSlug
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ")
  }

  const isProtectedEmployee = (emp: DirectoryEmployee) => {
    const isSelf = Boolean(currentUserId && emp.user_id === currentUserId)
    const isLastSuper =
      emp.role === "super_admin" && emp.is_active && activeSuperAdminCount <= 1
    return { isSelf, isLastSuper, canModify: !isSelf && !isLastSuper }
  }

  return (
    <div className="space-y-6">
      {/* 1. Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-[#EAE8E2]">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-medium tracking-tight text-[#171717] leading-tight">
            Team &amp; Access
          </h1>
          <p className="text-xs sm:text-sm text-[#6B6760] mt-1 leading-relaxed">
            Manage employees, invitations, administrative roles and permissions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowManageRoles((prev) => !prev)}
            className={`h-10 px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              showManageRoles
                ? "border-[#E85A24] bg-[#FFF4EE] text-[#C2410C]"
                : "border-[#EAE8E2] bg-white hover:bg-[#FAF9F6] text-[#171717]"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Manage Roles
          </button>

          <button
            type="button"
            onClick={() => setShowInvitePanel((prev) => !prev)}
            className="cedar-admin-btn-primary h-10 px-4 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            data-testid="invite-admin-button"
          >
            <UserPlus className="w-4 h-4" />
            Invite Employee
          </button>
        </div>
      </header>

      {/* 2. Inline Expandable Invitation Panel (No Modal) */}
      <InlineInvitePanel
        open={showInvitePanel}
        onClose={() => setShowInvitePanel(false)}
        assignableRoles={assignableRoleOptions}
        onInvited={async () => {
          await loadPendingInvites()
          setViewMode("pending")
        }}
      />

      {/* 3. Compact Overview Metrics */}
      <TeamMetricsStrip
        activeMembersCount={activeMembersCount}
        validPendingInvitesCount={validPendingInvitesCount}
        supportedRolesCount={configuredRolesCount}
        isLoading={isLoading}
      />

      {/* Optional Manage Roles Panel */}
      {showManageRoles && (
        <ManageRolesPanel
          roles={roles}
          onRolesUpdated={async () => {
            await Promise.all([loadRoles(), loadAdminUsers()])
          }}
          onClose={() => setShowManageRoles(false)}
        />
      )}

      {/* 4. Employee Directory (Primary Focus) */}
      <section className="cedar-settings-card space-y-4">
        {/* Section Heading + View Permissions Action */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-medium text-[#171717]">
              Employee Directory
            </h2>
            <p className="text-xs text-[#6B6760] mt-0.5">
              Manage employee accounts, assigned roles and administrative access.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowPermissionsDialog(true)}
            className="h-9 px-3.5 rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] hover:bg-[#F2EFE9] text-xs font-medium text-[#171717] inline-flex items-center gap-1.5 w-fit shrink-0 transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#E85A24]" />
            View Permissions
          </button>
        </div>

        {/* Single-Row Desktop Directory Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center md:flex-nowrap gap-2.5 pt-1">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#8E8B85] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search employees by name or email..."
              aria-label="Search employees by name or email"
              className="w-full h-10 pl-9 pr-8 rounded-xl border border-[#EAE8E2] bg-white text-xs text-[#171717] placeholder:text-[#9B9790] focus:outline-none focus:border-[#E85A24] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8E8B85] hover:text-[#171717] cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="h-10 w-[145px] shrink-0 rounded-xl border-[#EAE8E2] bg-white text-xs">
                <SelectValue placeholder="All Roles" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Roles</SelectItem>
                {roleFilterOptions.map((r) => (
                  <SelectItem key={r.slug} value={r.slug}>
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={statusFilter}
              onValueChange={setStatusFilter}
              disabled={viewMode !== "active"}
            >
              <SelectTrigger className="h-10 w-[135px] shrink-0 rounded-xl border-[#EAE8E2] bg-white text-xs">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="suspended">Suspended</SelectItem>
              </SelectContent>
            </Select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="h-10 px-3 shrink-0 rounded-xl border border-[#EAE8E2] bg-[#FAF9F6] hover:bg-[#F0EDE6] text-xs font-medium text-[#57534E] transition-colors cursor-pointer whitespace-nowrap"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Underline Tabs */}
        <div className="flex border-b border-[#EAE8E2] gap-6 overflow-x-auto">
          <button
            type="button"
            onClick={() => setViewMode("active")}
            className={`pb-2.5 text-xs font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === "active"
                ? "border-[#E85A24] text-[#E85A24]"
                : "border-transparent text-[#6B6760] hover:text-[#171717]"
            }`}
          >
            Active Members ({adminUsers.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode("pending")}
            className={`pb-2.5 text-xs font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === "pending"
                ? "border-[#E85A24] text-[#E85A24]"
                : "border-transparent text-[#6B6760] hover:text-[#171717]"
            }`}
          >
            Pending Invitations ({pendingInvites.length})
          </button>
        </div>

        {/* Error Banners */}
        {loadError && viewMode === "active" && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{loadError}</span>
            </div>
            <button
              type="button"
              onClick={loadData}
              className="font-medium underline hover:no-underline cursor-pointer shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {invitesError && viewMode === "pending" && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{invitesError}</span>
            </div>
            <button
              type="button"
              onClick={loadData}
              className="font-medium underline hover:no-underline cursor-pointer shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {/* Active Members Content */}
        {viewMode === "active" && (
          <div className="border border-[#EAE8E2] rounded-xl overflow-hidden bg-white">
            {isLoading ? (
              <DirectorySkeletonRows />
            ) : adminUsers.length === 0 ? (
              <div className="py-12 px-4 text-center">
                <Shield className="w-8 h-8 text-[#A09B94] mx-auto mb-2.5" />
                <p className="text-sm font-medium text-[#171717]">
                  No active employees available
                </p>
                <p className="text-xs text-[#6B6760] mt-1">
                  Invite an administrator or manager to grant portal access.
                </p>
                <button
                  type="button"
                  onClick={() => setShowInvitePanel(true)}
                  className="mt-4 cedar-admin-btn-primary px-4 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Invite Employee
                </button>
              </div>
            ) : filteredEmployees.length === 0 ? (
              <div className="py-12 px-4 text-center">
                <Search className="w-8 h-8 text-[#A09B94] mx-auto mb-2.5" />
                <p className="text-sm font-medium text-[#171717]">
                  No employees match your search.
                </p>
                <p className="text-xs text-[#6B6760] mt-1">
                  Try clearing your search or adjusting the active filters.
                </p>
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-3.5 px-3.5 py-1.5 rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] hover:bg-[#F0EDE6] text-xs font-medium text-[#171717] cursor-pointer"
                >
                  Clear search
                </button>
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-[#FAF9F6] border-b border-[#EAE8E2]">
                      <tr>
                        <th className="px-4 py-2.5 text-[11px] font-medium text-[#6B6760] uppercase tracking-wider">
                          Employee
                        </th>
                        <th className="px-4 py-2.5 text-[11px] font-medium text-[#6B6760] uppercase tracking-wider">
                          Role
                        </th>
                        <th className="px-4 py-2.5 text-[11px] font-medium text-[#6B6760] uppercase tracking-wider">
                          Status
                        </th>
                        <th className="px-4 py-2.5 text-[11px] font-medium text-[#6B6760] uppercase tracking-wider">
                          Joined
                        </th>
                        <th className="px-4 py-2.5 text-right text-[11px] font-medium text-[#6B6760] uppercase tracking-wider">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAE8E2]">
                      {filteredEmployees.map((emp) => {
                        const { isSelf, canModify } = isProtectedEmployee(emp)
                        return (
                          <tr
                            key={emp.id}
                            onClick={() => setDetailEmployee(emp)}
                            className="hover:bg-[#FAF9F6]/90 transition-colors cursor-pointer"
                          >
                            <td className="px-4 py-3 whitespace-nowrap">
                              <div className="flex items-center gap-3">
                                <div className="h-9 w-9 rounded-full bg-[#FFF4EE] border border-[#F5D0BE] text-[#E85A24] text-xs font-medium flex items-center justify-center shrink-0">
                                  {emp.initials}
                                </div>
                                <div className="min-w-0">
                                  <div className="text-[13px] font-medium text-[#171717] flex items-center gap-1.5">
                                    <span className="truncate">{emp.displayName}</span>
                                    {isSelf && (
                                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-[#FAF9F6] text-[#6B6760] border border-[#EAE8E2]">
                                        You
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-xs text-[#6B6760] truncate">
                                    {emp.email}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span
                                className={`px-2.5 py-0.5 inline-flex text-[11px] font-medium rounded-md border ${getRoleBadgeColor(
                                  emp.roleSlug
                                )}`}
                              >
                                {emp.roleName}
                              </span>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              {emp.is_active ? (
                                <span className="px-2.5 py-0.5 inline-flex items-center gap-1.5 text-[11px] font-medium rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                                  Active
                                </span>
                              ) : (
                                <span className="px-2.5 py-0.5 inline-flex items-center gap-1.5 text-[11px] font-medium rounded-md bg-amber-50 text-amber-800 border border-amber-200/80">
                                  <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
                                  Suspended
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-xs text-[#6B6760]">
                              {formatDate(emp.created_at)}
                            </td>
                            <td
                              className="px-4 py-3 whitespace-nowrap text-right"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <button
                                    type="button"
                                    className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-transparent hover:border-[#EAE8E2] hover:bg-[#FAF9F6] text-[#57534E] transition-colors cursor-pointer"
                                    aria-label={`Actions for ${emp.displayName}`}
                                  >
                                    <MoreHorizontal className="w-4 h-4" />
                                  </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-48">
                                  <DropdownMenuItem onClick={() => setDetailEmployee(emp)}>
                                    <Eye className="w-4 h-4 mr-2 text-[#6B6760]" />
                                    View Details
                                  </DropdownMenuItem>

                                  {canModify && (
                                    <>
                                      <DropdownMenuItem
                                        onClick={() => {
                                          setSelectedNewRole(emp.roleSlug)
                                          setRoleTarget(emp)
                                        }}
                                      >
                                        <UserCog className="w-4 h-4 mr-2 text-[#6B6760]" />
                                        Change Role
                                      </DropdownMenuItem>

                                      <DropdownMenuItem
                                        onClick={() =>
                                          setConfirmDialog({
                                            open: true,
                                            type: emp.is_active ? "deactivate" : "reactivate",
                                            userId: emp.user_id,
                                            displayName: emp.displayName,
                                            email: emp.email,
                                          })
                                        }
                                      >
                                        {emp.is_active ? (
                                          <>
                                            <UserX className="w-4 h-4 mr-2 text-amber-700" />
                                            Deactivate Account
                                          </>
                                        ) : (
                                          <>
                                            <UserCheck className="w-4 h-4 mr-2 text-emerald-700" />
                                            Reactivate Account
                                          </>
                                        )}
                                      </DropdownMenuItem>

                                      <DropdownMenuSeparator />

                                      <DropdownMenuItem
                                        className="text-red-600 focus:text-red-700"
                                        onClick={() =>
                                          setConfirmDialog({
                                            open: true,
                                            type: "delete",
                                            userId: emp.user_id,
                                            displayName: emp.displayName,
                                            email: emp.email,
                                          })
                                        }
                                      >
                                        <Trash2 className="w-4 h-4 mr-2" />
                                        Remove Account
                                      </DropdownMenuItem>
                                    </>
                                  )}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Responsive Employee Cards */}
                <div className="md:hidden divide-y divide-[#EAE8E2]">
                  {filteredEmployees.map((emp) => {
                    const { isSelf, canModify } = isProtectedEmployee(emp)
                    const isExpanded = Boolean(expandedMobileIds[emp.id])

                    return (
                      <div key={emp.id} className="p-3.5 space-y-2.5">
                        <div className="flex items-start justify-between gap-2.5">
                          <div
                            onClick={() => setDetailEmployee(emp)}
                            className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer"
                          >
                            <div className="h-9 w-9 rounded-full bg-[#FFF4EE] border border-[#F5D0BE] text-[#E85A24] text-xs font-medium flex items-center justify-center shrink-0">
                              {emp.initials}
                            </div>
                            <div className="min-w-0">
                              <p className="text-[13px] font-medium text-[#171717] truncate">
                                {emp.displayName} {isSelf ? "(You)" : ""}
                              </p>
                              <p className="text-xs text-[#6B6760] truncate">
                                {emp.email}
                              </p>
                            </div>
                          </div>

                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-[#EAE8E2] bg-white text-[#57534E] shrink-0"
                                aria-label={`Actions for ${emp.displayName}`}
                              >
                                <MoreHorizontal className="w-4 h-4" />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              <DropdownMenuItem onClick={() => setDetailEmployee(emp)}>
                                <Eye className="w-4 h-4 mr-2" />
                                View Details
                              </DropdownMenuItem>
                              {canModify && (
                                <>
                                  <DropdownMenuItem
                                    onClick={() => {
                                      setSelectedNewRole(emp.roleSlug)
                                      setRoleTarget(emp)
                                    }}
                                  >
                                    <UserCog className="w-4 h-4 mr-2" />
                                    Change Role
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() =>
                                      setConfirmDialog({
                                        open: true,
                                        type: emp.is_active ? "deactivate" : "reactivate",
                                        userId: emp.user_id,
                                        displayName: emp.displayName,
                                        email: emp.email,
                                      })
                                    }
                                  >
                                    {emp.is_active ? (
                                      <>
                                        <UserX className="w-4 h-4 mr-2" />
                                        Deactivate Account
                                      </>
                                    ) : (
                                      <>
                                        <UserCheck className="w-4 h-4 mr-2" />
                                        Reactivate Account
                                      </>
                                    )}
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    className="text-red-600"
                                    onClick={() =>
                                      setConfirmDialog({
                                        open: true,
                                        type: "delete",
                                        userId: emp.user_id,
                                        displayName: emp.displayName,
                                        email: emp.email,
                                      })
                                    }
                                  >
                                    <Trash2 className="w-4 h-4 mr-2" />
                                    Remove Account
                                  </DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>

                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`px-2 py-0.5 font-medium rounded-md border ${getRoleBadgeColor(
                                emp.roleSlug
                              )}`}
                            >
                              {emp.roleName}
                            </span>
                            {emp.is_active ? (
                              <span className="px-2 py-0.5 font-medium rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                                Active
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 font-medium rounded-md bg-amber-50 text-amber-800 border border-amber-200/80">
                                Suspended
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => toggleMobileExpand(emp.id)}
                            className="inline-flex items-center gap-1 text-[#6B6760] hover:text-[#171717] py-1"
                          >
                            <span>{isExpanded ? "Less" : "More"}</span>
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>

                        {isExpanded && (
                          <div className="pt-2 border-t border-[#EAE8E2] grid grid-cols-2 gap-2 text-[11px] text-[#6B6760]">
                            <div>
                              <span className="block text-[#8E8B85]">Joined</span>
                              <span className="text-[#171717] font-medium">
                                {formatDate(emp.created_at)}
                              </span>
                            </div>
                            <div>
                              <span className="block text-[#8E8B85]">Last Sign-In</span>
                              <span className="text-[#171717] font-medium">
                                {emp.last_sign_in_at
                                  ? formatDate(emp.last_sign_in_at)
                                  : "Not recorded"}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {/* Pending Invitations Content */}
        {viewMode === "pending" && (
          <div className="border border-[#EAE8E2] rounded-xl overflow-hidden bg-white">
            {isLoading ? (
              <DirectorySkeletonRows />
            ) : pendingInvites.length === 0 ? (
              <div className="py-12 px-4 text-center">
                <Mail className="w-8 h-8 text-[#A09B94] mx-auto mb-2.5" />
                <p className="text-sm font-medium text-[#171717]">
                  No pending invitations
                </p>
                <p className="text-xs text-[#6B6760] mt-1">
                  Sent invitations awaiting acceptance will appear here.
                </p>
              </div>
            ) : filteredInvites.length === 0 ? (
              <div className="py-12 px-4 text-center">
                <Search className="w-8 h-8 text-[#A09B94] mx-auto mb-2.5" />
                <p className="text-sm font-medium text-[#171717]">
                  No employees match your search.
                </p>
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-3 px-3.5 py-1.5 rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] text-xs font-medium text-[#171717] cursor-pointer"
                >
                  Clear search
                </button>
              </div>
            ) : (
              <>
                {/* Desktop Pending Invites Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-[#FAF9F6] border-b border-[#EAE8E2]">
                      <tr>
                        <th className="px-4 py-2.5 text-[11px] font-medium text-[#6B6760] uppercase tracking-wider">
                          Employee
                        </th>
                        <th className="px-4 py-2.5 text-[11px] font-medium text-[#6B6760] uppercase tracking-wider">
                          Email
                        </th>
                        <th className="px-4 py-2.5 text-[11px] font-medium text-[#6B6760] uppercase tracking-wider">
                          Assigned Role
                        </th>
                        <th className="px-4 py-2.5 text-[11px] font-medium text-[#6B6760] uppercase tracking-wider">
                          Invited Date
                        </th>
                        <th className="px-4 py-2.5 text-[11px] font-medium text-[#6B6760] uppercase tracking-wider">
                          Invitation Status
                        </th>
                        <th className="px-4 py-2.5 text-right text-[11px] font-medium text-[#6B6760] uppercase tracking-wider">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAE8E2]">
                      {filteredInvites.map((invite) => {
                        const isExpired =
                          new Date(invite.expires_at).getTime() <= Date.now()
                        const inviteName = deriveFallbackName(invite.email)
                        const inviteRoleSlug = invite.target_role_slug || invite.role
                        return (
                          <tr
                            key={invite.id}
                            onClick={() => setInviteDetail(invite)}
                            className="hover:bg-[#FAF9F6]/90 transition-colors cursor-pointer"
                          >
                            <td className="px-4 py-3 whitespace-nowrap">
                              <div className="flex items-center gap-3">
                                <div className="h-8 w-8 rounded-full bg-[#FAF9F6] border border-[#EAE8E2] text-[#6B6760] text-[11px] font-medium flex items-center justify-center shrink-0">
                                  {getInitials(inviteName)}
                                </div>
                                <span className="text-[13px] font-medium text-[#171717]">
                                  {inviteName}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-xs text-[#6B6760]">
                              {invite.email}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span
                                className={`px-2.5 py-0.5 inline-flex text-[11px] font-medium rounded-md border ${getRoleBadgeColor(
                                  inviteRoleSlug
                                )}`}
                              >
                                {getRoleLabel(inviteRoleSlug)}
                              </span>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-xs text-[#6B6760]">
                              {formatDate(invite.created_at)}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              {isExpired ? (
                                <span className="px-2.5 py-0.5 inline-flex items-center gap-1.5 text-[11px] font-medium rounded-md bg-red-50 text-red-700 border border-red-200/80">
                                  <span className="h-1.5 w-1.5 rounded-full bg-red-600" />
                                  Expired
                                </span>
                              ) : (
                                <span className="px-2.5 py-0.5 inline-flex items-center gap-1.5 text-[11px] font-medium rounded-md bg-amber-50 text-amber-800 border border-amber-200/80">
                                  <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
                                  Pending
                                </span>
                              )}
                            </td>
                            <td
                              className="px-4 py-3 whitespace-nowrap text-right"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <button
                                    type="button"
                                    className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-transparent hover:border-[#EAE8E2] hover:bg-[#FAF9F6] text-[#57534E] cursor-pointer"
                                    aria-label={`Invitation actions for ${invite.email}`}
                                  >
                                    <MoreHorizontal className="w-4 h-4" />
                                  </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-48">
                                  <DropdownMenuItem onClick={() => setInviteDetail(invite)}>
                                    <Eye className="w-4 h-4 mr-2 text-[#6B6760]" />
                                    View Invitation Details
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() =>
                                      setConfirmDialog({
                                        open: true,
                                        type: "resend_invite",
                                        inviteId: invite.id,
                                        email: invite.email,
                                      })
                                    }
                                  >
                                    <RefreshCw className="w-4 h-4 mr-2 text-[#6B6760]" />
                                    Resend Invitation
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    className="text-red-600 focus:text-red-700"
                                    onClick={() =>
                                      setConfirmDialog({
                                        open: true,
                                        type: "revoke_invite",
                                        inviteId: invite.id,
                                        email: invite.email,
                                      })
                                    }
                                  >
                                    <Trash2 className="w-4 h-4 mr-2" />
                                    Revoke Invitation
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Pending Invitations Cards */}
                <div className="md:hidden divide-y divide-[#EAE8E2]">
                  {filteredInvites.map((invite) => {
                    const isExpired =
                      new Date(invite.expires_at).getTime() <= Date.now()
                    const inviteName = deriveFallbackName(invite.email)
                    const inviteRoleSlug = invite.target_role_slug || invite.role
                    return (
                      <div key={invite.id} className="p-3.5 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div
                            onClick={() => setInviteDetail(invite)}
                            className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer"
                          >
                            <div className="h-9 w-9 rounded-full bg-[#FAF9F6] border border-[#EAE8E2] text-[#6B6760] text-xs font-medium flex items-center justify-center shrink-0">
                              {getInitials(inviteName)}
                            </div>
                            <div className="min-w-0">
                              <p className="text-[13px] font-medium text-[#171717] truncate">
                                {inviteName}
                              </p>
                              <p className="text-xs text-[#6B6760] truncate">
                                {invite.email}
                              </p>
                            </div>
                          </div>

                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-[#EAE8E2] bg-white text-[#57534E] shrink-0"
                                aria-label={`Invitation actions for ${invite.email}`}
                              >
                                <MoreHorizontal className="w-4 h-4" />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              <DropdownMenuItem onClick={() => setInviteDetail(invite)}>
                                <Eye className="w-4 h-4 mr-2" />
                                View Details
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() =>
                                  setConfirmDialog({
                                    open: true,
                                    type: "resend_invite",
                                    inviteId: invite.id,
                                    email: invite.email,
                                  })
                                }
                              >
                                <RefreshCw className="w-4 h-4 mr-2" />
                                Resend Invitation
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                className="text-red-600"
                                onClick={() =>
                                  setConfirmDialog({
                                    open: true,
                                    type: "revoke_invite",
                                    inviteId: invite.id,
                                    email: invite.email,
                                  })
                                }
                              >
                                <Trash2 className="w-4 h-4 mr-2" />
                                Revoke Invitation
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 font-medium rounded-md border ${getRoleBadgeColor(
                                inviteRoleSlug
                              )}`}
                            >
                              {getRoleLabel(inviteRoleSlug)}
                            </span>
                            <span
                              className={`px-2 py-0.5 font-medium rounded-md border ${
                                isExpired
                                  ? "bg-red-50 text-red-700 border-red-200/80"
                                  : "bg-amber-50 text-amber-800 border-amber-200/80"
                              }`}
                            >
                              {isExpired ? "Expired" : "Pending"}
                            </span>
                          </div>
                          <span className="text-[#6B6760]">
                            Invited {formatDate(invite.created_at)}
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </>
            )}
          </div>
        )}
      </section>

      {/* Roles & Permissions Dialog */}
      <RolesPermissionsDialog
        open={showPermissionsDialog}
        onOpenChange={setShowPermissionsDialog}
      />

      {/* Invite Details Modal */}
      <Dialog
        open={Boolean(inviteDetail)}
        onOpenChange={(open) => !open && setInviteDetail(null)}
      >
        <DialogContent className="sm:max-w-md bg-white border-[#EAE8E2]">
          <DialogHeader>
            <DialogTitle className="text-base font-medium text-[#171717]">
              Invitation Details
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6B6760]">
              Single-use onboarding invitation status and metadata.
            </DialogDescription>
          </DialogHeader>
          {inviteDetail && (
            <div className="space-y-3 text-xs pt-1">
              <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#EAE8E2] space-y-1">
                <span className="text-[11px] text-[#8E8B85]">Recipient Email</span>
                <p className="font-medium text-[#171717]">{inviteDetail.email}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl border border-[#EAE8E2]">
                  <span className="text-[11px] text-[#8E8B85] block mb-1">
                    Assigned Role
                  </span>
                  <span
                    className={`px-2.5 py-0.5 inline-flex text-[11px] font-medium rounded-md border ${getRoleBadgeColor(
                      inviteDetail.target_role_slug || inviteDetail.role
                    )}`}
                  >
                    {getRoleLabel(inviteDetail.target_role_slug || inviteDetail.role)}
                  </span>
                </div>
                <div className="p-3 rounded-xl border border-[#EAE8E2]">
                  <span className="text-[11px] text-[#8E8B85] block mb-1">
                    Invited By
                  </span>
                  <p className="font-medium text-[#171717] truncate">
                    {inviteDetail.inviter_email || "System"}
                  </p>
                </div>
                <div className="p-3 rounded-xl border border-[#EAE8E2]">
                  <span className="text-[11px] text-[#8E8B85] block mb-1">
                    Invited Date
                  </span>
                  <p className="font-medium text-[#171717]">
                    {formatDate(inviteDetail.created_at)}
                  </p>
                </div>
                <div className="p-3 rounded-xl border border-[#EAE8E2]">
                  <span className="text-[11px] text-[#8E8B85] block mb-1">
                    Expires
                  </span>
                  <p className="font-medium text-[#171717]">
                    {formatDate(inviteDetail.expires_at)}
                  </p>
                </div>
              </div>
              <div className="pt-2 border-t border-[#EAE8E2] flex justify-end">
                <button
                  type="button"
                  onClick={() => setInviteDetail(null)}
                  className="px-3.5 py-1.5 rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] hover:bg-[#F0EDE6] text-xs font-medium text-[#57534E] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Employee Details Dialog */}
      <EmployeeDetailDialog
        employee={detailEmployee}
        open={Boolean(detailEmployee)}
        onOpenChange={(open) => !open && setDetailEmployee(null)}
        isCurrentUser={Boolean(
          detailEmployee && currentUserId && detailEmployee.user_id === currentUserId
        )}
        isLastSuperAdmin={Boolean(
          detailEmployee &&
            detailEmployee.role === "super_admin" &&
            detailEmployee.is_active &&
            activeSuperAdminCount <= 1
        )}
        getRoleLabel={getRoleLabel}
        getRoleBadgeColor={getRoleBadgeColor}
        formatDate={formatDate}
        onOpenChangeRole={(emp) => {
          setSelectedNewRole(emp.roleSlug)
          setRoleTarget(emp)
        }}
        onToggleStatus={(emp) =>
          setConfirmDialog({
            open: true,
            type: emp.is_active ? "deactivate" : "reactivate",
            userId: emp.user_id,
            displayName: emp.displayName,
            email: emp.email,
          })
        }
        onRemoveAccount={(emp) =>
          setConfirmDialog({
            open: true,
            type: "delete",
            userId: emp.user_id,
            displayName: emp.displayName,
            email: emp.email,
          })
        }
      />

      {/* Change Role Dialog */}
      <ChangeRoleDialog
        employee={roleTarget}
        open={Boolean(roleTarget)}
        onOpenChange={(open) => !open && setRoleTarget(null)}
        selectedRole={selectedNewRole}
        onRoleChange={setSelectedNewRole}
        availableRoles={allAssignableForChangeRole}
        isSubmitting={isUpdatingRole}
        onConfirm={handleConfirmRoleChange}
        getRoleLabel={getRoleLabel}
      />

      {/* Confirmation Dialog */}
      <AlertDialog
        open={confirmDialog.open}
        onOpenChange={(open) =>
          !isConfirming && !open && setConfirmDialog({ open: false, type: null })
        }
      >
        <AlertDialogContent className="bg-white border-[#EAE8E2]">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmDialog.type === "reactivate" && "Reactivate Employee Account"}
              {confirmDialog.type === "deactivate" && "Deactivate Employee Account"}
              {confirmDialog.type === "delete" && "Remove Employee Account"}
              {confirmDialog.type === "revoke_invite" && "Revoke Invitation"}
              {confirmDialog.type === "resend_invite" && "Resend Invitation"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmDialog.type === "reactivate" &&
                `Restore admin portal access for ${confirmDialog.displayName || confirmDialog.email}?`}
              {confirmDialog.type === "deactivate" &&
                `Deactivate ${confirmDialog.displayName || confirmDialog.email}? They will immediately be blocked from all protected admin operations.`}
              {confirmDialog.type === "delete" &&
                `Permanently remove ${confirmDialog.displayName || confirmDialog.email} from the administrator directory? This action cannot be undone.`}
              {confirmDialog.type === "revoke_invite" &&
                `Revoke the invitation for ${confirmDialog.email}? The existing invitation link will be invalidated immediately.`}
              {confirmDialog.type === "resend_invite" &&
                `Generate a fresh 72-hour invitation link and resend the email to ${confirmDialog.email}?`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isConfirming}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={isConfirming}
              onClick={executeConfirmAction}
              className={
                confirmDialog.type === "delete" || confirmDialog.type === "revoke_invite"
                  ? "bg-red-600 hover:bg-red-700 text-white"
                  : confirmDialog.type === "deactivate"
                    ? "bg-amber-600 hover:bg-amber-700 text-white"
                    : "bg-[#E85A24] hover:bg-[#D14E1B] text-white"
              }
            >
              {isConfirming ? "Processing..." : "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
