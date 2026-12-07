"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import { useRouter, usePathname } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { checkAdminSessionAction } from "@/lib/actions/admin-auth"
import { AdminLoginView } from "@/components/admin/admin-login-view"
import { AdminAccessDeniedView } from "@/components/admin/admin-access-denied-view"
import { AdminTopNavbar } from "@/components/admin/admin-top-navbar"
import { AdminMobileDock } from "@/components/admin/admin-mobile-dock"
import { QueryProvider } from "@/components/providers/query-provider"
import type { AdminProfile } from "@/lib/admin-auth-client"
import type { AdminNavCounts } from "@/lib/hooks/use-admin-nav-counts"

export type AdminAuthStatus =
  | "authenticated"
  | "unauthenticated"
  | "unauthorized"
  | "inactive"

export interface AdminDashboardShellProps {
  children: React.ReactNode
  initialAuthStatus: AdminAuthStatus
  initialAuthError?: string
  initialProfile?: AdminProfile | null
  initialUser?: { id: string; email?: string } | null
  initialNavCounts?: AdminNavCounts
}

function LoadingScreen() {
  return (
    <div className="cedar-admin-theme min-h-screen w-full bg-[#FAF9F6] flex flex-col animate-pulse">
      <div className="h-[250px] lg:h-[270px] w-full bg-[#1E2420] px-6 lg:px-12 py-6 lg:py-8 flex flex-col justify-between">
        <div className="flex justify-between items-start">
          <div className="space-y-3">
            <div className="h-3 w-32 rounded bg-white/20" />
            <div className="h-9 w-64 rounded bg-white/20" />
          </div>
        </div>
      </div>
      <div className="flex-1 w-full p-6 lg:p-12 space-y-6 bg-[#FAF9F6]" />
    </div>
  )
}

export function AdminDashboardShell({
  children,
  initialAuthStatus,
  initialAuthError = "",
  initialProfile = null,
  initialUser = null,
  initialNavCounts,
}: AdminDashboardShellProps) {
  const router = useRouter()
  const pathname = usePathname()
  const supabase = useMemo(() => createClient(), [])

  const [authStatus, setAuthStatus] = useState<AdminAuthStatus>(initialAuthStatus)
  const [authError, setAuthError] = useState<string>(initialAuthError)

  const authRoutes = [
    "/admin/setup",
    "/admin/recover",
    "/admin/reset-password",
    "/admin/pending",
    "/admin/logout",
    "/admin/invite",
  ]
  const isAuthRoute = authRoutes.some((route) => pathname.startsWith(route))

  const phase2Routes = [
    "/admin/orders",
    "/admin/inventory",
    "/admin/customers",
    "/admin/coupons",
    "/admin/business-verification",
  ]
  const isPhase2Route = phase2Routes.some((route) => pathname.startsWith(route))

  const isRootAdmin = pathname === "/admin" || pathname === "/admin/" || pathname === "/"

  const verifySession = useCallback(async () => {
    try {
      const res = await checkAdminSessionAction()
      if (res.status === "authenticated") {
        setAuthStatus("authenticated")
        setAuthError("")
      } else if (res.status === "inactive") {
        setAuthStatus("inactive")
        setAuthError(
          res.error || "Your administrator account is awaiting approval or has been deactivated."
        )
      } else if (res.status === "unauthorized") {
        setAuthStatus("unauthorized")
        setAuthError(res.error || "Access denied: You do not have administrator permissions.")
      } else {
        setAuthStatus("unauthenticated")
        setAuthError("")
      }
    } catch (error) {
      console.error("[AdminLayout] Auth verification error:", error)
      setAuthStatus("unauthenticated")
    }
  }, [])

  useEffect(() => {
    if (isAuthRoute) return

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "TOKEN_REFRESHED") {
        verifySession()
      }
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [isAuthRoute, verifySession, supabase])

  useEffect(() => {
    if (isPhase2Route) {
      router.replace("/admin")
      return
    }
    if (authStatus === "unauthenticated" && !isRootAdmin && !isAuthRoute) {
      router.push(pathname.startsWith("/admin") ? "/admin" : "/")
    }
  }, [authStatus, isRootAdmin, isAuthRoute, isPhase2Route, pathname, router])

  if (isAuthRoute) {
    return <>{children}</>
  }

  if (isPhase2Route) {
    return <LoadingScreen />
  }

  if (authStatus === "unauthenticated") {
    return (
      <AdminLoginView
        onLoginSuccess={() => {
          verifySession()
          router.push("/admin")
        }}
      />
    )
  }

  if (authStatus === "unauthorized" || authStatus === "inactive") {
    return (
      <AdminAccessDeniedView
        type={authStatus}
        error={authError}
        onSignOut={verifySession}
      />
    )
  }

  if (pathname.startsWith("/admin/settings")) {
    return <QueryProvider>{children}</QueryProvider>
  }

  return (
    <QueryProvider>
      <div className="cedar-admin-theme min-h-screen w-full bg-[#FAF9F6] text-[#171717] flex flex-col">
        <AdminTopNavbar
          initialProfile={initialProfile}
          initialUser={initialUser}
          initialNavCounts={initialNavCounts}
        />

        <main className="relative z-10 flex-1 w-full px-6 sm:px-8 lg:px-10 xl:px-12 pt-8 pb-24 lg:pb-8 bg-[#FAF9F6]">
          <div className="w-full min-w-0">{children}</div>
        </main>

        <AdminMobileDock initialNavCounts={initialNavCounts} />
      </div>
    </QueryProvider>
  )
}
