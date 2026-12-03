"use client"

import React, { useId, useState } from "react"
import {
  PieChart,
  Pie,
  Cell,
  RadialBarChart,
  RadialBar,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  ResponsiveContainer,
  Tooltip,
  BarChart,
  Bar,
  LabelList,
  XAxis,
  YAxis,
  CartesianGrid,
  AreaChart,
  Area,
} from "recharts"
import {
  PieChart as PieIcon,
  Layers,
  CircleDollarSign,
  Clock,
  FolderTree,
  Tag,
  CheckCircle2,
} from "lucide-react"
import { cn } from "@/lib/utils"
import type {
  DashboardStatusItem,
  DashboardGenericDistributionItem,
  DashboardQuotationValuePoint,
  DashboardResponseTimePoint,
  DashboardDateRange,
} from "@/lib/actions/admin-dashboard"
import {
  CHART_CARD_2_OPTIONS,
} from "@/lib/constants/dashboard-chart-groups"
import { ChartCardDropdown } from "./chart-card-dropdown"
import { ChartTooltip } from "./chart-tooltip"
import { ChartEmptyState } from "./chart-empty-state"

interface ChartCard02Props {
  selectedChartId: string
  onSelectChart: (chartId: string) => void
  range: DashboardDateRange
  statusDistribution: DashboardStatusItem[]
  categoryDistribution: DashboardGenericDistributionItem[]
  elevatorTypeDistribution: DashboardGenericDistributionItem[]
  quotationValueData: DashboardQuotationValuePoint[]
  quotationResponseTimeData: DashboardResponseTimePoint[]
  isLoading?: boolean
}

function formatINR(val: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(val)
}

export function ChartCard02({
  selectedChartId,
  onSelectChart,
  range,
  statusDistribution,
  categoryDistribution,
  elevatorTypeDistribution,
  quotationValueData,
  quotationResponseTimeData,
  isLoading = false,
}: ChartCard02Props) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const gradientId = useId()

  const currentOption =
    CHART_CARD_2_OPTIONS.find((opt) => opt.id === selectedChartId) ||
    CHART_CARD_2_OPTIONS[0]

  // Subtitle based on active view
  const getSubtitle = () => {
    switch (currentOption.id) {
      case "quotation_pipeline":
        return "A live view of where each quotation stands."
      case "quotation_distribution":
        return "Speedometer semi-circle arch gauge of quotation stages."
      case "quotation_value":
        return "Stepped monetary value progression of issued quotes in rupees (₹)."
      case "quotation_response_time":
        return "Turnaround speed metrics and response efficiency breakdown."
      case "category_distribution":
        return "Proportional inventory allocation segmented bar across categories."
      case "elevator_type_distribution":
        return "Multidimensional radar web profile across elevator models."
      default:
        return currentOption.description
    }
  }

  // Summary badge in header
  const getBadgeText = () => {
    if (currentOption.id === "quotation_value") {
      const sum = quotationValueData.reduce((acc, q) => acc + q.value, 0)
      return formatINR(sum)
    }
    if (currentOption.id === "quotation_response_time") {
      if (quotationResponseTimeData.length === 0) return "0 issued"
      const avg =
        quotationResponseTimeData.reduce((acc, q) => acc + q.hours, 0) /
        quotationResponseTimeData.length
      return `Avg: ${avg < 1 ? `${Math.round(avg * 60)} min` : `${avg.toFixed(1)} hrs`}`
    }
    if (currentOption.id === "category_distribution") {
      const total = categoryDistribution.reduce((acc, c) => acc + c.value, 0)
      return `${total} products`
    }
    if (currentOption.id === "elevator_type_distribution") {
      return `${elevatorTypeDistribution.length} models`
    }
    const total = statusDistribution.reduce((acc, s) => acc + s.count, 0)
    return `${total} total`
  }

  // Determine whether chart has data to render
  const hasData = () => {
    switch (currentOption.id) {
      case "quotation_value":
        return quotationValueData.length > 0 && quotationValueData.some((q) => q.value > 0)
      case "quotation_response_time":
        return quotationResponseTimeData.length > 0
      case "category_distribution":
        return categoryDistribution.length > 0 && categoryDistribution.some((c) => c.value > 0)
      case "elevator_type_distribution":
        return elevatorTypeDistribution.length > 0
      case "quotation_pipeline":
      case "quotation_distribution":
      default:
        return statusDistribution.length > 0 && statusDistribution.some((s) => s.count > 0)
    }
  }

  const totalQuotes = statusDistribution.reduce((acc, s) => acc + s.count, 0)

  return (
    <div className="cedar-admin-card flex flex-col justify-between h-full min-h-[380px] p-5">
      {/* Card Header with Dropdown Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <ChartCardDropdown
              label={currentOption.label}
              options={CHART_CARD_2_OPTIONS}
              selectedId={currentOption.id}
              onSelect={onSelectChart}
              isOpen={isDropdownOpen}
              onToggle={() => setIsDropdownOpen(!isDropdownOpen)}
              onClose={() => setIsDropdownOpen(false)}
            />
            <span
              className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium"
              style={{
                backgroundColor: "#F4F3EE",
                color: "#77736D",
                border: "1px solid #EAE8E2",
              }}
            >
              {getBadgeText()}
            </span>
          </div>
          <p className="text-xs text-[#77736D] mt-1 truncate">
            {getSubtitle()}
          </p>
        </div>
      </div>

      {/* Main Visualization Body */}
      <div className="flex-1 w-full min-h-[260px] flex flex-col justify-center relative">
        {isLoading ? (
          <div className="h-full w-full flex items-center justify-center min-h-[260px]">
            <div className="h-48 w-full rounded-xl bg-[#F4F3EE]/60 animate-pulse" />
          </div>
        ) : !hasData() ? (
          <ChartEmptyState
            icon={PieIcon}
            title={`No ${currentOption.label.toLowerCase()} data`}
            description="No matching records were recorded during this date window."
            hint="Try selecting a wider date range or refreshing."
          />
        ) : (
          (() => {
            // 1. Quotation Pipeline -> VERTICAL STAGE CAPSULE COLUMNS WITH GRADIENT FILLS
            if (currentOption.id === "quotation_pipeline") {
              const pipelineData = statusDistribution.map((item) => ({
                ...item,
                shortLabel:
                  item.label === "Under Review" ? "Review" : item.label,
              }))

              return (
                <div className="w-full h-[250px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={pipelineData}
                      margin={{ top: 22, right: 8, left: -24, bottom: 0 }}
                    >
                      <defs>
                        {pipelineData.map((entry, idx) => (
                          <linearGradient
                            key={`pipe-grad-${idx}`}
                            id={`${gradientId}-pipe-${idx}`}
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop offset="0%" stopColor={entry.color} stopOpacity={1} />
                            <stop offset="100%" stopColor={entry.color} stopOpacity={0.72} />
                          </linearGradient>
                        ))}
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#F0EEE6"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="shortLabel"
                        tickLine={false}
                        axisLine={{ stroke: "#EAE8E2" }}
                        tick={{ fill: "#77736D", fontSize: 10.5, fontWeight: 500 }}
                      />
                      <YAxis
                        tickLine={false}
                        axisLine={false}
                        tick={{ fill: "#A09B94", fontSize: 10 }}
                        allowDecimals={false}
                        domain={[0, "dataMax + 1"]}
                      />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload || payload.length === 0) return null
                          const item = payload[0]?.payload as DashboardStatusItem
                          return (
                            <div className="cedar-admin-tooltip text-xs p-2 rounded-xl bg-white border border-[#EAE8E2] shadow-md space-y-0.5">
                              <p className="font-semibold text-[#171717]">{item.label}</p>
                              <p className="text-[#57534E]">
                                <span className="font-bold text-[#171717]">{item.count}</span>{" "}
                                quotation{item.count === 1 ? "" : "s"} ({item.percentage}%)
                              </p>
                            </div>
                          )
                        }}
                      />
                      <Bar
                        dataKey="count"
                        name="Quotations"
                        radius={[8, 8, 8, 8]}
                        maxBarSize={28}
                        background={{ fill: "#F2F1EA" }}
                        isAnimationActive={false}
                      >
                        <LabelList
                          dataKey="count"
                          position="top"
                          fill="#171717"
                          fontSize={11}
                          fontWeight={600}
                          offset={6}
                        />
                        {pipelineData.map((_, index) => (
                          <Cell
                            key={`pipe-cell-${index}`}
                            fill={`url(#${gradientId}-pipe-${index})`}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )
            }

            // 2. Quotation Distribution -> SPEEDOMETER SEMI-CIRCLE GAUGE
            if (currentOption.id === "quotation_distribution") {
              const nonZeroStatuses = statusDistribution.filter((s) => s.count > 0)
              const chartData = (nonZeroStatuses.length > 0 ? nonZeroStatuses : statusDistribution).map(
                (s) => ({
                  name: s.label,
                  value: s.count,
                  color: s.color,
                  percentage: s.percentage,
                })
              )

              return (
                <div className="flex flex-col items-center justify-center gap-2 w-full">
                  <div className="relative w-full h-[160px] flex items-center justify-center">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <defs>
                          {chartData.map((entry, index) => (
                            <linearGradient
                              key={`gauge-grad-${index}`}
                              id={`${gradientId}-gauge-${index}`}
                              x1="0"
                              y1="0"
                              x2="1"
                              y2="1"
                            >
                              <stop offset="0%" stopColor={entry.color} stopOpacity={1} />
                              <stop offset="100%" stopColor={entry.color} stopOpacity={0.78} />
                            </linearGradient>
                          ))}
                        </defs>
                        <Tooltip content={<ChartTooltip suffix=" quotations" />} />
                        <Pie
                          data={chartData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="75%"
                          startAngle={180}
                          endAngle={0}
                          innerRadius={55}
                          outerRadius={85}
                          paddingAngle={3}
                          stroke="#FFFFFF"
                          strokeWidth={2}
                          isAnimationActive={false}
                        >
                          {chartData.map((_, index) => (
                            <Cell
                              key={`gauge-${index}`}
                              fill={`url(#${gradientId}-gauge-${index})`}
                            />
                          ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>

                    {/* Speedometer Center Value */}
                    <div className="absolute bottom-5 flex flex-col items-center justify-center pointer-events-none">
                      <span className="text-xl font-bold text-[#171717] leading-none">
                        {totalQuotes}
                      </span>
                      <span className="text-[9px] font-semibold uppercase tracking-wider text-[#8E8B85] mt-0.5 leading-none">
                        Total Quotes
                      </span>
                    </div>
                  </div>

                  {/* Clean Status Legend Badges */}
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 w-full text-xs">
                    {chartData.map((entry) => (
                      <div
                        key={entry.name}
                        className="flex items-center justify-between min-w-0 py-0.5 px-2 rounded-md bg-[#FAF9F5] border border-[#EAE8E2]"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className="h-2 w-2 rounded-full shrink-0"
                            style={{ backgroundColor: entry.color }}
                          />
                          <span className="truncate text-[#57534E] text-[11px]">
                            {entry.name}
                          </span>
                        </div>
                        <span className="font-semibold text-[#171717] text-[11px] ml-1">
                          {entry.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )
            }

            // 3. Issued Quotation Value -> STEPPED AREA CHART IN EMERALD GREEN (₹)
            if (currentOption.id === "quotation_value") {
              return (
                <ResponsiveContainer width="100%" height={240}>
                  <AreaChart
                    data={quotationValueData}
                    margin={{ top: 10, right: 10, left: -15, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#27865A" stopOpacity={0.34} />
                        <stop offset="55%" stopColor="#43A778" stopOpacity={0.14} />
                        <stop offset="95%" stopColor="#27865A" stopOpacity={0.01} />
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
                      tickFormatter={(val) => `₹${val}`}
                    />
                    <Tooltip content={<ChartTooltip prefix="₹" />} />
                    <Area
                      type="stepAfter"
                      dataKey="value"
                      name="Quote Value"
                      stroke="#1E7E55"
                      strokeWidth={2.5}
                      fill={`url(#${gradientId})`}
                      dot={{ r: 3, fill: "#1E7E55", stroke: "#FFFFFF", strokeWidth: 1.5 }}
                      activeDot={{ r: 5, fill: "#1E7E55" }}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )
            }

            // 4. Quotation Response Time -> TURNAROUND EFFICIENCY SPEED CARDS
            if (currentOption.id === "quotation_response_time") {
              return (
                <div className="space-y-2.5 w-full">
                  <div className="space-y-2 max-h-[220px] overflow-y-auto no-scrollbar">
                    {quotationResponseTimeData.map((item) => {
                      const isFast = item.hours < 1
                      const isStandard = item.hours >= 1 && item.hours <= 24
                      const badgeBg = isFast
                        ? "bg-[#EAF6ED] text-[#16A34A] border-[#CDEED5]"
                        : isStandard
                        ? "bg-[#FEF6EE] text-[#D97706] border-[#FCE2CC]"
                        : "bg-[#FDF2F1] text-[#DC2626] border-[#F9CFCC]"

                      const timeDisplay =
                        item.hours < 1
                          ? `${Math.max(1, Math.round(item.hours * 60))} min turnaround`
                          : `${item.hours} hours turnaround`

                      return (
                        <div
                          key={item.quoteNumber}
                          className="flex items-center justify-between p-2.5 rounded-xl border border-[#EAE8E2] bg-[#FAF9F5] text-xs hover:border-[#D0CCC2] transition-colors"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Clock className="h-3.5 w-3.5 text-[#8E8B85] shrink-0" />
                            <div className="min-w-0">
                              <span className="block font-medium text-[#171717] truncate">
                                {item.quoteNumber}
                              </span>
                              <span className="block text-[10px] text-[#A09B94] mt-0.5">
                                Issued: {item.issuedDate}
                              </span>
                            </div>
                          </div>
                          <span
                            className={cn(
                              "inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0",
                              badgeBg
                            )}
                          >
                            {timeDisplay}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            }

            // 5. Category Distribution -> HORIZONTAL SEGMENTED BAR (macOS Storage / GitHub Style)
            if (currentOption.id === "category_distribution") {
              const totalItems = categoryDistribution.reduce((acc, c) => acc + c.value, 0)
              const nonZeroCategories = categoryDistribution.filter((c) => c.value > 0)
              const activeSegments = nonZeroCategories.length > 0 ? nonZeroCategories : categoryDistribution

              return (
                <div className="flex flex-col justify-center space-y-4 w-full py-1">
                  {/* Segmented Bar Track */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span className="text-[#57534E]">Inventory Allocation</span>
                      <span className="text-[#171717] font-semibold">{totalItems} Total Products</span>
                    </div>

                    <div className="h-4 sm:h-5 w-full rounded-lg bg-[#F4F3EE] border border-[#EAE8E2] overflow-hidden flex p-0.5">
                      {activeSegments.map((cat, idx) => {
                        const pct = totalItems > 0 ? Math.max((cat.value / totalItems) * 100, 1) : 100 / activeSegments.length
                        return (
                          <div
                            key={cat.name}
                            className={cn(
                              "h-full transition-all duration-500 relative group cursor-pointer",
                              idx === 0 && "rounded-l-md",
                              idx === activeSegments.length - 1 && "rounded-r-md"
                            )}
                            style={{
                              width: `${pct}%`,
                              background: `linear-gradient(180deg, ${cat.color} 0%, ${cat.color}CC 100%)`,
                            }}
                            title={`${cat.name}: ${cat.value} items (${Math.round((cat.value / (totalItems || 1)) * 100)}%)`}
                          />
                        )
                      })}
                    </div>
                  </div>

                  {/* Clean Legend Badges */}
                  <div className="space-y-1.5 max-h-[170px] overflow-y-auto no-scrollbar">
                    {categoryDistribution.map((cat) => {
                      const pct = totalItems > 0 ? Math.round((cat.value / totalItems) * 100) : 0

                      return (
                        <div
                          key={cat.name}
                          className="flex items-center justify-between p-2 rounded-lg bg-[#FAF9F5] border border-[#EAE8E2] text-xs hover:border-[#D0CCC2] transition-colors"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="h-2.5 w-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: cat.color }}
                            />
                            <span className="font-medium text-[#171717] text-[12px] truncate">
                              {cat.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-semibold text-[#171717] text-[12px]">
                              {cat.value} items
                            </span>
                            <span className="text-[11px] font-medium text-[#77736D] px-1.5 py-0.5 rounded-md bg-white border border-[#EAE8E2]">
                              {pct}%
                            </span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            }

            // 6. Elevator Type Distribution -> RADAR WEB PROFILE (Spider Graph)
            if (currentOption.id === "elevator_type_distribution") {
              // Format data for radar
              const radarData = elevatorTypeDistribution.map((et) => ({
                name: et.name.replace(" Elevator", ""),
                fullName: et.name,
                value: 1, // each distinct configured elevator model
              }))

              return (
                <div className="w-full h-[240px] flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart cx="50%" cy="50%" outerRadius={70} data={radarData}>
                      <defs>
                        <radialGradient id={`${gradientId}-radar`} cx="50%" cy="50%" r="50%">
                          <stop offset="0%" stopColor="#F39A68" stopOpacity={0.22} />
                          <stop offset="100%" stopColor="#E85D2A" stopOpacity={0.45} />
                        </radialGradient>
                      </defs>
                      <PolarGrid stroke="#EAE8E2" />
                      <PolarAngleAxis
                        dataKey="name"
                        tick={{ fontSize: 9, fill: "#77736D", fontWeight: 500 }}
                      />
                      <Radar
                        name="Active Models"
                        dataKey="value"
                        stroke="#E85D2A"
                        strokeWidth={2}
                        fill={`url(#${gradientId}-radar)`}
                        fillOpacity={1}
                        isAnimationActive={false}
                      />
                      <Tooltip content={<ChartTooltip />} />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              )
            }

            return null
          })()
        )}
      </div>
    </div>
  )
}
