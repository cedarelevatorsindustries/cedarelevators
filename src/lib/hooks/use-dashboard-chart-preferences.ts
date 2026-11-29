"use client"

import { useState, useEffect, useCallback } from "react"
import {
  CHART_CARD_1_OPTIONS,
  CHART_CARD_2_OPTIONS,
  DEFAULT_CHART_SELECTIONS,
} from "@/lib/constants/dashboard-chart-groups"

export interface ChartSelectionsState {
  chart1: string
  chart2: string
}

function getStorageKey(adminIdentifier?: string | null): string {
  const sanitized = adminIdentifier ? adminIdentifier.replace(/[^a-zA-Z0-9_-]/g, "_") : "default"
  return `cedar_admin_chart_prefs_${sanitized}`
}

function validateChartSelection(
  cardKey: "chart1" | "chart2",
  value: string | undefined
): string {
  if (!value) return DEFAULT_CHART_SELECTIONS[cardKey]

  let valid = false
  if (cardKey === "chart1") {
    valid = CHART_CARD_1_OPTIONS.some((opt) => opt.id === value)
  } else {
    valid = CHART_CARD_2_OPTIONS.some((opt) => opt.id === value)
  }

  return valid ? value : DEFAULT_CHART_SELECTIONS[cardKey]
}

export function useDashboardChartPreferences(adminIdentifier?: string | null) {
  const [selections, setSelections] = useState<ChartSelectionsState>(DEFAULT_CHART_SELECTIONS)
  const [isLoaded, setIsLoaded] = useState(false)

  // Client-only initialization prevents SSR hydration mismatch
  useEffect(() => {
    try {
      const storageKey = getStorageKey(adminIdentifier)
      const stored = localStorage.getItem(storageKey)
      if (stored) {
        const parsed = JSON.parse(stored)
        setSelections({
          chart1: validateChartSelection("chart1", parsed.chart1),
          chart2: validateChartSelection("chart2", parsed.chart2),
        })
      }
    } catch {
      setSelections(DEFAULT_CHART_SELECTIONS)
    } finally {
      setIsLoaded(true)
    }
  }, [adminIdentifier])

  const setChartSelection = useCallback(
    (cardKey: "chart1" | "chart2", chartId: string) => {
      setSelections((prev) => {
        const validated = validateChartSelection(cardKey, chartId)
        const next = { ...prev, [cardKey]: validated }
        try {
          const storageKey = getStorageKey(adminIdentifier)
          localStorage.setItem(storageKey, JSON.stringify(next))
        } catch (e) {
          console.warn("Failed to persist chart preferences to localStorage", e)
        }
        return next
      })
    },
    [adminIdentifier]
  )

  return {
    selections,
    setChartSelection,
    isLoaded,
  }
}
