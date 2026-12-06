'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  ChevronRight,
  Edit,
  Image as ImageIcon,
  MoreHorizontal,
  Package,
  Search,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { UnifiedPagination } from '@/components/ui/pagination'
import {
  CatalogStatusBadge,
  CatalogThumbnail,
  formatCatalogDate,
} from '@/components/admin/catalog/plp/catalog-shared-primitives'
import type { CatalogPdpProduct } from '@/lib/actions/catalog-pdp'

const DEFAULT_PAGE_SIZE = 12

// =============================================
// SHARED PDP HEADER & BREADCRUMB
// =============================================

export function CatalogPdpHeader({
  sectionLabel,
  sectionHref,
  entityName,
  status,
  isActive,
  extraBadges,
  description,
  backLabel,
  editHref,
  onEditClick,
  editLabel,
  canEdit,
  moreActions,
}: {
  sectionLabel: string
  sectionHref: string
  entityName: string
  status: string
  isActive?: boolean
  extraBadges?: React.ReactNode
  description?: string | null
  backLabel: string
  editHref?: string
  onEditClick?: () => void
  editLabel: string
  canEdit: boolean
  moreActions?: React.ReactNode
}) {
  return (
    <div className="space-y-2.5">
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-1.5 text-xs text-gray-500"
      >
        <Link href="/admin/catalog" className="hover:text-gray-900 transition-colors">
          Catalog
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-gray-400" />
        <Link href={sectionHref} className="hover:text-gray-900 transition-colors">
          {sectionLabel}
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-gray-400" />
        <span className="font-medium text-gray-900">{entityName}</span>
      </nav>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-gray-900">
              {entityName}
            </h1>
            <CatalogStatusBadge status={status} isActive={isActive} />
            {extraBadges}
          </div>
          {description && (
            <p className="max-w-3xl text-sm text-gray-500">{description}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-9 border-[#EAE8E2] bg-gradient-to-b from-white to-[#FAF9F6] text-xs font-medium text-[#171717] hover:to-[#F3F1EC]"
          >
            <Link href={sectionHref}>
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5 text-[#77736D]" />
              {backLabel}
            </Link>
          </Button>

          {canEdit &&
            (onEditClick ? (
              <Button
                type="button"
                size="sm"
                onClick={onEditClick}
                className="h-9 border-0 bg-gradient-to-b from-[#FF7A45] to-[#E85A24] px-3.5 text-xs font-medium text-white shadow-sm hover:from-[#F96B32] hover:to-[#D14D1B]"
              >
                <Edit className="mr-1.5 h-3.5 w-3.5" />
                {editLabel}
              </Button>
            ) : editHref ? (
              <Button
                asChild
                size="sm"
                className="h-9 border-0 bg-gradient-to-b from-[#FF7A45] to-[#E85A24] px-3.5 text-xs font-medium text-white shadow-sm hover:from-[#F96B32] hover:to-[#D14D1B]"
              >
                <Link href={editHref}>
                  <Edit className="mr-1.5 h-3.5 w-3.5" />
                  {editLabel}
                </Link>
              </Button>
            ) : null)}

          {moreActions && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="More actions"
                  className="h-9 w-9 border-[#EAE8E2] bg-white text-gray-600 hover:text-gray-900"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">{moreActions}</DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </div>
  )
}

// =============================================
// SHARED SIDEBAR MEDIA CARD
// =============================================

export function CatalogPdpMediaCard({
  name,
  thumbnail,
  bannerUrl,
  thumbnailHint = 'Used in catalog cards & listings',
}: {
  name: string
  thumbnail?: string | null
  bannerUrl?: string | null
  thumbnailHint?: string
}) {
  return (
    <Card className="border-gray-200 shadow-none">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold text-gray-900">Media</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-3.5">
          <CatalogThumbnail
            src={thumbnail}
            alt={name}
            fallbackIcon={ImageIcon}
            preset="thumbnail"
            className="h-16 w-16 shrink-0 bg-white object-cover"
            iconClassName="h-5 w-5"
          />
          <div className="min-w-0">
            <p className="text-xs font-medium text-gray-900">Thumbnail</p>
            <p className="text-[11px] text-gray-500">
              {thumbnail ? thumbnailHint : 'No thumbnail uploaded'}
            </p>
          </div>
        </div>

        {bannerUrl && (
          <div className="space-y-1.5 pt-3 border-t border-gray-100">
            <p className="text-xs font-medium text-gray-900">Banner Image</p>
            <CatalogThumbnail
              src={bannerUrl}
              alt={`${name} banner`}
              fallbackIcon={ImageIcon}
              preset="gallery"
              className="aspect-[16/6] w-full rounded-lg object-cover"
              iconClassName="h-6 w-6"
            />
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// =============================================
// SHARED SIDEBAR METADATA CARD
// =============================================

export function CatalogPdpMetadataCard({
  status,
  isActive,
  createdAt,
  updatedAt,
  extraRows,
}: {
  status: string
  isActive?: boolean
  createdAt?: string | null
  updatedAt?: string | null
  extraRows?: Array<{ label: string; value: React.ReactNode }>
}) {
  return (
    <Card className="border-gray-200 shadow-none">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold text-gray-900">Metadata</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-gray-500">Status</span>
          <CatalogStatusBadge status={status} isActive={isActive} />
        </div>
        {extraRows?.map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between pt-2 border-t border-gray-100"
          >
            <span className="text-gray-500">{row.label}</span>
            <span className="font-medium text-gray-900">{row.value}</span>
          </div>
        ))}
        <div className="flex items-center justify-between pt-2 border-t border-gray-100">
          <span className="text-gray-500">Created</span>
          <span className="font-medium text-gray-900">{formatCatalogDate(createdAt)}</span>
        </div>
        <div className="flex items-center justify-between pt-2 border-t border-gray-100">
          <span className="text-gray-500">Last Updated</span>
          <span className="font-medium text-gray-900">{formatCatalogDate(updatedAt)}</span>
        </div>
      </CardContent>
    </Card>
  )
}

// =============================================
// SHARED ASSOCIATED PRODUCTS CARD (SEARCH + TABLE + PAGINATION)
// =============================================

export function CatalogPdpProductsCard({
  title = 'Associated Products',
  products,
  showOrderColumn = false,
  emptyTitle = 'No products associated',
  emptyDescription = 'Products linked to this record will appear here.',
}: {
  title?: string
  products: CatalogPdpProduct[]
  showOrderColumn?: boolean
  emptyTitle?: string
  emptyDescription?: string
}) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return products
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.sku && p.sku.toLowerCase().includes(q))
    )
  }, [products, search])

  const paginated = useMemo(() => {
    const start = (page - 1) * DEFAULT_PAGE_SIZE
    return filtered.slice(start, start + DEFAULT_PAGE_SIZE)
  }, [filtered, page])

  return (
    <Card className="border-gray-200 shadow-none overflow-hidden py-0">
      <div className="flex flex-col gap-3 border-b border-gray-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold text-gray-900">{title}</h2>
          <Badge
            variant="outline"
            className="border-gray-200 bg-gray-50 text-xs font-medium text-gray-700 tabular-nums"
          >
            {filtered.length}
          </Badge>
        </div>

        {products.length > 0 && (
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder="Search products or SKU..."
              className="h-8 w-full sm:w-56 rounded-lg border border-gray-300 bg-white pl-8 pr-7 text-xs text-gray-900 placeholder:text-gray-400 outline-none focus:border-orange-500"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('')
                  setPage(1)
                }}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="px-5 py-10 text-center">
          <Package className="mx-auto mb-2 h-8 w-8 text-gray-300" />
          <p className="text-sm font-medium text-gray-900">
            {search ? 'No matching products' : emptyTitle}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {search ? 'Try adjusting your product search.' : emptyDescription}
          </p>
        </div>
      ) : (
        <div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#ECE9E2] border-b border-[#DFDBD2] text-xs text-[#57534E] uppercase tracking-wider">
                <tr>
                  {showOrderColumn && (
                    <th className="w-14 text-left px-4 py-2.5 font-medium">#</th>
                  )}
                  <th className="text-left px-4 py-2.5 font-medium">Product</th>
                  <th className="hidden sm:table-cell text-left px-4 py-2.5 font-medium">
                    SKU
                  </th>
                  <th className="text-left px-4 py-2.5 font-medium">Status</th>
                  <th className="text-right px-4 py-2.5 font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {paginated.map((product, idx) => {
                  const statusLower = (product.status || 'draft').toLowerCase()
                  const isActive = statusLower === 'active' || statusLower === 'published'
                  const displayOrder = (page - 1) * DEFAULT_PAGE_SIZE + idx + 1

                  return (
                    <tr key={product.id} className="hover:bg-gray-50/70 transition-colors">
                      {showOrderColumn && (
                        <td className="px-4 py-2.5 whitespace-nowrap text-xs font-medium text-gray-500 tabular-nums">
                          {displayOrder}
                        </td>
                      )}
                      <td className="px-4 py-2.5">
                        <Link
                          href={`/admin/products/${product.id}`}
                          className="flex items-center gap-3 min-w-0 group"
                        >
                          <CatalogThumbnail
                            src={product.thumbnail_url}
                            alt={product.name}
                            fallbackIcon={Package}
                            preset="thumbnail"
                            className="h-9 w-9 shrink-0"
                            iconClassName="h-4 w-4"
                          />
                          <span className="font-medium text-gray-900 group-hover:text-orange-600 transition-colors truncate">
                            {product.name}
                          </span>
                        </Link>
                      </td>
                      <td className="hidden sm:table-cell px-4 py-2.5 whitespace-nowrap font-mono text-xs text-gray-600">
                        {product.sku || '—'}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <CatalogStatusBadge status={product.status} isActive={isActive} />
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          asChild
                          className="h-7 px-2 text-xs text-gray-600"
                        >
                          <Link href={`/admin/products/${product.id}`}>View</Link>
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {filtered.length > DEFAULT_PAGE_SIZE && (
            <div className="p-3 border-t border-gray-100">
              <UnifiedPagination
                variant="admin"
                currentPage={page}
                totalPages={Math.ceil(filtered.length / DEFAULT_PAGE_SIZE)}
                totalItems={filtered.length}
                itemsPerPage={DEFAULT_PAGE_SIZE}
                itemLabel="products"
                onPageChange={setPage}
              />
            </div>
          )}
        </div>
      )}
    </Card>
  )
}

// =============================================
// SHARED LOADING SKELETON
// =============================================

export function CatalogPdpLoadingSkeleton({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="space-y-5" aria-busy="true" aria-label={label}>
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <Skeleton className="h-4 w-48 bg-[#EAE8E2]" />
          <Skeleton className="h-8 w-64 bg-[#EAE8E2]" />
        </div>
        <Skeleton className="h-9 w-36 bg-[#EAE8E2]" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-24 rounded-xl bg-white border border-gray-200" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Skeleton className="lg:col-span-8 h-64 rounded-xl bg-white border border-gray-200" />
        <Skeleton className="lg:col-span-4 h-64 rounded-xl bg-white border border-gray-200" />
      </div>
    </div>
  )
}
