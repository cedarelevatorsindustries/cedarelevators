"use client"

import { useState, useEffect, useCallback } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { toast } from "sonner"
import {
  Plus,
  Package,
  Settings,
  FolderTree,
  FileText,
  RefreshCw,
  Clock,
  CheckCircle2,
  AlertCircle,
} from "lucide-react"
import { DashboardMetricCard } from "@/components/admin/dashboard/dashboard-metric-card"
import {
  CARD_1_METRICS,
  CARD_2_METRICS,
  CARD_3_METRICS,
  CARD_4_METRICS,
} from "@/lib/constants/dashboard-metric-groups"
import { useDashboardMetricPreferences } from "@/lib/hooks/use-dashboard-metric-preferences"
import { CatalogOverviewPanel } from "@/components/admin/dashboard/catalog-overview-panel"
import { RecentQuotationsList } from "@/components/admin/dashboard/recent-quotations-list"
import { RecentActivities } from "@/modules/admin/dashboard/recent-activities"
import {
  getAdminDashboardOverview,
  type AdminDashboardOverview,
  type DashboardDateRange,
} from "@/lib/actions/admin-dashboard"
import { getRecentActivity, type RecentActivity } from "@/lib/actions/analytics"
import { cn } from "@/lib/utils"

// Lazy-load Recharts visualizations so unrelated admin routes never pull chart bundles
const QuotationActivityChart = dynamic(
  () =>
    import("@/components/admin/dashboard/quotation-activity-chart").then(
      (mod) => mod.QuotationActivityChart
    ),
  {
    ssr: false,
    loading: () => (
      <div className="cedar-admin-card h-[360px] animate-pulse p-6">
        <div className="h-5 w-40 rounded" style={{ backgroundColor: "#F3F2EE" }} />
        <div className="mt-2 h-3.5 w-64 rounded" style={{ backgroundColor: "#F7F6F3" }} />
        <div className="mt-6 h-[240px] rounded-xl" style={{ backgroundColor: "#F9F8F5" }} />
      </div>
    ),
  }
)

const QuotationStatusChart = dynamic(
  () =>
    import("@/components/admin/dashboard/quotation-status-chart").then(
      (mod) => mod.QuotationStatusChart
    ),
  {
    ssr: false,
    loading: () => (
      <div className="cedar-admin-card h-[360px] animate-pulse p-6">
        <div className="h-5 w-36 rounded" style={{ backgroundColor: "#F3F2EE" }} />
        <div className="mt-2 h-3.5 w-52 rounded" style={{ backgroundColor: "#F7F6F3" }} />
        <div className="mt-6 h-[240px] rounded-xl" style={{ backgroundColor: "#F9F8F5" }} />
      </div>
    ),
  }
)

const MonthlyQuotationTrendChart = dynamic(
  () =>
    import("@/components/admin/dashboard/monthly-quotation-trend-chart").then(
      (mod) => mod.MonthlyQuotationTrendChart
    ),
  {
    ssr: false,
    loading: () => (
      <div className="cedar-admin-card h-[320px] animate-pulse p-6">
        <div className="h-5 w-48 rounded" style={{ backgroundColor: "#F3F2EE" }} />
        <div className="mt-2 h-3.5 w-64 rounded" style={{ backgroundColor: "#F7F6F3" }} />
        <div className="mt-6 h-[200px] rounded-xl" style={{ backgroundColor: "#F9F8F5" }} />
      </div>
    ),
  }
)

const quickActions = [
  { title: "Review Quotes", href: "/admin/quotes", icon: FileText, primary: true },
  { title: "Add Product", href: "/admin/products/create", icon: Plus },
  { title: "Manage Categories", href: "/admin/categories", icon: FolderTree },
  { title: "Settings", href: "/admin/settings", icon: Settings },
]

function getLocalGreetingPhrase(hour: number): string {
  if (hour < 12) return "Good morning"
  if (hour < 17) return "Good afternoon"
  return "Good evening"
}

function resolveAdminFirstName(overview: AdminDashboardOverview | null): string | null {
  if (!overview) return null
  const rawDisplay = overview.admin.displayName?.trim()
  if (rawDisplay) {
    return rawDisplay
  }
  const emailLocal = overview.admin.email?.split("@")[0]?.trim()
  if (emailLocal) {
    return emailLocal.charAt(0).toUpperCase() + emailLocal.slice(1)
  }
  return null
}

function getMonthComparison(current: number, previous: number): {
  trend?: { text: string; positive?: boolean; neutral?: boolean }
  subtitle: string
} {
  if (previous > 0) {
    const pct = Math.round(((current - previous) / previous) * 100)
    const sign = pct > 0 ? "+" : ""
    return {
      trend: {
        text: `${sign}${pct}%`,
        positive: pct > 0,
        neutral: pct === 0,
      },
      subtitle: `${current} this month vs ${previous} last month`,
    }
  }
  return {
    subtitle: `${current} submitted this month`,
  }
}

export default function AdminDashboard() {
  const [range, setRange] = useState<DashboardDateRange>("30d")
  const [overview, setOverview] = useState<AdminDashboardOverview | null>(null)
  const [activities, setActivities] = useState<RecentActivity[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isRangeUpdating, setIsRangeUpdating] = useState(false)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [greetingPhrase, setGreetingPhrase] = useState<string | null>(null)

  // Client-only local time initialization prevents SSR/CSR hydration mismatches
  useEffect(() => {
    const updateGreeting = () => {
      setGreetingPhrase(getLocalGreetingPhrase(new Date().getHours()))
    }
    updateGreeting()
    const interval = setInterval(updateGreeting, 60_000)
    return () => clearInterval(interval)
  }, [])

  const loadDashboardData = useCallback(
    async (selectedRange: DashboardDateRange, options?: { isManualRefresh?: boolean; isRangeChange?: boolean }) => {
      if (options?.isRangeChange) {
        setIsRangeUpdating(true)
      }
      setLoadError(null)

      try {
        const [overviewRes, activitiesData] = await Promise.all([
          getAdminDashboardOverview(selectedRange),
          getRecentActivity(10),
        ])

        if (overviewRes.success) {
          setOverview(overviewRes.data)
          if (options?.isManualRefresh) {
            toast.success("Dashboard refreshed")
          }
        } else {
          setLoadError(overviewRes.error || "Unable to load dashboard overview.")
          if (options?.isManualRefresh) {
            toast.error("Failed to refresh dashboard")
          }
        }

        setActivities(activitiesData || [])
      } catch (error) {
        console.error("Error loading dashboard data:", error)
        setLoadError("Unable to reach server while loading dashboard metrics.")
        if (options?.isManualRefresh) {
          toast.error("Failed to refresh dashboard")
        }
      } finally {
        setIsLoading(false)
        setIsRangeUpdating(false)
        setIsRefreshing(false)
      }
    },
    []
  )

  useEffect(() => {
    loadDashboardData(range)

    // Automatically keep dashboard updated without needing manual refresh button
    const pollInterval = setInterval(() => {
      loadDashboardData(range)
    }, 25_000)

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        loadDashboardData(range)
      }
    }
    document.addEventListener("visibilitychange", handleVisibility)

    return () => {
      clearInterval(pollInterval)
      document.removeEventListener("visibilitychange", handleVisibility)
    }
  }, [loadDashboardData, range])

  const handleRefresh = () => {
    setIsRefreshing(true)
    loadDashboardData(range, { isManualRefresh: true })
  }

  const handleRangeChange = (nextRange: DashboardDateRange) => {
    if (nextRange === range) return
    setRange(nextRange)
    loadDashboardData(nextRange, { isRangeChange: true })
  }

  const metrics = overview?.metrics ?? null
  const adminName = resolveAdminFirstName(overview)
  const totalQuotesComparison = metrics
    ? getMonthComparison(metrics.thisMonthQuotations, metrics.lastMonthQuotations)
    : { trend: undefined, subtitle: undefined }

  const [activeDropdownCard, setActiveDropdownCard] = useState<1 | 2 | 3 | 4 | null>(null)
  const { selections, setSelection } = useDashboardMetricPreferences(overview?.admin.email)

  const card1Metric =
    CARD_1_METRICS.find((m) => m.id === selections.card1) || CARD_1_METRICS[0]
  const card2Metric =
    CARD_2_METRICS.find((m) => m.id === selections.card2) || CARD_2_METRICS[0]
  const card3Metric =
    CARD_3_METRICS.find((m) => m.id === selections.card3) || CARD_3_METRICS[0]
  const card4Metric =
    CARD_4_METRICS.find((m) => m.id === selections.card4) || CARD_4_METRICS[0]

  return (
    <div className="space-y-8" data-testid="admin-dashboard">
      {/* Section 1 — Mobile Welcome Header (Desktop displays header in top banner) */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between lg:hidden">
        <div className="min-w-0">
          <h1
            className="font-cedar-serif text-[32px] sm:text-[38px] lg:text-[42px] font-normal leading-[1.14] tracking-[-0.02em]"
            style={{ color: "#171717" }}
            suppressHydrationWarning
          >
            {greetingPhrase ? (
              adminName ? (
                <>
                  {greetingPhrase},{" "}
                  <span className="italic">{adminName}.</span>
                </>
              ) : (
                `${greetingPhrase}.`
              )
            ) : (
              "Welcome back."
            )}
          </h1>
          <p className="mt-2 text-sm" style={{ color: "#77736D" }}>
            Here&apos;s what&apos;s happening across Cedar Elevators today.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-shrink-0">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing || isLoading}
            className="cedar-admin-btn-compact"
          >
            <RefreshCw
              className={cn(
                "h-3.5 w-3.5",
                isRefreshing && "animate-spin"
              )}
              style={{ color: isRefreshing ? "#E85A24" : "#77736D" }}
            />
            <span>{isRefreshing ? "Refreshing..." : "Refresh"}</span>
          </button>
        </div>
      </div>

      {/* Explicit Query Error Banner (never masquerade failure as 0) */}
      {loadError && !isLoading && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-[12px] px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
          style={{
            backgroundColor: "#FDF2F1",
            border: "1px solid #ECC8C5",
            color: "#9E352D",
          }}
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0" style={{ color: "#C84B42" }} />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            className="cedar-admin-btn-compact w-fit"
            style={{ borderColor: "#E2B4B0", color: "#9E352D" }}
          >
            Retry
          </button>
        </div>
      )}

      {/* Section 2 — Key Metrics (Configurable Inset Metric Cards with Dropdown Selection) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DashboardMetricCard
          label={card1Metric.label}
          value={loadError && !metrics ? "—" : (metrics ? card1Metric.getValue(metrics) : 0)}
          icon={card1Metric.icon}
          href={card1Metric.href}
          sentiment={card1Metric.sentiment}
          isLoading={isLoading}
          trend={card1Metric.id === "total_quotations" ? totalQuotesComparison.trend : undefined}
          sparkline={metrics ? card1Metric.getSparkline(metrics) : [3, 5, 4, 6, 8, 7, 7]}
          subtitle={
            card1Metric.id === "total_quotations" && totalQuotesComparison.subtitle
              ? totalQuotesComparison.subtitle
              : metrics
              ? card1Metric.getSubtitle(metrics)
              : undefined
          }
          options={CARD_1_METRICS}
          selectedOptionId={card1Metric.id}
          onSelectOption={(id) => setSelection("card1", id)}
          isDropdownOpen={activeDropdownCard === 1}
          onToggleDropdown={() => setActiveDropdownCard(activeDropdownCard === 1 ? null : 1)}
          onCloseDropdown={() => setActiveDropdownCard(null)}
        />

        <DashboardMetricCard
          label={card2Metric.label}
          value={loadError && !metrics ? "—" : (metrics ? card2Metric.getValue(metrics) : 0)}
          icon={card2Metric.icon}
          href={card2Metric.href}
          accent={card2Metric.accent}
          sentiment={card2Metric.sentiment}
          isLoading={isLoading}
          sparkline={metrics ? card2Metric.getSparkline(metrics) : [2, 3, 5, 4, 3, 4, 4]}
          subtitle={metrics ? card2Metric.getSubtitle(metrics) : undefined}
          options={CARD_2_METRICS}
          selectedOptionId={card2Metric.id}
          onSelectOption={(id) => setSelection("card2", id)}
          isDropdownOpen={activeDropdownCard === 2}
          onToggleDropdown={() => setActiveDropdownCard(activeDropdownCard === 2 ? null : 2)}
          onCloseDropdown={() => setActiveDropdownCard(null)}
        />

        <DashboardMetricCard
          label={card3Metric.label}
          value={loadError && !metrics ? "—" : (metrics ? card3Metric.getValue(metrics) : 0)}
          icon={card3Metric.icon}
          href={card3Metric.href}
          sentiment={card3Metric.sentiment}
          isLoading={isLoading}
          sparkline={metrics ? card3Metric.getSparkline(metrics) : [1, 2, 0, 1, 0, 1, 0]}
          subtitle={metrics ? card3Metric.getSubtitle(metrics) : undefined}
          options={CARD_3_METRICS}
          selectedOptionId={card3Metric.id}
          onSelectOption={(id) => setSelection("card3", id)}
          isDropdownOpen={activeDropdownCard === 3}
          onToggleDropdown={() => setActiveDropdownCard(activeDropdownCard === 3 ? null : 3)}
          onCloseDropdown={() => setActiveDropdownCard(null)}
        />

        <DashboardMetricCard
          label={card4Metric.label}
          value={loadError && !metrics ? "—" : (metrics ? card4Metric.getValue(metrics) : 0)}
          icon={card4Metric.icon}
          href={card4Metric.href}
          sentiment={card4Metric.sentiment}
          isLoading={isLoading}
          sparkline={metrics ? card4Metric.getSparkline(metrics) : [65, 68, 70, 72, 75, 76, 78]}
          subtitle={metrics ? card4Metric.getSubtitle(metrics) : undefined}
          options={CARD_4_METRICS}
          selectedOptionId={card4Metric.id}
          onSelectOption={(id) => setSelection("card4", id)}
          isDropdownOpen={activeDropdownCard === 4}
          onToggleDropdown={() => setActiveDropdownCard(activeDropdownCard === 4 ? null : 4)}
          onCloseDropdown={() => setActiveDropdownCard(null)}
        />
      </div>

      {/* Section 3 — Quick Actions */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2
            className="text-[12px] font-medium uppercase tracking-[0.06em]"
            style={{ color: "#77736D" }}
          >
            Quick Actions
          </h2>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center">
          {quickActions.map((action) => (
            <Link
              key={action.title}
              href={action.href}
              className={
                action.primary
                  ? "cedar-admin-btn-primary"
                  : "cedar-admin-btn-neutral"
              }
            >
              <action.icon
                className="h-4 w-4 shrink-0"
                style={{ color: action.primary ? "#FFFFFF" : "#77736D" }}
              />
              <span className="truncate">{action.title}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Section 4 — Analytics (Recharts) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7 xl:col-span-8 min-w-0">
          <QuotationActivityChart
            data={overview?.activitySeries ?? []}
            range={range}
            onRangeChange={handleRangeChange}
            isLoading={isLoading}
            isUpdating={isRangeUpdating}
            error={loadError && !overview ? loadError : null}
          />
        </div>
        <div className="lg:col-span-5 xl:col-span-4 min-w-0">
          <QuotationStatusChart
            data={overview?.statusDistribution ?? []}
            isLoading={isLoading}
            error={loadError && !overview ? loadError : null}
          />
        </div>
      </div>

      {/* Section 4b — Monthly Trend + Catalog Summary */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7 min-w-0">
          <MonthlyQuotationTrendChart
            data={overview?.monthlyTrend ?? []}
            isLoading={isLoading}
            error={loadError && !overview ? loadError : null}
          />
        </div>
        <div className="lg:col-span-5 min-w-0">
          <CatalogOverviewPanel metrics={metrics} isLoading={isLoading} />
        </div>
      </div>

      {/* Section 5 & 6 — Recent Quotations & Recent Activity */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7 min-w-0">
          <RecentQuotationsList
            quotations={overview?.recentQuotations ?? []}
            isLoading={isLoading}
            error={loadError && !overview ? loadError : null}
          />
        </div>
        <div className="lg:col-span-5 min-w-0">
          <RecentActivities activities={activities} isLoading={isLoading} />
        </div>
      </div>
    </div>
  )
}
