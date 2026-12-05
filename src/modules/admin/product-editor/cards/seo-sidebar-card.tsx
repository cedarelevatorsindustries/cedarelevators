"use client"

import { RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { CollapsibleEditorCard } from "../collapsible-editor-card"
import {
  sanitizeProductSlug,
  type ProductEditorFormData,
  type ProductEditorValidationErrors,
} from "../types"

interface SeoSidebarCardProps {
  formData: Pick<
    ProductEditorFormData,
    "metaTitle" | "metaDescription" | "urlHandle" | "title" | "description" | "shortDescription"
  >
  errors: ProductEditorValidationErrors
  onChange: (updates: Partial<ProductEditorFormData>) => void
}

export function SeoSidebarCard({ formData, errors, onChange }: SeoSidebarCardProps) {
  const handleGenerateDefaults = () => {
    const metaTitle = (formData.title || "Product").slice(0, 60)
    const sourceDesc = (formData.description || formData.shortDescription || "")
      .replace(/\s+/g, " ")
      .trim()
    const metaDescription =
      sourceDesc.length > 155 ? `${sourceDesc.slice(0, 152)}...` : sourceDesc
    const urlHandle = formData.urlHandle || sanitizeProductSlug(formData.title || "product")
    onChange({ metaTitle, metaDescription, urlHandle })
  }

  const previewTitle = formData.metaTitle.trim() || formData.title.trim() || "Product Title"
  const previewSlug = formData.urlHandle.trim() || sanitizeProductSlug(formData.title || "product")
  const previewDesc =
    formData.metaDescription.trim() ||
    formData.shortDescription.trim() ||
    "Product meta description preview will appear here."

  return (
    <CollapsibleEditorCard
      id="section-seo"
      title="Search Engine Listing (SEO)"
      subtitle={previewSlug ? `/products/${previewSlug}` : undefined}
      defaultOpen={false}
      errorCount={errors.urlHandle ? 1 : 0}
    >
      <div className="space-y-4">
        {/* Search Engine SERP Preview */}
        <div className="rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] p-3 space-y-1">
          <p className="text-[10.5px] font-medium uppercase tracking-wider text-[#77736D]">
            Search Engine Preview
          </p>
          <p className="text-xs font-medium text-[#1A0DAB] line-clamp-1">{previewTitle}</p>
          <p className="text-[11px] text-emerald-700 font-mono truncate">
            cedarelevators.in/products/{previewSlug}
          </p>
          <p className="text-[11px] text-[#545454] line-clamp-2 leading-snug">{previewDesc}</p>
        </div>

        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleGenerateDefaults}
            className="h-8 border-[#EAE8E2] bg-white hover:bg-[#FAF9F6] text-xs font-medium w-full justify-center"
          >
            <RefreshCw className="w-3.5 h-3.5 mr-1.5 text-[#E85A24]" />
            Generate Defaults
          </Button>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="seo-slug-sidebar" className="text-xs font-medium text-[#171717]">
            URL Slug
          </Label>
          <Input
            id="seo-slug-sidebar"
            value={formData.urlHandle}
            onChange={(e) => onChange({ urlHandle: sanitizeProductSlug(e.target.value) })}
            placeholder="monarch-nice-3000-controller"
            className="h-8.5 text-xs font-mono bg-white border-[#EAE8E2]"
          />
          {errors.urlHandle && <p className="text-xs text-red-600">{errors.urlHandle}</p>}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="seo-title-sidebar" className="text-xs font-medium text-[#171717]">
              Meta Title
            </Label>
            <span
              className={cn(
                "text-[11px] tabular-nums",
                formData.metaTitle.length > 60 ? "text-amber-600" : "text-[#77736D]"
              )}
            >
              {formData.metaTitle.length}/60
            </span>
          </div>
          <Input
            id="seo-title-sidebar"
            value={formData.metaTitle}
            onChange={(e) => onChange({ metaTitle: e.target.value })}
            placeholder="Meta title"
            className="h-8.5 text-xs bg-white border-[#EAE8E2]"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="seo-desc-sidebar" className="text-xs font-medium text-[#171717]">
              Meta Description
            </Label>
            <span
              className={cn(
                "text-[11px] tabular-nums",
                formData.metaDescription.length > 160 ? "text-amber-600" : "text-[#77736D]"
              )}
            >
              {formData.metaDescription.length}/160
            </span>
          </div>
          <Textarea
            id="seo-desc-sidebar"
            rows={3}
            value={formData.metaDescription}
            onChange={(e) => onChange({ metaDescription: e.target.value })}
            placeholder="Concise summary for search engines..."
            className="text-xs bg-white border-[#EAE8E2] resize-none"
          />
        </div>
      </div>
    </CollapsibleEditorCard>
  )
}
