"use client"

import React, { createContext, useContext } from "react"

export interface PriceVisibilityContextValue {
  showPrices: boolean
  hiddenMessage: string
  isLoaded: boolean
}

const DEFAULT_HIDDEN_MESSAGE =
  "Pricing available on request. Submit a quotation enquiry to receive a customized price."

const PriceVisibilityContext = createContext<PriceVisibilityContextValue | null>(null)

export function PriceVisibilityProvider({
  children,
  showPrices,
  hiddenMessage,
}: {
  children: React.ReactNode
  showPrices: boolean
  hiddenMessage?: string
}) {
  return (
    <PriceVisibilityContext.Provider
      value={{
        showPrices,
        hiddenMessage: hiddenMessage?.trim() || DEFAULT_HIDDEN_MESSAGE,
        isLoaded: true,
      }}
    >
      {children}
    </PriceVisibilityContext.Provider>
  )
}

export function usePriceVisibilityContext() {
  return useContext(PriceVisibilityContext)
}
