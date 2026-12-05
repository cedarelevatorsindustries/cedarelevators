"use client"

import { useEffect, useState } from "react"
import { Label } from "@/components/ui/label"
import { SearchableMultiSelect } from "@/components/ui/searchable-multi-select"
import {
  getApplications,
  getCategories,
  getElevatorTypes,
  getSubcategories,
} from "@/lib/actions/catalog"
import { CollapsibleEditorCard } from "../collapsible-editor-card"
import type { ProductEditorFormData } from "../types"

interface ClassificationCardProps {
  formData: Pick<
    ProductEditorFormData,
    "application_ids" | "category_ids" | "subcategory_ids" | "elevator_type_ids"
  >
  initialApplications?: any[]
  initialElevatorTypes?: any[]
  onChange: (updates: Partial<ProductEditorFormData>) => void
}

export function ClassificationCard({
  formData,
  initialApplications,
  initialElevatorTypes,
  onChange,
}: ClassificationCardProps) {
  const [applications, setApplications] = useState<any[]>(initialApplications || [])
  const [categories, setCategories] = useState<any[]>([])
  const [subcategories, setSubcategories] = useState<any[]>([])
  const [elevatorTypes, setElevatorTypes] = useState<any[]>(initialElevatorTypes || [])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const [appsRes, catsRes, typesRes] = await Promise.all([
          initialApplications?.length
            ? Promise.resolve({ success: true, data: initialApplications })
            : getApplications(),
          getCategories(),
          initialElevatorTypes?.length
            ? Promise.resolve({ success: true, data: initialElevatorTypes })
            : getElevatorTypes(),
        ])
        if (!active) return
        if (appsRes.success && appsRes.data) setApplications(appsRes.data)
        if (catsRes.success && catsRes.data) setCategories(catsRes.data)
        if (typesRes.success && typesRes.data) setElevatorTypes(typesRes.data)
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [initialApplications, initialElevatorTypes])

  useEffect(() => {
    let active = true
    const loadSubcategories = async () => {
      if (!formData.category_ids.length) {
        setSubcategories([])
        return
      }
      const results = await Promise.all(
        formData.category_ids.map((catId) => getSubcategories(catId))
      )
      if (!active) return
      const merged = results
        .filter((r) => r.success && r.data)
        .flatMap((r) => r.data || [])
      const unique = Array.from(new Map(merged.map((s) => [s.id, s])).values())
      setSubcategories(unique)

      const validIds = new Set(unique.map((s) => s.id))
      const filteredSelected = formData.subcategory_ids.filter((id) => validIds.has(id))
      if (filteredSelected.length !== formData.subcategory_ids.length) {
        onChange({ subcategory_ids: filteredSelected })
      }
    }
    loadSubcategories()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.category_ids])

  const totalSelected =
    formData.application_ids.length +
    formData.category_ids.length +
    formData.subcategory_ids.length +
    formData.elevator_type_ids.length

  return (
    <CollapsibleEditorCard
      id="section-classification"
      title="Classification"
      subtitle="Applications, categories, subcategories, and compatible elevator types"
      summary={totalSelected > 0 ? `${totalSelected} assigned` : "Unassigned"}
      defaultOpen={true}
    >
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-10 rounded-lg bg-[#FAF9F6] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-[#171717]">
              Applications{" "}
              {formData.application_ids.length > 0 && (
                <span className="text-[#77736D] font-normal">
                  ({formData.application_ids.length})
                </span>
              )}
            </Label>
            <SearchableMultiSelect
              items={applications}
              selectedIds={formData.application_ids}
              onSelectionChange={(ids) => onChange({ application_ids: ids })}
              placeholder="Select applications..."
              emptyMessage="No applications found"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-[#171717]">
              Categories{" "}
              {formData.category_ids.length > 0 && (
                <span className="text-[#77736D] font-normal">
                  ({formData.category_ids.length})
                </span>
              )}
            </Label>
            <SearchableMultiSelect
              items={categories}
              selectedIds={formData.category_ids}
              onSelectionChange={(ids) => onChange({ category_ids: ids })}
              placeholder="Select categories..."
              emptyMessage="No categories found"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-[#171717]">
              Subcategories{" "}
              {formData.subcategory_ids.length > 0 && (
                <span className="text-[#77736D] font-normal">
                  ({formData.subcategory_ids.length})
                </span>
              )}
            </Label>
            {formData.category_ids.length === 0 ? (
              <div className="h-10 px-3 flex items-center rounded-md border border-dashed border-[#EAE8E2] bg-[#FAF9F6] text-xs text-[#77736D]">
                Select a category first to choose subcategories
              </div>
            ) : (
              <SearchableMultiSelect
                items={subcategories}
                selectedIds={formData.subcategory_ids}
                onSelectionChange={(ids) => onChange({ subcategory_ids: ids })}
                placeholder="Select subcategories..."
                emptyMessage="No subcategories found"
              />
            )}
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-[#171717]">
              Elevator Types{" "}
              {formData.elevator_type_ids.length > 0 && (
                <span className="text-[#77736D] font-normal">
                  ({formData.elevator_type_ids.length})
                </span>
              )}
            </Label>
            <SearchableMultiSelect
              items={elevatorTypes}
              selectedIds={formData.elevator_type_ids}
              onSelectionChange={(ids) => onChange({ elevator_type_ids: ids })}
              placeholder="Select elevator types..."
              emptyMessage="No elevator types found"
            />
          </div>
        </div>
      )}
    </CollapsibleEditorCard>
  )
}
