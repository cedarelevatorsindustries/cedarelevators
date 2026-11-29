"use client"

import { useState, useEffect, useCallback } from "react"
import { useRouter, usePathname } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { checkAdminSessionAction } from "@/lib/actions/admin-auth"
import { AdminLoginView } from "@/components/admin/admin-login-view"
import { AdminAccessDeniedView } from "@/components/admin/admin-access-denied-view"
import { AdminTopNavbar } from "@/components/admin/admin-top-navbar"
import { Sidebar } from "@/components/common/sidebar"
import { Sheet, SheetContent } from "@/components/ui/sheet"
import { QueryProvider } from "@/components/providers/query-provider"
import { Menu } from "lucide-react"

function LoadingScreen() {
  return (
    <div className="cedar-admin-theme min-h-screen w-full bg-[#FAF9F6] flex flex-col animate-pulse">
      {/* Banner Skeleton (Edge-to-Edge Full Screen) */}
      <div className="h-[250px] lg:h-[270px] w-full bg-[#1E2420] px-6 lg:px-12 py-6 lg:py-8 flex flex-col justify-between">
        <div className="flex justify-between items-start">
          <div className="space-y-3">
            <div className="h-3 w-32 rounded bg-white/20" />
            <div className="h-9 w-64 rounded bg-white/20" />
            <div className="flex gap-2">
              <div className="h-6 w-24 rounded-full bg-white/10" />
              <div className="h-6 w-32 rounded-full bg-white/10" />
            </div>
          </div>
          <div className="flex gap-2">
            <div className="h-9 w-9 rounded-full bg-white/15" />
            <div className="h-9 w-9 rounded-full bg-white/15" />
            <div className="h-9 w-9 rounded-full bg-white/15" />
          </div>
        </div>
        <div className="flex justify-between items-center pt-4">
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-8 w-20 rounded-lg bg-white/15" />
            ))}
          </div>
          <div className="h-8 w-28 rounded-full bg-white/20" />
        </div>
      </div>

      {/* Content Skeleton */}
      <div className="flex-1 w-full p-6 lg:p-12 space-y-6 bg-[#FAF9F6]">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="cedar-admin-metric-card h-28 space-y-3">
              <div className="h-3.5 w-24 rounded bg-[#EAE8E2]" />
              <div className="h-7 w-16 rounded bg-[#DCD8CE]" />
            </div>
          ))}
        </div>
        <div className="cedar-admin-card h-80 p-6 space-y-4">
          <div className="h-5 w-40 rounded bg-[#EAE8E2]" />
          <div className="h-56 w-full rounded-lg bg-[#F9F8F5]" />
        </div>
      </div>
    </div>
  )
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const router = useRouter()
  const pathname = usePathname()
  const supabase = createClient()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [authStatus, setAuthStatus] = useState<
    'loading' | 'authenticated' | 'unauthenticated' | 'unauthorized' | 'inactive'
  >('loading')
  const [authError, setAuthError] = useState<string>('')

  // Specific admin utility routes that bypass dashboard layout
  const authRoutes = ['/admin/setup', '/admin/recover', '/admin/reset-password', '/admin/pending', '/admin/logout', '/admin/invite']
  const isAuthRoute = authRoutes.some(route => pathname.startsWith(route))

  // Dormant Phase 2 e-commerce routes deferred from Phase 1 release
  const phase2Routes = ['/admin/orders', '/admin/inventory', '/admin/customers', '/admin/coupons', '/admin/business-verification']
  const isPhase2Route = phase2Routes.some(route => pathname.startsWith(route))

  const isRootAdmin = pathname === '/admin' || pathname === '/admin/' || pathname === '/'

  const verifySession = useCallback(async () => {
    try {
      const res = await checkAdminSessionAction()
      if (res.status === 'authenticated') {
        setAuthStatus('authenticated')
        setAuthError('')
      } else if (res.status === 'inactive') {
        setAuthStatus('inactive')
        setAuthError(res.error || 'Your administrator account is awaiting approval or has been deactivated.')
      } else if (res.status === 'unauthorized') {
        setAuthStatus('unauthorized')
        setAuthError(res.error || 'Access denied: You do not have administrator permissions.')
      } else {
        setAuthStatus('unauthenticated')
        setAuthError('')
      }
    } catch (err: any) {
      console.error('[AdminLayout] Session verification error:', err)
      setAuthStatus('unauthenticated')
    }
  }, [])

  useEffect(() => {
    if (isAuthRoute) {
      setAuthStatus('authenticated')
      return
    }

    verifySession()

    // Listen to Supabase client auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event) => {
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        await verifySession()
      } else if (event === 'SIGNED_OUT') {
        setAuthStatus('unauthenticated')
      }
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [pathname, isAuthRoute, verifySession, supabase])

  // Redirect unauthenticated visitors attempting to access inner admin sub-routes
  useEffect(() => {
    if (isPhase2Route) {
      router.replace('/admin')
      return
    }
    if (authStatus === 'unauthenticated' && !isRootAdmin && !isAuthRoute) {
      router.push(pathname.startsWith('/admin') ? '/admin' : '/')
    }
  }, [authStatus, isRootAdmin, isAuthRoute, isPhase2Route, pathname, router])

  // If it's a utility auth route (recover, invite, etc.), render directly
  if (isAuthRoute) {
    return <>{children}</>
  }

  // If user attempted to access a deferred Phase 2 route, don't flash content while redirecting
  if (isPhase2Route) {
    return <LoadingScreen />
  }

  // Show loading state while verifying
  if (authStatus === 'loading') {
    return <LoadingScreen />
  }

  // Unauthenticated visitor on root admin path -> render Supabase login UI directly
  if (authStatus === 'unauthenticated') {
    return (
      <AdminLoginView
        onLoginSuccess={() => {
          verifySession()
          router.push('/admin')
        }}
      />
    )
  }

  // Unauthorized visitor (e.g. ordinary customer) or inactive admin -> render access denied view
  if (authStatus === 'unauthorized' || authStatus === 'inactive') {
    return <AdminAccessDeniedView type={authStatus} error={authError} onSignOut={verifySession} />
  }

  // If it's a settings route, render children without duplicating sidebar (settings has its own layout)
  if (pathname.startsWith('/admin/settings')) {
    return <QueryProvider>{children}</QueryProvider>
  }

  // Authenticated active administrator: Edge-to-Edge Full Screen layout (no card container)
  return (
    <QueryProvider>
      <div className="cedar-admin-theme min-h-screen w-full bg-[#FAF9F6] text-[#171717] flex flex-col">
        {/* Mobile Sidebar Sheet Drawer (Mobile Only) */}
        <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <SheetContent
            side="left"
            className="cedar-admin-theme cedar-admin-sidebar p-0 w-64 border-r border-[#EAE8E2]"
          >
            <Sidebar
              collapsed={false}
              onNavigate={() => setMobileMenuOpen(false)}
              showGlobalSearch={false}
            />
          </SheetContent>
        </Sheet>

        {/* Top Hero Banner & Sticky Navbar (100% Edge-to-Edge Full Width) */}
        <AdminTopNavbar onOpenMobileMenu={() => setMobileMenuOpen(true)} />

        {/* Main Content Area (Curtain Scroll, Edge-to-Edge Width) */}
        <main className="relative z-10 flex-1 w-full px-6 sm:px-8 lg:px-10 xl:px-12 py-8 bg-[#FAF9F6]">
          <div className="w-full min-w-0">
            {children}
          </div>
        </main>
      </div>
    </QueryProvider>
  )
}
