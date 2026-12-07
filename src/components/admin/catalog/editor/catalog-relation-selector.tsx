'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowDown, ArrowUp, ArrowUpRight, ChevronLeft, ChevronRight, Search, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import {
  CatalogStatusBadge,
  CatalogThumbnail,
} from '@/components/admin/catalog/plp/catalog-shared-primitives'

export interface RelationSelectorItem {
  id: string
  name: string
  thumbnail?: string | null
  metaText?: string | null
  status?: string | null
  href?: string
}

interface CatalogRelationSelectorProps {
  items: RelationSelectorItem[]
  selectedIds: string[]
  onChange: (nextIds: string[]) => void
  fallbackIcon: React.ComponentType<{ className?: string }>
  searchPlaceholder: string
  emptyLabel: string
  ordered?: boolean
  disabled?: boolean
}

const ITEMS_PER_PAGE = 10

export function CatalogRelationSelector({
  items,
  selectedIds,
  onChange,
  fallbackIcon,
  searchPlaceholder,
  emptyLabel,
  ordered = false,
  disabled = false,
}: CatalogRelationSelectorProps) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds])
  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items])

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase()
    const matches = q
      ? items.filter(
          (item) =>
            item.name.toLowerCase().includes(q) ||
            (item.metaText && item.metaText.toLowerCase().includes(q))
        )
      : items

    return [...matches].sort((a, b) => {
      const aSelected = selectedSet.has(a.id) ? 0 : 1
      const bSelected = selectedSet.has(b.id) ? 0 : 1
      if (aSelected !== bSelected) return aSelected - bSelected
      if (ordered && aSelected === 0 && bSelected === 0) {
        return selectedIds.indexOf(a.id) - selectedIds.indexOf(b.id)
      }
      return a.name.localeCompare(b.name)
    })
  }, [items, search, selectedSet, ordered, selectedIds])

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / ITEMS_PER_PAGE))
  const safePage = Math.min(page, totalPages)
  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE
    return filteredItems.slice(start, start + ITEMS_PER_PAGE)
  }, [filteredItems, safePage])

  const toggleItem = (id: string) => {
    if (disabled) return
    if (selectedSet.has(id)) {
      onChange(selectedIds.filter((itemId) => itemId !== id))
    } else {
      onChange([...selectedIds, id])
    }
  }

  const moveSelectedItem = (id: string, direction: 'up' | 'down') => {
    if (!ordered || disabled) return
    const idx = selectedIds.indexOf(id)
    if (idx === -1) return
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1
    if (swapIdx < 0 || swapIdx >= selectedIds.length) return
    const copy = [...selectedIds]
    const tmp = copy[idx]
    copy[idx] = copy[swapIdx]
    copy[swapIdx] = tmp
    onChange(copy)
  }

  return (
    <div className="space-y-3">
      {/* Search + Selected Counter */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder={searchPlaceholder}
            disabled={disabled}
            className="h-9 border-gray-200 bg-white pl-8 pr-8 text-xs sm:text-sm"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('')
                setPage(1)
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
              aria-label="Clear filter"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Badge
            variant="outline"
            className="h-7 border-gray-200 bg-[#FAF9F6] px-2.5 text-xs font-medium text-gray-700"
          >
            {selectedIds.length} selected
          </Badge>
          {selectedIds.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled}
              onClick={() => onChange([])}
              className="h-7 px-2 text-xs text-gray-500 hover:text-red-600"
            >
              Clear
            </Button>
          )}
        </div>
      </div>

      {/* Ordered Curated Preview (natural document height — no nested scrollbar) */}
      {ordered && selectedIds.length > 0 && (
        <div className="rounded-lg border border-orange-200/70 bg-orange-50/40 p-2.5 space-y-1.5">
          <p className="text-[11px] font-medium text-gray-700 px-1">
            Curated display order ({selectedIds.length})
          </p>
          <div className="space-y-1">
            {selectedIds.map((id, idx) => {
              const item = itemById.get(id)
              if (!item) return null
              return (
                <div
                  key={id}
                  className="flex items-center justify-between gap-2 rounded-md border border-gray-200/80 bg-white px-2.5 py-1.5 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-gray-100 text-[10px] font-semibold text-gray-700">
                      {idx + 1}
                    </span>
                    <span className="truncate font-medium text-gray-900">{item.name}</span>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={disabled || idx === 0}
                      onClick={() => moveSelectedItem(id, 'up')}
                      className="h-6 w-6 text-gray-500"
                      aria-label={`Move ${item.name} up`}
                    >
                      <ArrowUp className="h-3 w-3" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={disabled || idx === selectedIds.length - 1}
                      onClick={() => moveSelectedItem(id, 'down')}
                      className="h-6 w-6 text-gray-500"
                      aria-label={`Move ${item.name} down`}
                    >
                      <ArrowDown className="h-3 w-3" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={disabled}
                      onClick={() => toggleItem(id)}
                      className="h-6 w-6 text-gray-400 hover:text-red-600"
                      aria-label={`Remove ${item.name}`}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Searchable Paginated Checklist (no nested scroll container) */}
      {items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-200 bg-[#FAF9F6] px-4 py-8 text-center text-xs text-gray-500">
          {emptyLabel}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-200 bg-[#FAF9F6] px-4 py-6 text-center text-xs text-gray-500">
          No items match &ldquo;{search}&rdquo;.
        </div>
      ) : (
        <div className="space-y-2">
          <div className="rounded-lg border border-gray-200 bg-white divide-y divide-gray-100">
            {paginatedItems.map((item) => {
              const isChecked = selectedSet.has(item.id)
              return (
                <div
                  key={item.id}
                  className={`flex items-center justify-between gap-3 px-3 py-2.5 transition-colors ${
                    isChecked ? 'bg-orange-50/40' : 'hover:bg-gray-50/80'
                  }`}
                >
                  <label className="flex flex-1 cursor-pointer items-center gap-3 min-w-0">
                    <Checkbox
                      checked={isChecked}
                      disabled={disabled}
                      onCheckedChange={() => toggleItem(item.id)}
                    />
                    <CatalogThumbnail
                      src={item.thumbnail}
                      alt={item.name}
                      fallbackIcon={fallbackIcon}
                      preset="thumbnail"
                      className="h-8 w-8 shrink-0"
                      iconClassName="h-4 w-4"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-gray-900">{item.name}</p>
                      {item.metaText && (
                        <p className="truncate text-[11px] text-gray-500">{item.metaText}</p>
                      )}
                    </div>
                  </label>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.status && <CatalogStatusBadge status={item.status} />}
                    {item.href && (
                      <Link
                        href={item.href}
                        target="_blank"
                        title={`Inspect ${item.name} in new tab`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-gray-200 bg-white text-gray-500 hover:bg-gray-50 hover:text-[#E85A24]"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-1 text-xs text-gray-500">
              <span>
                Showing {(safePage - 1) * ITEMS_PER_PAGE + 1}&ndash;
                {Math.min(safePage * ITEMS_PER_PAGE, filteredItems.length)} of{' '}
                {filteredItems.length}
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-7 px-2 text-xs border-gray-200 bg-white"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </Button>
                <span className="px-1.5 font-medium text-gray-700">
                  {safePage} / {totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="h-7 px-2 text-xs border-gray-200 bg-white"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
