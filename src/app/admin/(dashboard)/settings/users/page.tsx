"use client"

import { useEffect, useState } from "react"
import { AdminUsersSettings } from "@/modules/admin/settings/admin-users-settings"
import { EmployeeWorkspace } from "@/modules/admin/settings/employee-workspace"
import { getMyWorkspaceAccessAction } from "@/lib/actions/admin-rbac"
import type { ResolvedAdminAccess } from "@/lib/auth/rbac-server"
import type { AssignableRoleOption } from "@/modules/admin/settings/inline-invite-panel"

function TeamAccessPageSkeleton() {
  return (
    <div className="-mt-4 space-y-6 animate-pulse">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-[#EAE8E2]">
        <div className="space-y-2">
          <div className="h-7 w-44 rounded-lg bg-[#EAE8E2]" />
          <div className="h-4 w-80 max-w-full rounded bg-[#F0EDE6]" />
        </div>
        <div className="h-10 w-36 rounded-xl bg-[#EAE8E2]" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="rounded-xl border border-[#EAE8E2] bg-white px-4 py-3.5 h-[74px]"
          />
        ))}
      </div>

      <div className="cedar-settings-card h-80 space-y-4">
        <div className="h-5 w-40 rounded bg-[#EAE8E2]" />
        <div className="h-10 w-full rounded-xl bg-[#F5F3EE]" />
        <div className="h-44 w-full rounded-xl bg-[#FAF9F6]" />
      </div>
    </div>
  )
}

export default function AdminUsersPage() {
  const [user, setUser] = useState<{
    id: string
    user_id: string
    email: string
    display_name: string | null
    avatar_url: string | null
    is_active: boolean
  } | null>(null)
  const [access, setAccess] = useState<ResolvedAdminAccess | null>(null)
  const [assignableRoles, setAssignableRoles] = useState<AssignableRoleOption[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    loadWorkspace()
  }, [])

  const loadWorkspace = async () => {
    try {
      const result = await getMyWorkspaceAccessAction()
      if (result.success && result.user && result.access) {
        setUser(result.user)
        setAccess(result.access)
        setAssignableRoles(result.assignableRoles || [])
      }
    } catch (error) {
      console.error("Error loading Team & Access workspace:", error)
    } finally {
      setIsLoading(false)
    }
  }

  if (isLoading) {
    return <TeamAccessPageSkeleton />
  }

  if (!user || !access) {
    return (
      <div className="-mt-4 cedar-settings-card text-center py-12">
        <p className="text-sm font-medium text-[#171717]">
          Unable to load administrator workspace
        </p>
        <p className="text-xs text-[#6B6760] mt-1">
          Please refresh the page or sign in again.
        </p>
      </div>
    )
  }

  return (
    <div className="-mt-4">
      {access.isSuperAdmin ? (
        <AdminUsersSettings
          currentUserId={user.user_id}
          assignableRoles={assignableRoles}
        />
      ) : (
        <EmployeeWorkspace
          user={user}
          access={access}
          assignableRoles={assignableRoles}
        />
      )}
    </div>
  )
}
