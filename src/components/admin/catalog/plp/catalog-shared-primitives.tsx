'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import {
  AlertCircle,
  ArrowUpDown,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { getOptimizedImageUrl, type MediaDeliveryPreset } from '@/lib/media/image-url'
import { cn } from '@/lib/utils'

// =============================================
// DATE FORMATTING
// =============================================

export function formatCatalogDate(dateString?: string | null): string {
  if (!dateString) return '—'
  const d = new Date(dateString)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

// =============================================
// STATUS BADGE
// =============================================

export function CatalogStatusBadge({
  status,
  isActive,
}: {
  status?: string | null
  isActive?: boolean | null
}) {
  const resolved = (status || (isActive ? 'active' : 'draft')).toLowerCase()

  const styles: Record<string, string> = {
    active: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    draft: 'bg-amber-50 text-amber-700 border-amber-200/80',
    archived: 'bg-stone-100 text-stone-600 border-stone-200',
    inactive: 'bg-stone-100 text-stone-600 border-stone-200',
  }

  const dotStyles: Record<string, string> = {
    active: 'bg-emerald-500',
    draft: 'bg-amber-500',
    archived: 'bg-stone-400',
    inactive: 'bg-stone-400',
  }

  const label = resolved.charAt(0).toUpperCase() + resolved.slice(1)

  return (
    <Badge
      variant="outline"
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium shadow-none',
        styles[resolved] || styles.inactive
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', dotStyles[resolved] || dotStyles.inactive)} />
      {label}
    </Badge>
  )
}

// =============================================
// OPTIMIZED THUMBNAIL WITH SAFE FALLBACK
// =============================================

export function CatalogThumbnail({
  src,
  alt,
  fallbackIcon: FallbackIcon,
  preset = 'thumbnail',
  className,
  iconClassName,
}: {
  src?: string | null
  alt: string
  fallbackIcon: React.ComponentType<{ className?: string }>
  preset?: MediaDeliveryPreset
  className?: string
  iconClassName?: string
}) {
  const [hasError, setHasError] = useState(false)
  const optimizedUrl = getOptimizedImageUrl(src, preset)

  if (!optimizedUrl || hasError) {
    return (
      <div
        className={cn(
          'flex items-center justify-center rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] text-[#78716C]',
          className
        )}
      >
        <FallbackIcon className={cn('h-5 w-5', iconClassName)} />
      </div>
    )
  }

  return (
    <img
      src={optimizedUrl}
      alt={alt}
      loading="lazy"
      onError={() => setHasError(true)}
      className={cn(
        'rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] object-cover',
        className
      )}
    />
  )
}

// =============================================
// UNIFIED TOOLBAR (SEARCH + FILTERS + SORT + VIEW MODE)
// =============================================

export interface SortOption {
  value: string
  label: string
}

interface CatalogToolbarProps {
  searchQuery: string
  onSearchChange: (value: string) => void
  searchPlaceholder?: string
  filters?: React.ReactNode
  sortOptions?: SortOption[]
  sortValue?: string
  onSortChange?: (value: string) => void
  viewMode?: 'grid' | 'list'
  onViewModeChange?: (mode: 'grid' | 'list') => void
  resultSummary?: string
}

export function CatalogToolbar({
  searchQuery,
  onSearchChange,
  searchPlaceholder = 'Search...',
  filters,
  sortOptions,
  sortValue,
  onSortChange,
}: CatalogToolbarProps) {
  const filterChildren = React.Children.toArray(
    React.isValidElement(filters) && filters.type === React.Fragment
      ? (filters.props as { children?: React.ReactNode }).children
      : filters
  ).filter(Boolean)

  const filterCount = filterChildren.length + (sortOptions && sortOptions.length > 0 ? 1 : 0)
  const searchColSpan =
    filterCount <= 1
      ? 'md:col-span-9'
      : filterCount === 2
        ? 'md:col-span-6'
        : 'md:col-span-5'
  const controlColSpan =
    filterCount <= 1
      ? 'md:col-span-3'
      : filterCount === 2
        ? 'md:col-span-3'
        : filterCount === 3
          ? 'md:col-span-2'
          : 'md:col-span-2'

  return (
    <Card className="border-gray-200 shadow-none py-0">
      <CardContent className="p-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          {/* Search */}
          <div className={cn('relative', searchColSpan)}>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="h-9 w-full rounded-lg border border-gray-300 bg-white pl-9 pr-8 text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Filters */}
          {filterChildren.map((child, idx) => (
            <div key={idx} className={controlColSpan}>
              {child}
            </div>
          ))}

          {/* Sort */}
          {sortOptions && sortOptions.length > 0 && sortValue && onSortChange && (
            <div className={filterCount === 3 ? 'md:col-span-3' : controlColSpan}>
              <Select value={sortValue} onValueChange={onSortChange}>
                <SelectTrigger className="h-9 w-full border-gray-200 bg-white text-xs font-medium text-gray-900">
                  <span className="flex items-center gap-1.5 truncate">
                    <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-gray-400" />
                    <SelectValue />
                  </span>
                </SelectTrigger>
                <SelectContent>
                  {sortOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value} className="text-xs">
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

// =============================================
// EMPTY, ERROR, LOADING SKELETON STATES
// =============================================

export function CatalogEmptyState({
  icon: Icon,
  title,
  description,
  hasActiveFilters,
  onClearFilters,
  createHref,
  createLabel,
}: {
  icon: React.ComponentType<{ className?: string }>
  title: string
  description: string
  hasActiveFilters?: boolean
  onClearFilters?: () => void
  createHref: string
  createLabel: string
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#DCD8CF] bg-white px-6 py-14 text-center">
      <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-full border border-[#EAE8E2] bg-[#FAF9F6]">
        <Icon className="h-5 w-5 text-[#78716C]" />
      </div>
      <h3 className="text-sm font-semibold text-[#1C1917]">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-[#78716C]">{description}</p>
      <div className="mt-5 flex items-center gap-2.5">
        {hasActiveFilters && onClearFilters && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClearFilters}
            className="h-8 border-[#EAE8E2] bg-white text-xs text-[#1C1917] hover:bg-[#FAF9F6]"
          >
            Clear filters
          </Button>
        )}
        <Button
          asChild
          size="sm"
          className="h-8 bg-[#E85A24] text-xs font-medium text-white hover:bg-[#D14D1A]"
        >
          <Link href={createHref}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            {createLabel}
          </Link>
        </Button>
      </div>
    </div>
  )
}

export function CatalogErrorState({
  message,
  onRetry,
}: {
  message?: string
  onRetry?: () => void
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-red-200 bg-red-50/50 px-6 py-10 text-center">
      <AlertCircle className="mb-2.5 h-6 w-6 text-red-600" />
      <h3 className="text-sm font-semibold text-[#1C1917]">Unable to load catalog items</h3>
      <p className="mt-1 text-xs text-[#78716C]">
        {message || 'Something went wrong while fetching data. Please try again.'}
      </p>
      {onRetry && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="mt-4 h-8 border-[#EAE8E2] bg-white text-xs text-[#1C1917]"
        >
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
          Retry
        </Button>
      )}
    </div>
  )
}

export function CatalogLoadingSkeleton({
  variant = 'grid',
  count = 6,
}: {
  variant?: 'table' | 'grid'
  count?: number
}) {
  if (variant === 'table') {
    return (
      <div className="overflow-hidden rounded-xl border border-[#EAE8E2] bg-white">
        <div className="border-b border-[#EAE8E2] bg-[#FAF9F6] px-4 py-3">
          <Skeleton className="h-4 w-48" />
        </div>
        <div className="divide-y divide-[#EAE8E2]">
          {Array.from({ length: count }).map((_, i) => (
            <div key={i} className="flex items-center justify-between px-4 py-3.5">
              <div className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-lg" />
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
              <div className="flex items-center gap-4">
                <Skeleton className="h-5 w-16 rounded-full" />
                <Skeleton className="h-7 w-20 rounded-md" />
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="overflow-hidden rounded-xl border border-[#EAE8E2] bg-white p-4 space-y-3"
        >
          <Skeleton className="h-36 w-full rounded-lg" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-full" />
          </div>
          <div className="flex items-center justify-between pt-2">
            <Skeleton className="h-5 w-16 rounded-full" />
            <Skeleton className="h-7 w-20 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  )
}

// =============================================
// CEDAR DELETE CONFIRMATION DIALOG
// =============================================

export function CatalogDeleteDialog({
  open,
  onOpenChange,
  entityType,
  entityName,
  isPending,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  entityType: string
  entityName?: string
  isPending?: boolean
  onConfirm: () => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="border-[#EAE8E2] bg-white sm:max-w-[420px]">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-[#1C1917]">
            Delete {entityType}?
          </AlertDialogTitle>
          <AlertDialogDescription className="text-sm text-[#78716C]">
            {entityName ? (
              <>
                Are you sure you want to delete{' '}
                <span className="font-medium text-[#1C1917]">{entityName}</span>? This action
                cannot be undone.
              </>
            ) : (
              `Are you sure you want to delete this ${entityType.toLowerCase()}? This action cannot be undone.`
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel
            disabled={isPending}
            className="border-[#EAE8E2] text-[#1C1917] hover:bg-[#FAF9F6]"
          >
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault()
              onConfirm()
            }}
            disabled={isPending}
            className="bg-red-600 text-white hover:bg-red-700"
          >
            {isPending ? 'Deleting...' : 'Delete'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
