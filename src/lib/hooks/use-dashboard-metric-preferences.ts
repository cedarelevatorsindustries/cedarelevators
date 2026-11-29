"use client"

import { useState, useEffect, useCallback } from "react"
import {
  CARD_1_METRICS,
  CARD_2_METRICS,
  CARD_3_METRICS,
  CARD_4_METRICS,
  DEFAULT_METRIC_SELECTIONS,
} from "@/lib/constants/dashboard-metric-groups"

export interface MetricSelectionsState {
  card1: string
  card2: string
  card3: string
  card4: string
}

function getStorageKey(adminIdentifier?: string | null): string {
  const sanitized = adminIdentifier ? adminIdentifier.replace(/[^a-zA-Z0-9_-]/g, "_") : "default"
  return `cedar_admin_metric_prefs_${sanitized}`
}

function validateSelection(
  key: "card1" | "card2" | "card3" | "card4",
  value: string | undefined
): string {
  if (!value) return DEFAULT_METRIC_SELECTIONS[key]

  let valid = false
  switch (key) {
    case "card1":
      valid = CARD_1_METRICS.some((m) => m.id === value)
      break
    case "card2":
      valid = CARD_2_METRICS.some((m) => m.id === value)
      break
    case "card3":
      valid = CARD_3_METRICS.some((m) => m.id === value)
      break
    case "card4":
      valid = CARD_4_METRICS.some((m) => m.id === value)
      break
  }

  return valid ? value : DEFAULT_METRIC_SELECTIONS[key]
}

export function useDashboardMetricPreferences(adminIdentifier?: string | null) {
  const [selections, setSelections] = useState<MetricSelectionsState>(DEFAULT_METRIC_SELECTIONS)
  const [isLoaded, setIsLoaded] = useState(false)

  // Read stored preferences once mounted on client (guarantees SSR hydration parity)
  useEffect(() => {
    try {
      const storageKey = getStorageKey(adminIdentifier)
      const stored = localStorage.getItem(storageKey)
      if (stored) {
        const parsed = JSON.parse(stored)
        setSelections({
          card1: validateSelection("card1", parsed.card1),
          card2: validateSelection("card2", parsed.card2),
          card3: validateSelection("card3", parsed.card3),
          card4: validateSelection("card4", parsed.card4),
        })
      }
    } catch {
      // Safe fallback to defaults on storage failure or malformed JSON
      setSelections(DEFAULT_METRIC_SELECTIONS)
    } finally {
      setIsLoaded(true)
    }
  }, [adminIdentifier])

  // Update a single card's metric selection
  const setSelection = useCallback(
    (cardKey: "card1" | "card2" | "card3" | "card4", metricId: string) => {
      setSelections((prev) => {
        const validated = validateSelection(cardKey, metricId)
        const next = { ...prev, [cardKey]: validated }
        try {
          const storageKey = getStorageKey(adminIdentifier)
          localStorage.setItem(storageKey, JSON.stringify(next))
        } catch {}
        return next
      })
    },
    [adminIdentifier]
  )

  const resetDefaults = useCallback(() => {
    try {
      const storageKey = getStorageKey(adminIdentifier)
      localStorage.removeItem(storageKey)
    } catch {}
    setSelections(DEFAULT_METRIC_SELECTIONS)
  }, [adminIdentifier])

  return {
    selections,
    setSelection,
    resetDefaults,
    isLoaded,
  }
}
