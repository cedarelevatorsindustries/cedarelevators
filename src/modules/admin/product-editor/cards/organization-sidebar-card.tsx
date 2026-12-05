"use client"

import { useEffect, useState } from "react"
import { Label } from "@/components/ui/label"
import { SearchableMultiSelect } from "@/components/ui/searchable-multi-select"
import { getCollections } from "@/lib/actions/catalog"
import { CollapsibleEditorCard } from "../collapsible-editor-card"

interface OrganizationSidebarCardProps {
  collectionIds: string[]
  initialCollections?: any[]
  onChange: (collectionIds: string[]) => void
}

export function OrganizationSidebarCard({
  collectionIds,
  initialCollections,
  onChange,
}: OrganizationSidebarCardProps) {
  const [collections, setCollections] = useState<any[]>(initialCollections || [])
  const [loading, setLoading] = useState(!initialCollections?.length)

  useEffect(() => {
    if (initialCollections?.length) return
    let active = true
    const load = async () => {
      try {
        const res = await getCollections()
        if (active && res.success && res.data) {
          setCollections(res.data)
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [initialCollections])

  return (
    <CollapsibleEditorCard
      id="section-organization"
      title="Organization"
      summary={collectionIds.length > 0 ? `${collectionIds.length}` : undefined}
      defaultOpen={true}
    >
      <div className="space-y-2">
        <Label className="text-xs font-medium text-[#171717]">
          Collections{" "}
          {collectionIds.length > 0 && (
            <span className="text-[#77736D] font-normal">({collectionIds.length})</span>
          )}
        </Label>
        {loading ? (
          <div className="h-10 rounded-lg bg-[#FAF9F6] animate-pulse" />
        ) : (
          <SearchableMultiSelect
            items={collections}
            selectedIds={collectionIds}
            onSelectionChange={onChange}
            placeholder="Select collections..."
            emptyMessage="No collections found"
          />
        )}
        <p className="text-[11px] text-[#77736D]">
          Group this component into curated storefront collections.
        </p>
      </div>
    </CollapsibleEditorCard>
  )
}
