"use client"

import { Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { CollapsibleEditorCard } from "../collapsible-editor-card"
import type {
  ProductAttributeItem,
  ProductEditorFormData,
  ProductEditorValidationErrors,
} from "../types"

interface DescriptionSpecsCardProps {
  formData: Pick<ProductEditorFormData, "description" | "attributes">
  errors: ProductEditorValidationErrors
  onChange: (updates: Partial<ProductEditorFormData>) => void
}

export function DescriptionSpecsCard({
  formData,
  errors,
  onChange,
}: DescriptionSpecsCardProps) {
  const addAttribute = () => {
    const nextAttr: ProductAttributeItem = {
      id: `attr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      key: "",
      value: "",
    }
    onChange({ attributes: [...formData.attributes, nextAttr] })
  }

  const updateAttribute = (id: string, field: "key" | "value", value: string) => {
    onChange({
      attributes: formData.attributes.map((attr) =>
        attr.id === id ? { ...attr, [field]: value } : attr
      ),
    })
  }

  const removeAttribute = (id: string) => {
    onChange({
      attributes: formData.attributes.filter((attr) => attr.id !== id),
    })
  }

  const filledSpecsCount = formData.attributes.filter((a) => a.key.trim() && a.value.trim()).length

  return (
    <CollapsibleEditorCard
      id="section-description"
      title="Description & Specifications"
      subtitle="Detailed technical overview and structured key-value specifications"
      summary={filledSpecsCount > 0 ? `${filledSpecsCount} specs` : undefined}
      defaultOpen={true}
      errorCount={errors.description ? 1 : 0}
    >
      <div className="space-y-5">
        {/* Technical Description */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="product-description" className="text-xs font-medium text-[#171717]">
              Technical Description <span className="text-red-500">*</span>
            </Label>
            <span className="text-[11px] text-[#77736D] tabular-nums">
              {formData.description.length} chars (min 50)
            </span>
          </div>
          <Textarea
            id="product-description"
            rows={5}
            value={formData.description}
            onChange={(e) => onChange({ description: e.target.value })}
            placeholder="Describe technical specifications, compatibility, mounting requirements, safety certifications, and operating conditions..."
            aria-invalid={Boolean(errors.description)}
            className={cn(
              "text-sm bg-white border-[#EAE8E2]",
              errors.description && "border-red-500 focus-visible:ring-red-500/20"
            )}
          />
          {errors.description && <p className="text-xs text-red-600">{errors.description}</p>}
        </div>

        {/* Structured Specifications */}
        <div className="pt-4 border-t border-[#F0EDE6] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-[#171717]">Technical Specifications</h3>
              <p className="text-[11px] text-[#77736D]">
                Structured attributes (e.g., Voltage, Load Capacity, Contact Type)
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addAttribute}
              className="h-8 border-[#EAE8E2] bg-white hover:bg-[#FAF9F6] text-xs font-medium"
            >
              <Plus className="w-3.5 h-3.5 mr-1 text-[#E85A24]" />
              Add Specification
            </Button>
          </div>

          {formData.attributes.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#EAE8E2] bg-[#FAF9F6]/60 px-4 py-4 text-center">
              <p className="text-xs text-[#77736D]">
                No technical specifications added yet. Click &ldquo;Add Specification&rdquo; to add key-value pairs.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {formData.attributes.map((attr) => (
                <div key={attr.id} className="flex items-center gap-2">
                  <Input
                    value={attr.key}
                    onChange={(e) => updateAttribute(attr.id, "key", e.target.value)}
                    placeholder="Attribute (e.g., Operating Voltage)"
                    aria-label="Specification name"
                    className="h-9 text-xs bg-white border-[#EAE8E2] flex-1"
                  />
                  <Input
                    value={attr.value}
                    onChange={(e) => updateAttribute(attr.id, "value", e.target.value)}
                    placeholder="Value (e.g., 24V DC / 220V AC)"
                    aria-label="Specification value"
                    className="h-9 text-xs bg-white border-[#EAE8E2] flex-1"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeAttribute(attr.id)}
                    aria-label="Remove specification"
                    className="h-9 w-9 shrink-0 text-[#77736D] hover:text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </CollapsibleEditorCard>
  )
}
