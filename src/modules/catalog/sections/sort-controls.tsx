"use client"

import { Grid, List } from "lucide-react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

export type SortOption = {
  id: string
  label: string
}

export type ViewMode = "grid" | "list"

interface SortControlsProps {
  totalProducts: number
  currentSort: string
  sortOptions: SortOption[]
  onSortChange: (sortId: string) => void
  viewMode: ViewMode
  onViewModeChange: (mode: ViewMode) => void
  showViewToggle?: boolean
}

export default function SortControls({
  totalProducts,
  currentSort,
  sortOptions,
  onSortChange,
  viewMode,
  onViewModeChange,
  showViewToggle = true
}: SortControlsProps) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4 mb-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-4">
          <span className="text-sm text-gray-600">
            <span className="font-semibold text-gray-900">{totalProducts.toLocaleString()}</span> products found
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="min-w-[180px]">
            <Select value={currentSort} onValueChange={onSortChange}>
              <SelectTrigger aria-label="Sort products" className="h-10 font-medium">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent align="end">
                {sortOptions.map((option) => (
                  <SelectItem key={option.id} value={option.id}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {showViewToggle && (
            <div className="hidden md:flex items-center gap-1 border border-gray-300 rounded-lg p-1">
              <button
                onClick={() => onViewModeChange("grid")}
                className={`p-2 rounded transition-colors ${viewMode === "grid" ? "bg-blue-600 text-white" : "text-gray-600 hover:bg-gray-100"}`}
                aria-label="Grid view"
              >
                <Grid size={16} />
              </button>
              <button
                onClick={() => onViewModeChange("list")}
                className={`p-2 rounded transition-colors ${viewMode === "list" ? "bg-blue-600 text-white" : "text-gray-600 hover:bg-gray-100"}`}
                aria-label="List view"
              >
                <List size={16} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

