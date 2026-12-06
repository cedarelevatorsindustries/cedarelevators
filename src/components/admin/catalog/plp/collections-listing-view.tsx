'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  Archive,
  CheckCircle2,
  Edit,
  Eye,
  EyeOff,
  Layers,
  Package,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { UnifiedPagination } from '@/components/ui/pagination'
import { DashboardMetricCard } from '@/components/admin/dashboard/dashboard-metric-card'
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
import { CatalogWorkspaceShell, type CatalogViewMode } from './catalog-workspace-shell'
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

const VIEW_STORAGE_KEY = 'cedar-admin-collections-view-mode'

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
      className="border-gray-200 bg-gray-50 text-[11px] font-medium text-gray-700"
    >
      General
    </Badge>
  )
}

function CollectionCoverCollage({ collection }: { collection: CollectionWithProducts }) {
  const images = collection.preview_images || []

  if (images.length === 0) {
    return (
      <div className="flex aspect-square w-full items-center justify-center border-b border-gray-100 bg-gradient-to-br from-[#FAF9F6] via-white to-[#F3EFE6] text-gray-400">
        <div className="flex flex-col items-center gap-1.5">
          <Layers className="h-9 w-9 text-gray-400" />
          <span className="text-[11px] font-medium text-gray-400">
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
        className="aspect-square w-full rounded-none border-0 border-b border-gray-100 bg-white object-contain p-3"
        iconClassName="h-9 w-9"
      />
    )
  }

  return (
    <div className="grid aspect-square w-full grid-cols-2 grid-rows-2 gap-0.5 overflow-hidden border-b border-gray-100 bg-gray-100">
      {images.slice(0, 4).map((src, idx) => (
        <CatalogThumbnail
          key={idx}
          src={src}
          alt={`${collection.title} item ${idx + 1}`}
          fallbackIcon={Layers}
          preset="thumbnail"
          className="h-full w-full rounded-none border-0 bg-white object-contain p-1.5"
          iconClassName="h-5 w-5"
        />
      ))}
    </div>
  )
}

export function CollectionsListingView() {
  const [viewMode, setViewMode] = useState<CatalogViewMode>('grid')
  const [searchQuery, setSearchQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [sortOption, setSortOption] = useState<string>('display_order:asc')
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(12)
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null)

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(VIEW_STORAGE_KEY)
      if (saved === 'list' || saved === 'grid') setViewMode(saved)
    } catch {
      // ignore
    }
  }, [])

  const handleViewChange = (next: CatalogViewMode) => {
    setViewMode(next)
    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, next)
    } catch {
      // ignore
    }
  }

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

  const { data, isLoading, isFetching, isError, error, refetch } = useCollections(filters)
  const deleteMutation = useDeleteCollection()
  const toggleMutation = useToggleCollectionStatus()

  const collections = (data?.collections || []) as CollectionWithProducts[]
  const pagination = data?.pagination || {
    page: 1,
    limit: itemsPerPage,
    total: collections.length,
    totalPages: 1,
  }

  const stats = data?.stats || {
    total: pagination.total,
    active: 0,
    total_products: 0,
  }
  const inactiveCount = Math.max(0, (stats.total || 0) - (stats.active || 0))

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
      setDeleteTarget(null)
    }
  }

  return (
    <CatalogWorkspaceShell
      activeTab="collections"
      viewMode={viewMode}
      onViewModeChange={handleViewChange}
      onRefresh={() => refetch()}
      isFetching={isFetching}
    >
      {/* Overview Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <DashboardMetricCard
          label="Total Collections"
          value={(stats.total || 0).toLocaleString('en-IN')}
          icon={Layers}
          accent
          isLoading={isLoading}
          subtitle="Curated groupings"
        />
        <DashboardMetricCard
          label="Active Collections"
          value={(stats.active || 0).toLocaleString('en-IN')}
          icon={CheckCircle2}
          sentiment="positive"
          isLoading={isLoading}
          subtitle="Published on storefront"
        />
        <DashboardMetricCard
          label="Inactive / Draft"
          value={inactiveCount.toLocaleString('en-IN')}
          icon={Archive}
          sentiment="neutral"
          isLoading={isLoading}
          subtitle="Hidden from storefront"
        />
        <DashboardMetricCard
          label="Curated Products"
          value={(stats.total_products || 0).toLocaleString('en-IN')}
          icon={Package}
          sentiment="neutral"
          isLoading={isLoading}
          subtitle="Across all collections"
        />
      </div>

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
        filters={
          <>
            <Select
              value={typeFilter}
              onValueChange={(v) => {
                setTypeFilter(v)
                setCurrentPage(1)
              }}
            >
              <SelectTrigger className="h-9 w-full border-gray-200 bg-white text-xs font-medium text-gray-900">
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
              <SelectTrigger className="h-9 w-full border-gray-200 bg-white text-xs font-medium text-gray-900">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">
                  All Statuses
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {collections.map((collection) => (
            <Card
              key={collection.id}
              className="group flex flex-col overflow-hidden border-gray-200 shadow-none py-0 transition-all hover:border-gray-300 hover:shadow-sm"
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
                    className="text-sm font-semibold text-gray-900 transition-colors group-hover:text-orange-600 line-clamp-1"
                  >
                    {collection.title}
                  </Link>
                  <CatalogStatusBadge
                    status={collection.status}
                    isActive={collection.is_active}
                  />
                </div>

                <p className="mt-1.5 text-xs text-gray-500 line-clamp-2 min-h-[2rem]">
                  {collection.description || 'No description provided.'}
                </p>

                <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-2.5 text-xs text-gray-600">
                  <span>{formatCatalogDate(collection.updated_at)}</span>
                  <span className="font-semibold text-gray-900 tabular-nums">
                    {collection.product_count || 0} products
                  </span>
                </div>

                <div className="mt-2.5 flex items-center justify-end gap-1">
                  <Button variant="ghost" size="icon" asChild className="h-7 w-7">
                    <Link href={`/admin/collections/${collection.id}`}>
                      <Eye className="h-3.5 w-3.5 text-gray-500" />
                    </Link>
                  </Button>
                  <Button variant="ghost" size="icon" asChild className="h-7 w-7">
                    <Link href={`/admin/collections/${collection.id}/edit`}>
                      <Edit className="h-3.5 w-3.5 text-gray-500" />
                    </Link>
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => toggleMutation.mutate(collection.id)}
                    disabled={toggleMutation.isPending}
                    className="h-7 w-7"
                    title={collection.is_active ? 'Set to draft' : 'Activate collection'}
                  >
                    {collection.is_active ? (
                      <Eye className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5 text-gray-400" />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setDeleteTarget({ id: collection.id, name: collection.title })}
                    disabled={deleteMutation.isPending}
                    className="h-7 w-7 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-gray-500" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="border-gray-200 shadow-none py-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#ECE9E2] border-b border-[#DFDBD2] text-xs text-[#57534E] uppercase tracking-wider">
                <tr>
                  <th className="text-left px-4 py-3 font-medium">Collection</th>
                  <th className="hidden md:table-cell text-left px-4 py-3 font-medium">Type</th>
                  <th className="text-right px-4 py-3 font-medium">Products</th>
                  <th className="text-left px-4 py-3 font-medium">Status</th>
                  <th className="hidden lg:table-cell text-left px-4 py-3 font-medium">
                    Last Updated
                  </th>
                  <th className="text-right px-4 py-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {collections.map((collection) => (
                  <tr key={collection.id} className="hover:bg-gray-50/70 transition-colors">
                    <td className="px-4 py-2.5 max-w-[340px]">
                      <Link
                        href={`/admin/collections/${collection.id}`}
                        className="flex items-center gap-3 min-w-0 group"
                      >
                        <CatalogThumbnail
                          src={collection.preview_images?.[0]}
                          alt={collection.title}
                          fallbackIcon={Layers}
                          preset="thumbnail"
                          className="h-9 w-9 shrink-0"
                        />
                        <div className="min-w-0">
                          <span className="font-medium text-gray-900 group-hover:text-orange-600 transition-colors truncate block">
                            {collection.title}
                          </span>
                          {collection.description && (
                            <p className="text-xs text-gray-500 truncate">
                              {collection.description}
                            </p>
                          )}
                        </div>
                      </Link>
                    </td>

                    <td className="hidden md:table-cell px-4 py-2.5 whitespace-nowrap">
                      <CollectionTypeBadge collection={collection} />
                    </td>

                    <td className="px-4 py-2.5 whitespace-nowrap text-right font-semibold text-gray-900 tabular-nums">
                      {collection.product_count || 0}
                    </td>

                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <CatalogStatusBadge
                        status={collection.status}
                        isActive={collection.is_active}
                      />
                    </td>

                    <td className="hidden lg:table-cell px-4 py-2.5 whitespace-nowrap text-xs text-gray-500">
                      {formatCatalogDate(collection.updated_at)}
                    </td>

                    <td className="px-4 py-2.5 whitespace-nowrap text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" asChild className="h-8 w-8">
                          <Link href={`/admin/collections/${collection.id}`}>
                            <Eye className="h-4 w-4 text-gray-500" />
                          </Link>
                        </Button>
                        <Button variant="ghost" size="icon" asChild className="h-8 w-8">
                          <Link href={`/admin/collections/${collection.id}/edit`}>
                            <Edit className="h-4 w-4 text-gray-500" />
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
                            <EyeOff className="h-4 w-4 text-gray-400" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() =>
                            setDeleteTarget({ id: collection.id, name: collection.title })
                          }
                          disabled={deleteMutation.isPending}
                          className="h-8 w-8 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4 text-gray-500" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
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
          className="rounded-xl border border-gray-200"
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
    </CatalogWorkspaceShell>
  )
}
