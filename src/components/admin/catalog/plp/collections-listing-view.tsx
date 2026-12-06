'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import { useQueryClient } from '@tanstack/react-query'
import { Edit, Eye, EyeOff, Layers, Package, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { UnifiedPagination } from '@/components/ui/pagination'
import {
  useCollections,
  useDeleteCollection,
  useToggleCollectionStatus,
} from '@/hooks/queries/useCollections'
import type {
  CollectionContextType,
  CollectionFilters,
  CollectionWithProducts,
} from '@/lib/types/collections'
import {
  CatalogDeleteDialog,
  CatalogEmptyState,
  CatalogErrorState,
  CatalogLoadingSkeleton,
  CatalogStatusBadge,
  CatalogThumbnail,
  CatalogToolbar,
  formatCatalogDate,
  type SortOption,
} from './catalog-shared-primitives'

const SORT_OPTIONS: SortOption[] = [
  { value: 'display_order:asc', label: 'Display Order' },
  { value: 'title:asc', label: 'Name (A–Z)' },
  { value: 'title:desc', label: 'Name (Z–A)' },
  { value: 'updated_at:desc', label: 'Recently Updated' },
]

function CollectionTypeBadge({ collection }: { collection: CollectionWithProducts }) {
  if (collection.collection_type === 'category_specific') {
    return (
      <Badge
        variant="outline"
        className="border-blue-200/80 bg-blue-50/80 text-[11px] font-medium text-blue-700"
      >
        Category Specific
      </Badge>
    )
  }
  if (collection.collection_type === 'business_specific' || collection.is_business_only) {
    return (
      <Badge
        variant="outline"
        className="border-orange-200/80 bg-orange-50/80 text-[11px] font-medium text-[#E85A24]"
      >
        Business Specific
      </Badge>
    )
  }
  return (
    <Badge
      variant="outline"
      className="border-[#EAE8E2] bg-[#FAF9F6] text-[11px] font-medium text-[#57534E]"
    >
      General
    </Badge>
  )
}

function CollectionCoverCollage({ collection }: { collection: CollectionWithProducts }) {
  const images = collection.preview_images || []

  if (images.length === 0) {
    return (
      <div className="flex h-40 w-full items-center justify-center border-b border-[#EAE8E2] bg-gradient-to-br from-[#FAF9F6] via-white to-[#F3EFE6] text-[#78716C]">
        <div className="flex flex-col items-center gap-1.5">
          <Layers className="h-8 w-8 text-[#A8A29E]" />
          <span className="text-[11px] font-medium text-[#A8A29E]">
            {collection.product_count === 0 ? 'No products yet' : 'Curated collection'}
          </span>
        </div>
      </div>
    )
  }

  if (images.length === 1) {
    return (
      <CatalogThumbnail
        src={images[0]}
        alt={collection.title}
        fallbackIcon={Layers}
        preset="card"
        className="h-40 w-full rounded-none border-0 border-b border-[#EAE8E2]"
        iconClassName="h-8 w-8"
      />
    )
  }

  return (
    <div className="grid h-40 w-full grid-cols-2 gap-0.5 overflow-hidden border-b border-[#EAE8E2] bg-[#EAE8E2]">
      {images.slice(0, 4).map((src, idx) => (
        <CatalogThumbnail
          key={idx}
          src={src}
          alt={`${collection.title} item ${idx + 1}`}
          fallbackIcon={Layers}
          preset="thumbnail"
          className="h-full w-full rounded-none border-0"
          iconClassName="h-5 w-5"
        />
      ))}
    </div>
  )
}

export function CollectionsListingView() {
  const queryClient = useQueryClient()
  const [searchQuery, setSearchQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [sortOption, setSortOption] = useState<string>('display_order:asc')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(12)
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null)

  const [sortBy, sortOrder] = sortOption.split(':') as [
    NonNullable<CollectionFilters['sortBy']>,
    NonNullable<CollectionFilters['sortOrder']>
  ]

  const filters: CollectionFilters = useMemo(
    () => ({
      search: searchQuery.trim() || undefined,
      collection_type:
        typeFilter !== 'all' ? (typeFilter as CollectionContextType) : undefined,
      status:
        statusFilter !== 'all'
          ? (statusFilter as CollectionFilters['status'])
          : undefined,
      sortBy,
      sortOrder,
      page: currentPage,
      limit: itemsPerPage,
    }),
    [searchQuery, typeFilter, statusFilter, sortBy, sortOrder, currentPage, itemsPerPage]
  )

  const { data, isLoading, isError, error, refetch } = useCollections(filters)
  const deleteMutation = useDeleteCollection()
  const toggleMutation = useToggleCollectionStatus()

  const collections = (data?.collections || []) as CollectionWithProducts[]
  const pagination = data?.pagination || {
    page: 1,
    limit: itemsPerPage,
    total: collections.length,
    totalPages: 1,
  }

  const hasActiveFilters =
    searchQuery.trim().length > 0 || typeFilter !== 'all' || statusFilter !== 'all'

  const clearFilters = () => {
    setSearchQuery('')
    setTypeFilter('all')
    setStatusFilter('all')
    setCurrentPage(1)
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    const result = await deleteMutation.mutateAsync(deleteTarget.id)
    if (result?.success) {
      queryClient.invalidateQueries({ queryKey: ['catalog', 'workspace-counts'] })
      setDeleteTarget(null)
    }
  }

  return (
    <div className="space-y-4">
      <CatalogToolbar
        searchQuery={searchQuery}
        onSearchChange={(v) => {
          setSearchQuery(v)
          setCurrentPage(1)
        }}
        searchPlaceholder="Search collections by title or description..."
        sortOptions={SORT_OPTIONS}
        sortValue={sortOption}
        onSortChange={(v) => {
          setSortOption(v)
          setCurrentPage(1)
        }}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        resultSummary={
          !isLoading
            ? `${pagination.total} ${pagination.total === 1 ? 'collection' : 'collections'}`
            : undefined
        }
        filters={
          <>
            <Select
              value={typeFilter}
              onValueChange={(v) => {
                setTypeFilter(v)
                setCurrentPage(1)
              }}
            >
              <SelectTrigger className="h-9 w-[165px] border-[#EAE8E2] bg-[#FAF9F6] text-xs font-medium text-[#1C1917]">
                <SelectValue placeholder="All Types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">
                  All Types
                </SelectItem>
                <SelectItem value="general" className="text-xs">
                  General
                </SelectItem>
                <SelectItem value="category_specific" className="text-xs">
                  Category Specific
                </SelectItem>
                <SelectItem value="business_specific" className="text-xs">
                  Business Specific
                </SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v)
                setCurrentPage(1)
              }}
            >
              <SelectTrigger className="h-9 w-[140px] border-[#EAE8E2] bg-[#FAF9F6] text-xs font-medium text-[#1C1917]">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">
                  All Status
                </SelectItem>
                <SelectItem value="active" className="text-xs">
                  Active
                </SelectItem>
                <SelectItem value="draft" className="text-xs">
                  Draft
                </SelectItem>
                <SelectItem value="archived" className="text-xs">
                  Archived
                </SelectItem>
              </SelectContent>
            </Select>
          </>
        }
      />

      {isLoading ? (
        <CatalogLoadingSkeleton variant={viewMode === 'list' ? 'table' : 'grid'} count={6} />
      ) : isError || data?.success === false ? (
        <CatalogErrorState
          message={(error as Error)?.message || data?.error}
          onRetry={() => refetch()}
        />
      ) : collections.length === 0 ? (
        <CatalogEmptyState
          icon={Layers}
          title="No collections found"
          description={
            hasActiveFilters
              ? 'No collections match your current search or filter criteria.'
              : 'Create your first collection to curate featured or B2B product sets.'
          }
          hasActiveFilters={hasActiveFilters}
          onClearFilters={clearFilters}
          createHref="/admin/collections/create"
          createLabel="Create Collection"
        />
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {collections.map((collection) => (
            <div
              key={collection.id}
              className="group flex flex-col overflow-hidden rounded-xl border border-[#EAE8E2] bg-white shadow-[0_1px_2px_rgba(28,25,23,0.03)] transition-all hover:border-[#D6D3CB] hover:shadow-sm"
            >
              <Link href={`/admin/collections/${collection.id}`} className="relative block">
                <CollectionCoverCollage collection={collection} />
                <div className="absolute left-3 top-3">
                  <CollectionTypeBadge collection={collection} />
                </div>
              </Link>

              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/admin/collections/${collection.id}`}
                    className="text-base font-semibold text-[#1C1917] transition-colors group-hover:text-[#E85A24] line-clamp-1"
                  >
                    {collection.title}
                  </Link>
                  <CatalogStatusBadge
                    status={collection.status}
                    isActive={collection.is_active}
                  />
                </div>

                <p className="mt-1.5 text-xs text-[#78716C] line-clamp-2 min-h-[2rem]">
                  {collection.description || 'No description provided.'}
                </p>

                <div className="mt-4 flex items-center justify-between border-t border-[#EAE8E2] pt-3 text-xs text-[#57534E]">
                  <span className="inline-flex items-center gap-1.5">
                    <Package className="h-3.5 w-3.5 text-[#78716C]" />
                    <strong className="font-semibold text-[#1C1917]">
                      {collection.product_count || 0}
                    </strong>{' '}
                    products
                  </span>
                  <span className="text-[11px] text-[#78716C]">
                    Updated {formatCatalogDate(collection.updated_at)}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    asChild
                    className="h-7 w-7 text-[#78716C] hover:bg-[#FAF9F6] hover:text-[#1C1917]"
                    title="View collection"
                  >
                    <Link href={`/admin/collections/${collection.id}`}>
                      <Eye className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    asChild
                    className="h-7 w-7 text-[#78716C] hover:bg-[#FAF9F6] hover:text-[#1C1917]"
                    title="Edit collection"
                  >
                    <Link href={`/admin/collections/${collection.id}/edit`}>
                      <Edit className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => toggleMutation.mutate(collection.id)}
                    disabled={toggleMutation.isPending}
                    className="h-7 w-7 text-[#78716C] hover:bg-[#FAF9F6] hover:text-[#1C1917]"
                    title={collection.is_active ? 'Set to draft' : 'Activate collection'}
                  >
                    {collection.is_active ? (
                      <Eye className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5 text-[#A8A29E]" />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setDeleteTarget({ id: collection.id, name: collection.title })}
                    disabled={deleteMutation.isPending}
                    className="h-7 w-7 text-[#78716C] hover:bg-red-50 hover:text-red-600"
                    title="Delete collection"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#EAE8E2] bg-white shadow-[0_1px_2px_rgba(28,25,23,0.03)]">
          <div className="divide-y divide-[#EAE8E2]">
            {collections.map((collection) => (
              <div
                key={collection.id}
                className="group flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-[#FAF9F6]/70 sm:flex-row sm:items-center sm:justify-between"
              >
                <Link
                  href={`/admin/collections/${collection.id}`}
                  className="flex min-w-0 flex-1 items-center gap-3.5"
                >
                  <CatalogThumbnail
                    src={collection.preview_images?.[0]}
                    alt={collection.title}
                    fallbackIcon={Layers}
                    preset="thumbnail"
                    className="h-12 w-12 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate font-semibold text-[#1C1917] group-hover:text-[#E85A24]">
                        {collection.title}
                      </h3>
                      <CollectionTypeBadge collection={collection} />
                    </div>
                    {collection.description && (
                      <p className="mt-0.5 truncate text-xs text-[#78716C]">
                        {collection.description}
                      </p>
                    )}
                    <div className="mt-1 flex items-center gap-4 text-xs text-[#78716C]">
                      <span>{collection.product_count || 0} products</span>
                      <span className="hidden md:inline">
                        Updated {formatCatalogDate(collection.updated_at)}
                      </span>
                    </div>
                  </div>
                </Link>

                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <CatalogStatusBadge
                    status={collection.status}
                    isActive={collection.is_active}
                  />
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" asChild className="h-8 w-8">
                      <Link href={`/admin/collections/${collection.id}`}>
                        <Eye className="h-4 w-4 text-[#78716C]" />
                      </Link>
                    </Button>
                    <Button variant="ghost" size="icon" asChild className="h-8 w-8">
                      <Link href={`/admin/collections/${collection.id}/edit`}>
                        <Edit className="h-4 w-4 text-[#78716C]" />
                      </Link>
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => toggleMutation.mutate(collection.id)}
                      disabled={toggleMutation.isPending}
                      className="h-8 w-8"
                      title={collection.is_active ? 'Set to draft' : 'Activate'}
                    >
                      {collection.is_active ? (
                        <Eye className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <EyeOff className="h-4 w-4 text-[#A8A29E]" />
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeleteTarget({ id: collection.id, name: collection.title })}
                      disabled={deleteMutation.isPending}
                      className="h-8 w-8 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4 text-[#78716C]" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {!isLoading && !isError && collections.length > 0 && (
        <UnifiedPagination
          variant="admin"
          currentPage={pagination.page}
          totalPages={pagination.totalPages}
          totalItems={pagination.total}
          itemsPerPage={itemsPerPage}
          itemLabel="collections"
          onPageChange={setCurrentPage}
          onItemsPerPageChange={(newLimit) => {
            setItemsPerPage(newLimit)
            setCurrentPage(1)
          }}
        />
      )}

      <CatalogDeleteDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        entityType="Collection"
        entityName={deleteTarget?.name}
        isPending={deleteMutation.isPending}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
