"use client"

import { Eye, EyeOff, Info } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"
import { CollapsibleEditorCard } from "../collapsible-editor-card"
import type { ProductEditorFormData, ProductEditorValidationErrors } from "../types"

interface PricingInventoryCardProps {
  formData: Pick<
    ProductEditorFormData,
    | "price"
    | "comparePrice"
    | "showStorefrontPrice"
    | "trackInventory"
    | "stockQuantity"
    | "lowStockThreshold"
    | "allowBackorders"
  >
  errors: ProductEditorValidationErrors
  hasVariants: boolean
  globalShowPrices: boolean
  onChange: (updates: Partial<ProductEditorFormData>) => void
}

export function PricingInventoryCard({
  formData,
  errors,
  hasVariants,
  globalShowPrices,
  onChange,
}: PricingInventoryCardProps) {
  const errorCount =
    (errors.price ? 1 : 0) +
    (errors.stockQuantity ? 1 : 0) +
    (errors.lowStockThreshold ? 1 : 0)

  const numericPrice = parseFloat(formData.price)
  const priceLabel =
    Number.isFinite(numericPrice) && numericPrice > 0
      ? `₹${numericPrice.toLocaleString("en-IN")}`
      : null
  const stockLabel = formData.trackInventory
    ? hasVariants
      ? "Per-variant stock"
      : `${formData.stockQuantity || 0} in stock`
    : "Stock untracked"
  const summary = [priceLabel, stockLabel].filter(Boolean).join(" • ")

  const effectivelyShowingPrice = globalShowPrices && formData.showStorefrontPrice

  return (
    <CollapsibleEditorCard
      id="section-pricing-inventory"
      title="Pricing & Inventory"
      subtitle="Reference pricing for quotation prefill, storefront visibility, and Phase 1 stock tracking"
      summary={summary || undefined}
      defaultOpen={true}
      errorCount={errorCount}
    >
      <div className="space-y-5">
        {hasVariants && (
          <div className="rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[#6B6760]">
            <Info className="w-4 h-4 text-[#E85A24] shrink-0 mt-0.5" />
            <p>
              This product has variants. Variant-level reference prices and stock quantities remain
              authoritative and take precedence over product defaults.
            </p>
          </div>
        )}

        {/* Pricing Subsection */}
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="product-ref-price" className="text-xs font-medium text-[#171717]">
                Reference Price (₹) {!hasVariants && <span className="text-red-500">*</span>}
              </Label>
              <Input
                id="product-ref-price"
                type="number"
                min="0"
                step="0.01"
                value={formData.price}
                onChange={(e) => onChange({ price: e.target.value })}
                placeholder="0.00"
                aria-invalid={Boolean(errors.price)}
                className={cn(
                  "h-9.5 text-sm bg-white border-[#EAE8E2] tabular-nums",
                  errors.price && "border-red-500 focus-visible:ring-red-500/20"
                )}
              />
              {errors.price && <p className="text-xs text-red-600">{errors.price}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="product-compare-price" className="text-xs font-medium text-[#171717]">
                Compare-at Price (₹){" "}
                <span className="text-[#A09B94] font-normal">(Optional)</span>
              </Label>
              <Input
                id="product-compare-price"
                type="number"
                min="0"
                step="0.01"
                value={formData.comparePrice}
                onChange={(e) => onChange({ comparePrice: e.target.value })}
                placeholder="0.00"
                className="h-9.5 text-sm bg-white border-[#EAE8E2] tabular-nums"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-lg border border-[#EAE8E2] bg-[#FAF9F6]/60 px-3.5 py-2.5">
            <div>
              <div className="flex items-center gap-2">
                <Label htmlFor="show-storefront-price" className="text-xs font-medium text-[#171717]">
                  Display Price on Storefront
                </Label>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-medium border",
                    effectivelyShowingPrice
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-white text-[#6B6760] border-[#EAE8E2]"
                  )}
                >
                  {effectivelyShowingPrice ? (
                    <>
                      <Eye className="w-2.5 h-2.5" />
                      Visible
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-2.5 h-2.5" />
                      Hidden
                    </>
                  )}
                </span>
              </div>
              <p className="text-[11px] text-[#77736D] mt-0.5">
                {globalShowPrices
                  ? "Off by default. Administrators can adjust final prices per quotation."
                  : "Global price visibility is currently OFF in Store Settings."}
              </p>
            </div>
            <Switch
              id="show-storefront-price"
              checked={formData.showStorefrontPrice}
              onCheckedChange={(checked) => onChange({ showStorefrontPrice: checked })}
              className="scale-90 origin-right"
            />
          </div>
        </div>

        {/* Inventory Subsection */}
        <div className="pt-4 border-t border-[#F0EDE6] space-y-3.5">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-[#EAE8E2] bg-[#FAF9F6]/60 px-3.5 py-2.5">
            <div>
              <Label htmlFor="track-inventory-switch" className="text-xs font-medium text-[#171717]">
                Track Inventory
              </Label>
              <p className="text-[11px] text-[#77736D]">
                Enable Phase 1 manual stock quantity &amp; low-stock alerts.
              </p>
            </div>
            <Switch
              id="track-inventory-switch"
              checked={formData.trackInventory}
              onCheckedChange={(checked) => onChange({ trackInventory: checked })}
              className="scale-90 origin-right"
            />
          </div>

          {formData.trackInventory && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {!hasVariants && (
                  <div className="space-y-1.5">
                    <Label htmlFor="product-stock-qty" className="text-xs font-medium text-[#171717]">
                      Available Quantity
                    </Label>
                    <Input
                      id="product-stock-qty"
                      type="number"
                      min="0"
                      step="1"
                      value={formData.stockQuantity}
                      onChange={(e) => onChange({ stockQuantity: e.target.value })}
                      placeholder="0"
                      aria-invalid={Boolean(errors.stockQuantity)}
                      className={cn(
                        "h-9.5 text-sm bg-white border-[#EAE8E2] tabular-nums",
                        errors.stockQuantity && "border-red-500"
                      )}
                    />
                    {errors.stockQuantity && (
                      <p className="text-xs text-red-600">{errors.stockQuantity}</p>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="product-low-stock" className="text-xs font-medium text-[#171717]">
                    Low-Stock Threshold
                  </Label>
                  <Input
                    id="product-low-stock"
                    type="number"
                    min="0"
                    step="1"
                    value={formData.lowStockThreshold}
                    onChange={(e) => onChange({ lowStockThreshold: e.target.value })}
                    placeholder="5"
                    aria-invalid={Boolean(errors.lowStockThreshold)}
                    className={cn(
                      "h-9.5 text-sm bg-white border-[#EAE8E2] tabular-nums",
                      errors.lowStockThreshold && "border-red-500"
                    )}
                  />
                  {errors.lowStockThreshold && (
                    <p className="text-xs text-red-600">{errors.lowStockThreshold}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <div>
                  <Label htmlFor="allow-backorders-switch" className="text-xs font-medium text-[#171717]">
                    Allow Enquiries When Out of Stock
                  </Label>
                  <p className="text-[11px] text-[#77736D]">
                    Customers can still include this component in quotation requests at 0 stock.
                  </p>
                </div>
                <Switch
                  id="allow-backorders-switch"
                  checked={formData.allowBackorders}
                  onCheckedChange={(checked) => onChange({ allowBackorders: checked })}
                  className="scale-90 origin-right"
                />
              </div>
            </>
          )}
        </div>
      </div>
    </CollapsibleEditorCard>
  )
}
