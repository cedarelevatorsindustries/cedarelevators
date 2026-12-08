import { checkAdminSessionAction, getCurrentAdminAction } from "@/lib/actions/admin-auth"
import { getAdminNewQuotesCount } from "@/lib/actions/admin-quotes/quote-queries"
import { getUnreadNotificationCountAction } from "@/lib/actions/admin-notifications"
import {
  AdminDashboardShell,
  type AdminAuthStatus,
} from "@/components/admin/admin-dashboard-shell"
import type { AdminProfile } from "@/lib/admin-auth-client"

export const dynamic = "force-dynamic"

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await checkAdminSessionAction()
  const initialAuthStatus: AdminAuthStatus = session.status

  let initialProfile: AdminProfile | null = null
  let initialUser: any = session.user ?? null
  let initialNavCounts = { newQuotesCount: 0, unreadNotifCount: 0 }

  if (session.status === "authenticated") {
    const [adminRes, quotesRes, notifRes] = await Promise.all([
      getCurrentAdminAction(),
      getAdminNewQuotesCount(),
      getUnreadNotificationCountAction(),
    ])
    if (adminRes.success) {
      initialProfile = adminRes.profile || null
      initialUser = adminRes.user || initialUser
    }
    initialNavCounts = {
      newQuotesCount: quotesRes.success ? quotesRes.count : 0,
      unreadNotifCount: notifRes.success ? notifRes.count : 0,
    }
  }

  return (
    <AdminDashboardShell
      initialAuthStatus={initialAuthStatus}
      initialAuthError={session.error}
      initialMaskedEmail={session.maskedEmail}
      initialProfile={initialProfile}
      initialUser={initialUser}
      initialNavCounts={initialNavCounts}
    >
      {children}
    </AdminDashboardShell>
  )
}
