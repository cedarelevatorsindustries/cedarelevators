"use client"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { CollapsibleEditorCard } from "../collapsible-editor-card"
import type { ProductEditorFormData, ProductEditorValidationErrors } from "../types"

interface IdentityCardProps {
  formData: Pick<ProductEditorFormData, "title" | "sku" | "shortDescription">
  errors: ProductEditorValidationErrors
  existingSku?: string | null
  onChange: (updates: Partial<ProductEditorFormData>) => void
}

export function IdentityCard({
  formData,
  errors,
  existingSku,
  onChange,
}: IdentityCardProps) {
  const errorCount = (errors.title ? 1 : 0) + (errors.shortDescription ? 1 : 0)

  return (
    <CollapsibleEditorCard
      id="section-identity"
      title="Product Identity"
      subtitle="Core title and summary shown across catalog cards and quotation requests"
      defaultOpen={true}
      errorCount={errorCount}
    >
      <div className="space-y-4">
        {/* Product Title */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="product-title" className="text-xs font-medium text-[#171717]">
              Product Title <span className="text-red-500">*</span>
            </Label>
            <span className="text-[11px] text-[#77736D] tabular-nums">
              {formData.title.length} chars
            </span>
          </div>
          <Input
            id="product-title"
            value={formData.title}
            onChange={(e) => onChange({ title: e.target.value })}
            placeholder="e.g., Monarch NICE 3000+ Integrated Controller"
            aria-invalid={Boolean(errors.title)}
            className={cn(
              "h-9.5 text-sm bg-white border-[#EAE8E2]",
              errors.title && "border-red-500 focus-visible:ring-red-500/20"
            )}
          />
          {errors.title ? (
            <p className="text-xs text-red-600">{errors.title}</p>
          ) : (
            <p className="text-[11px] text-[#77736D]">
              Minimum 3 characters.
            </p>
          )}
        </div>

        {/* Product Code / SKU (Auto-Generated + Optional Manual Override) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="product-sku" className="text-xs font-medium text-[#171717]">
              Product Code / SKU{" "}
              <span className="font-normal text-[#77736D]">(Optional override)</span>
            </Label>
            <span className="text-[11px] text-[#77736D]">
              Format: JC-001
            </span>
          </div>
          <Input
            id="product-sku"
            value={formData.sku}
            onChange={(e) => onChange({ sku: e.target.value.toUpperCase() })}
            placeholder={
              existingSku
                ? existingSku
                : "Auto-generated on save (e.g. JC-079)"
            }
            className="h-9.5 text-sm font-mono uppercase bg-white border-[#EAE8E2]"
          />
          <p className="text-[11px] text-[#77736D]">
            {existingSku
              ? "Auto-assigned code. Edit only if you need to match an existing Tally/warehouse code."
              : "Leave blank to auto-assign the next sequential JC code, or enter a custom code."}
          </p>
        </div>

        {/* Short Description */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="product-short-desc" className="text-xs font-medium text-[#171717]">
              Short Description <span className="text-red-500">*</span>
            </Label>
            <span
              className={cn(
                "text-[11px] tabular-nums",
                formData.shortDescription.length >= 190 ? "text-amber-600" : "text-[#77736D]"
              )}
            >
              {formData.shortDescription.length}/200
            </span>
          </div>
          <Textarea
            id="product-short-desc"
            rows={2}
            maxLength={200}
            value={formData.shortDescription}
            onChange={(e) => onChange({ shortDescription: e.target.value })}
            placeholder="e.g., Compatible with Otis Gen2 / NICE 3000 Series | High-efficiency drive system"
            aria-invalid={Boolean(errors.shortDescription)}
            className={cn(
              "text-sm bg-white border-[#EAE8E2] resize-none",
              errors.shortDescription && "border-red-500 focus-visible:ring-red-500/20"
            )}
          />
          {errors.shortDescription ? (
            <p className="text-xs text-red-600">{errors.shortDescription}</p>
          ) : (
            <p className="text-[11px] text-[#77736D]">
              1–2 concise lines displayed near the product title on storefront listings.
            </p>
          )}
        </div>
      </div>
    </CollapsibleEditorCard>
  )
}
