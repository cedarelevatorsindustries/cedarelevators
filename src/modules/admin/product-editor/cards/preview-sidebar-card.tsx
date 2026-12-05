"use client"

import { Package } from "lucide-react"
import { cn } from "@/lib/utils"
import { CollapsibleEditorCard } from "../collapsible-editor-card"
import type { ProductEditorFormData } from "../types"

interface PreviewSidebarCardProps {
  formData: Pick<
    ProductEditorFormData,
    "title" | "shortDescription" | "images" | "price" | "status" | "showStorefrontPrice"
  >
  variantCount: number
  globalShowPrices: boolean
  hiddenPriceMessage: string
}

export function PreviewSidebarCard({
  formData,
  variantCount,
  globalShowPrices,
  hiddenPriceMessage,
}: PreviewSidebarCardProps) {
  const primaryImage =
    formData.images.find((i) => i.isPrimary) || formData.images[0] || null
  const numericPrice = parseFloat(formData.price)
  const hasValidPrice = Number.isFinite(numericPrice) && numericPrice > 0
  const showPrice = globalShowPrices && formData.showStorefrontPrice && hasValidPrice

  const statusLabel =
    formData.status === "active"
      ? "Active"
      : formData.status === "archived"
        ? "Archived"
        : "Draft"

  return (
    <CollapsibleEditorCard
      id="section-preview"
      title="Product Preview"
      subtitle="Live storefront summary"
      defaultOpen={true}
    >
      <div className="rounded-lg border border-[#EAE8E2] bg-[#FAF9F6]/50 overflow-hidden">
        <div className="aspect-[4/3] w-full bg-white border-b border-[#EAE8E2] flex items-center justify-center overflow-hidden relative">
          {primaryImage?.url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={primaryImage.url}
              alt={formData.title || "Product preview"}
              className="w-full h-full object-contain p-3"
            />
          ) : (
            <div className="flex flex-col items-center gap-1.5 text-[#A09B94]">
              <Package className="w-7 h-7" />
              <span className="text-[11px]">No primary image</span>
            </div>
          )}

          <span
            className={cn(
              "absolute top-2 right-2 px-2 py-0.5 rounded-full text-[10.5px] font-medium border",
              formData.status === "active"
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : formData.status === "archived"
                  ? "bg-gray-100 text-gray-700 border-gray-200"
                  : "bg-amber-50 text-amber-700 border-amber-200"
            )}
          >
            {statusLabel}
          </span>
        </div>

        <div className="p-3.5 space-y-2 bg-white">
          <h3 className="text-sm font-semibold text-[#171717] line-clamp-2">
            {formData.title.trim() || "Untitled Product"}
          </h3>

          <p className="text-xs text-[#6B6760] line-clamp-2">
            {formData.shortDescription.trim() || "Short description will appear here."}
          </p>

          <div className="pt-2 border-t border-[#F0EDE6] flex items-center justify-between gap-2">
            {showPrice ? (
              <span className="text-sm font-semibold text-[#171717] tabular-nums">
                ₹{numericPrice.toLocaleString("en-IN")}
              </span>
            ) : (
              <span className="text-[11px] font-medium text-[#6B6760] line-clamp-1">
                {hiddenPriceMessage}
              </span>
            )}

            {variantCount > 0 && (
              <span className="text-[11px] text-[#77736D] shrink-0">
                {variantCount} {variantCount === 1 ? "variant" : "variants"}
              </span>
            )}
          </div>
        </div>
      </div>
    </CollapsibleEditorCard>
  )
}
