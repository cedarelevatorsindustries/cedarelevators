"use client"

import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"
import { CollapsibleEditorCard } from "../collapsible-editor-card"
import type { ProductEditorFormData, ProductStatusValue } from "../types"

interface StatusSidebarCardProps {
  status: ProductStatusValue
  onChange: (updates: Partial<ProductEditorFormData>) => void
}

const STATUS_BADGE: Record<ProductStatusValue, { label: string; className: string; desc: string }> = {
  active: {
    label: "Active",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
    desc: "Published and eligible for storefront & quotations.",
  },
  draft: {
    label: "Draft",
    className: "bg-amber-50 text-amber-700 border-amber-200",
    desc: "Saved in admin only; hidden from public storefront.",
  },
  archived: {
    label: "Archived",
    className: "bg-gray-100 text-gray-700 border-gray-200",
    desc: "Retained for historical quotes; hidden from catalog.",
  },
}

export function StatusSidebarCard({ status, onChange }: StatusSidebarCardProps) {
  const meta = STATUS_BADGE[status] || STATUS_BADGE.draft

  return (
    <CollapsibleEditorCard
      id="section-status"
      title="Product Status"
      defaultOpen={true}
      headerAction={
        <span
          className={cn(
            "inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border",
            meta.className
          )}
        >
          {meta.label}
        </span>
      }
    >
      <div className="space-y-3.5">
        <div className="flex items-center justify-between gap-3 rounded-lg border border-[#EAE8E2] bg-[#FAF9F6]/60 px-3 py-2.5">
          <div>
            <Label htmlFor="sidebar-active-toggle" className="text-xs font-medium text-[#171717]">
              Active in Catalog
            </Label>
            <p className="text-[11px] text-[#77736D]">
              Quick toggle between Active and Draft
            </p>
          </div>
          <Switch
            id="sidebar-active-toggle"
            checked={status === "active"}
            onCheckedChange={(checked) => onChange({ status: checked ? "active" : "draft" })}
            className="scale-90 origin-right"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="sidebar-status-select" className="text-xs font-medium text-[#171717]">
            Visibility State
          </Label>
          <Select
            value={status}
            onValueChange={(val) => onChange({ status: val as ProductStatusValue })}
          >
            <SelectTrigger id="sidebar-status-select" className="h-9 text-xs bg-white border-[#EAE8E2]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Active (Published)</SelectItem>
              <SelectItem value="draft">Draft (Hidden)</SelectItem>
              <SelectItem value="archived">Archived</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-[11px] text-[#77736D] leading-snug">{meta.desc}</p>
        </div>
      </div>
    </CollapsibleEditorCard>
  )
}
