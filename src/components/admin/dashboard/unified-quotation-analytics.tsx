"use client"

import React, { useId } from "react"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import {
  BarChart3,
  Calendar,
  Filter,
  AlertCircle,
  TrendingUp,
  Inbox,
  Clock,
  CheckCircle2,
  XCircle,
  Hourglass,
  Layers,
} from "lucide-react"
import { cn } from "@/lib/utils"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type {
  DashboardActivityPoint,
  DashboardStatusItem,
  DashboardDateRange,
  DashboardMetricFilter,
} from "@/lib/actions/admin-dashboard"
import { ChartTooltip } from "./chart-tooltip"
import { ChartEmptyState } from "./chart-empty-state"

const RANGE_OPTIONS: Array<{ value: DashboardDateRange; label: string }> = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "12m", label: "12 months" },
  { value: "year", label: "This year" },
  { value: "all", label: "All time" },
]

const METRIC_FILTER_OPTIONS: Array<{
  value: DashboardMetricFilter
  label: string
  icon: React.ComponentType<{ className?: string }>
  dotColor: string
}> = [
  { value: "all", label: "All Quotations", icon: Layers, dotColor: "#E85A24" },
  { value: "submitted", label: "Submitted", icon: Inbox, dotColor: "#E85A24" },
  { value: "reviewing", label: "Under Review", icon: Clock, dotColor: "#D97706" },
  { value: "quoted", label: "Quoted", icon: CheckCircle2, dotColor: "#16A34A" },
  { value: "rejected", label: "Rejected", icon: XCircle, dotColor: "#DC2626" },
  { value: "expired", label: "Expired", icon: Hourglass, dotColor: "#78716C" },
]

interface UnifiedQuotationAnalyticsProps {
  activityData: DashboardActivityPoint[]
  statusDistribution: DashboardStatusItem[]
  range: DashboardDateRange
  metricFilter: DashboardMetricFilter
  totalInRange: number
  onRangeChange: (range: DashboardDateRange) => void
  onMetricFilterChange: (metric: DashboardMetricFilter) => void
  isLoading?: boolean
  isUpdating?: boolean
  error?: string | null
}

export function UnifiedQuotationAnalytics({
  activityData,
  statusDistribution,
  range,
  metricFilter,
  totalInRange,
  onRangeChange,
  onMetricFilterChange,
  isLoading = false,
  isUpdating = false,
  error = null,
}: UnifiedQuotationAnalyticsProps) {
  const gradientId = useId().replace(/:/g, "")
  const filteredTrendCount = activityData.reduce((sum, pt) => sum + pt.count, 0)

  // Status mapping for visual cues
  const selectedMetricObj = METRIC_FILTER_OPTIONS.find((m) => m.value === metricFilter) || METRIC_FILTER_OPTIONS[0]

  return (
    <section className="cedar-admin-card flex flex-col p-5 sm:p-6 lg:p-7 overflow-hidden">
      {/* 1. Header with Title & Unified Controls */}
      <div className="flex flex-col gap-4 border-b border-[#EAE8E2] pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h3 className="text-[18px] font-semibold tracking-tight text-[#171717]">
              Unified Quotation Analytics
            </h3>
            {!isLoading && !error && (
              <span className="cedar-admin-pill">
                {totalInRange} quotation{totalInRange === 1 ? "" : "s"} in period
              </span>
            )}
            {metricFilter !== "all" && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#FFF0E8] text-[#E85A24] border border-[#F5D5C3]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#E85A24]" />
                Filtered: {selectedMetricObj.label} ({filteredTrendCount})
              </span>
            )}
          </div>
          <p className="mt-1 text-[13px] text-[#77736D]">
            Quotation volume trends over time synchronized with workflow stage distribution.
          </p>
        </div>

        {/* Dual Controls: Metric Selector + Date Range Selector */}
        <div className="flex flex-wrap items-center gap-2.5 sm:self-start lg:self-auto">
          {/* Metric Selector Dropdown */}
          <div className="min-w-[165px]">
            <Select
              value={metricFilter}
              onValueChange={(value) => onMetricFilterChange(value as DashboardMetricFilter)}
              disabled={isLoading || isUpdating}
            >
              <SelectTrigger
                aria-label="Filter analytics metric"
                disabled={isLoading || isUpdating}
                className="h-8 text-xs font-medium shadow-2xs"
              >
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Filter className="h-3.5 w-3.5 text-[#8E8B85] shrink-0" />
                  <SelectValue placeholder="All Quotations" />
                </span>
              </SelectTrigger>
              <SelectContent align="end">
                {METRIC_FILTER_OPTIONS.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Date Range Selector Pill Buttons */}
          <div
            role="group"
            aria-label="Analytics date range selection"
            className="cedar-admin-range-group"
          >
            {RANGE_OPTIONS.map((option) => {
              const active = range === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => onRangeChange(option.value)}
                  disabled={isLoading || isUpdating}
                  className={cn(
                    "cedar-admin-range-btn disabled:opacity-60 text-xs px-2.5 py-1",
                    active && "cedar-admin-range-btn-active font-semibold"
                  )}
                >
                  {option.label}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* 2. Side-by-Side Composition (Desktop: ~65% Trend, ~35% Status Breakdown / Mobile: Stacked) */}
      <div className="pt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8 items-stretch">
        {/* Left Side: Quotation Trend Chart (~65% / 8 cols) */}
        <div className="lg:col-span-8 flex flex-col justify-between min-w-0 pr-0 lg:pr-4 lg:border-r lg:border-[#EAE8E2]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h4 className="text-[14px] font-medium text-[#171717]">
                Quotation Volume Trend
              </h4>
              <p className="text-[12px] text-[#77736D]">
                {metricFilter === "all"
                  ? "Incoming requests received during selected period"
                  : `Submissions in "${selectedMetricObj.label}" status`}
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-[#77736D]">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: selectedMetricObj.dotColor }}
              />
              <span>{filteredTrendCount} recorded</span>
            </div>
          </div>

          <div className="relative min-h-[250px] flex-1">
            {isLoading ? (
              <div className="flex h-[240px] flex-col justify-end gap-3 pt-4">
                <div className="flex h-full items-end gap-2">
                  {[35, 60, 45, 80, 50, 75, 40, 90, 65, 85].map((h, idx) => (
                    <div
                      key={idx}
                      className="flex-1 animate-pulse rounded-t-md"
                      style={{ height: `${h}%`, backgroundColor: "#F3F2EE" }}
                    />
                  ))}
                </div>
              </div>
            ) : error ? (
              <ChartEmptyState
                icon={AlertCircle}
                title="Unable to Load Quotation Trend"
                description={error}
              />
            ) : filteredTrendCount === 0 ? (
              <ChartEmptyState
                icon={TrendingUp}
                title="No Quotations in Range"
                description={`No quotations match "${selectedMetricObj.label}" for the selected timeframe.`}
              />
            ) : (
              <div className="w-full h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={activityData}
                    margin={{ top: 12, right: 12, left: -20, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={selectedMetricObj.dotColor} stopOpacity={0.22} />
                        <stop offset="100%" stopColor={selectedMetricObj.dotColor} stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#EAE8E2"
                      opacity={0.8}
                    />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={{ stroke: "#EAE8E2" }}
                      tick={{ fill: "#77736D", fontSize: 11 }}
                      dy={8}
                    />
                    <YAxis
                      allowDecimals={false}
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: "#77736D", fontSize: 11 }}
                    />
                    <Tooltip content={<ChartTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="count"
                      name="Quotations"
                      stroke={selectedMetricObj.dotColor}
                      strokeWidth={2.2}
                      fill={`url(#${gradientId})`}
                      activeDot={{
                        r: 5,
                        stroke: "#FFFFFF",
                        strokeWidth: 2,
                        fill: selectedMetricObj.dotColor,
                      }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Status Breakdown (~35% / 4 cols) */}
        <div className="lg:col-span-4 flex flex-col justify-between min-w-0">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h4 className="text-[14px] font-medium text-[#171717]">
                  Status Breakdown
                </h4>
                <p className="text-[12px] text-[#77736D]">
                  Distribution across workflow stages
                </p>
              </div>
              <span className="text-[11px] font-medium text-[#8E8B85]">
                {totalInRange} total
              </span>
            </div>

            {/* Status breakdown bars */}
            {isLoading ? (
              <div className="space-y-3.5 pt-2">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="space-y-1.5 animate-pulse">
                    <div className="h-3.5 w-24 bg-[#F3F2EE] rounded" />
                    <div className="h-2 w-full bg-[#F3F2EE] rounded-full" />
                  </div>
                ))}
              </div>
            ) : totalInRange === 0 ? (
              <div className="py-8 text-center text-xs text-[#8E8B85]">
                No quotation records available in selected timeframe.
              </div>
            ) : (
              <div className="space-y-3">
                {statusDistribution.map((item) => {
                  const isHighlighted = metricFilter === "all" || metricFilter === item.key
                  return (
                    <div
                      key={item.key}
                      className={cn(
                        "p-2.5 rounded-xl border border-transparent transition-all",
                        metricFilter === item.key
                          ? "bg-[#FAF9F5] border-[#EAE8E2] shadow-2xs"
                          : "hover:bg-[#FAF9F5]/60"
                      )}
                    >
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2 w-2 rounded-full shrink-0"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className={cn("font-medium", isHighlighted ? "text-[#171717]" : "text-[#77736D]")}>
                            {item.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs tabular-nums">
                          <span className="font-semibold text-[#171717]">{item.count}</span>
                          <span className="text-[11px] text-[#8E8B85]">({item.percentage}%)</span>
                        </div>
                      </div>
                      {/* Compact Progress Bar */}
                      <div className="h-1.5 w-full bg-[#EAE8E2]/60 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.max(item.percentage, item.count > 0 ? 3 : 0)}%`,
                            backgroundColor: item.color,
                          }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-[#F5F4F0] flex items-center justify-between text-[11px] text-[#8E8B85]">
            <span>Reconciled with live quotation records</span>
            <span className="font-medium text-[#171717]">{totalInRange} Total</span>
          </div>
        </div>
      </div>
    </section>
  )
}
