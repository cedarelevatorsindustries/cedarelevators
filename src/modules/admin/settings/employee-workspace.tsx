"use client"

import { useState, useEffect, useMemo } from "react"
import type { ResolvedAdminAccess } from "@/lib/auth/rbac-server"
import { PERMISSION_GROUPS } from "@/lib/auth/permissions"
import {
  getAdminUsersAction,
  getAdminInvitesAction,
} from "@/lib/actions/admin-auth"
import type { AdminInvite } from "@/lib/admin-auth-server"
import {
  InlineInvitePanel,
  type AssignableRoleOption,
} from "@/modules/admin/settings/inline-invite-panel"
import {
  Shield,
  UserPlus,
  Mail,
  CheckCircle2,
  Users,
  Search,
} from "lucide-react"

interface EmployeeWorkspaceProps {
  user: {
    id: string
    user_id: string
    email: string
    display_name: string | null
    avatar_url: string | null
    is_active: boolean
  }
  access: ResolvedAdminAccess
  assignableRoles: AssignableRoleOption[]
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

export function EmployeeWorkspace({
  user,
  access,
  assignableRoles,
}: EmployeeWorkspaceProps) {
  const canInvite = access.permissions.includes("team.invite")
  const canViewDirectory = access.permissions.includes("team.view")
  const canViewInvites =
    canInvite || access.permissions.includes("team.invites.manage")

  const [showInvitePanel, setShowInvitePanel] = useState(false)
  const [directoryUsers, setDirectoryUsers] = useState<any[]>([])
  const [invites, setInvites] = useState<AdminInvite[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [isLoadingTools, setIsLoadingTools] = useState(
    canViewDirectory || canViewInvites
  )

  const displayName =
    user.display_name?.trim() ||
    user.email.split("@")[0] ||
    "Team Member"

  const grantedGroups = useMemo(() => {
    const grantedSet = new Set(access.permissions)
    return PERMISSION_GROUPS.map((group) => ({
      ...group,
      granted: group.permissions.filter((p) => grantedSet.has(p.key)),
    })).filter((g) => g.granted.length > 0)
  }, [access.permissions])

  const loadToolsData = async () => {
    setIsLoadingTools(true)
    try {
      if (canViewDirectory) {
        const res = await getAdminUsersAction()
        if (res.success && (res as any).data) {
          setDirectoryUsers((res as any).data)
        }
      }
      if (canViewInvites) {
        const invRes = await getAdminInvitesAction()
        if (invRes.success && (invRes as any).data) {
          setInvites((invRes as any).data)
        }
      }
    } finally {
      setIsLoadingTools(false)
    }
  }

  useEffect(() => {
    if (canViewDirectory || canViewInvites) {
      loadToolsData()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canViewDirectory, canViewInvites])

  const filteredDirectory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return directoryUsers
    return directoryUsers.filter((u) => {
      const name = (u.display_name || "").toLowerCase()
      const email = (u.email || "").toLowerCase()
      return name.includes(q) || email.includes(q)
    })
  }, [directoryUsers, searchQuery])

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-[#EAE8E2]">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-medium tracking-tight text-[#171717] leading-tight">
            My Workspace
          </h1>
          <p className="text-xs sm:text-sm text-[#6B6760] mt-1 leading-relaxed">
            View your account, assigned role and available team tools.
          </p>
        </div>

        {canInvite && assignableRoles.length > 0 && (
          <button
            type="button"
            onClick={() => setShowInvitePanel((prev) => !prev)}
            className="cedar-admin-btn-primary h-10 px-4 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-2 cursor-pointer w-fit shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            Invite Employee
          </button>
        )}
      </header>

      {/* Delegated Inline Invitation Panel */}
      {canInvite && (
        <InlineInvitePanel
          open={showInvitePanel}
          onClose={() => setShowInvitePanel(false)}
          assignableRoles={assignableRoles}
          onInvited={loadToolsData}
        />
      )}

      {/* Profile + Access Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* My Profile */}
        <section className="cedar-settings-card lg:col-span-5 space-y-4">
          <div className="border-b border-[#EAE8E2] pb-3">
            <h2 className="text-[15px] font-medium text-[#171717]">
              My Profile
            </h2>
            <p className="text-xs text-[#6B6760] mt-0.5">
              Your authenticated Cedar Elevators administrator identity.
            </p>
          </div>

          <div className="flex items-center gap-3.5 p-3.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E2]">
            {user.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.avatar_url}
                alt={displayName}
                className="h-12 w-12 rounded-full object-cover border border-[#EAE8E2] shrink-0"
              />
            ) : (
              <div className="h-12 w-12 rounded-full bg-[#FFF4EE] border border-[#F5D0BE] text-[#E85A24] font-medium text-sm flex items-center justify-center shrink-0">
                {getInitials(displayName)}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[#171717] truncate">
                {displayName}
              </p>
              <p className="text-xs text-[#6B6760] truncate mt-0.5">
                {user.email}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl border border-[#EAE8E2] bg-white">
              <span className="text-[11px] text-[#8E8B85] block mb-1">
                Account Status
              </span>
              {user.is_active ? (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[11px] font-medium">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                  Active
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200/80 text-[11px] font-medium">
                  Suspended
                </span>
              )}
            </div>
            <div className="p-3 rounded-xl border border-[#EAE8E2] bg-white">
              <span className="text-[11px] text-[#8E8B85] block mb-1">
                Assigned Role
              </span>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#FAF9F6] text-[#171717] border border-[#D6D3CD] text-[11px] font-medium">
                <Shield className="w-3 h-3 text-[#E85A24]" />
                {access.roleName}
              </span>
            </div>
          </div>
        </section>

        {/* My Access */}
        <section className="cedar-settings-card lg:col-span-7 space-y-4">
          <div className="border-b border-[#EAE8E2] pb-3 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-medium text-[#171717]">
                My Access
              </h2>
              <p className="text-xs text-[#6B6760] mt-0.5">
                {access.roleDescription}
              </p>
            </div>
            <span className="text-[11px] font-medium px-2.5 py-1 rounded-md bg-[#FAF9F6] border border-[#EAE8E2] text-[#57534E] shrink-0">
              {access.permissions.length} permissions
            </span>
          </div>

          {grantedGroups.length === 0 ? (
            <p className="text-xs text-[#6B6760] py-4">
              No module permissions are currently assigned to your role.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {grantedGroups.map((group) => (
                <div
                  key={group.id}
                  className="rounded-xl border border-[#EAE8E2] bg-[#FAF9F6] p-3.5 space-y-2"
                >
                  <p className="text-xs font-medium text-[#171717]">
                    {group.title}
                  </p>
                  <ul className="space-y-1">
                    {group.granted.map((perm) => (
                      <li
                        key={perm.key}
                        className="text-[11px] text-[#57534E] flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                        <span>{perm.name}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Team Tools (Rendered strictly when permissions are granted) */}
      {(canViewDirectory || canViewInvites) && (
        <section className="cedar-settings-card space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#EAE8E2] pb-3.5">
            <div>
              <h2 className="text-[15px] font-medium text-[#171717]">
                Team Tools
              </h2>
              <p className="text-xs text-[#6B6760] mt-0.5">
                Delegated team capabilities enabled for your role.
              </p>
            </div>
            {canViewDirectory && (
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-[#8E8B85] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search team members..."
                  className="w-full h-9 pl-9 pr-3 rounded-xl border border-[#EAE8E2] bg-white text-xs text-[#171717] focus:outline-none focus:border-[#E85A24]"
                />
              </div>
            )}
          </div>

          {isLoadingTools ? (
            <div className="py-8 text-center text-xs text-[#6B6760]">
              Loading team tools...
            </div>
          ) : (
            <div className="space-y-4">
              {canViewDirectory && (
                <div className="border border-[#EAE8E2] rounded-xl overflow-hidden bg-white">
                  <div className="px-4 py-2.5 bg-[#FAF9F6] border-b border-[#EAE8E2] flex items-center gap-2">
                    <Users className="w-3.5 h-3.5 text-[#E85A24]" />
                    <span className="text-xs font-medium text-[#171717]">
                      Employee Directory ({filteredDirectory.length})
                    </span>
                  </div>
                  <div className="divide-y divide-[#EAE8E2]">
                    {filteredDirectory.map((emp) => (
                      <div
                        key={emp.id}
                        className="px-4 py-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#171717] truncate">
                            {emp.display_name || emp.email}
                          </p>
                          <p className="text-[11px] text-[#6B6760] truncate">
                            {emp.email}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="px-2 py-0.5 text-[11px] rounded-md border border-[#EAE8E2] bg-[#FAF9F6] text-[#171717]">
                            {emp.role_name || emp.role}
                          </span>
                          <span className="text-[11px] text-[#6B6760] hidden sm:inline">
                            Joined {formatDate(emp.created_at)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {canViewInvites && invites.length > 0 && (
                <div className="border border-[#EAE8E2] rounded-xl overflow-hidden bg-white">
                  <div className="px-4 py-2.5 bg-[#FAF9F6] border-b border-[#EAE8E2] flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-[#E85A24]" />
                    <span className="text-xs font-medium text-[#171717]">
                      Scoped Pending Invitations ({invites.length})
                    </span>
                  </div>
                  <div className="divide-y divide-[#EAE8E2]">
                    {invites.map((inv) => (
                      <div
                        key={inv.id}
                        className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
                      >
                        <span className="font-medium text-[#171717] truncate">
                          {inv.email}
                        </span>
                        <span className="text-[11px] text-[#6B6760] shrink-0">
                          Role: {inv.target_role_slug || inv.role} · Expires{" "}
                          {formatDate(inv.expires_at)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
