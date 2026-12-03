"use client"

import { useEffect, useState } from "react"
import { getPublicStorefrontSettings } from "@/lib/services/settings"

const DEFAULT_HIDDEN_MESSAGE =
  "Pricing available on request. Submit a quotation enquiry to receive a customized price."

interface PriceVisibilityState {
  showPrices: boolean
  hiddenMessage: string
  isLoaded: boolean
}

let cachedPromise: Promise<{ showPrices: boolean; hiddenMessage: string }> | null = null
let cachedResult: { showPrices: boolean; hiddenMessage: string } | null = null

function fetchOnce() {
  if (cachedResult) return Promise.resolve(cachedResult)
  if (!cachedPromise) {
    cachedPromise = getPublicStorefrontSettings()
      .then((data) => {
        const res = {
          showPrices: data?.show_product_prices ?? true,
          hiddenMessage: data?.hidden_price_message || DEFAULT_HIDDEN_MESSAGE,
        }
        cachedResult = res
        return res
      })
      .catch(() => ({
        showPrices: true,
        hiddenMessage: DEFAULT_HIDDEN_MESSAGE,
      }))
  }
  return cachedPromise
}

export function usePriceVisibility(): PriceVisibilityState {
  const [state, setState] = useState<PriceVisibilityState>(() => ({
    showPrices: cachedResult ? cachedResult.showPrices : true,
    hiddenMessage: cachedResult ? cachedResult.hiddenMessage : DEFAULT_HIDDEN_MESSAGE,
    isLoaded: !!cachedResult,
  }))

  useEffect(() => {
    let active = true
    fetchOnce().then((res) => {
      if (active) {
        setState({
          showPrices: res.showPrices,
          hiddenMessage: res.hiddenMessage,
          isLoaded: true,
        })
      }
    })
    return () => {
      active = false
    }
  }, [])

  return state
}
