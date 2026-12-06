'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  Building2,
  CheckCircle2,
  Edit,
  Eye,
  FileEdit,
  Package,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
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
  useDeleteElevatorType,
  useElevatorTypeStats,
  useElevatorTypes,
} from '@/hooks/queries/useElevatorTypes'
import type {
  ElevatorTypeFilters,
  ElevatorTypeWithStats,
} from '@/lib/types/elevator-types'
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

const VIEW_STORAGE_KEY = 'cedar-admin-elevator-types-view-mode'

const SORT_OPTIONS: SortOption[] = [
  { value: 'name:asc', label: 'Name (A–Z)' },
  { value: 'name:desc', label: 'Name (Z–A)' },
  { value: 'updated_at:desc', label: 'Recently Updated' },
]

export function ElevatorTypesListingView() {
  const [viewMode, setViewMode] = useState<CatalogViewMode>('grid')
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [sortOption, setSortOption] = useState<string>('name:asc')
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
    NonNullable<ElevatorTypeFilters['sortBy']>,
    NonNullable<ElevatorTypeFilters['sortOrder']>
  ]

  const filters: ElevatorTypeFilters = useMemo(
    () => ({
      search: searchQuery.trim() || undefined,
      status:
        statusFilter !== 'all'
          ? (statusFilter as ElevatorTypeFilters['status'])
          : undefined,
      sortBy,
      sortOrder,
      page: currentPage,
      limit: itemsPerPage,
    }),
    [searchQuery, statusFilter, sortBy, sortOrder, currentPage, itemsPerPage]
  )

  const { data, isLoading, isFetching, isError, error, refetch } = useElevatorTypes(filters)
  const { data: statsData, isLoading: isStatsLoading, refetch: refetchStats } =
    useElevatorTypeStats()
  const deleteMutation = useDeleteElevatorType()

  const elevatorTypes = (data?.elevatorTypes || []) as ElevatorTypeWithStats[]
  const pagination = data?.pagination || {
    page: 1,
    limit: itemsPerPage,
    total: elevatorTypes.length,
    totalPages: 1,
  }

  const stats = statsData?.stats || {
    total: pagination.total,
    active: 0,
    inactive: 0,
  }
  const totalProducts = useMemo(
    () => elevatorTypes.reduce((sum, item) => sum + (item.product_count || 0), 0),
    [elevatorTypes]
  )

  const hasActiveFilters = searchQuery.trim().length > 0 || statusFilter !== 'all'

  const clearFilters = () => {
    setSearchQuery('')
    setStatusFilter('all')
    setCurrentPage(1)
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    const result = await deleteMutation.mutateAsync(deleteTarget.id)
    if (result?.success) {
      refetchStats()
      setDeleteTarget(null)
    }
  }

  return (
    <CatalogWorkspaceShell
      activeTab="elevator-types"
      viewMode={viewMode}
      onViewModeChange={handleViewChange}
      onRefresh={() => {
        refetch()
        refetchStats()
      }}
      isFetching={isFetching}
    >
      {/* Overview Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <DashboardMetricCard
          label="Total Elevator Types"
          value={(stats.total || 0).toLocaleString('en-IN')}
          icon={Building2}
          accent
          isLoading={isStatsLoading}
          subtitle="Configured systems"
        />
        <DashboardMetricCard
          label="Active Types"
          value={(stats.active || 0).toLocaleString('en-IN')}
          icon={CheckCircle2}
          sentiment="positive"
          isLoading={isStatsLoading}
          subtitle="Published on storefront"
        />
        <DashboardMetricCard
          label="Inactive / Draft"
          value={(stats.inactive || 0).toLocaleString('en-IN')}
          icon={FileEdit}
          sentiment="warning"
          isLoading={isStatsLoading}
          subtitle="Pending or archived"
        />
        <DashboardMetricCard
          label="Linked Products"
          value={totalProducts.toLocaleString('en-IN')}
          icon={Package}
          sentiment="neutral"
          isLoading={isLoading}
          subtitle="Compatible components"
        />
      </div>

      <CatalogToolbar
        searchQuery={searchQuery}
        onSearchChange={(v) => {
          setSearchQuery(v)
          setCurrentPage(1)
        }}
        searchPlaceholder="Search elevator types by title or subtitle..."
        sortOptions={SORT_OPTIONS}
        sortValue={sortOption}
        onSortChange={(v) => {
          setSortOption(v)
          setCurrentPage(1)
        }}
        filters={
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
        }
      />

      {isLoading ? (
        <CatalogLoadingSkeleton variant={viewMode === 'list' ? 'table' : 'grid'} count={6} />
      ) : isError || data?.success === false ? (
        <CatalogErrorState
          message={(error as Error)?.message || data?.error}
          onRetry={() => refetch()}
        />
      ) : elevatorTypes.length === 0 ? (
        <CatalogEmptyState
          icon={Building2}
          title="No elevator types found"
          description={
            hasActiveFilters
              ? 'No elevator types match your current search or filter criteria.'
              : 'Create your first elevator type to classify compatible components and systems.'
          }
          hasActiveFilters={hasActiveFilters}
          onClearFilters={clearFilters}
          createHref="/admin/elevator-types/create"
          createLabel="Create Elevator Type"
        />
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {elevatorTypes.map((type) => (
            <Card
              key={type.id}
              className="group flex flex-col overflow-hidden border-gray-200 shadow-none py-0 transition-all hover:border-gray-300 hover:shadow-sm"
            >
              <Link href={`/admin/elevator-types/${type.id}`} className="block">
                <CatalogThumbnail
                  src={type.thumbnail_image || type.banner_image}
                  alt={type.title}
                  fallbackIcon={Building2}
                  preset="card"
                  className="aspect-[4/3] w-full rounded-none border-0 border-b border-gray-100 bg-[#FAF9F6] object-cover"
                  iconClassName="h-9 w-9"
                />
              </Link>

              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/admin/elevator-types/${type.id}`}
                    className="text-sm font-semibold text-gray-900 transition-colors group-hover:text-orange-600 line-clamp-1"
                  >
                    {type.title}
                  </Link>
                  <CatalogStatusBadge status={type.status} />
                </div>

                <p className="mt-1.5 text-xs text-gray-500 line-clamp-2 min-h-[2rem]">
                  {type.subtitle || type.description || 'No description provided.'}
                </p>

                <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-2.5 text-xs text-gray-600">
                  <span>{formatCatalogDate(type.updated_at)}</span>
                  <span className="font-semibold text-gray-900 tabular-nums">
                    {type.product_count || 0} products
                  </span>
                </div>

                <div className="mt-2.5 flex items-center justify-end gap-1">
                  <Button variant="ghost" size="icon" asChild className="h-7 w-7">
                    <Link href={`/admin/elevator-types/${type.id}`}>
                      <Eye className="h-3.5 w-3.5 text-gray-500" />
                    </Link>
                  </Button>
                  <Button variant="ghost" size="icon" asChild className="h-7 w-7">
                    <Link href={`/admin/elevator-types/create?id=${type.id}`}>
                      <Edit className="h-3.5 w-3.5 text-gray-500" />
                    </Link>
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setDeleteTarget({ id: type.id, name: type.title })}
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
                  <th className="text-left px-4 py-3 font-medium">Elevator Type</th>
                  <th className="text-right px-4 py-3 font-medium">Products</th>
                  <th className="text-left px-4 py-3 font-medium">Status</th>
                  <th className="hidden lg:table-cell text-left px-4 py-3 font-medium">
                    Last Updated
                  </th>
                  <th className="text-right px-4 py-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {elevatorTypes.map((type) => (
                  <tr key={type.id} className="hover:bg-gray-50/70 transition-colors">
                    <td className="px-4 py-2.5 max-w-[360px]">
                      <Link
                        href={`/admin/elevator-types/${type.id}`}
                        className="flex items-center gap-3 min-w-0 group"
                      >
                        <CatalogThumbnail
                          src={type.thumbnail_image || type.banner_image}
                          alt={type.title}
                          fallbackIcon={Building2}
                          preset="thumbnail"
                          className="h-9 w-9 shrink-0"
                        />
                        <div className="min-w-0">
                          <span className="font-medium text-gray-900 group-hover:text-orange-600 transition-colors truncate block">
                            {type.title}
                          </span>
                          {(type.subtitle || type.description) && (
                            <p className="text-xs text-gray-500 truncate">
                              {type.subtitle || type.description}
                            </p>
                          )}
                        </div>
                      </Link>
                    </td>

                    <td className="px-4 py-2.5 whitespace-nowrap text-right font-semibold text-gray-900 tabular-nums">
                      {type.product_count || 0}
                    </td>

                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <CatalogStatusBadge status={type.status} />
                    </td>

                    <td className="hidden lg:table-cell px-4 py-2.5 whitespace-nowrap text-xs text-gray-500">
                      {formatCatalogDate(type.updated_at)}
                    </td>

                    <td className="px-4 py-2.5 whitespace-nowrap text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" asChild className="h-8 w-8">
                          <Link href={`/admin/elevator-types/${type.id}`}>
                            <Eye className="h-4 w-4 text-gray-500" />
                          </Link>
                        </Button>
                        <Button variant="ghost" size="icon" asChild className="h-8 w-8">
                          <Link href={`/admin/elevator-types/create?id=${type.id}`}>
                            <Edit className="h-4 w-4 text-gray-500" />
                          </Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteTarget({ id: type.id, name: type.title })}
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

      {!isLoading && !isError && elevatorTypes.length > 0 && (
        <UnifiedPagination
          variant="admin"
          currentPage={pagination.page}
          totalPages={pagination.totalPages}
          totalItems={pagination.total}
          itemsPerPage={itemsPerPage}
          itemLabel="elevator types"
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
        entityType="Elevator Type"
        entityName={deleteTarget?.name}
        isPending={deleteMutation.isPending}
        onConfirm={handleConfirmDelete}
      />
    </CatalogWorkspaceShell>
  )
}
