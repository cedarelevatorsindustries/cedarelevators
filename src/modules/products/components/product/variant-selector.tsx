"use client"

import { useState } from "react"
import { Check } from "lucide-react"

interface Variant {
  id: string
  name: string
  value: string
  inStock: boolean
}

interface VariantSelectorProps {
  variants: {
    type: string
    options: Variant[]
  }[]
  selectedVariants?: Record<string, string>
  selectedVariantTitle?: string
  onVariantChange?: (variantType: string, variantId: string) => void
}

export default function VariantSelector({
  variants,
  selectedVariants: controlledSelectedVariants,
  selectedVariantTitle,
  onVariantChange
}: VariantSelectorProps) {
  const [internalSelectedVariants, setInternalSelectedVariants] = useState<Record<string, string>>(
    () => controlledSelectedVariants || {}
  )

  const selectedVariants = controlledSelectedVariants ?? internalSelectedVariants

  if (variants.length === 0) return null

  const handleSelect = (type: string, variantId: string) => {
    setInternalSelectedVariants(prev => ({ ...prev, [type]: variantId }))
    onVariantChange?.(type, variantId)
  }

  // Check if all variants are selected
  const allSelected = variants.every(vg => selectedVariants[vg.type])

  return (
    <div className="space-y-4 bg-white rounded-xl border border-zinc-200/80 shadow-2xs p-4 sm:p-5">
      {variants.map((variantGroup) => (
        <div key={variantGroup.type}>
          <h3 className="text-[11px] font-bold text-zinc-800 tracking-wide uppercase mb-2.5">
            {variantGroup.type}
          </h3>

          <div className="flex flex-wrap gap-2">
            {variantGroup.options.map((option) => {
              const isSelected = selectedVariants[variantGroup.type] === option.id
              const isDisabled = !option.inStock

              return (
                <button
                  key={option.id}
                  onClick={() => !isDisabled && handleSelect(variantGroup.type, option.id)}
                  disabled={isDisabled}
                  className={`
                    relative px-4 py-1.5 rounded-full font-medium text-xs sm:text-sm transition-all
                    ${isSelected
                      ? "bg-orange-50/90 text-orange-800 border-2 border-orange-500 shadow-2xs"
                      : "bg-white text-zinc-700 border border-zinc-300 hover:border-orange-300 hover:bg-orange-50/30"
                    }
                    ${isDisabled
                      ? "opacity-40 cursor-not-allowed"
                      : "cursor-pointer"
                    }
                  `}
                >
                  {isSelected && (
                    <Check className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-orange-600" />
                  )}
                  <span className={isSelected ? "ml-3.5" : ""}>{option.value}</span>
                </button>
              )
            })}
          </div>
        </div>
      ))}

      {/* Display selected variant title */}
      {allSelected && selectedVariantTitle && (
        <div className="mt-3 pt-3 border-t border-zinc-100">
          <p className="text-xs text-zinc-500">Selected Variant</p>
          <p className="text-sm font-semibold text-zinc-900 mt-0.5">{selectedVariantTitle}</p>
        </div>
      )}
    </div>
  )
}

