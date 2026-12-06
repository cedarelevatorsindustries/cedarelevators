'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Edit,
  Eye,
  FolderTree,
  Image as ImageIcon,
  Layers,
  MoreHorizontal,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { UnifiedPagination } from '@/components/ui/pagination'
import { DashboardMetricCard } from '@/components/admin/dashboard/dashboard-metric-card'
import {
  CatalogDeleteDialog,
  CatalogErrorState,
  CatalogStatusBadge,
  CatalogThumbnail,
  formatCatalogDate,
} from '@/components/admin/catalog/plp/catalog-shared-primitives'
import {
  getCategoryPdpData,
  type CategoryPdpProduct,
} from '@/lib/actions/category-pdp'
import { deleteCategory } from '@/lib/actions/categories'
import { deleteSubcategory, updateSubcategory } from '@/lib/actions/subcategories'
import { updateProduct } from '@/lib/actions/products'
import { useAdminRole } from '@/hooks/use-admin-role'
import { CategoryFormDrawer, type CategoryDrawerTarget } from './category-form-drawer'

const PRODUCTS_PER_PAGE = 12

function ProductRow({
  product,
  canEdit,
  isToggling,
  onToggleStatus,
}: {
  product: CategoryPdpProduct
  canEdit: boolean
  isToggling: boolean
  onToggleStatus: (productId: string, currentStatus: string | null) => void
}) {
  const statusLower = (product.status || 'draft').toLowerCase()
  const isActive = statusLower === 'active' || statusLower === 'published'

  return (
    <tr className="hover:bg-gray-50/70 transition-colors">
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
        <button
          type="button"
          role="switch"
          aria-checked={isActive}
          aria-label={`Toggle ${product.name} status (${isActive ? 'Active' : 'Inactive'})`}
          title={isActive ? 'Active (click to set Inactive)' : 'Inactive (click to set Active)'}
          disabled={!canEdit || isToggling}
          onClick={() => onToggleStatus(product.id, product.status)}
          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/40 ${
            isActive ? 'bg-emerald-500' : 'bg-amber-400'
          } ${!canEdit || isToggling ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
        >
          <span
            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
              isActive ? 'translate-x-[18px]' : 'translate-x-[3px]'
            }`}
          />
        </button>
      </td>
      <td className="px-4 py-2.5 whitespace-nowrap text-right">
        <Button variant="ghost" size="sm" asChild className="h-7 px-2 text-xs text-gray-600">
          <Link href={`/admin/products/${product.id}`}>View</Link>
        </Button>
      </td>
    </tr>
  )
}

export function CategoryPdpView({ slugOrId }: { slugOrId: string }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { hasRole } = useAdminRole()
  const canEdit = hasRole('staff')
  const canDelete = hasRole('manager')

  const [catalogSearch, setCatalogSearch] = useState('')
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({})
  const [productPage, setProductPage] = useState(1)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [drawerTarget, setDrawerTarget] = useState<CategoryDrawerTarget | null>(null)
  const [togglingSubId, setTogglingSubId] = useState<string | null>(null)
  const [togglingProductId, setTogglingProductId] = useState<string | null>(null)

  const { data: res, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['category-pdp', slugOrId],
    queryFn: () => getCategoryPdpData(slugOrId),
    enabled: !!slugOrId,
    staleTime: 1000 * 60 * 2,
  })

  const pdp = res?.data || null
  const isParent = pdp?.kind === 'parent'

  const toggleAccordion = (key: string) => {
    setExpandedKeys((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  // Filter subcategories & products cleanly from a single search query
  const { filteredSubcategories, filteredDirectProducts, totalFilteredProducts } = useMemo(() => {
    if (!pdp) {
      return { filteredSubcategories: [], filteredDirectProducts: [], totalFilteredProducts: 0 }
    }
    const q = catalogSearch.trim().toLowerCase()
    const matchesProduct = (p: CategoryPdpProduct) =>
      !q ||
      p.name.toLowerCase().includes(q) ||
      (p.sku && p.sku.toLowerCase().includes(q))

    const subs = pdp.subcategories
      .map((sub) => {
        const subMatches =
          !q ||
          sub.name.toLowerCase().includes(q) ||
          (sub.description && sub.description.toLowerCase().includes(q))
        const matchingProducts = subMatches ? sub.products : sub.products.filter(matchesProduct)
        return {
          sub,
          matchingProducts,
          visible: subMatches || matchingProducts.length > 0,
          autoExpand: !!q && matchingProducts.length > 0 && !subMatches,
        }
      })
      .filter((item) => item.visible)

    const direct = pdp.directProducts.filter(matchesProduct)
    const count =
      subs.reduce((sum, item) => sum + item.matchingProducts.length, 0) + direct.length

    return {
      filteredSubcategories: subs,
      filteredDirectProducts: direct,
      totalFilteredProducts: count,
    }
  }, [pdp, catalogSearch])

  // Paginate products for subcategories or when searching/large parent lists
  const paginatedDirectProducts = useMemo(() => {
    const start = (productPage - 1) * PRODUCTS_PER_PAGE
    return filteredDirectProducts.slice(start, start + PRODUCTS_PER_PAGE)
  }, [filteredDirectProducts, productPage])

  const handleConfirmDelete = async () => {
    if (!pdp) return
    setIsDeleting(true)
    try {
      const result = isParent
        ? await deleteCategory(pdp.entity.id)
        : await deleteSubcategory(pdp.entity.id)

      if (result.success) {
        toast.success(`${isParent ? 'Category' : 'Subcategory'} deleted successfully`)
        queryClient.invalidateQueries({ queryKey: ['categories'] })
        queryClient.invalidateQueries({ queryKey: ['catalog', 'workspace-counts'] })
        setDeleteDialogOpen(false)
        if (!isParent && pdp.parentCategory) {
          router.push(
            `/admin/categories/${pdp.parentCategory.slug || pdp.parentCategory.handle || pdp.parentCategory.id}`
          )
        } else {
          router.push('/admin/categories')
        }
      } else {
        toast.error(result.error || 'Failed to delete')
      }
    } catch {
      toast.error('An unexpected error occurred')
    } finally {
      setIsDeleting(false)
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-5" aria-busy="true" aria-label="Loading category">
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

  if (isError || !res?.success || !pdp) {
    return (
      <div className="space-y-4">
        <Button asChild variant="outline" size="sm" className="h-9 border-gray-200 bg-white">
          <Link href="/admin/categories">
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
            Back to Categories
          </Link>
        </Button>
        <CatalogErrorState
          message={(error as Error)?.message || res?.error || 'Category not found'}
          onRetry={() => refetch()}
        />
      </div>
    )
  }

  const { entity, parentCategory, subcategories, stats } = pdp
  const statusDisplay =
    entity.status.charAt(0).toUpperCase() + entity.status.slice(1).toLowerCase()

  const openEditCurrentDrawer = () => {
    setDrawerTarget({
      mode: isParent ? 'edit-category' : 'edit-subcategory',
      id: entity.id,
      parentId: parentCategory?.id,
      initialValues: {
        name: entity.name,
        description: entity.description,
        status: entity.status,
        thumbnail: entity.thumbnail,
        banner_url: entity.banner_url,
      },
    })
    setDrawerOpen(true)
  }

  const openAddSubcategoryDrawer = () => {
    setDrawerTarget({
      mode: 'add-subcategory',
      parentId: entity.id,
      parentName: entity.name,
    })
    setDrawerOpen(true)
  }

  const handleDrawerSaved = () => {
    refetch()
    queryClient.invalidateQueries({ queryKey: ['categories'] })
    queryClient.invalidateQueries({ queryKey: ['catalog', 'workspace-counts'] })
  }

  const handleToggleSubcategoryStatus = async (subId: string, currentStatus: string) => {
    const isCurrentlyActive = (currentStatus || 'active').toLowerCase() === 'active'
    const nextStatus = isCurrentlyActive ? 'draft' : 'active'
    setTogglingSubId(subId)
    try {
      const result = await updateSubcategory(subId, {
        status: nextStatus,
        is_active: !isCurrentlyActive,
      })
      if (result.success) {
        toast.success(`Subcategory marked as ${!isCurrentlyActive ? 'Active' : 'Inactive'}`)
        refetch()
        queryClient.invalidateQueries({ queryKey: ['categories'] })
      } else {
        toast.error(result.error || 'Failed to update status')
      }
    } catch {
      toast.error('Failed to update status')
    } finally {
      setTogglingSubId(null)
    }
  }

  const handleToggleProductStatus = async (productId: string, currentStatus: string | null) => {
    const statusLower = (currentStatus || 'draft').toLowerCase()
    const isCurrentlyActive = statusLower === 'active' || statusLower === 'published'
    const nextStatus = isCurrentlyActive ? 'draft' : 'active'
    setTogglingProductId(productId)
    try {
      const result = await updateProduct(productId, { status: nextStatus })
      if (result.success) {
        toast.success(`Product marked as ${!isCurrentlyActive ? 'Active' : 'Inactive'}`)
        refetch()
        queryClient.invalidateQueries({ queryKey: ['products'] })
        queryClient.invalidateQueries({ queryKey: ['products-stats'] })
      } else {
        toast.error(result.error || 'Failed to update product status')
      }
    } catch {
      toast.error('Failed to update product status')
    } finally {
      setTogglingProductId(null)
    }
  }

  return (
    <div className="space-y-5 pb-12">
      {/* A. Breadcrumb & Page Header */}
      <div className="space-y-2.5">
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 text-xs text-gray-500"
        >
          <Link href="/admin/catalog" className="hover:text-gray-900 transition-colors">
            Catalog
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-gray-400" />
          <Link href="/admin/categories" className="hover:text-gray-900 transition-colors">
            Categories
          </Link>
          {parentCategory && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-gray-400" />
              <Link
                href={`/admin/categories/${parentCategory.slug || parentCategory.handle || parentCategory.id}`}
                className="hover:text-gray-900 transition-colors"
              >
                {parentCategory.name}
              </Link>
            </>
          )}
          <ChevronRight className="h-3.5 w-3.5 text-gray-400" />
          <span className="font-medium text-gray-900">{entity.name}</span>
        </nav>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight text-gray-900">
                {entity.name}
              </h1>
              <CatalogStatusBadge status={entity.status} isActive={entity.is_active} />
              <Badge
                variant="outline"
                className={
                  isParent
                    ? 'border-gray-200 bg-white text-[11px] font-medium text-gray-700'
                    : 'border-orange-200 bg-orange-50 text-[11px] font-medium text-[#E85A24]'
                }
              >
                {isParent ? 'Parent Category' : 'Subcategory'}
              </Badge>
            </div>
            {entity.description && (
              <p className="max-w-3xl text-sm text-gray-500">{entity.description}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-9 border-[#EAE8E2] bg-gradient-to-b from-white to-[#FAF9F6] text-xs font-medium text-[#171717] hover:to-[#F3F1EC]"
            >
              <Link href="/admin/categories">
                <ArrowLeft className="mr-1.5 h-3.5 w-3.5 text-[#77736D]" />
                Back to Categories
              </Link>
            </Button>

            {canEdit && (
              <Button
                type="button"
                size="sm"
                onClick={openEditCurrentDrawer}
                className="h-9 border-0 bg-gradient-to-b from-[#FF7A45] to-[#E85A24] px-3.5 text-xs font-medium text-white shadow-sm hover:from-[#F96B32] hover:to-[#D14D1B]"
              >
                <Edit className="mr-1.5 h-3.5 w-3.5" />
                {isParent ? 'Edit Category' : 'Edit Subcategory'}
              </Button>
            )}

            {canDelete && (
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
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onClick={() => setDeleteDialogOpen(true)}
                    className="text-red-600 focus:text-red-600 focus:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete {isParent ? 'Category' : 'Subcategory'}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      </div>

      {/* B. Overview Statistics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {isParent ? (
          <DashboardMetricCard
            label="Subcategories"
            value={stats.subcategoryCount.toLocaleString('en-IN')}
            icon={Layers}
            accent
            subtitle="Child groups under this category"
          />
        ) : (
          <DashboardMetricCard
            label="Parent Category"
            value={parentCategory?.name || 'Unassigned'}
            icon={FolderTree}
            accent
            subtitle="Parent hierarchy"
          />
        )}

        <DashboardMetricCard
          label="Associated Products"
          value={stats.totalUniqueProducts.toLocaleString('en-IN')}
          icon={Package}
          sentiment="neutral"
          subtitle={
            isParent
              ? `${stats.subcategoryProductCount} via subcategories · ${stats.directOnlyProductCount} direct`
              : 'Assigned to this subcategory'
          }
        />

        <DashboardMetricCard
          label="Status"
          value={statusDisplay}
          icon={CheckCircle2}
          sentiment={entity.status === 'active' ? 'positive' : 'warning'}
          subtitle={`Updated ${formatCatalogDate(entity.updated_at)}`}
        />
      </div>

      {/* Main Content + Supporting Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Primary Column */}
        <div className="lg:col-span-8 space-y-5">
          {/* C. Category Information */}
          <Card className="border-gray-200 shadow-none">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold text-gray-900">
                Category Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <p className="text-base font-medium text-gray-900">{entity.name}</p>
                <p className="mt-1 text-sm text-gray-600 leading-relaxed">
                  {entity.description || 'No description provided for this category.'}
                </p>
              </div>

              {!isParent && (
                <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-xs">
                  <span className="text-gray-500">Parent Category</span>
                  {parentCategory ? (
                    <Link
                      href={`/admin/categories/${parentCategory.slug || parentCategory.handle || parentCategory.id}`}
                      className="inline-flex items-center gap-1.5 font-medium text-[#E85A24] hover:underline"
                    >
                      <FolderTree className="h-3.5 w-3.5" />
                      {parentCategory.name}
                    </Link>
                  ) : (
                    <span className="text-gray-500">Not linked to a parent category</span>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* D & E. Unified Subcategories & Associated Products Accordion Card (Parent) / Products Card (Subcategory) */}
          {isParent ? (
            <Card id="products" className="border-gray-200 shadow-none overflow-hidden py-0 scroll-mt-24">
              <div className="flex flex-col gap-3 border-b border-gray-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <h2 className="text-base font-semibold text-gray-900">
                    Subcategories &amp; Associated Products
                  </h2>
                  <Badge
                    variant="outline"
                    className="border-gray-200 bg-gray-50 text-xs font-medium text-gray-700 tabular-nums"
                  >
                    {subcategories.length} subcategories · {stats.totalUniqueProducts} products
                  </Badge>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {(subcategories.length > 0 || stats.totalUniqueProducts > 0) && (
                    <div className="relative flex-1 sm:flex-initial">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
                      <input
                        type="text"
                        value={catalogSearch}
                        onChange={(e) => {
                          setCatalogSearch(e.target.value)
                          setProductPage(1)
                        }}
                        placeholder="Search subcategories or products..."
                        className="h-8 w-full sm:w-52 rounded-lg border border-gray-300 bg-white pl-8 pr-7 text-xs text-gray-900 placeholder:text-gray-400 outline-none focus:border-orange-500"
                      />
                      {catalogSearch && (
                        <button
                          type="button"
                          onClick={() => {
                            setCatalogSearch('')
                            setProductPage(1)
                          }}
                          aria-label="Clear search"
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  )}

                  {canEdit && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={openAddSubcategoryDrawer}
                      className="h-8 shrink-0 whitespace-nowrap border-gray-200 bg-white text-xs font-medium text-gray-900 hover:bg-gray-50"
                    >
                      <Plus className="mr-1.5 h-3.5 w-3.5 text-[#E85A24]" />
                      Add Subcategory
                    </Button>
                  )}
                </div>
              </div>

              {filteredSubcategories.length === 0 && filteredDirectProducts.length === 0 ? (
                <div className="px-5 py-10 text-center">
                  <FolderTree className="mx-auto mb-2 h-8 w-8 text-gray-300" />
                  <p className="text-sm font-medium text-gray-900">
                    {catalogSearch ? 'No matching subcategories or products' : 'No subcategories or products yet'}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    {catalogSearch
                      ? 'Try adjusting your search query.'
                      : 'Add a subcategory or assign products to this category.'}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {filteredSubcategories.map(({ sub, matchingProducts, autoExpand }) => {
                    const isExpanded = autoExpand || !!expandedKeys[sub.id]
                    const subHref = `/admin/categories/${sub.slug || sub.handle || sub.id}`

                    return (
                      <div key={sub.id} className="bg-white">
                        {/* Accordion Trigger Row */}
                        <div className="flex flex-col gap-3 px-4 py-3 hover:bg-gray-50/70 transition-colors sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <button
                              type="button"
                              onClick={() => toggleAccordion(sub.id)}
                              aria-expanded={isExpanded}
                              aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${sub.name}`}
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-gray-500 hover:bg-gray-100 hover:text-gray-900 cursor-pointer transition-colors"
                            >
                              {isExpanded ? (
                                <ChevronDown className="h-4 w-4 text-[#E85A24]" />
                              ) : (
                                <ChevronRight className="h-4 w-4" />
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => toggleAccordion(sub.id)}
                              className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                            >
                              <CatalogThumbnail
                                src={sub.thumbnail}
                                alt={sub.name}
                                fallbackIcon={FolderTree}
                                preset="thumbnail"
                                className="h-10 w-10 shrink-0"
                                iconClassName="h-4 w-4"
                              />
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-gray-900 truncate">
                                  {sub.name}
                                </p>
                                {sub.description && (
                                  <p className="text-xs text-gray-500 truncate">{sub.description}</p>
                                )}
                              </div>
                            </button>
                          </div>

                          <div className="flex items-center justify-between gap-3 sm:justify-end shrink-0 pl-9 sm:pl-0">
                            <button
                              type="button"
                              onClick={() => toggleAccordion(sub.id)}
                              className="text-xs font-medium text-gray-600 hover:text-[#E85A24] tabular-nums cursor-pointer"
                            >
                              {matchingProducts.length}{' '}
                              {matchingProducts.length === 1 ? 'product' : 'products'}
                            </button>

                            {(() => {
                              const isSubActive = (sub.status || 'active').toLowerCase() === 'active'
                              const isToggling = togglingSubId === sub.id
                              return (
                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={isSubActive}
                                  aria-label={`Toggle ${sub.name} status (${isSubActive ? 'Active' : 'Inactive'})`}
                                  title={isSubActive ? 'Active (click to set Inactive)' : 'Inactive (click to set Active)'}
                                  disabled={!canEdit || isToggling}
                                  onClick={() => handleToggleSubcategoryStatus(sub.id, sub.status)}
                                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/40 ${
                                    isSubActive ? 'bg-emerald-500' : 'bg-amber-400'
                                  } ${!canEdit || isToggling ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                                >
                                  <span
                                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                                      isSubActive ? 'translate-x-[18px]' : 'translate-x-[3px]'
                                    }`}
                                  />
                                </button>
                              )
                            })()}

                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                asChild
                                className="h-7 w-7 text-gray-500 hover:text-gray-900"
                                title="View subcategory"
                              >
                                <Link href={subHref}>
                                  <Eye className="h-3.5 w-3.5" />
                                </Link>
                              </Button>
                              {canEdit && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => {
                                    setDrawerTarget({
                                      mode: 'edit-subcategory',
                                      id: sub.id,
                                      parentId: entity.id,
                                      initialValues: {
                                        name: sub.name,
                                        description: sub.description,
                                        status: sub.status,
                                        thumbnail: sub.thumbnail,
                                      },
                                    })
                                    setDrawerOpen(true)
                                  }}
                                  className="h-7 w-7 text-gray-500 hover:text-gray-900"
                                  title="Edit subcategory"
                                >
                                  <Edit className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Accordion Expanded Product Table */}
                        {isExpanded && (
                          <div className="border-t border-gray-100 bg-[#FAF9F6]/60 px-4 py-3 sm:pl-14">
                            {matchingProducts.length === 0 ? (
                              <p className="py-3 text-center text-xs text-gray-500">
                                No products assigned to this subcategory.
                              </p>
                            ) : (
                              <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
                                <div className="overflow-x-auto">
                                  <table className="w-full text-sm">
                                    <thead className="bg-[#ECE9E2] border-b border-[#DFDBD2] text-xs text-[#57534E] uppercase tracking-wider">
                                      <tr>
                                        <th className="text-left px-4 py-2.5 font-medium">Product</th>
                                        <th className="hidden sm:table-cell text-left px-4 py-2.5 font-medium">
                                          SKU
                                        </th>
                                        <th className="text-left px-4 py-2.5 font-medium">Status</th>
                                        <th className="text-right px-4 py-2.5 font-medium">Action</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                      {matchingProducts.map((product) => (
                                        <ProductRow
                                          key={`${sub.id}-${product.id}`}
                                          product={product}
                                          canEdit={canEdit}
                                          isToggling={togglingProductId === product.id}
                                          onToggleStatus={handleToggleProductStatus}
                                        />
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )
                  })}

                  {/* Direct-Only Products Accordion Item */}
                  {filteredDirectProducts.length > 0 && (() => {
                    const directKey = '__direct_products__'
                    const isDirectExpanded =
                      (!!catalogSearch.trim() && filteredDirectProducts.length > 0) ||
                      !!expandedKeys[directKey]

                    return (
                      <div className="bg-white">
                        <div className="flex flex-col gap-3 px-4 py-3 hover:bg-gray-50/70 transition-colors sm:flex-row sm:items-center sm:justify-between">
                          <button
                            type="button"
                            onClick={() => toggleAccordion(directKey)}
                            aria-expanded={isDirectExpanded}
                            className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-gray-500">
                              {isDirectExpanded ? (
                                <ChevronDown className="h-4 w-4 text-[#E85A24]" />
                              ) : (
                                <ChevronRight className="h-4 w-4" />
                              )}
                            </span>
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] text-gray-500">
                              <Package className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-gray-900">
                                Direct Category Products
                              </p>
                              <p className="text-xs text-gray-500">
                                Assigned directly to {entity.name} without a subcategory
                              </p>
                            </div>
                          </button>

                          <div className="flex items-center justify-end gap-3 shrink-0 pl-9 sm:pl-0">
                            <button
                              type="button"
                              onClick={() => toggleAccordion(directKey)}
                              className="text-xs font-medium text-gray-600 hover:text-[#E85A24] tabular-nums cursor-pointer"
                            >
                              {filteredDirectProducts.length}{' '}
                              {filteredDirectProducts.length === 1 ? 'product' : 'products'}
                            </button>
                          </div>
                        </div>

                        {isDirectExpanded && (
                          <div className="border-t border-gray-100 bg-[#FAF9F6]/60 px-4 py-3 sm:pl-14">
                            <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
                              <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                  <thead className="bg-[#ECE9E2] border-b border-[#DFDBD2] text-xs text-[#57534E] uppercase tracking-wider">
                                    <tr>
                                      <th className="text-left px-4 py-2.5 font-medium">Product</th>
                                      <th className="hidden sm:table-cell text-left px-4 py-2.5 font-medium">
                                        SKU
                                      </th>
                                      <th className="text-left px-4 py-2.5 font-medium">Status</th>
                                      <th className="text-right px-4 py-2.5 font-medium">Action</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-gray-100">
                                    {paginatedDirectProducts.map((product) => (
                                      <ProductRow
                                        key={`direct-${product.id}`}
                                        product={product}
                                        canEdit={canEdit}
                                        isToggling={togglingProductId === product.id}
                                        onToggleStatus={handleToggleProductStatus}
                                      />
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                              {filteredDirectProducts.length > PRODUCTS_PER_PAGE && (
                                <div className="p-3 border-t border-gray-100">
                                  <UnifiedPagination
                                    variant="admin"
                                    currentPage={productPage}
                                    totalPages={Math.ceil(
                                      filteredDirectProducts.length / PRODUCTS_PER_PAGE
                                    )}
                                    totalItems={filteredDirectProducts.length}
                                    itemsPerPage={PRODUCTS_PER_PAGE}
                                    itemLabel="direct products"
                                    onPageChange={setProductPage}
                                  />
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })()}
                </div>
              )}
            </Card>
          ) : (
            /* Subcategory Associated Products Card */
            <Card id="products" className="border-gray-200 shadow-none overflow-hidden py-0 scroll-mt-24">
              <div className="flex flex-col gap-3 border-b border-gray-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-gray-900">Associated Products</h2>
                  <Badge
                    variant="outline"
                    className="border-gray-200 bg-gray-50 text-xs font-medium text-gray-700 tabular-nums"
                  >
                    {totalFilteredProducts}
                  </Badge>
                </div>

                {stats.totalUniqueProducts > 0 && (
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      value={catalogSearch}
                      onChange={(e) => {
                        setCatalogSearch(e.target.value)
                        setProductPage(1)
                      }}
                      placeholder="Search products or SKU..."
                      className="h-8 w-56 rounded-lg border border-gray-300 bg-white pl-8 pr-7 text-xs text-gray-900 placeholder:text-gray-400 outline-none focus:border-orange-500"
                    />
                    {catalogSearch && (
                      <button
                        type="button"
                        onClick={() => {
                          setCatalogSearch('')
                          setProductPage(1)
                        }}
                        aria-label="Clear product search"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {totalFilteredProducts === 0 ? (
                <div className="px-5 py-10 text-center">
                  <Package className="mx-auto mb-2 h-8 w-8 text-gray-300" />
                  <p className="text-sm font-medium text-gray-900">
                    {catalogSearch ? 'No matching products' : 'No products associated'}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    {catalogSearch
                      ? 'Try adjusting your product search.'
                      : 'Products assigned to this subcategory will appear here.'}
                  </p>
                </div>
              ) : (
                <div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-[#ECE9E2] border-b border-[#DFDBD2] text-xs text-[#57534E] uppercase tracking-wider">
                        <tr>
                          <th className="text-left px-4 py-2.5 font-medium">Product</th>
                          <th className="hidden sm:table-cell text-left px-4 py-2.5 font-medium">
                            SKU
                          </th>
                          <th className="text-left px-4 py-2.5 font-medium">Status</th>
                          <th className="text-right px-4 py-2.5 font-medium">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {paginatedDirectProducts.map((product) => (
                          <ProductRow
                            key={product.id}
                            product={product}
                            canEdit={canEdit}
                            isToggling={togglingProductId === product.id}
                            onToggleStatus={handleToggleProductStatus}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {filteredDirectProducts.length > PRODUCTS_PER_PAGE && (
                    <div className="p-3 border-t border-gray-100">
                      <UnifiedPagination
                        variant="admin"
                        currentPage={productPage}
                        totalPages={Math.ceil(filteredDirectProducts.length / PRODUCTS_PER_PAGE)}
                        totalItems={filteredDirectProducts.length}
                        itemsPerPage={PRODUCTS_PER_PAGE}
                        itemLabel="products"
                        onPageChange={setProductPage}
                      />
                    </div>
                  )}
                </div>
              )}
            </Card>
          )}
        </div>

        {/* Supporting Sidebar */}
        <div className="lg:col-span-4 space-y-5">
          {/* G. Media Section (Secondary, Compact) */}
          <Card className="border-gray-200 shadow-none">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-gray-900">Media</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3.5">
                <CatalogThumbnail
                  src={entity.thumbnail}
                  alt={entity.name}
                  fallbackIcon={ImageIcon}
                  preset="thumbnail"
                  className="h-16 w-16 shrink-0 bg-white object-contain p-1.5"
                  iconClassName="h-5 w-5"
                />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-gray-900">Thumbnail</p>
                  <p className="text-[11px] text-gray-500">
                    {entity.thumbnail ? 'Used in catalog cards & listings' : 'No thumbnail uploaded'}
                  </p>
                </div>
              </div>

              {entity.banner_url && (
                <div className="space-y-1.5 pt-3 border-t border-gray-100">
                  <p className="text-xs font-medium text-gray-900">Banner Image</p>
                  <CatalogThumbnail
                    src={entity.banner_url}
                    alt={`${entity.name} banner`}
                    fallbackIcon={ImageIcon}
                    preset="gallery"
                    className="aspect-[16/6] w-full rounded-lg object-cover"
                    iconClassName="h-6 w-6"
                  />
                </div>
              )}
            </CardContent>
          </Card>

          {/* F. Metadata */}
          <Card className="border-gray-200 shadow-none">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-gray-900">Metadata</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-gray-500">Status</span>
                <CatalogStatusBadge status={entity.status} isActive={entity.is_active} />
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                <span className="text-gray-500">Created</span>
                <span className="font-medium text-gray-900">
                  {formatCatalogDate(entity.created_at)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                <span className="text-gray-500">Last Updated</span>
                <span className="font-medium text-gray-900">
                  {formatCatalogDate(entity.updated_at)}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <CatalogDeleteDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        entityType={isParent ? 'Category' : 'Subcategory'}
        entityName={entity.name}
        isPending={isDeleting}
        onConfirm={handleConfirmDelete}
      />

      <CategoryFormDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        target={drawerTarget}
        onSaved={handleDrawerSaved}
      />
    </div>
  )
}
