'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import { useQueryClient } from '@tanstack/react-query'
import {
  ChevronDown,
  ChevronRight,
  Edit,
  Eye,
  FolderTree,
  Package,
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
import { useCategories, useDeleteCategory } from '@/hooks/queries/useCategories'
import type { CategoryFilters, CategoryWithChildren } from '@/lib/types/categories'
import { cn } from '@/lib/utils'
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
  { value: 'product_count:desc', label: 'Most Products' },
  { value: 'updated_at:desc', label: 'Recently Updated' },
]

export function CategoriesListingView() {
  const queryClient = useQueryClient()
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [parentFilter, setParentFilter] = useState<string>('all')
  const [sortOption, setSortOption] = useState<string>('position:asc')
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(20)
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({})
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null)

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

  const { data, isLoading, isError, error, refetch } = useCategories(filters)
  // Unfiltered list for the Parent Category dropdown options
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
        searchPlaceholder="Search categories by name or description..."
        sortOptions={SORT_OPTIONS}
        sortValue={sortOption}
        onSortChange={(v) => {
          setSortOption(v)
          setCurrentPage(1)
        }}
        resultSummary={
          !isLoading ? `${pagination.total} ${pagination.total === 1 ? 'category' : 'categories'}` : undefined
        }
        filters={
          <>
            <Select
              value={parentFilter}
              onValueChange={(v) => {
                setParentFilter(v)
                setCurrentPage(1)
              }}
            >
              <SelectTrigger className="h-9 w-[180px] border-[#EAE8E2] bg-[#FAF9F6] text-xs font-medium text-[#1C1917]">
                <SelectValue placeholder="All Parent Categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">
                  All Parent Categories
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
                <SelectItem value="inactive" className="text-xs">
                  Inactive
                </SelectItem>
              </SelectContent>
            </Select>
          </>
        }
      />

      {isLoading ? (
        <CatalogLoadingSkeleton variant="table" count={6} />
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
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#EAE8E2] bg-white shadow-[0_1px_2px_rgba(28,25,23,0.03)]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#EAE8E2] bg-[#FAF9F6] text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
                  <th className="py-3 pl-4 pr-3">Category / Hierarchy</th>
                  <th className="hidden md:table-cell px-3 py-3">Level</th>
                  <th className="px-3 py-3 text-right">Products</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="hidden lg:table-cell px-3 py-3">Last Updated</th>
                  <th className="py-3 pl-3 pr-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE8E2] text-sm">
                {categories.map((category) => {
                  const subcategories = category.subcategories || []
                  const hasSubcategories = subcategories.length > 0
                  const isExpanded = !!expandedIds[category.id]
                  const categorySlug = category.slug || category.handle || category.id
                  const categoryTitle = category.name || category.title || 'Untitled Category'

                  return (
                    <React.Fragment key={category.id}>
                      <tr className="group transition-colors hover:bg-[#FAF9F6]/70">
                        <td className="py-3.5 pl-4 pr-3">
                          <div className="flex items-center gap-3">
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
                                  ? 'text-[#78716C] hover:bg-[#EAE8E2]/70 hover:text-[#1C1917]'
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
                              className="h-11 w-11 shrink-0"
                            />

                            <div className="min-w-0">
                              <Link
                                href={`/admin/categories/${categorySlug}`}
                                className="font-semibold text-[#1C1917] transition-colors group-hover:text-[#E85A24]"
                              >
                                {categoryTitle}
                              </Link>
                              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#78716C]">
                                {hasSubcategories && (
                                  <button
                                    type="button"
                                    onClick={() => toggleExpand(category.id)}
                                    className="inline-flex items-center gap-1 font-medium text-[#E85A24] hover:underline"
                                  >
                                    {subcategories.length}{' '}
                                    {subcategories.length === 1 ? 'subcategory' : 'subcategories'}
                                  </button>
                                )}
                                {category.description && (
                                  <span className="truncate max-w-[320px]">
                                    {hasSubcategories ? '• ' : ''}
                                    {category.description}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="hidden md:table-cell px-3 py-3.5">
                          <Badge
                            variant="outline"
                            className="border-[#EAE8E2] bg-[#FAF9F6] text-[11px] font-medium text-[#57534E]"
                          >
                            Top-Level
                          </Badge>
                        </td>

                        <td className="px-3 py-3.5 text-right font-medium tabular-nums text-[#1C1917]">
                          <span className="inline-flex items-center gap-1.5">
                            <Package className="h-3.5 w-3.5 text-[#78716C]" />
                            {category.product_count || 0}
                          </span>
                        </td>

                        <td className="px-3 py-3.5">
                          <CatalogStatusBadge
                            status={category.status}
                            isActive={category.is_active}
                          />
                        </td>

                        <td className="hidden lg:table-cell px-3 py-3.5 text-xs text-[#78716C]">
                          {formatCatalogDate(category.updated_at)}
                        </td>

                        <td className="py-3.5 pl-3 pr-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              asChild
                              className="h-8 w-8 text-[#78716C] hover:bg-[#FAF9F6] hover:text-[#1C1917]"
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
                              className="h-8 w-8 text-[#78716C] hover:bg-[#FAF9F6] hover:text-[#1C1917]"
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
                              className="h-8 w-8 text-[#78716C] hover:bg-red-50 hover:text-red-600"
                              title="Delete category"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>

                      {/* Nested Subcategory Rows */}
                      {isExpanded &&
                        subcategories.map((sub) => {
                          const subTitle = sub.title || sub.name || 'Untitled Subcategory'
                          return (
                            <tr
                              key={`${category.id}-${sub.id}`}
                              className="bg-[#FAF9F6]/60 transition-colors hover:bg-[#FAF9F6]"
                            >
                              <td className="py-2.5 pl-12 pr-3">
                                <div className="flex items-center gap-3 border-l-2 border-[#EAE8E2] pl-3">
                                  <CatalogThumbnail
                                    src={sub.thumbnail_image || sub.thumbnail}
                                    alt={subTitle}
                                    fallbackIcon={FolderTree}
                                    preset="thumbnail"
                                    className="h-9 w-9 shrink-0"
                                    iconClassName="h-4 w-4"
                                  />
                                  <div className="min-w-0">
                                    <Link
                                      href={`/admin/categories/${categorySlug}`}
                                      className="text-sm font-medium text-[#1C1917] hover:text-[#E85A24]"
                                    >
                                      {subTitle}
                                    </Link>
                                    <p className="text-[11px] text-[#78716C]">
                                      Parent: {categoryTitle}
                                    </p>
                                  </div>
                                </div>
                              </td>

                              <td className="hidden md:table-cell px-3 py-2.5">
                                <Badge
                                  variant="outline"
                                  className="border-orange-200/80 bg-orange-50/70 text-[11px] font-medium text-[#E85A24]"
                                >
                                  Subcategory
                                </Badge>
                              </td>

                              <td className="px-3 py-2.5 text-right text-xs font-medium tabular-nums text-[#57534E]">
                                {sub.product_count || 0}
                              </td>

                              <td className="px-3 py-2.5">
                                <CatalogStatusBadge status={sub.status} />
                              </td>

                              <td className="hidden lg:table-cell px-3 py-2.5 text-xs text-[#78716C]">
                                {formatCatalogDate(sub.updated_at)}
                              </td>

                              <td className="py-2.5 pl-3 pr-4 text-right">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  asChild
                                  className="h-7 px-2 text-xs text-[#78716C] hover:bg-white hover:text-[#1C1917]"
                                >
                                  <Link href={`/admin/categories/${categorySlug}`}>
                                    Manage
                                  </Link>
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
    </div>
  )
}
