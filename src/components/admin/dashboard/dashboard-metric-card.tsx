"use client"

import { type LucideIcon } from "lucide-react"
import { MetricCard } from "@/components/matos-ui/metric-card"

export interface DashboardMetricCardProps {
  label: string
  value: number | string
  icon: LucideIcon
  href?: string
  subtitle?: string
  accent?: boolean
  isLoading?: boolean
  trend?: {
    text: string
    positive?: boolean
    neutral?: boolean
  }
  sparkline?: number[]
}

export function DashboardMetricCard({
  label,
  value,
  icon,
  href,
  subtitle,
  accent = false,
  isLoading = false,
  trend,
  sparkline,
}: DashboardMetricCardProps) {
  const trendValue = trend
    ? parseInt(trend.text.replace(/[^0-9-]/g, ""), 10) || 0
    : undefined

  return (
    <MetricCard
      label={label}
      value={value}
      icon={icon}
      href={href}
      accent={accent}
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
