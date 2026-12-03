"use client"

import React, { useId, useState } from "react"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Line,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  ReferenceLine,
} from "recharts"
import {
  TrendingUp,
  BarChart3,
  Layers,
  Calendar,
  CalendarDays,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react"
import { cn } from "@/lib/utils"
import type {
  DashboardActivityPoint,
  DashboardStatusStackedPoint,
  DashboardMonthlyTrendPoint,
  DashboardDateRange,
  DashboardComparativeTrendPoint,
  DashboardPeriodComparison,
  DashboardDailyHeatPoint,
} from "@/lib/actions/admin-dashboard"
import { CHART_CARD_1_OPTIONS } from "@/lib/constants/dashboard-chart-groups"
import { ChartCardDropdown } from "./chart-card-dropdown"
import { ChartTooltip } from "./chart-tooltip"
import { ChartEmptyState } from "./chart-empty-state"

interface ChartCard01Props {
  selectedChartId: string
  onSelectChart: (chartId: string) => void
  range: DashboardDateRange
  activityData: DashboardActivityPoint[]
  comparativeTrendData: DashboardComparativeTrendPoint[]
  periodComparison?: DashboardPeriodComparison
  dailyHeatData: DashboardDailyHeatPoint[]
  statusStackedData: DashboardStatusStackedPoint[]
  monthlyTrendData: DashboardMonthlyTrendPoint[]
  isLoading?: boolean
  totalCount?: number
}

export function ChartCard01({
  selectedChartId,
  onSelectChart,
  range,
  activityData,
  comparativeTrendData,
  periodComparison,
  dailyHeatData,
  statusStackedData,
  monthlyTrendData,
  isLoading = false,
  totalCount,
}: ChartCard01Props) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [hoveredHeatDot, setHoveredHeatDot] = useState<DashboardDailyHeatPoint | null>(null)
  const gradientId = useId()

  const currentOption =
    CHART_CARD_1_OPTIONS.find((opt) => opt.id === selectedChartId) ||
    CHART_CARD_1_OPTIONS[0]

  // Dynamic subtitle based on selected visualization
  const getSubtitle = () => {
    switch (currentOption.id) {
      case "quotation_trend":
        return "Current period trajectory compared with preceding equivalent period."
      case "quotation_volume":
        return "Quotation submission counts rendered in floating capsule bars."
      case "status_trend":
        return "Stacked capsule columns showing actual quotation workflow distribution."
      case "daily_submissions":
        return "Calendar rhythm and density of daily quotation requests."
      case "monthly_submissions":
        return "Monthly quotation volume evaluated against the calculated historical benchmark."
      default:
        return currentOption.description
    }
  }

  // Monthly average benchmark calculation
  const monthlyAverage =
    monthlyTrendData.length > 0
      ? Math.round(
        monthlyTrendData.reduce((acc, m) => acc + m.count, 0) /
        monthlyTrendData.length
      )
      : 0

  // Determine whether chart has records to display
  const hasData = () => {
    switch (currentOption.id) {
      case "quotation_trend":
        return comparativeTrendData.some((p) => p.current > 0 || (p.previous && p.previous > 0))
      case "quotation_volume":
      case "daily_submissions":
        return activityData.some((p) => p.count > 0)
      case "status_trend":
        return statusStackedData.some(
          (p) =>
            p.submitted > 0 ||
            p.reviewing > 0 ||
            p.quoted > 0 ||
            p.rejected > 0 ||
            p.expired > 0
        )
      case "monthly_submissions":
        return monthlyTrendData.some((p) => p.count > 0)
      default:
        return activityData.some((p) => p.count > 0)
    }
  }

  return (
    <div className="cedar-admin-card flex flex-col justify-between h-full min-h-[390px] p-5">
      {/* 1. Header with Dropdown Selector and Comparison / Metric Badges */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <ChartCardDropdown
              label={currentOption.label}
              options={CHART_CARD_1_OPTIONS}
              selectedId={currentOption.id}
              onSelect={onSelectChart}
              isOpen={isDropdownOpen}
              onToggle={() => setIsDropdownOpen(!isDropdownOpen)}
              onClose={() => setIsDropdownOpen(false)}
            />

            {/* Growth / Comparison Badge for Quotation Trend (1C) */}
            {currentOption.id === "quotation_trend" && periodComparison && (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold border",
                  periodComparison.isPositive === true
                    ? "bg-[#EAF6ED] text-[#27865A] border-[#CDEED5]"
                    : periodComparison.isPositive === false
                      ? "bg-[#FDF2F1] text-[#D84B45] border-[#F9CFCC]"
                      : "bg-[#F4F3EE] text-[#77736D] border-[#EAE8E2]"
                )}
              >
                {periodComparison.isPositive === true && (
                  <ArrowUpRight className="h-3 w-3 shrink-0" />
                )}
                {periodComparison.isPositive === false && (
                  <ArrowDownRight className="h-3 w-3 shrink-0" />
                )}
                {periodComparison.diffText}
              </span>
            )}

            {/* Badge for other charts */}
            {currentOption.id !== "quotation_trend" && (
              <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium bg-[#F4F3EE] text-[#77736D] border border-[#EAE8E2]">
                {currentOption.id === "monthly_submissions"
                  ? `Average: ${monthlyAverage}/mo`
                  : `${totalCount ?? activityData.reduce((acc, p) => acc + p.count, 0)} total`}
              </span>
            )}
          </div>
          <p className="text-xs text-[#77736D] mt-1 truncate">
            {getSubtitle()}
          </p>
        </div>

        {/* Legend for 1C: Quotation Trend */}
        {currentOption.id === "quotation_trend" && (
          <div className="flex items-center gap-3 text-[11px] text-[#77736D] shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-4 rounded-full bg-[#E85D2A]" />
              Current Period
            </span>
            {periodComparison?.previousTotal !== null && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-[2px] w-4 border-t-2 border-dashed border-[#A8A29E]" />
                Previous Period
              </span>
            )}
          </div>
        )}

        {/* Legend for 3A: Quotation Status Trend */}
        {currentOption.id === "status_trend" && (
          <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-[#77736D] shrink-0">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#E85D2A]" />
              Submitted
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#D98A20]" />
              Reviewing
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#27865A]" />
              Quoted
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#D84B45]" />
              Rejected
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#8A817A]" />
              Expired
            </span>
          </div>
        )}
      </div>

      {/* 2. Main Visualization Body */}
      <div className="flex-1 w-full min-h-[270px] relative flex flex-col justify-center">
        {isLoading ? (
          <div className="h-full w-full flex items-center justify-center min-h-[270px]">
            <div className="h-48 w-full rounded-xl bg-[#F4F3EE]/60 animate-pulse" />
          </div>
        ) : !hasData() ? (
          <ChartEmptyState
            icon={TrendingUp}
            title={`No ${currentOption.label.toLowerCase()} records`}
            description="No quotation or catalogue events were recorded in this timeframe."
            hint="Try selecting a wider date range or refreshing."
          />
        ) : (
          (() => {
            // ================================================================
            // 1C. QUOTATION TREND - SHADOW GROWTH CURVE (Current vs Previous)
            // ================================================================
            if (currentOption.id === "quotation_trend") {
              return (
                <ResponsiveContainer width="100%" height={270}>
                  <AreaChart
                    data={comparativeTrendData}
                    margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#E85D2A" stopOpacity={0.28} />
                        <stop offset="50%" stopColor="#F39A68" stopOpacity={0.12} />
                        <stop offset="98%" stopColor="#E85D2A" stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#F0EEE6"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={{ stroke: "#EAE8E2" }}
                      tick={{ fill: "#A09B94", fontSize: 11 }}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: "#A09B94", fontSize: 11 }}
                      allowDecimals={false}
                    />
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (!active || !payload || payload.length === 0) return null
                        const curVal = payload.find((p) => p.dataKey === "current")?.value ?? 0
                        const prevVal = payload.find((p) => p.dataKey === "previous")?.value
                        const pItem = payload[0]?.payload as DashboardComparativeTrendPoint

                        return (
                          <div className="cedar-admin-tooltip text-xs p-2.5 rounded-xl bg-white border border-[#EAE8E2] shadow-md space-y-1">
                            <p className="font-semibold text-[#171717]">{pItem?.fullDate || label}</p>
                            <div className="flex items-center justify-between gap-4">
                              <span className="flex items-center gap-1.5 text-[#E85D2A] font-medium">
                                <span className="h-2 w-2 rounded-full bg-[#E85D2A]" /> Current:
                              </span>
                              <span className="font-bold text-[#171717]">{curVal}</span>
                            </div>
                            {prevVal !== undefined && prevVal !== null && (
                              <div className="flex items-center justify-between gap-4">
                                <span className="flex items-center gap-1.5 text-[#A8A29E]">
                                  <span className="h-1.5 w-1.5 rounded-full bg-[#A8A29E]" /> Prior Period:
                                </span>
                                <span className="font-medium text-[#77736D]">{prevVal}</span>
                              </div>
                            )}
                          </div>
                        )
                      }}
                    />
                    {/* Shadow Previous Period Dashed Curve */}
                    {periodComparison?.previousTotal !== null && (
                      <Line
                        type="monotone"
                        dataKey="previous"
                        name="Previous Period"
                        stroke="#A8A29E"
                        strokeWidth={1.75}
                        strokeDasharray="4 4"
                        dot={false}
                        isAnimationActive={false}
                      />
                    )}
                    {/* Active Current Period Curve with Soft Shadow Fill */}
                    <Area
                      type="monotone"
                      dataKey="current"
                      name="Current Period"
                      stroke="#E85D2A"
                      strokeWidth={2.25}
                      fill={`url(#${gradientId})`}
                      dot={false}
                      activeDot={{ r: 4.5, fill: "#E85D2A", stroke: "#FFFFFF", strokeWidth: 2 }}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )
            }

            // ================================================================
            // 2A. QUOTATION VOLUME - FLOATING CAPSULE BARS
            // ================================================================
            if (currentOption.id === "quotation_volume") {
              const maxVal = Math.max(...activityData.map((d) => d.count), 1)

              return (
                <ResponsiveContainer width="100%" height={270}>
                  <BarChart
                    data={activityData}
                    margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id={`${gradientId}-capsule`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#E85D2A" stopOpacity={1} />
                        <stop offset="100%" stopColor="#F39A68" stopOpacity={0.85} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#F0EEE6"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={{ stroke: "#EAE8E2" }}
                      tick={{ fill: "#A09B94", fontSize: 11 }}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: "#A09B94", fontSize: 11 }}
                      allowDecimals={false}
                    />
                    <Tooltip content={<ChartTooltip suffix=" quotations" />} />
                    {/* Capsule Bar with Slot Background Track */}
                    <Bar
                      dataKey="count"
                      name="Quotations"
                      fill={`url(#${gradientId}-capsule)`}
                      radius={[8, 8, 8, 8]}
                      maxBarSize={22}
                      background={{ fill: "#F2F1EA" }}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )
            }

            // ================================================================
            // 3A. QUOTATION STATUS TREND - SEGMENTED FLOATING CAPSULE COLUMNS
            // ================================================================
            if (currentOption.id === "status_trend") {
              return (
                <ResponsiveContainer width="100%" height={270}>
                  <BarChart
                    data={statusStackedData}
                    margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id={`${gradientId}-sub`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#E85D2A" stopOpacity={1} />
                        <stop offset="100%" stopColor="#F39A68" stopOpacity={0.9} />
                      </linearGradient>
                      <linearGradient id={`${gradientId}-rev`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#D98A20" stopOpacity={1} />
                        <stop offset="100%" stopColor="#EBB05A" stopOpacity={0.9} />
                      </linearGradient>
                      <linearGradient id={`${gradientId}-quo`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#27865A" stopOpacity={1} />
                        <stop offset="100%" stopColor="#43A778" stopOpacity={0.9} />
                      </linearGradient>
                      <linearGradient id={`${gradientId}-rej`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#D84B45" stopOpacity={1} />
                        <stop offset="100%" stopColor="#E77A75" stopOpacity={0.9} />
                      </linearGradient>
                      <linearGradient id={`${gradientId}-exp`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#8A817A" stopOpacity={1} />
                        <stop offset="100%" stopColor="#ABA39D" stopOpacity={0.9} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#F0EEE6"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={{ stroke: "#EAE8E2" }}
                      tick={{ fill: "#A09B94", fontSize: 11 }}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: "#A09B94", fontSize: 11 }}
                      allowDecimals={false}
                    />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar
                      dataKey="submitted"
                      name="Submitted"
                      stackId="status"
                      fill={`url(#${gradientId}-sub)`}
                      stroke="#FFFFFF"
                      strokeWidth={1.5}
                      maxBarSize={28}
                      isAnimationActive={false}
                    />
                    <Bar
                      dataKey="reviewing"
                      name="Reviewing"
                      stackId="status"
                      fill={`url(#${gradientId}-rev)`}
                      stroke="#FFFFFF"
                      strokeWidth={1.5}
                      maxBarSize={28}
                      isAnimationActive={false}
                    />
                    <Bar
                      dataKey="quoted"
                      name="Quoted"
                      stackId="status"
                      fill={`url(#${gradientId}-quo)`}
                      stroke="#FFFFFF"
                      strokeWidth={1.5}
                      maxBarSize={28}
                      isAnimationActive={false}
                    />
                    <Bar
                      dataKey="rejected"
                      name="Rejected"
                      stackId="status"
                      fill={`url(#${gradientId}-rej)`}
                      stroke="#FFFFFF"
                      strokeWidth={1.5}
                      maxBarSize={28}
                      isAnimationActive={false}
                    />
                    <Bar
                      dataKey="expired"
                      name="Expired"
                      stackId="status"
                      fill={`url(#${gradientId}-exp)`}
                      stroke="#FFFFFF"
                      strokeWidth={1.5}
                      radius={[6, 6, 0, 0]}
                      maxBarSize={28}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )
            }

            // ================================================================
            // 4C. DAILY SUBMISSIONS - DAILY ACTIVITY HEAT DOTS
            // ================================================================
            if (currentOption.id === "daily_submissions") {
              const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

              // Group heat dots into week columns
              const columns: DashboardDailyHeatPoint[][] = []
              let currentCol: DashboardDailyHeatPoint[] = []

              dailyHeatData.forEach((pt, idx) => {
                currentCol.push(pt)
                if (currentCol.length === 7 || idx === dailyHeatData.length - 1) {
                  columns.push(currentCol)
                  currentCol = []
                }
              })

              return (
                <div className="flex flex-col justify-center h-full space-y-4 py-2 w-full">
                  <div className="flex items-start gap-3 overflow-x-auto no-scrollbar py-2 px-1">
                    {/* Day of Week Labels */}
                    <div className="flex flex-col gap-2 pt-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#A09B94] select-none">
                      <span>Mon</span>
                      <span>Wed</span>
                      <span>Fri</span>
                      <span>Sun</span>
                    </div>

                    {/* Columns of Circular Heat Dots */}
                    <div className="flex items-center gap-2">
                      {columns.map((col, colIdx) => (
                        <div key={colIdx} className="flex flex-col gap-2">
                          {col.map((dot) => {
                            const bgStyle =
                              dot.intensity === 3
                                ? "bg-gradient-to-br from-[#E85D2A] to-[#C84416] border-[#D44F1D]"
                                : dot.intensity === 2
                                  ? "bg-gradient-to-br from-[#F7A37D] to-[#E85D2A]/80 border-[#F39062]"
                                  : dot.intensity === 1
                                    ? "bg-gradient-to-br from-[#FCE8DE] to-[#F9D0BE] border-[#F5CEBD]"
                                    : "bg-[#F4F3EE] border-[#EAE8E2]"

                            return (
                              <button
                                key={dot.date}
                                type="button"
                                onMouseEnter={() => setHoveredHeatDot(dot)}
                                onMouseLeave={() => setHoveredHeatDot(null)}
                                className={cn(
                                  "h-3.5 w-3.5 rounded-full border transition-all duration-150 cursor-pointer hover:scale-125 focus:outline-none",
                                  bgStyle
                                )}
                                aria-label={`${dot.fullDate}: ${dot.count} quotations`}
                              />
                            )
                          })}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Heat Dot Active Callout & Legend */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-[#F0EEE6] text-xs">
                    <div className="min-w-0">
                      {hoveredHeatDot ? (
                        <p className="text-[12px] text-[#171717] font-medium truncate">
                          <span className="font-semibold text-[#E85D2A]">
                            {hoveredHeatDot.count} quotation{hoveredHeatDot.count === 1 ? "" : "s"}
                          </span>{" "}
                          on {hoveredHeatDot.fullDate}
                        </p>
                      ) : (
                        <p className="text-[11px] text-[#A09B94]">
                          Hover over any activity dot to inspect daily quotation cadence.
                        </p>
                      )}
                    </div>

                    {/* Intensity Scale Legend */}
                    <div className="flex items-center gap-1.5 text-[10px] text-[#8E8B85] shrink-0">
                      <span>Less</span>
                      <span className="h-2.5 w-2.5 rounded-full bg-[#F4F3EE] border border-[#EAE8E2]" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#FCE8DE] border border-[#F5CEBD]" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#F7A37D] border border-[#F39062]" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#E85D2A] border border-[#D44F1D]" />
                      <span>More</span>
                    </div>
                  </div>
                </div>
              )
            }

            // ================================================================
            // 5A. MONTHLY SUBMISSIONS - EXECUTIVE TARGET BENCHMARK COLUMNS
            // ================================================================
            if (currentOption.id === "monthly_submissions") {
              const latestMonthIdx = monthlyTrendData.length - 1

              return (
                <ResponsiveContainer width="100%" height={270}>
                  <BarChart
                    data={monthlyTrendData}
                    margin={{ top: 15, right: 10, left: -20, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id={`${gradientId}-month-active`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#E85D2A" stopOpacity={1} />
                        <stop offset="100%" stopColor="#F39A68" stopOpacity={0.88} />
                      </linearGradient>
                      <linearGradient id={`${gradientId}-month-hist`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#A8A29E" stopOpacity={0.95} />
                        <stop offset="100%" stopColor="#D4CFC9" stopOpacity={0.85} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#F0EEE6"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="month"
                      tickLine={false}
                      axisLine={{ stroke: "#EAE8E2" }}
                      tick={{ fill: "#A09B94", fontSize: 11 }}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: "#A09B94", fontSize: 11 }}
                      allowDecimals={false}
                    />
                    {/* Executive Average Benchmark Line */}
                    {monthlyAverage > 0 && (
                      <ReferenceLine
                        y={monthlyAverage}
                        stroke="#292725"
                        strokeDasharray="4 4"
                        strokeWidth={1.5}
                        label={{
                          value: `Average: ${monthlyAverage}`,
                          fill: "#292725",
                          fontSize: 10,
                          fontWeight: 600,
                          position: "top",
                        }}
                      />
                    )}
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (!active || !payload || payload.length === 0) return null
                        const count = Number(payload[0]?.value) || 0
                        const diff = count - monthlyAverage
                        const diffStr =
                          diff > 0
                            ? `+${diff} above average`
                            : diff < 0
                              ? `${diff} below average`
                              : `Equal to average`

                        return (
                          <div className="cedar-admin-tooltip text-xs p-2.5 rounded-xl bg-white border border-[#EAE8E2] shadow-md space-y-1">
                            <p className="font-semibold text-[#171717]">{label}</p>
                            <p className="text-[#E85D2A] font-bold text-sm">
                              {count} quotation{count === 1 ? "" : "s"}
                            </p>
                            <p className="text-[10px] text-[#77736D] border-t border-[#F0EEE6] pt-1 mt-1">
                              {diffStr} ({monthlyAverage} avg)
                            </p>
                          </div>
                        )
                      }}
                    />
                    <Bar
                      dataKey="count"
                      name="Quotations"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={32}
                      isAnimationActive={false}
                      shape={(props: any) => {
                        const { fill, x, y, width, height, index } = props
                        const isLatest = index === latestMonthIdx
                        return (
                          <rect
                            x={x}
                            y={y}
                            width={width}
                            height={height}
                            rx={6}
                            ry={6}
                            fill={isLatest ? `url(#${gradientId}-month-active)` : `url(#${gradientId}-month-hist)`}
                          />
                        )
                      }}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )
            }

            return null
          })()
        )}
      </div>
    </div>
  )
}
