'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import { useQueryClient } from '@tanstack/react-query'
import {
  Edit,
  Eye,
  FolderTree,
  Package,
  PanelsTopLeft,
  Trash2,
} from 'lucide-react'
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
import { useApplications, useDeleteApplication } from '@/hooks/queries/useApplications'
import type { ApplicationFilters, ApplicationWithStats } from '@/lib/types/applications'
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
  { value: 'position:asc', label: 'Display Order' },
  { value: 'name:asc', label: 'Name (A–Z)' },
  { value: 'name:desc', label: 'Name (Z–A)' },
  { value: 'updated_at:desc', label: 'Recently Updated' },
]

export function ApplicationsListingView() {
  const queryClient = useQueryClient()
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [sortOption, setSortOption] = useState<string>('position:asc')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(12)
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null)

  const [sortBy, sortOrder] = sortOption.split(':') as [
    NonNullable<ApplicationFilters['sortBy']>,
    NonNullable<ApplicationFilters['sortOrder']>
  ]

  const filters: ApplicationFilters = useMemo(
    () => ({
      search: searchQuery.trim() || undefined,
      status:
        statusFilter !== 'all'
          ? (statusFilter as ApplicationFilters['status'])
          : undefined,
      sortBy,
      sortOrder,
      page: currentPage,
      limit: itemsPerPage,
    }),
    [searchQuery, statusFilter, sortBy, sortOrder, currentPage, itemsPerPage]
  )

  const { data, isLoading, isError, error, refetch } = useApplications(filters)
  const deleteMutation = useDeleteApplication()

  const applications = (data?.applications || []) as ApplicationWithStats[]
  const pagination = data?.pagination || {
    page: 1,
    limit: itemsPerPage,
    total: applications.length,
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
        searchPlaceholder="Search applications by title or description..."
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
            ? `${pagination.total} ${pagination.total === 1 ? 'application' : 'applications'}`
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
      ) : applications.length === 0 ? (
        <CatalogEmptyState
          icon={PanelsTopLeft}
          title="No applications found"
          description={
            hasActiveFilters
              ? 'No building applications match your current search or filter criteria.'
              : 'Create your first application to group categories and products by building use case.'
          }
          hasActiveFilters={hasActiveFilters}
          onClearFilters={clearFilters}
          createHref="/admin/applications/create"
          createLabel="Create Application"
        />
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {applications.map((app) => {
            const title = app.title || app.name || 'Untitled Application'
            const thumb = app.thumbnail || app.thumbnail_image || app.image_url

            return (
              <div
                key={app.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-[#EAE8E2] bg-white shadow-[0_1px_2px_rgba(28,25,23,0.03)] transition-all hover:border-[#D6D3CB] hover:shadow-sm"
              >
                <Link href={`/admin/applications/${app.id}`} className="relative block">
                  <CatalogThumbnail
                    src={thumb}
                    alt={title}
                    fallbackIcon={PanelsTopLeft}
                    preset="card"
                    className="h-44 w-full rounded-none border-0 border-b border-[#EAE8E2]"
                    iconClassName="h-9 w-9"
                  />
                  {app.badge_text && (
                    <Badge className="absolute left-3 top-3 border-0 bg-[#1C1917]/85 text-[11px] font-medium text-white backdrop-blur-xs">
                      {app.badge_text}
                    </Badge>
                  )}
                </Link>

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/admin/applications/${app.id}`}
                      className="text-base font-semibold text-[#1C1917] transition-colors group-hover:text-[#E85A24] line-clamp-1"
                    >
                      {title}
                    </Link>
                    <CatalogStatusBadge status={app.status} isActive={app.is_active} />
                  </div>

                  <p className="mt-1.5 text-xs text-[#78716C] line-clamp-2 min-h-[2rem]">
                    {app.description || app.subtitle || 'No description provided.'}
                  </p>

                  <div className="mt-4 flex items-center gap-4 border-t border-[#EAE8E2] pt-3 text-xs text-[#57534E]">
                    <span className="inline-flex items-center gap-1.5">
                      <FolderTree className="h-3.5 w-3.5 text-[#78716C]" />
                      <strong className="font-semibold text-[#1C1917]">
                        {app.category_count || 0}
                      </strong>{' '}
                      categories
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Package className="h-3.5 w-3.5 text-[#78716C]" />
                      <strong className="font-semibold text-[#1C1917]">
                        {app.product_count || 0}
                      </strong>{' '}
                      products
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-[11px] text-[#78716C]">
                      Updated {formatCatalogDate(app.updated_at)}
                    </span>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        asChild
                        className="h-7 w-7 text-[#78716C] hover:bg-[#FAF9F6] hover:text-[#1C1917]"
                        title="View application"
                      >
                        <Link href={`/admin/applications/${app.id}`}>
                          <Eye className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        asChild
                        className="h-7 w-7 text-[#78716C] hover:bg-[#FAF9F6] hover:text-[#1C1917]"
                        title="Edit application"
                      >
                        <Link href={`/admin/applications/${app.id}/edit`}>
                          <Edit className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeleteTarget({ id: app.id, name: title })}
                        disabled={deleteMutation.isPending}
                        className="h-7 w-7 text-[#78716C] hover:bg-red-50 hover:text-red-600"
                        title="Delete application"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#EAE8E2] bg-white shadow-[0_1px_2px_rgba(28,25,23,0.03)]">
          <div className="divide-y divide-[#EAE8E2]">
            {applications.map((app) => {
              const title = app.title || app.name || 'Untitled Application'
              const thumb = app.thumbnail || app.thumbnail_image || app.image_url

              return (
                <div
                  key={app.id}
                  className="group flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-[#FAF9F6]/70 sm:flex-row sm:items-center sm:justify-between"
                >
                  <Link
                    href={`/admin/applications/${app.id}`}
                    className="flex min-w-0 flex-1 items-center gap-3.5"
                  >
                    <CatalogThumbnail
                      src={thumb}
                      alt={title}
                      fallbackIcon={PanelsTopLeft}
                      preset="thumbnail"
                      className="h-12 w-12 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate font-semibold text-[#1C1917] group-hover:text-[#E85A24]">
                          {title}
                        </h3>
                        {app.badge_text && (
                          <Badge
                            variant="outline"
                            className="border-[#EAE8E2] bg-[#FAF9F6] text-[10px] text-[#57534E]"
                          >
                            {app.badge_text}
                          </Badge>
                        )}
                      </div>
                      {app.description && (
                        <p className="mt-0.5 truncate text-xs text-[#78716C]">
                          {app.description}
                        </p>
                      )}
                      <div className="mt-1 flex items-center gap-4 text-xs text-[#78716C]">
                        <span>{app.category_count || 0} categories</span>
                        <span>{app.product_count || 0} products</span>
                        <span className="hidden md:inline">
                          Updated {formatCatalogDate(app.updated_at)}
                        </span>
                      </div>
                    </div>
                  </Link>

                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <CatalogStatusBadge status={app.status} isActive={app.is_active} />
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" asChild className="h-8 w-8">
                        <Link href={`/admin/applications/${app.id}`}>
                          <Eye className="h-4 w-4 text-[#78716C]" />
                        </Link>
                      </Button>
                      <Button variant="ghost" size="icon" asChild className="h-8 w-8">
                        <Link href={`/admin/applications/${app.id}/edit`}>
                          <Edit className="h-4 w-4 text-[#78716C]" />
                        </Link>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeleteTarget({ id: app.id, name: title })}
                        disabled={deleteMutation.isPending}
                        className="h-8 w-8 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4 text-[#78716C]" />
                      </Button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {!isLoading && !isError && applications.length > 0 && (
        <UnifiedPagination
          variant="admin"
          currentPage={pagination.page}
          totalPages={pagination.totalPages}
          totalItems={pagination.total}
          itemsPerPage={itemsPerPage}
          itemLabel="applications"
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
        entityType="Application"
        entityName={deleteTarget?.name}
        isPending={deleteMutation.isPending}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
