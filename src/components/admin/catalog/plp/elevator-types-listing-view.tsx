'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import { useQueryClient } from '@tanstack/react-query'
import { Building2, Edit, Eye, Package, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { UnifiedPagination } from '@/components/ui/pagination'
import {
  useDeleteElevatorType,
  useElevatorTypes,
} from '@/hooks/queries/useElevatorTypes'
import type {
  ElevatorTypeFilters,
  ElevatorTypeWithStats,
} from '@/lib/types/elevator-types'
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
  { value: 'name:asc', label: 'Name (A–Z)' },
  { value: 'name:desc', label: 'Name (Z–A)' },
  { value: 'updated_at:desc', label: 'Recently Updated' },
]

export function ElevatorTypesListingView() {
  const queryClient = useQueryClient()
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [sortOption, setSortOption] = useState<string>('name:asc')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(12)
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null)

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

  const { data, isLoading, isError, error, refetch } = useElevatorTypes(filters)
  const deleteMutation = useDeleteElevatorType()

  const elevatorTypes = (data?.elevatorTypes || []) as ElevatorTypeWithStats[]
  const pagination = data?.pagination || {
    page: 1,
    limit: itemsPerPage,
    total: elevatorTypes.length,
    totalPages: 1,
  }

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
        searchPlaceholder="Search elevator types by title or subtitle..."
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
            ? `${pagination.total} ${pagination.total === 1 ? 'elevator type' : 'elevator types'}`
            : undefined
        }
        filters={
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {elevatorTypes.map((type) => (
            <div
              key={type.id}
              className="group flex flex-col overflow-hidden rounded-xl border border-[#EAE8E2] bg-white shadow-[0_1px_2px_rgba(28,25,23,0.03)] transition-all hover:border-[#D6D3CB] hover:shadow-sm"
            >
              <Link href={`/admin/elevator-types/${type.id}`} className="block">
                <CatalogThumbnail
                  src={type.thumbnail_image || type.banner_image}
                  alt={type.title}
                  fallbackIcon={Building2}
                  preset="card"
                  className="h-44 w-full rounded-none border-0 border-b border-[#EAE8E2]"
                  iconClassName="h-9 w-9"
                />
              </Link>

              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/admin/elevator-types/${type.id}`}
                    className="text-base font-semibold text-[#1C1917] transition-colors group-hover:text-[#E85A24] line-clamp-1"
                  >
                    {type.title}
                  </Link>
                  <CatalogStatusBadge status={type.status} />
                </div>

                <p className="mt-1.5 text-xs text-[#78716C] line-clamp-2 min-h-[2rem]">
                  {type.subtitle || type.description || 'No description provided.'}
                </p>

                <div className="mt-4 flex items-center gap-4 border-t border-[#EAE8E2] pt-3 text-xs text-[#57534E]">
                  <span className="inline-flex items-center gap-1.5">
                    <Package className="h-3.5 w-3.5 text-[#78716C]" />
                    <strong className="font-semibold text-[#1C1917]">
                      {type.product_count || 0}
                    </strong>{' '}
                    products
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <span className="text-[11px] text-[#78716C]">
                    Updated {formatCatalogDate(type.updated_at)}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      asChild
                      className="h-7 w-7 text-[#78716C] hover:bg-[#FAF9F6] hover:text-[#1C1917]"
                      title="View elevator type"
                    >
                      <Link href={`/admin/elevator-types/${type.id}`}>
                        <Eye className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      asChild
                      className="h-7 w-7 text-[#78716C] hover:bg-[#FAF9F6] hover:text-[#1C1917]"
                      title="Edit elevator type"
                    >
                      <Link href={`/admin/elevator-types/create?id=${type.id}`}>
                        <Edit className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeleteTarget({ id: type.id, name: type.title })}
                      disabled={deleteMutation.isPending}
                      className="h-7 w-7 text-[#78716C] hover:bg-red-50 hover:text-red-600"
                      title="Delete elevator type"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#EAE8E2] bg-white shadow-[0_1px_2px_rgba(28,25,23,0.03)]">
          <div className="divide-y divide-[#EAE8E2]">
            {elevatorTypes.map((type) => (
              <div
                key={type.id}
                className="group flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-[#FAF9F6]/70 sm:flex-row sm:items-center sm:justify-between"
              >
                <Link
                  href={`/admin/elevator-types/${type.id}`}
                  className="flex min-w-0 flex-1 items-center gap-3.5"
                >
                  <CatalogThumbnail
                    src={type.thumbnail_image || type.banner_image}
                    alt={type.title}
                    fallbackIcon={Building2}
                    preset="thumbnail"
                    className="h-12 w-12 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-semibold text-[#1C1917] group-hover:text-[#E85A24]">
                      {type.title}
                    </h3>
                    {(type.subtitle || type.description) && (
                      <p className="mt-0.5 truncate text-xs text-[#78716C]">
                        {type.subtitle || type.description}
                      </p>
                    )}
                    <div className="mt-1 flex items-center gap-4 text-xs text-[#78716C]">
                      <span>{type.product_count || 0} products</span>
                      <span className="hidden md:inline">
                        Updated {formatCatalogDate(type.updated_at)}
                      </span>
                    </div>
                  </div>
                </Link>

                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <CatalogStatusBadge status={type.status} />
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" asChild className="h-8 w-8">
                      <Link href={`/admin/elevator-types/${type.id}`}>
                        <Eye className="h-4 w-4 text-[#78716C]" />
                      </Link>
                    </Button>
                    <Button variant="ghost" size="icon" asChild className="h-8 w-8">
                      <Link href={`/admin/elevator-types/create?id=${type.id}`}>
                        <Edit className="h-4 w-4 text-[#78716C]" />
                      </Link>
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeleteTarget({ id: type.id, name: type.title })}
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
    </div>
  )
}
