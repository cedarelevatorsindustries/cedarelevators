"use client"

import { type ReactNode } from "react"
import { type LucideIcon } from "lucide-react"
import { MetricCard } from "@/components/matos-ui/metric-card"
import { MetricCardDropdown } from "./metric-card-dropdown"
import type { MetricOptionDefinition } from "@/lib/constants/dashboard-metric-groups"

export interface DashboardMetricCardProps {
  label: string
  value: number | string
  icon: LucideIcon
  href?: string
  subtitle?: string
  accent?: boolean
  sentiment?: "positive" | "negative" | "warning" | "neutral"
  isLoading?: boolean
  trend?: {
    text: string
    positive?: boolean
    neutral?: boolean
  }
  sparkline?: number[]
  // Configurable options
  options?: MetricOptionDefinition[]
  selectedOptionId?: string
  onSelectOption?: (optionId: string) => void
  isDropdownOpen?: boolean
  onToggleDropdown?: () => void
  onCloseDropdown?: () => void
}

export function DashboardMetricCard({
  label,
  value,
  icon,
  href,
  subtitle,
  accent = false,
  sentiment,
  isLoading = false,
  trend,
  sparkline,
  options,
  selectedOptionId,
  onSelectOption,
  isDropdownOpen = false,
  onToggleDropdown,
  onCloseDropdown,
}: DashboardMetricCardProps) {
  const trendValue = trend
    ? parseInt(trend.text.replace(/[^0-9-]/g, ""), 10) || 0
    : undefined

  // If options and selection handlers are provided, render interactive dropdown title
  const renderLabel = (): ReactNode => {
    if (options && options.length > 0 && selectedOptionId && onSelectOption && onToggleDropdown && onCloseDropdown) {
      return (
        <MetricCardDropdown
          label={label}
          options={options}
          selectedId={selectedOptionId}
          onSelect={onSelectOption}
          isOpen={isDropdownOpen}
          onToggle={onToggleDropdown}
          onClose={onCloseDropdown}
        />
      )
    }
    return label
  }

  return (
    <MetricCard
      label={renderLabel()}
      value={value}
      icon={icon}
      href={href}
      accent={accent}
      sentiment={sentiment}
      isLoading={isLoading}
      trend={
        trendValue !== undefined
          ? {
              value: trendValue,
              label: trend?.neutral ? "stable" : trend?.positive ? "growth" : undefined,
            }
          : undefined
      }
      sparkline={sparkline}
      footer={
        subtitle ? (
          <span className="truncate block font-normal text-[#77736D]">
            {subtitle}
          </span>
        ) : undefined
      }
    />
  )
}

export { MetricCard }
