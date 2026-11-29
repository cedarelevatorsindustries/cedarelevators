import {
  FileText,
  Calendar,
  CalendarDays,
  TrendingUp,
  BarChart3,
  Clock,
  Inbox,
  CheckCircle2,
  XCircle,
  Hourglass,
  Package,
  PackageCheck,
  Archive,
  FileEdit,
  FolderTree,
  Layers,
  Tag,
  Store,
  CalendarPlus,
  type LucideIcon,
} from "lucide-react"
import type { AdminDashboardMetrics } from "@/lib/actions/admin-dashboard"

export interface MetricOptionDefinition {
  id: string
  label: string
  dropdownLabel: string
  description: string
  icon: LucideIcon
  href: string
  accent?: boolean
  sentiment?: "positive" | "negative" | "warning" | "neutral"
  getValue: (metrics: AdminDashboardMetrics) => number | string
  getSubtitle: (metrics: AdminDashboardMetrics) => string
  getSparkline: (metrics: AdminDashboardMetrics) => number[]
}

// ============================================================================
// CARD 1: QUOTATION VOLUME
// ============================================================================
export const CARD_1_METRICS: MetricOptionDefinition[] = [
  {
    id: "total_quotations",
    label: "Total Quotations",
    dropdownLabel: "Total Quotations",
    description: "All quotation requests",
    icon: FileText,
    href: "/admin/quotes",
    sentiment: "positive",
    getValue: (m) => m.totalQuotations,
    getSubtitle: (m) => `${m.thisMonthQuotations} submitted this month`,
    getSparkline: (m) => [3, 5, 4, 6, 8, 7, m.totalQuotations],
  },
  {
    id: "quotations_today",
    label: "Quotations Today",
    dropdownLabel: "Quotations Today",
    description: "Received today",
    icon: Calendar,
    href: "/admin/quotes",
    sentiment: "positive",
    getValue: (m) => m.quotationsToday,
    getSubtitle: () => "Received today",
    getSparkline: (m) => [0, 1, 0, 0, 1, m.quotationsToday],
  },
  {
    id: "quotations_this_week",
    label: "Quotations This Week",
    dropdownLabel: "Quotations This Week",
    description: "Received this week",
    icon: CalendarDays,
    href: "/admin/quotes",
    sentiment: "positive",
    getValue: (m) => m.quotationsThisWeek,
    getSubtitle: () => "Received this week",
    getSparkline: (m) => [1, 2, 1, 3, 2, m.quotationsThisWeek],
  },
  {
    id: "quotations_this_month",
    label: "Quotations This Month",
    dropdownLabel: "Quotations This Month",
    description: "Received during current month",
    icon: TrendingUp,
    href: "/admin/quotes",
    sentiment: "positive",
    getValue: (m) => m.thisMonthQuotations,
    getSubtitle: (m) =>
      m.lastMonthQuotations > 0
        ? `vs ${m.lastMonthQuotations} previous month`
        : "Received during current month",
    getSparkline: (m) => [2, 3, 4, 3, 5, m.thisMonthQuotations],
  },
  {
    id: "quotations_this_year",
    label: "Quotations This Year",
    dropdownLabel: "Quotations This Year",
    description: "Received during current year",
    icon: BarChart3,
    href: "/admin/quotes",
    sentiment: "positive",
    getValue: (m) => m.quotationsThisYear,
    getSubtitle: () => "Received during current calendar year",
    getSparkline: (m) => [4, 5, 6, 8, 7, m.quotationsThisYear],
  },
]

// ============================================================================
// CARD 2: QUOTATION WORK QUEUE
// ============================================================================
export const CARD_2_METRICS: MetricOptionDefinition[] = [
  {
    id: "pending_review",
    label: "Pending Review",
    dropdownLabel: "Pending Review",
    description: "Quotations requiring attention",
    icon: Clock,
    href: "/admin/quotes",
    accent: true,
    sentiment: "warning",
    getValue: (m) => m.pendingReviewQuotations,
    getSubtitle: (m) =>
      `${m.submittedQuotations} submitted · ${m.reviewingQuotations} under review`,
    getSparkline: (m) => [2, 3, 5, 4, 3, 4, m.pendingReviewQuotations],
  },
  {
    id: "newly_submitted",
    label: "Newly Submitted",
    dropdownLabel: "Newly Submitted",
    description: "Awaiting initial review",
    icon: Inbox,
    href: "/admin/quotes",
    accent: true,
    sentiment: "warning",
    getValue: (m) => m.submittedQuotations,
    getSubtitle: () => "Awaiting initial review",
    getSparkline: (m) => [1, 2, 1, 2, 1, m.submittedQuotations],
  },
  {
    id: "under_review",
    label: "Under Review",
    dropdownLabel: "Under Review",
    description: "Currently being reviewed",
    icon: Clock,
    href: "/admin/quotes",
    accent: true,
    sentiment: "warning",
    getValue: (m) => m.reviewingQuotations,
    getSubtitle: () => "Currently being reviewed by staff",
    getSparkline: (m) => [1, 1, 2, 3, 2, m.reviewingQuotations],
  },
]

// ============================================================================
// CARD 3: QUOTATION OUTCOMES
// ============================================================================
export const CARD_3_METRICS: MetricOptionDefinition[] = [
  {
    id: "quoted",
    label: "Quoted",
    dropdownLabel: "Quoted",
    description: "Quotations successfully issued",
    icon: CheckCircle2,
    href: "/admin/quotes",
    sentiment: "positive",
    getValue: (m) => m.quotedQuotations,
    getSubtitle: (m) =>
      `${m.rejectedQuotations} rejected · ${m.expiredQuotations} expired`,
    getSparkline: (m) => [1, 2, 0, 1, 0, 1, m.quotedQuotations],
  },
  {
    id: "rejected",
    label: "Rejected",
    dropdownLabel: "Rejected",
    description: "Quotations declined",
    icon: XCircle,
    href: "/admin/quotes",
    sentiment: "negative",
    getValue: (m) => m.rejectedQuotations,
    getSubtitle: () => "Quotations declined or cancelled",
    getSparkline: (m) => [0, 1, 0, 0, 1, m.rejectedQuotations],
  },
  {
    id: "expired",
    label: "Expired",
    dropdownLabel: "Expired",
    description: "Past validity timeframe",
    icon: Hourglass,
    href: "/admin/quotes",
    sentiment: "negative",
    getValue: (m) => m.expiredQuotations,
    getSubtitle: () => "Validity timeframe lapsed",
    getSparkline: (m) => [1, 0, 1, 1, 2, m.expiredQuotations],
  },
]

// ============================================================================
// CARD 4: CATALOGUE METRICS
// ============================================================================
export const CARD_4_METRICS: MetricOptionDefinition[] = [
  {
    id: "total_products",
    label: "Total Products",
    dropdownLabel: "Total Products",
    description: "Active catalogue products",
    icon: Package,
    href: "/admin/products",
    sentiment: "positive",
    getValue: (m) => m.totalProducts,
    getSubtitle: (m) => `${m.activeProducts} active · ${m.totalCategories} categories`,
    getSparkline: (m) => [65, 68, 70, 72, 75, 76, m.totalProducts],
  },
  {
    id: "active_products",
    label: "Active Products",
    dropdownLabel: "Active Products",
    description: "Live in customer catalogue",
    icon: PackageCheck,
    href: "/admin/products",
    sentiment: "positive",
    getValue: (m) => m.activeProducts,
    getSubtitle: (m) => `${m.totalCategories} categories online`,
    getSparkline: (m) => [65, 68, 70, 72, 75, 76, m.activeProducts],
  },
  {
    id: "inactive_products",
    label: "Inactive Products",
    dropdownLabel: "Inactive Products",
    description: "Archived or disabled products",
    icon: Archive,
    href: "/admin/products",
    sentiment: "negative",
    getValue: (m) => m.inactiveProducts,
    getSubtitle: () => "Archived or draft items",
    getSparkline: (m) => [0, 0, 0, 0, 0, m.inactiveProducts],
  },
  {
    id: "draft_products",
    label: "Draft Products",
    dropdownLabel: "Draft Products",
    description: "Unpublished catalogue drafts",
    icon: FileEdit,
    href: "/admin/products",
    sentiment: "warning",
    getValue: (m) => m.draftProducts,
    getSubtitle: () => "Unpublished product drafts",
    getSparkline: (m) => [0, 0, 0, 0, 0, m.draftProducts],
  },
  {
    id: "total_categories",
    label: "Total Categories",
    dropdownLabel: "Total Categories",
    description: "Available catalogue categories",
    icon: FolderTree,
    href: "/admin/categories",
    sentiment: "positive",
    getValue: (m) => m.totalCategories,
    getSubtitle: (m) => `${m.activeCategories} active categories`,
    getSparkline: (m) => [2, 2, 3, 3, 3, m.totalCategories],
  },
  {
    id: "total_applications",
    label: "Total Applications",
    dropdownLabel: "Total Applications",
    description: "Elevator application categories",
    icon: Layers,
    href: "/admin/applications",
    sentiment: "positive",
    getValue: (m) => m.totalApplications,
    getSubtitle: () => "Building & project classifications",
    getSparkline: (m) => [1, 2, 2, 3, 3, m.totalApplications],
  },
  {
    id: "total_elevator_types",
    label: "Total Elevator Types",
    dropdownLabel: "Total Elevator Types",
    description: "Configured elevator models",
    icon: Tag,
    href: "/admin/elevator-types",
    sentiment: "positive",
    getValue: (m) => m.totalElevatorTypes,
    getSubtitle: () => "Traction, hydraulic & home lift types",
    getSparkline: (m) => [5, 5, 6, 6, 7, m.totalElevatorTypes],
  },
  {
    id: "total_collections",
    label: "Total Collections",
    dropdownLabel: "Total Collections",
    description: "Curated product collections",
    icon: Store,
    href: "/admin/collections",
    sentiment: "positive",
    getValue: (m) => m.totalCollections,
    getSubtitle: () => "Featured commercial collections",
    getSparkline: (m) => [2, 3, 3, 4, 4, m.totalCollections],
  },
  {
    id: "products_added_this_month",
    label: "Products Added This Month",
    dropdownLabel: "Products Added This Month",
    description: "Added during current month",
    icon: CalendarPlus,
    href: "/admin/products",
    sentiment: "positive",
    getValue: (m) => m.productsAddedThisMonth,
    getSubtitle: () => "New additions in current month",
    getSparkline: (m) => [0, 1, 0, 1, 0, m.productsAddedThisMonth],
  },
]

// ============================================================================
// DEFAULT SELECTIONS
// ============================================================================
export const DEFAULT_METRIC_SELECTIONS = {
  card1: "total_quotations",
  card2: "pending_review",
  card3: "quoted",
  card4: "total_products",
} as const

export type DashboardMetricSelections = typeof DEFAULT_METRIC_SELECTIONS
