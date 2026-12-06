"use client"

import { useRef, useState } from "react"
import {
  AlertTriangle,
  Image as ImageIcon,
  IndianRupee,
  Loader2,
  Package,
  Trash2,
  Upload,
} from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"

export type VariantStockAdjustMode = "none" | "set" | "adjust"

export interface VariantFormValues {
  name: string
  sku: string
  description: string
  imageUrl: string | null
  price: string
  compareAtPrice: string
  initialStock: string
  stockAdjustMode: VariantStockAdjustMode
  stockAdjustValue: string
  stockAdjustReason: string
  status: "active" | "inactive"
}

export type VariantFormErrors = Partial<Record<keyof VariantFormValues, string>>

interface VariantFormFieldsProps {
  mode: "create" | "edit"
  values: VariantFormValues
  errors: VariantFormErrors
  originalSku?: string
  existingStock?: number
  lastUpdatedAt?: string | null
  productTrackInventory: boolean
  productLowStockThreshold: number
  productAllowBackorders: boolean
  disabled?: boolean
  onChange: <K extends keyof VariantFormValues>(field: K, value: VariantFormValues[K]) => void
}

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/jpg"]
const MAX_IMAGE_BYTES = 10 * 1024 * 1024

function formatTimestamp(iso?: string | null): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

export function VariantFormFields({
  mode,
  values,
  errors,
  originalSku,
  existingStock = 0,
  lastUpdatedAt,
  productTrackInventory,
  productLowStockThreshold,
  productAllowBackorders,
  disabled = false,
  onChange,
}: VariantFormFieldsProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isUploadingImage, setIsUploadingImage] = useState(false)
  const [imageError, setImageError] = useState<string | null>(null)
  const [imagePreviewFailed, setImagePreviewFailed] = useState(false)

  const isSkuChanged =
    mode === "edit" &&
    originalSku !== undefined &&
    values.sku.trim() !== "" &&
    values.sku.trim() !== originalSku.trim()

  const handleImageFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return

    setImageError(null)
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setImageError("Invalid file type. Allowed: JPEG, PNG, WebP.")
      return
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setImageError("Image size must be 10MB or smaller.")
      return
    }

    setIsUploadingImage(true)
    try {
      const formData = new FormData()
      formData.append("file", file)
      formData.append("category", "product-variant")
      formData.append("variantSlug", values.sku || "variant")

      const res = await fetch("/api/media/upload", {
        method: "POST",
        body: formData,
      })
      const data = await res.json()
      if (!res.ok || !data.success || !data.url) {
        setImageError(data.error || "Failed to upload image.")
        return
      }

      setImagePreviewFailed(false)
      onChange("imageUrl", data.url)
    } catch {
      setImageError("Network error while uploading image.")
    } finally {
      setIsUploadingImage(false)
    }
  }

  // Live preview of Set / Adjust resulting stock in Edit mode
  const parsedAdjustNum =
    values.stockAdjustValue.trim() !== "" ? Number(values.stockAdjustValue) : NaN
  const isValidAdjustInt = Number.isInteger(parsedAdjustNum)
  const previewResultStock =
    values.stockAdjustMode === "set" && isValidAdjustInt
      ? parsedAdjustNum
      : values.stockAdjustMode === "adjust" && isValidAdjustInt
        ? existingStock + parsedAdjustNum
        : null

  const formattedUpdated = formatTimestamp(lastUpdatedAt)

  return (
    <div className="space-y-5">
      {/* Section A — Variant Information */}
      <section className="bg-white rounded-xl border border-[#EAE8E2] p-4 space-y-3.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#77736D]">
          Variant Information
        </h3>

        <div className="space-y-1.5">
          <Label htmlFor="variant-name" className="text-xs font-medium text-[#171717]">
            Variant Name <span className="text-red-500">*</span>
          </Label>
          <Input
            id="variant-name"
            value={values.name}
            disabled={disabled}
            onChange={(e) => onChange("name", e.target.value)}
            placeholder="e.g., 24V DC / Stainless Steel"
            className={cn(
              "h-9 text-sm bg-white border-[#EAE8E2]",
              errors.name && "border-red-500 focus-visible:ring-red-500/20"
            )}
          />
          {errors.name && <p className="text-xs text-red-600">{errors.name}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="variant-description" className="text-xs font-medium text-[#171717]">
            Variant Description <span className="text-[#A09B94] font-normal">(Optional)</span>
          </Label>
          <Textarea
            id="variant-description"
            rows={2}
            value={values.description}
            disabled={disabled}
            onChange={(e) => onChange("description", e.target.value)}
            placeholder="Optional technical note or configuration summary"
            className="text-sm bg-white border-[#EAE8E2] resize-none"
          />
        </div>

        {/* Optional Variant-Specific Image */}
        <div className="pt-2 border-t border-[#F0EDE6] space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-medium text-[#171717]">
              Variant Image <span className="text-[#A09B94] font-normal">(Optional)</span>
            </Label>
            {values.imageUrl && (
              <span className="text-[11px] text-emerald-700 font-medium">Custom image set</span>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleImageFileSelect}
            className="hidden"
          />

          <div className="space-y-2.5">
            {values.imageUrl && !imagePreviewFailed && (
              <div className="w-full h-32 rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] overflow-hidden flex items-center justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={values.imageUrl}
                  alt={values.name || "Variant preview"}
                  onError={() => setImagePreviewFailed(true)}
                  className="h-full w-full object-contain"
                />
              </div>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled || isUploadingImage}
              onClick={() => fileInputRef.current?.click()}
              className="w-full h-9 justify-center text-xs border-[#EAE8E2] bg-white hover:bg-[#FAF9F6]"
            >
              {isUploadingImage ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin text-[#E85A24]" />
                  Uploading...
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5 mr-1.5 text-[#77736D]" />
                  {values.imageUrl ? "Replace Image" : "Upload Image"}
                </>
              )}
            </Button>

            {values.imageUrl && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled || isUploadingImage}
                onClick={() => {
                  setImageError(null)
                  onChange("imageUrl", null)
                }}
                className="w-full h-8 justify-center text-xs text-red-600 hover:text-red-700 hover:bg-red-50"
              >
                <Trash2 className="w-3.5 h-3.5 mr-1" />
                Remove Image
              </Button>
            )}
          </div>

          {imageError ? (
            <p className="text-xs text-red-600">{imageError}</p>
          ) : (
            <p className="text-[11px] text-[#77736D]">
              JPEG, PNG, or WebP up to 10MB. Falls back to the primary product image if unset.
            </p>
          )}
        </div>
      </section>

      {/* Section B — Internal Reference Pricing */}
      <section className="bg-white rounded-xl border border-[#EAE8E2] p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#77736D] flex items-center gap-1.5">
            <IndianRupee className="w-3.5 h-3.5 text-[#E85A24]" />
            Internal Reference Pricing
          </h3>
          <span className="text-[10.5px] font-medium text-[#77736D] bg-[#FAF9F6] border border-[#EAE8E2] px-2 py-0.5 rounded">
            Quotation Prefill
          </span>
        </div>

        <p className="text-[11.5px] text-[#77736D] leading-relaxed">
          Stored for internal administrative use to prefill quotation line items. Not a final
          customer selling price.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="variant-price" className="text-xs font-medium text-[#171717]">
              Reference Price (₹) <span className="text-red-500">*</span>
            </Label>
            <Input
              id="variant-price"
              type="number"
              min="0"
              step="0.01"
              value={values.price}
              disabled={disabled}
              onChange={(e) => onChange("price", e.target.value)}
              placeholder="0.00"
              className={cn(
                "h-9 text-sm tabular-nums bg-white border-[#EAE8E2]",
                errors.price && "border-red-500 focus-visible:ring-red-500/20"
              )}
            />
            {errors.price && <p className="text-xs text-red-600">{errors.price}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="variant-compare-price" className="text-xs font-medium text-[#171717]">
              Compare Price (₹) <span className="text-[#A09B94] font-normal">(Optional)</span>
            </Label>
            <Input
              id="variant-compare-price"
              type="number"
              min="0"
              step="0.01"
              value={values.compareAtPrice}
              disabled={disabled}
              onChange={(e) => onChange("compareAtPrice", e.target.value)}
              placeholder="0.00"
              className={cn(
                "h-9 text-sm tabular-nums bg-white border-[#EAE8E2]",
                errors.compareAtPrice && "border-red-500 focus-visible:ring-red-500/20"
              )}
            />
            {errors.compareAtPrice && (
              <p className="text-xs text-red-600">{errors.compareAtPrice}</p>
            )}
          </div>
        </div>
      </section>

      {/* Section C — Inventory */}
      <section className="bg-white rounded-xl border border-[#EAE8E2] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#77736D] flex items-center gap-1.5">
            <Package className="w-3.5 h-3.5 text-[#E85A24]" />
            Inventory
          </h3>
          <span className="text-[11px] font-medium text-[#77736D]">
            Tracking: {productTrackInventory ? "Enabled" : "Disabled"}
          </span>
        </div>

        {!productTrackInventory ? (
          <p className="text-xs text-[#77736D] bg-[#FAF9F6] border border-[#EAE8E2] rounded-lg px-3 py-2.5">
            Inventory tracking is disabled on this product. Enable tracking in Inventory Summary to
            set or adjust variant stock.
          </p>
        ) : mode === "create" ? (
          <div className="space-y-2">
            <div className="space-y-1.5">
              <Label htmlFor="variant-initial-stock" className="text-xs font-medium text-[#171717]">
                Initial Stock
              </Label>
              <Input
                id="variant-initial-stock"
                type="number"
                min="0"
                step="1"
                value={values.initialStock}
                disabled={disabled}
                onChange={(e) => onChange("initialStock", e.target.value)}
                placeholder="0"
                className={cn(
                  "h-9 text-sm tabular-nums bg-white border-[#EAE8E2] max-w-[180px]",
                  errors.initialStock && "border-red-500 focus-visible:ring-red-500/20"
                )}
              />
              {errors.initialStock && (
                <p className="text-xs text-red-600">{errors.initialStock}</p>
              )}
            </div>
            <p className="text-[11.5px] text-[#77736D]">
              Low-stock threshold ({productLowStockThreshold}) and backorders (
              {productAllowBackorders ? "Allowed" : "Not Allowed"}) are managed at the product
              level.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] px-3 py-2 flex items-center justify-between gap-2 text-xs">
              <div>
                <span className="text-[#77736D]">Current Stock: </span>
                <span className="font-semibold text-[#171717] tabular-nums">
                  {existingStock.toLocaleString("en-IN")}
                </span>
              </div>
              {formattedUpdated && (
                <span className="text-[11px] text-[#77736D]">Updated {formattedUpdated}</span>
              )}
            </div>

            {/* Adjustment Mode Selector */}
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: "none", label: "Keep Unchanged" },
                  { id: "set", label: "Set Stock" },
                  { id: "adjust", label: "Adjust Stock" },
                ] as const
              ).map((opt) => {
                const active = values.stockAdjustMode === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      onChange("stockAdjustMode", opt.id)
                      if (opt.id === "none") {
                        onChange("stockAdjustValue", "")
                        onChange("stockAdjustReason", "")
                      } else if (opt.id === "set" && !values.stockAdjustValue) {
                        onChange("stockAdjustValue", String(existingStock))
                      }
                    }}
                    className={cn(
                      "h-8 rounded-lg border text-[11.5px] font-medium transition-colors cursor-pointer px-2",
                      active
                        ? "bg-[#FFF0E8] border-[#E85A24] text-[#D14D1B]"
                        : "bg-white border-[#EAE8E2] text-[#77736D] hover:bg-[#FAF9F6] hover:text-[#171717]"
                    )}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>

            {values.stockAdjustMode !== "none" && (
              <div className="space-y-2.5 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <Label
                      htmlFor="variant-stock-value"
                      className="text-xs font-medium text-[#171717]"
                    >
                      {values.stockAdjustMode === "set"
                        ? "New Stock Quantity"
                        : "Adjustment (+/-)"}
                    </Label>
                    <Input
                      id="variant-stock-value"
                      type="number"
                      step="1"
                      min={values.stockAdjustMode === "set" ? "0" : undefined}
                      value={values.stockAdjustValue}
                      disabled={disabled}
                      onChange={(e) => onChange("stockAdjustValue", e.target.value)}
                      placeholder={values.stockAdjustMode === "set" ? "0" : "e.g., +25 or -10"}
                      className={cn(
                        "h-9 text-sm tabular-nums bg-white border-[#EAE8E2]",
                        errors.stockAdjustValue && "border-red-500 focus-visible:ring-red-500/20"
                      )}
                    />
                  </div>

                  <div className="space-y-1">
                    <Label
                      htmlFor="variant-stock-reason"
                      className="text-xs font-medium text-[#171717]"
                    >
                      Reason <span className="text-[#A09B94] font-normal">(Optional)</span>
                    </Label>
                    <Input
                      id="variant-stock-reason"
                      value={values.stockAdjustReason}
                      disabled={disabled}
                      onChange={(e) => onChange("stockAdjustReason", e.target.value)}
                      placeholder="e.g., Restock / Damaged"
                      className="h-9 text-xs bg-white border-[#EAE8E2]"
                    />
                  </div>
                </div>

                {errors.stockAdjustValue && (
                  <p className="text-xs text-red-600">{errors.stockAdjustValue}</p>
                )}

                {previewResultStock !== null && !errors.stockAdjustValue && (
                  <div
                    className={cn(
                      "rounded-lg border px-3 py-2 text-xs flex items-center justify-between",
                      previewResultStock < 0
                        ? "border-red-200 bg-red-50 text-red-700"
                        : "border-[#EAE8E2] bg-[#FAF9F6] text-[#171717]"
                    )}
                  >
                    <span>
                      Current: <strong className="tabular-nums">{existingStock}</strong>
                      {values.stockAdjustMode === "adjust" && (
                        <>
                          {" "}
                          · Adjustment:{" "}
                          <strong className="tabular-nums">
                            {parsedAdjustNum >= 0 ? `+${parsedAdjustNum}` : parsedAdjustNum}
                          </strong>
                        </>
                      )}
                    </span>
                    <span>
                      New stock: <strong className="tabular-nums">{previewResultStock}</strong>
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Section D — Status */}
      <section className="bg-white rounded-xl border border-[#EAE8E2] p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#77736D]">Status</h3>
            <p className="text-xs text-[#6B6760] mt-0.5">
              {values.status === "active"
                ? "Active — visible for selection"
                : "Inactive — hidden from selection"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Switch
              checked={values.status === "active"}
              disabled={disabled}
              onCheckedChange={(checked) => onChange("status", checked ? "active" : "inactive")}
              aria-label="Toggle variant status"
              className="scale-90 origin-right"
            />
            <span className="text-xs font-medium text-[#171717] capitalize w-14">
              {values.status}
            </span>
          </div>
        </div>
      </section>
    </div>
  )
}
