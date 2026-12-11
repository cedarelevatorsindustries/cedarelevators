'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Edit,
  Eye,
  FolderTree,
  Layers,
  Package,
  Trash2,
  ArrowUpFromLine,
} from 'lucide-react'
import { ExportWorkbookDialog } from '@/components/admin/export/export-workbook-dialog'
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
  useCategories,
  useCategoryStats,
  useDeleteCategory,
} from '@/hooks/queries/useCategories'
import type { CategoryFilters, CategoryWithChildren } from '@/lib/types/categories'
import { cn } from '@/lib/utils'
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

const VIEW_STORAGE_KEY = 'cedar-admin-categories-view-mode'

const SORT_OPTIONS: SortOption[] = [
  { value: 'position:asc', label: 'Display Order' },
  { value: 'name:asc', label: 'Name (A–Z)' },
  { value: 'name:desc', label: 'Name (Z–A)' },
  { value: 'product_count:desc', label: 'Most Products' },
  { value: 'updated_at:desc', label: 'Recently Updated' },
]

export function CategoriesListingView() {
  const [viewMode, setViewMode] = useState<CatalogViewMode>('list')
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [parentFilter, setParentFilter] = useState<string>('all')
  const [sortOption, setSortOption] = useState<string>('position:asc')
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(20)
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({})
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null)
  const [exportOpen, setExportOpen] = useState(false)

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
    NonNullable<CategoryFilters['sortBy']>,
    NonNullable<CategoryFilters['sortOrder']>
  ]

  const filters: CategoryFilters = useMemo(
    () => ({
      search: searchQuery.trim() || undefined,
      status:
        statusFilter !== 'all'
          ? (statusFilter as CategoryFilters['status'])
          : undefined,
      parent_id: parentFilter !== 'all' ? parentFilter : undefined,
      sortBy,
      sortOrder,
      includeSubcategories: true,
      page: currentPage,
      limit: itemsPerPage,
    }),
    [searchQuery, statusFilter, parentFilter, sortBy, sortOrder, currentPage, itemsPerPage]
  )

  const { data, isLoading, isFetching, isError, error, refetch } = useCategories(filters)
  const { data: statsData, isLoading: isStatsLoading, refetch: refetchStats } = useCategoryStats()
  const { data: allCategoriesData } = useCategories({ limit: 100, sortBy: 'name', sortOrder: 'asc' })
  const deleteMutation = useDeleteCategory()

  const categories = (data?.categories || []) as CategoryWithChildren[]
  const parentOptions = (allCategoriesData?.categories || []) as CategoryWithChildren[]
  const pagination = data?.pagination || {
    page: 1,
    limit: itemsPerPage,
    total: categories.length,
    totalPages: 1,
  }

  const stats = statsData || {
    total: pagination.total,
    active: 0,
    applications: 0,
    categories: pagination.total,
    subcategories: 0,
    total_products: 0,
  }

  const hasActiveFilters =
    searchQuery.trim().length > 0 || statusFilter !== 'all' || parentFilter !== 'all'

  const clearFilters = () => {
    setSearchQuery('')
    setStatusFilter('all')
    setParentFilter('all')
    setCurrentPage(1)
  }

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }))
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
      activeTab="categories"
      viewMode={viewMode}
      onViewModeChange={handleViewChange}
      onRefresh={() => {
        refetch()
        refetchStats()
      }}
      isFetching={isFetching}
      secondaryAction={
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setExportOpen(true)}
          className="h-9 border-[#EAE8E2] bg-gradient-to-b from-white to-[#FAF9F6] text-xs font-medium text-[#171717] hover:to-[#F3F1EC]"
        >
          <ArrowUpFromLine className="mr-1.5 h-3.5 w-3.5 text-[#E85A24]" />
          Export Catalog
        </Button>
      }
    >
      {/* Overview Metric Cards (Matches Products Page) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <DashboardMetricCard
          label="Total Categories"
          value={(stats.total || 0).toLocaleString('en-IN')}
          icon={FolderTree}
          accent
          isLoading={isStatsLoading}
          subtitle="Top-level categories"
        />
        <DashboardMetricCard
          label="Active Categories"
          value={(stats.active || 0).toLocaleString('en-IN')}
          icon={CheckCircle2}
          sentiment="positive"
          isLoading={isStatsLoading}
          subtitle="Visible on storefront"
        />
        <DashboardMetricCard
          label="Subcategories"
          value={(stats.subcategories || 0).toLocaleString('en-IN')}
          icon={Layers}
          sentiment="neutral"
          isLoading={isStatsLoading}
          subtitle="Nested child groups"
        />
        <DashboardMetricCard
          label="Linked Products"
          value={(stats.total_products || 0).toLocaleString('en-IN')}
          icon={Package}
          sentiment="neutral"
          isLoading={isStatsLoading}
          subtitle="Across all categories"
        />
      </div>

      <CatalogToolbar
        searchQuery={searchQuery}
        onSearchChange={(v) => {
          setSearchQuery(v)
          setCurrentPage(1)
        }}
        searchPlaceholder="Search categories by name or description..."
        sortOptions={SORT_OPTIONS}
        sortValue={sortOption}
        onSortChange={(v) => {
          setSortOption(v)
          setCurrentPage(1)
        }}
        filters={
          <>
            <Select
              value={parentFilter}
              onValueChange={(v) => {
                setParentFilter(v)
                setCurrentPage(1)
              }}
            >
              <SelectTrigger className="h-9 w-full border-gray-200 bg-white text-xs font-medium text-gray-900">
                <SelectValue placeholder="All Categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">
                  All Categories
                </SelectItem>
                {parentOptions.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id} className="text-xs">
                    {cat.name || cat.title}
                  </SelectItem>
                ))}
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
                <SelectItem value="inactive" className="text-xs">
                  Inactive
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
      ) : categories.length === 0 ? (
        <CatalogEmptyState
          icon={FolderTree}
          title="No categories found"
          description={
            hasActiveFilters
              ? 'No categories match your current search or filter criteria.'
              : 'Create your first category to organize products and subcategories.'
          }
          hasActiveFilters={hasActiveFilters}
          onClearFilters={clearFilters}
          createHref="/admin/categories/create"
          createLabel="Create Category"
        />
      ) : viewMode === 'list' ? (
        <Card className="border-gray-200 shadow-none py-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#ECE9E2] border-b border-[#DFDBD2] text-xs text-[#57534E] uppercase tracking-wider">
                <tr>
                  <th className="text-left px-4 py-3 font-medium">Category / Hierarchy</th>
                  <th className="hidden md:table-cell text-left px-4 py-3 font-medium">Level</th>
                  <th className="text-right px-4 py-3 font-medium">Products</th>
                  <th className="text-left px-4 py-3 font-medium">Status</th>
                  <th className="hidden lg:table-cell text-left px-4 py-3 font-medium">
                    Last Updated
                  </th>
                  <th className="text-right px-4 py-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {categories.map((category) => {
                  const subcategories = category.subcategories || []
                  const hasSubcategories = subcategories.length > 0
                  const isExpanded = !!expandedIds[category.id]
                  const categorySlug = category.slug || category.handle || category.id
                  const categoryTitle = category.name || category.title || 'Untitled Category'

                  return (
                    <React.Fragment key={category.id}>
                      <tr className="hover:bg-gray-50/70 transition-colors">
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => hasSubcategories && toggleExpand(category.id)}
                              disabled={!hasSubcategories}
                              aria-label={
                                hasSubcategories
                                  ? isExpanded
                                    ? `Collapse ${categoryTitle} subcategories`
                                    : `Expand ${categoryTitle} subcategories`
                                  : undefined
                              }
                              className={cn(
                                'flex h-6 w-6 shrink-0 items-center justify-center rounded-md transition-colors',
                                hasSubcategories
                                  ? 'text-gray-500 hover:bg-gray-100 hover:text-gray-900 cursor-pointer'
                                  : 'invisible'
                              )}
                            >
                              {isExpanded ? (
                                <ChevronDown className="h-4 w-4" />
                              ) : (
                                <ChevronRight className="h-4 w-4" />
                              )}
                            </button>

                            <CatalogThumbnail
                              src={category.thumbnail || category.thumbnail_image || category.icon}
                              alt={categoryTitle}
                              fallbackIcon={FolderTree}
                              preset="thumbnail"
                              className="h-9 w-9 shrink-0"
                            />

                            <div className="min-w-0">
                              <Link
                                href={`/admin/categories/${categorySlug}`}
                                className="font-medium text-gray-900 hover:text-orange-600 transition-colors"
                              >
                                {categoryTitle}
                              </Link>
                              <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
                                {hasSubcategories && (
                                  <button
                                    type="button"
                                    onClick={() => toggleExpand(category.id)}
                                    className="font-medium text-[#E85A24] hover:underline cursor-pointer"
                                  >
                                    {subcategories.length}{' '}
                                    {subcategories.length === 1 ? 'subcategory' : 'subcategories'}
                                  </button>
                                )}
                                {category.description && (
                                  <span className="truncate max-w-[300px]">
                                    {hasSubcategories ? '• ' : ''}
                                    {category.description}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="hidden md:table-cell px-4 py-2.5 whitespace-nowrap">
                          <Badge
                            variant="outline"
                            className="border-gray-200 bg-gray-50 text-[11px] font-medium text-gray-700"
                          >
                            Top-Level
                          </Badge>
                        </td>

                        <td className="px-4 py-2.5 whitespace-nowrap text-right font-semibold text-gray-900 tabular-nums">
                          {category.product_count || 0}
                        </td>

                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <CatalogStatusBadge
                            status={category.status}
                            isActive={category.is_active}
                          />
                        </td>

                        <td className="hidden lg:table-cell px-4 py-2.5 whitespace-nowrap text-xs text-gray-500">
                          {formatCatalogDate(category.updated_at)}
                        </td>

                        <td className="px-4 py-2.5 whitespace-nowrap text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              asChild
                              className="h-8 w-8 text-gray-500 hover:text-gray-900"
                              title="View category"
                            >
                              <Link href={`/admin/categories/${categorySlug}`}>
                                <Eye className="h-4 w-4" />
                              </Link>
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              asChild
                              className="h-8 w-8 text-gray-500 hover:text-gray-900"
                              title="Edit category"
                            >
                              <Link href={`/admin/categories/create?id=${category.id}`}>
                                <Edit className="h-4 w-4" />
                              </Link>
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() =>
                                setDeleteTarget({ id: category.id, name: categoryTitle })
                              }
                              disabled={deleteMutation.isPending}
                              className="h-8 w-8 text-gray-500 hover:bg-red-50 hover:text-red-600"
                              title="Delete category"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>

                      {isExpanded &&
                        subcategories.map((sub) => {
                          const subTitle = sub.title || sub.name || 'Untitled Subcategory'
                          return (
                            <tr
                              key={`${category.id}-${sub.id}`}
                              className="bg-[#FAF9F6]/70 hover:bg-gray-50/80 transition-colors"
                            >
                              <td className="py-2 pl-12 pr-4">
                                <div className="flex items-center gap-3 border-l-2 border-[#E2DDD4] pl-3">
                                  <CatalogThumbnail
                                    src={sub.thumbnail_image || sub.thumbnail}
                                    alt={subTitle}
                                    fallbackIcon={FolderTree}
                                    preset="thumbnail"
                                    className="h-8 w-8 shrink-0"
                                    iconClassName="h-4 w-4"
                                  />
                                  <div className="min-w-0">
                                    <Link
                                      href={`/admin/categories/${categorySlug}`}
                                      className="text-sm font-medium text-gray-900 hover:text-orange-600"
                                    >
                                      {subTitle}
                                    </Link>
                                    <p className="text-[11px] text-gray-500">
                                      Parent: {categoryTitle}
                                    </p>
                                  </div>
                                </div>
                              </td>

                              <td className="hidden md:table-cell px-4 py-2 whitespace-nowrap">
                                <Badge
                                  variant="outline"
                                  className="border-orange-200 bg-orange-50 text-[11px] font-medium text-[#E85A24]"
                                >
                                  Subcategory
                                </Badge>
                              </td>

                              <td className="px-4 py-2 whitespace-nowrap text-right text-xs font-medium text-gray-700 tabular-nums">
                                {sub.product_count || 0}
                              </td>

                              <td className="px-4 py-2 whitespace-nowrap">
                                <CatalogStatusBadge status={sub.status} />
                              </td>

                              <td className="hidden lg:table-cell px-4 py-2 whitespace-nowrap text-xs text-gray-500">
                                {formatCatalogDate(sub.updated_at)}
                              </td>

                              <td className="px-4 py-2 whitespace-nowrap text-right">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  asChild
                                  className="h-7 px-2 text-xs text-gray-600 hover:text-gray-900"
                                >
                                  <Link href={`/admin/categories/${categorySlug}`}>Manage</Link>
                                </Button>
                              </td>
                            </tr>
                          )
                        })}
                    </React.Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {categories.map((category) => {
            const categorySlug = category.slug || category.handle || category.id
            const categoryTitle = category.name || category.title || 'Untitled Category'
            const subCount = category.subcategories?.length ?? category.subcategory_count ?? 0

            return (
              <Card
                key={category.id}
                className="group flex flex-col overflow-hidden border-gray-200 shadow-none py-0 transition-all hover:border-gray-300 hover:shadow-sm"
              >
                <Link href={`/admin/categories/${categorySlug}`} className="block">
                  <CatalogThumbnail
                    src={category.thumbnail || category.thumbnail_image || category.icon}
                    alt={categoryTitle}
                    fallbackIcon={FolderTree}
                    preset="card"
                    className="aspect-square w-full rounded-none border-0 border-b border-gray-100 bg-white object-contain p-4"
                    iconClassName="h-10 w-10"
                  />
                </Link>
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/admin/categories/${categorySlug}`}
                      className="text-sm font-semibold text-gray-900 group-hover:text-orange-600 transition-colors line-clamp-1"
                    >
                      {categoryTitle}
                    </Link>
                    <CatalogStatusBadge status={category.status} isActive={category.is_active} />
                  </div>
                  <p className="mt-1 text-xs text-gray-500 line-clamp-2 min-h-[2rem]">
                    {category.description || 'No description provided.'}
                  </p>
                  <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-2.5 text-xs text-gray-600">
                    <span>{subCount} subcategories</span>
                    <span className="font-semibold text-gray-900 tabular-nums">
                      {category.product_count || 0} products
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between">
                    <span className="text-[11px] text-gray-400">
                      {formatCatalogDate(category.updated_at)}
                    </span>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" asChild className="h-7 w-7">
                        <Link href={`/admin/categories/${categorySlug}`}>
                          <Eye className="h-3.5 w-3.5 text-gray-500" />
                        </Link>
                      </Button>
                      <Button variant="ghost" size="icon" asChild className="h-7 w-7">
                        <Link href={`/admin/categories/create?id=${category.id}`}>
                          <Edit className="h-3.5 w-3.5 text-gray-500" />
                        </Link>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          setDeleteTarget({ id: category.id, name: categoryTitle })
                        }
                        disabled={deleteMutation.isPending}
                        className="h-7 w-7 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-gray-500" />
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {!isLoading && !isError && categories.length > 0 && (
        <UnifiedPagination
          variant="admin"
          currentPage={pagination.page}
          totalPages={pagination.totalPages}
          totalItems={pagination.total}
          itemsPerPage={itemsPerPage}
          itemLabel="categories"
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
        entityType="Category"
        entityName={deleteTarget?.name}
        isPending={deleteMutation.isPending}
        onConfirm={handleConfirmDelete}
      />

      <ExportWorkbookDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        module="catalog"
        hasActivePageFilters={
          Boolean(searchQuery.trim()) || statusFilter !== 'all' || parentFilter !== 'all'
        }
        catalogFilters={{
          category_id: parentFilter,
          status_mode: statusFilter === 'active' ? 'active_only' : 'include_inactive',
          search: searchQuery.trim(),
        }}
        categoryOptions={parentOptions.map((cat) => ({
          id: cat.id,
          label: String(cat.name || cat.title || 'Untitled'),
        }))}
      />
    </CatalogWorkspaceShell>
  )
}
