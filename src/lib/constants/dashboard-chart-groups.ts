import {
  TrendingUp,
  BarChart3,
  Layers,
  Calendar,
  CalendarDays,
  Clock,
  PieChart,
  CircleDollarSign,
  FolderTree,
  Tag,
  type LucideIcon,
} from "lucide-react"

export interface ChartOptionDefinition {
  id: string
  label: string
  dropdownLabel: string
  group: string
  description: string
  chartType:
    | "shadow_growth"
    | "capsule_bars"
    | "segmented_columns"
    | "heat_dots"
    | "benchmark_columns"
    | "horizontal_pipeline"
    | "semi_donut"
    | "area"
    | "bar"
    | "segmented_bar"
    | "radar"
  icon: LucideIcon
}

// ============================================================================
// CHART CARD 01: ACTIVITY & TRENDS (~65% width)
// ============================================================================
export const CHART_CARD_1_OPTIONS: ChartOptionDefinition[] = [
  // Group: Quotation Analytics
  {
    id: "quotation_trend",
    label: "Quotation Trend",
    dropdownLabel: "Shadow Growth Curve",
    group: "Quotation Analytics",
    description: "Current vs previous period comparative shadow curve",
    chartType: "shadow_growth",
    icon: TrendingUp,
  },
  {
    id: "quotation_volume",
    label: "Quotation Volume",
    dropdownLabel: "Floating Capsule Bars",
    group: "Quotation Analytics",
    description: "Period quotation counts in floating rounded capsules",
    chartType: "capsule_bars",
    icon: BarChart3,
  },
  {
    id: "status_trend",
    label: "Quotation Status Trend",
    dropdownLabel: "Segmented Columns",
    group: "Quotation Analytics",
    description: "Stacked segmented capsule columns by workflow stage",
    chartType: "segmented_columns",
    icon: Layers,
  },
  {
    id: "daily_submissions",
    label: "Daily Submissions",
    dropdownLabel: "Daily Activity Heat Dots",
    group: "Quotation Analytics",
    description: "Calendar activity heatmap of daily quotation intensity",
    chartType: "heat_dots",
    icon: Calendar,
  },
  {
    id: "monthly_submissions",
    label: "Monthly Submissions",
    dropdownLabel: "Benchmark Columns",
    group: "Quotation Analytics",
    description: "Monthly volume against executive average benchmark",
    chartType: "benchmark_columns",
    icon: CalendarDays,
  },
]

// ============================================================================
// CHART CARD 02: DISTRIBUTION & PERFORMANCE (~35% width)
// ============================================================================
export const CHART_CARD_2_OPTIONS: ChartOptionDefinition[] = [
  // Group: Quotation Distribution
  {
    id: "quotation_pipeline",
    label: "Quotation Pipeline",
    dropdownLabel: "Quotation Pipeline",
    group: "Quotation Distribution",
    description: "A live view of where each quotation stands.",
    chartType: "horizontal_pipeline",
    icon: Layers,
  },
  {
    id: "quotation_distribution",
    label: "Quotation Distribution",
    dropdownLabel: "Speedometer Gauge",
    group: "Quotation Distribution",
    description: "Speedometer semi-circle arch gauge of quotation stages",
    chartType: "semi_donut",
    icon: PieChart,
  },
  // Group: Quotation Performance
  {
    id: "quotation_value",
    label: "Issued Quotation Value",
    dropdownLabel: "Quotation Value (₹)",
    group: "Quotation Performance",
    description: "Monetary value trajectory of finalized quotes",
    chartType: "area",
    icon: CircleDollarSign,
  },
  {
    id: "quotation_response_time",
    label: "Quotation Response Time",
    dropdownLabel: "Turnaround Metrics",
    group: "Quotation Performance",
    description: "Turnaround speed metrics with response efficiency badges",
    chartType: "bar",
    icon: Clock,
  },
  // Group: Catalogue Distribution
  {
    id: "category_distribution",
    label: "Category Distribution",
    dropdownLabel: "Segmented Bar",
    group: "Catalogue Distribution",
    description: "Proportional inventory allocation segmented bar",
    chartType: "segmented_bar",
    icon: FolderTree,
  },
  {
    id: "elevator_type_distribution",
    label: "Elevator Type Distribution",
    dropdownLabel: "Radar Web Profile",
    group: "Catalogue Distribution",
    description: "Multidimensional radar comparison across elevator models",
    chartType: "radar",
    icon: Tag,
  },
]

export const DEFAULT_CHART_SELECTIONS = {
  chart1: "quotation_trend",
  chart2: "quotation_pipeline",
} as const

export type ChartSelectionsState = typeof DEFAULT_CHART_SELECTIONS
