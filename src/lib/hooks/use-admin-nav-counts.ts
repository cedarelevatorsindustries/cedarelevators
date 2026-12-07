"use client"

import { useQuery } from "@tanstack/react-query"
import { getAdminNewQuotesCount } from "@/lib/actions/admin-quotes/quote-queries"
import { getUnreadNotificationCountAction } from "@/lib/actions/admin-notifications"

export interface AdminNavCounts {
  newQuotesCount: number
  unreadNotifCount: number
}

/**
 * Shared React Query hook for admin navigation badge counts.
 * Deduplicates requests across Desktop Top Navbar and Mobile Dock,
 * skips background tabs, and polls on a single 60-second cadence.
 */
export function useAdminNavCounts(initialData?: AdminNavCounts) {
  return useQuery<AdminNavCounts>({
    queryKey: ["admin-nav-counts"],
    queryFn: async () => {
      const [quotesRes, notifRes] = await Promise.all([
        getAdminNewQuotesCount(),
        getUnreadNotificationCountAction(),
      ])
      return {
        newQuotesCount: quotesRes.success ? quotesRes.count : 0,
        unreadNotifCount: notifRes.success ? notifRes.count : 0,
      }
    },
    initialData,
    staleTime: 60_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  })
}
