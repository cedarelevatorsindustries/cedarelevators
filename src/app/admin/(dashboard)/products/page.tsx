"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  Plus,
  Package,
  Search,
  RefreshCw,
  Upload,
  X,
  LayoutList,
  LayoutGrid,
  AlertTriangle,
  CheckCircle2,
  Archive,
  FileEdit,
  Eye,
  ArrowUpFromLine,
} from "lucide-react"
import { ExportWorkbookDialog } from "@/components/admin/export/export-workbook-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { UnifiedPagination } from "@/components/ui/pagination"
import { DashboardMetricCard } from "@/components/admin/dashboard/dashboard-metric-card"
import { CopyableSku } from "@/components/common/copyable-sku"
import {
  useProducts,
  useProductStats,
  useDeleteProduct,
  useUpdateProduct,
} from "@/hooks/queries/useProducts"
import { useApplications } from "@/hooks/queries/useApplications"
import { useCategories } from "@/hooks/queries/useCategories"
import { useDebounce } from "@/hooks/useDebounce"
import { useAdminRole } from "@/hooks/use-admin-role"
import { useConfirmDialog } from "@/hooks/use-confirm-dialog"
import { ProductActionMenu } from "@/modules/admin/products/product-action-menu"
import type { Product, ProductSortOption, ProductStatus } from "@/lib/types/products"
import { calculateStockStatus } from "@/lib/utils/stock-status"
import { cn } from "@/lib/utils"

type ViewMode = "list" | "grid"

const VIEW_STORAGE_KEY = "cedar-admin-products-view-mode"

function getProductImageUrl(product: Product): string | null {
  const raw = product as Product & { thumbnail?: string | null }
  if (raw.thumbnail_url && typeof raw.thumbnail_url === "string" && raw.thumbnail_url.trim()) {
    return raw.thumbnail_url.trim()
  }
  if (raw.thumbnail && typeof raw.thumbnail === "string" && raw.thumbnail.trim()) {
    return raw.thumbnail.trim()
  }

  let images: unknown = product.images
  if (typeof images === "string") {
    const rawStr = images
    try {
      images = JSON.parse(rawStr)
    } catch {
      return rawStr.trim() || null
    }
  }

  if (Array.isArray(images) && images.length > 0) {
    const first = images[0]
    if (typeof first === "string") {
      return first.trim() || null
    }
    const primary = images.find((img: any) => img?.is_primary || img?.isPrimary)
    const candidate = primary?.url || primary?.src || first?.url || first?.src
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim()
    }
  }

  return null
}

function ProductThumbnail({
  product,
  size = "sm",
}: {
  product: Product
  size?: "sm" | "lg"
}) {
  const imageUrl = getProductImageUrl(product)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [imageUrl])

  if (!imageUrl || failed) {
    return (
      <Package
        className={cn(
          "text-[#A09B94] shrink-0",
          size === "sm" ? "w-4 h-4" : "w-9 h-9"
        )}
      />
    )
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={imageUrl}
      alt={product.name}
      loading="lazy"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover"
    />
  )
}

function getStatusBadge(status: ProductStatus): { label: string; className: string } {
  switch (status) {
    case "active":
      return {
        label: "Active",
        className: "bg-emerald-50 text-emerald-700 border-emerald-200",
      }
    case "draft":
      return {
        label: "Draft",
        className: "bg-blue-50 text-blue-700 border-blue-200",
      }
    case "archived":
    default:
      return {
        label: "Inactive",
        className: "bg-gray-100 text-gray-600 border-gray-200",
      }
  }
}

function formatReferencePrice(price?: number | null): string {
  if (price === null || price === undefined || Number.isNaN(Number(price))) {
    return "—"
  }
  return `₹${Number(price).toLocaleString("en-IN")}`
}

export default function ProductsPage() {
  const [searchInput, setSearchInput] = useState("")
  const debouncedSearch = useDebounce(searchInput, 400)
  const [statusFilter, setStatusFilter] = useState<"all" | ProductStatus>("all")
  const [applicationId, setApplicationId] = useState<string>("all")
  const [categoryId, setCategoryId] = useState<string>("all")
  const [sortBy, setSortBy] = useState<ProductSortOption>("newest")
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(20)
  const [viewMode, setViewMode] = useState<ViewMode>("list")
  const [exportOpen, setExportOpen] = useState(false)

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(VIEW_STORAGE_KEY)
      if (saved === "list" || saved === "grid") {
        setViewMode(saved)
      }
    } catch {
      // Ignore storage read errors
    }
  }, [])

  const handleViewChange = (nextView: ViewMode) => {
    setViewMode(nextView)
    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, nextView)
    } catch {
      // Ignore storage write errors
    }
  }

  const { hasRole, isLoading: roleLoading } = useAdminRole()
  const canCreate = !roleLoading && hasRole("manager")
  const canEdit = !roleLoading && hasRole("manager")
  const canDelete = !roleLoading && hasRole("admin")
  const { confirm, ConfirmDialog } = useConfirmDialog()

  const {
    data,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useProducts({
    search: debouncedSearch || undefined,
    status: statusFilter !== "all" ? statusFilter : undefined,
    application_id: applicationId !== "all" ? applicationId : undefined,
    category_id: categoryId !== "all" ? categoryId : undefined,
    sort: sortBy,
    page: currentPage,
    limit: itemsPerPage,
  })

  const { data: stats, isLoading: isStatsLoading, refetch: refetchStats } = useProductStats()
  const { data: applicationsData } = useApplications()
  const { data: categoriesData } = useCategories()

  const deleteMutation = useDeleteProduct()
  const updateMutation = useUpdateProduct()

  const products = data?.products || []
  const productStats = stats || {
    total: 0,
    active: 0,
    draft: 0,
    archived: 0,
    lowStock: 0,
    outOfStock: 0,
  }
  const pagination = {
    page: data?.page || currentPage,
    limit: data?.limit || itemsPerPage,
    total: data?.total || 0,
    totalPages: data?.totalPages || 1,
  }

  const applicationOptions = useMemo(
    () =>
      (applicationsData?.applications || []).map((app: any) => ({
        id: String(app.id),
        label: String(app.name || app.title || "Untitled"),
      })),
    [applicationsData]
  )

  const categoryOptions = useMemo(
    () =>
      (categoriesData?.categories || []).map((cat: any) => ({
        id: String(cat.id),
        label: String(cat.name || cat.title || "Untitled"),
      })),
    [categoriesData]
  )

  const hasAnyFilter =
    Boolean(searchInput.trim()) ||
    statusFilter !== "all" ||
    applicationId !== "all" ||
    categoryId !== "all"

  const handleClearFilters = () => {
    setSearchInput("")
    setStatusFilter("all")
    setApplicationId("all")
    setCategoryId("all")
    setSortBy("newest")
    setCurrentPage(1)
  }

  const handleRefresh = () => {
    refetch()
    refetchStats()
  }

  const handleToggleStatus = async (product: Product) => {
    const newStatus: ProductStatus = product.status === "active" ? "draft" : "active"
    await updateMutation.mutateAsync({ id: product.id, data: { status: newStatus } })
  }

  const handleDelete = async (product: Product) => {
    const confirmed = await confirm({
      title: "Delete Product",
      description: `Are you sure you want to delete "${product.name}"? This action cannot be undone.`,
      confirmText: "Delete",
      cancelText: "Cancel",
    })
    if (!confirmed) return
    await deleteMutation.mutateAsync(product.id)
  }

  return (
    <div className="space-y-5" data-testid="admin-products-page">
      {/* 1. Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-gray-900">Products</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage your elevator components catalogue.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {/* View Mode Toggle */}
          <div
            role="group"
            aria-label="Product layout view"
            className="inline-flex items-center p-0.5 rounded-lg bg-[#EFECE6] border border-[#E2DDD4]"
          >
            <button
              type="button"
              onClick={() => handleViewChange("list")}
              aria-pressed={viewMode === "list"}
              aria-label="List View"
              className={cn(
                "h-7 px-2.5 rounded-md inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer",
                viewMode === "list"
                  ? "bg-white text-[#E85A24] shadow-2xs"
                  : "text-[#77736D] hover:text-[#171717]"
              )}
            >
              <LayoutList className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">List</span>
            </button>
            <button
              type="button"
              onClick={() => handleViewChange("grid")}
              aria-pressed={viewMode === "grid"}
              aria-label="Grid View"
              className={cn(
                "h-7 px-2.5 rounded-md inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer",
                viewMode === "grid"
                  ? "bg-white text-[#E85A24] shadow-2xs"
                  : "text-[#77736D] hover:text-[#171717]"
              )}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Grid</span>
            </button>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setExportOpen(true)}
            className="h-9 bg-gradient-to-b from-white to-[#FAF9F6] border-[#EAE8E2] text-[#171717] hover:to-[#F3F1EC] text-xs font-medium"
          >
            <ArrowUpFromLine className="mr-1.5 h-3.5 w-3.5 text-[#E85A24]" />
            Export
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isFetching}
            className="h-9 bg-gradient-to-b from-white to-[#FAF9F6] border-[#EAE8E2] text-[#171717] hover:to-[#F3F1EC] text-xs font-medium"
          >
            <RefreshCw
              className={cn("mr-1.5 h-3.5 w-3.5 text-[#77736D]", isFetching && "animate-spin")}
            />
            Refresh
          </Button>

          {canCreate && (
            <>
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-9 bg-gradient-to-b from-white to-[#FAF9F6] border-[#EAE8E2] text-[#171717] hover:to-[#F3F1EC] text-xs font-medium"
              >
                <Link href="/admin/products/import">
                  <Upload className="mr-1.5 h-3.5 w-3.5 text-[#77736D]" />
                  Bulk Import
                </Link>
              </Button>

              <Button
                asChild
                size="sm"
                className="h-9 bg-gradient-to-r from-[#F97316] to-[#E85A24] hover:from-[#EA580C] hover:to-[#D14D1B] text-white text-xs font-medium shadow-sm border-0"
              >
                <Link href="/admin/products/create">
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  Create Product
                </Link>
              </Button>
            </>
          )}
        </div>
      </div>

      {/* 2. Catalogue Overview Metric Cards (Dashboard style without graph chart) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <DashboardMetricCard
          label="Total Products"
          value={productStats.total.toLocaleString("en-IN")}
          icon={Package}
          accent
          isLoading={isStatsLoading}
          subtitle="All catalogue items"
        />
        <DashboardMetricCard
          label="Active Products"
          value={productStats.active.toLocaleString("en-IN")}
          icon={CheckCircle2}
          sentiment="positive"
          isLoading={isStatsLoading}
          subtitle="Published on storefront"
        />
        <DashboardMetricCard
          label="Inactive Products"
          value={productStats.archived.toLocaleString("en-IN")}
          icon={Archive}
          sentiment="neutral"
          isLoading={isStatsLoading}
          subtitle="Archived from catalogue"
        />
        <DashboardMetricCard
          label="Draft Products"
          value={productStats.draft.toLocaleString("en-IN")}
          icon={FileEdit}
          sentiment="warning"
          isLoading={isStatsLoading}
          subtitle="Pending publication"
        />
      </div>

      {/* 3. Search & Filter Utility Bar (Quote Page Style) */}
      <Card className="border-gray-200 shadow-none py-0">
        <CardContent className="p-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
            <div className="md:col-span-4 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                aria-label="Search products"
                placeholder="Search by product name, SKU or handle..."
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value)
                  setCurrentPage(1)
                }}
                className="w-full h-9 pl-9 pr-8 bg-white border border-gray-300 rounded-lg text-sm text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("")
                    setCurrentPage(1)
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="md:col-span-2">
              <Select
                value={statusFilter}
                onValueChange={(value) => {
                  setStatusFilter(value as "all" | ProductStatus)
                  setCurrentPage(1)
                }}
              >
                <SelectTrigger aria-label="Filter by status">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="archived">Inactive</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="md:col-span-2">
              <Select
                value={categoryId}
                onValueChange={(value) => {
                  setCategoryId(value)
                  setCurrentPage(1)
                }}
              >
                <SelectTrigger aria-label="Filter by category">
                  <SelectValue placeholder="All Categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {categoryOptions.map((cat) => (
                    <SelectItem key={cat.id} value={cat.id}>
                      {cat.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="md:col-span-2">
              <Select
                value={applicationId}
                onValueChange={(value) => {
                  setApplicationId(value)
                  setCurrentPage(1)
                }}
              >
                <SelectTrigger aria-label="Filter by application">
                  <SelectValue placeholder="All Applications" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Applications</SelectItem>
                  {applicationOptions.map((app) => (
                    <SelectItem key={app.id} value={app.id}>
                      {app.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="md:col-span-2">
              <Select
                value={sortBy}
                onValueChange={(value) => {
                  setSortBy(value as ProductSortOption)
                  setCurrentPage(1)
                }}
              >
                <SelectTrigger aria-label="Sort products">
                  <SelectValue placeholder="Recently Added" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">Recently Added</SelectItem>
                  <SelectItem value="name_asc">Name: A–Z</SelectItem>
                  <SelectItem value="name_desc">Name: Z–A</SelectItem>
                  <SelectItem value="updated_desc">Recently Updated</SelectItem>
                  <SelectItem value="price_asc">Price: Low to High</SelectItem>
                  <SelectItem value="price_desc">Price: High to Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {hasAnyFilter && (
            <div className="mt-2.5 pt-2.5 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
              <span>
                Showing {pagination.total}{" "}
                {pagination.total === 1 ? "matching product" : "matching products"}
              </span>
              <button
                type="button"
                onClick={handleClearFilters}
                className="text-orange-600 hover:underline font-medium"
              >
                Clear all filters
              </button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 4. Product List / Grid */}
      {isError ? (
        <Card className="border-gray-200 shadow-none">
          <CardContent className="p-10 text-center space-y-3">
            <AlertTriangle className="w-8 h-8 text-red-500 mx-auto" />
            <div className="space-y-1">
              <h3 className="text-sm font-medium text-gray-900">Unable to load products</h3>
              <p className="text-xs text-gray-500 max-w-md mx-auto">
                {error instanceof Error
                  ? error.message
                  : "A database error occurred while loading the product catalogue."}
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={() => refetch()}>
              <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : isLoading ? (
        <Card className="border-gray-200 shadow-none py-0 overflow-hidden">
          <div className="divide-y divide-gray-100">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="px-4 py-3 flex items-center gap-4 animate-pulse">
                <div className="w-10 h-10 rounded-lg bg-gray-100 shrink-0" />
                <div className="flex-1 h-4 rounded bg-gray-100" />
                <div className="w-24 h-4 rounded bg-gray-100" />
                <div className="w-20 h-4 rounded bg-gray-100" />
                <div className="w-16 h-6 rounded-full bg-gray-100" />
              </div>
            ))}
          </div>
        </Card>
      ) : products.length === 0 ? (
        <Card className="border-gray-200 shadow-none">
          <CardContent className="p-12 text-center space-y-3">
            <Package className="mx-auto h-10 w-10 text-gray-300" />
            <div className="space-y-1">
              <h3 className="text-sm font-medium text-gray-900">
                {hasAnyFilter ? "No products match your filters" : "No products in catalogue"}
              </h3>
              <p className="text-xs text-gray-500">
                {hasAnyFilter
                  ? "Try clearing or adjusting your active search and filter criteria."
                  : "Get started by adding your first elevator component."}
              </p>
            </div>
            {hasAnyFilter ? (
              <Button size="sm" variant="outline" onClick={handleClearFilters}>
                Clear Filters
              </Button>
            ) : (
              canCreate && (
                <Button
                  asChild
                  size="sm"
                  className="bg-gradient-to-r from-[#F97316] to-[#E85A24] hover:from-[#EA580C] hover:to-[#D14D1B] text-white border-0"
                >
                  <Link href="/admin/products/create">
                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                    Create Product
                  </Link>
                </Button>
              )
            )}
          </CardContent>
        </Card>
      ) : viewMode === "list" ? (
        <>
          {/* Single-Card Desktop Table (Single-line equally spread rows) */}
          <Card className="hidden lg:block border-gray-200 shadow-none py-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#ECE9E2] border-b border-[#DFDBD2] text-xs text-[#57534E] uppercase tracking-wider">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium">Product</th>
                    <th className="text-left px-4 py-3 font-medium">SKU</th>
                    <th className="text-left px-4 py-3 font-medium">Stock</th>
                    <th className="text-right px-4 py-3 font-medium">Reference Price</th>
                    <th className="text-left px-4 py-3 font-medium">Status</th>
                    <th className="text-right px-4 py-3 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {products.map((product: Product) => {
                    const badge = getStatusBadge(product.status)
                    const stockInfo = calculateStockStatus({
                      trackInventory: product.track_inventory,
                      quantity: product.stock_quantity,
                      lowStockThreshold: product.low_stock_threshold,
                    })

                    return (
                      <tr key={product.id} className="hover:bg-gray-50/70 transition-colors">
                        <td className="px-4 py-2.5 max-w-[300px]">
                          <Link
                            href={`/admin/products/${product.id}`}
                            className="flex items-center gap-3 min-w-0 group"
                          >
                            <span className="w-9 h-9 rounded-lg border border-[#EAE8E2] bg-[#F9F8F5] overflow-hidden shrink-0 flex items-center justify-center">
                              <ProductThumbnail product={product} size="sm" />
                            </span>
                            <span
                              className="font-medium text-gray-900 group-hover:text-orange-600 transition-colors truncate"
                              title={product.name}
                            >
                              {product.name}
                            </span>
                          </Link>
                        </td>

                        <td className="px-4 py-2.5 whitespace-nowrap text-gray-600">
                          <CopyableSku sku={product.sku} size="xs" />
                        </td>

                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium border tabular-nums",
                              stockInfo.badgeClassName
                            )}
                          >
                            <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", stockInfo.dotClassName)} />
                            {stockInfo.isTracked ? `${stockInfo.label} (${stockInfo.quantity})` : stockInfo.label}
                          </span>
                        </td>

                        <td className="px-4 py-2.5 whitespace-nowrap text-right font-semibold text-gray-900 tabular-nums">
                          {formatReferencePrice(product.price)}
                        </td>

                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <span
                            className={cn(
                              "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border",
                              badge.className
                            )}
                          >
                            {badge.label}
                          </span>
                        </td>

                        <td className="px-4 py-2.5 whitespace-nowrap text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <Link
                              href={`/admin/products/${product.id}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-gray-200 bg-white hover:bg-gray-50 text-xs font-medium text-gray-700 transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5 text-gray-500" />
                              <span>View</span>
                            </Link>
                            <ProductActionMenu
                              product={product}
                              canEdit={canEdit}
                              canDelete={canDelete}
                              isMutating={updateMutation.isPending || deleteMutation.isPending}
                              onToggleStatus={handleToggleStatus}
                              onDelete={handleDelete}
                            />
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile Card List */}
          <div className="lg:hidden space-y-3">
            {products.map((product: Product) => {
              const badge = getStatusBadge(product.status)
              const stockInfo = calculateStockStatus({
                trackInventory: product.track_inventory,
                quantity: product.stock_quantity,
                lowStockThreshold: product.low_stock_threshold,
              })

              return (
                <Card key={product.id} className="border-gray-200 shadow-none py-0">
                  <CardContent className="p-3.5 flex items-center justify-between gap-3">
                    <Link
                      href={`/admin/products/${product.id}`}
                      className="flex items-center gap-3 min-w-0 flex-1"
                    >
                      <span className="w-11 h-11 rounded-lg border border-[#EAE8E2] bg-[#F9F8F5] overflow-hidden shrink-0 flex items-center justify-center">
                        <ProductThumbnail product={product} size="sm" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {product.name}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5 text-xs text-gray-500 flex-wrap">
                          <CopyableSku sku={product.sku} size="xs" fallback="NO SKU" />
                          <span>·</span>
                          <span className="tabular-nums">
                            {stockInfo.isTracked ? `${stockInfo.label} (${stockInfo.quantity})` : stockInfo.label}
                          </span>
                          <span>·</span>
                          <span className="font-semibold text-gray-900 tabular-nums">
                            {formatReferencePrice(product.price)}
                          </span>
                        </div>
                      </div>
                    </Link>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={cn(
                          "inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border",
                          badge.className
                        )}
                      >
                        {badge.label}
                      </span>
                      <ProductActionMenu
                        product={product}
                        canEdit={canEdit}
                        canDelete={canDelete}
                        isMutating={updateMutation.isPending || deleteMutation.isPending}
                        onToggleStatus={handleToggleStatus}
                        onDelete={handleDelete}
                      />
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </>
      ) : (
        /* Grid View */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {products.map((product: Product) => {
            const badge = getStatusBadge(product.status)
            const stockInfo = calculateStockStatus({
              trackInventory: product.track_inventory,
              quantity: product.stock_quantity,
              lowStockThreshold: product.low_stock_threshold,
            })

            return (
              <Card
                key={product.id}
                className="group border-[#EAE8E2] shadow-none py-0 overflow-hidden hover:border-[#D4CFC5] transition-colors flex flex-col"
              >
                <Link
                  href={`/admin/products/${product.id}`}
                  className="aspect-[4/3] bg-[#F9F8F5] border-b border-[#F0EDE6] overflow-hidden relative flex items-center justify-center"
                >
                  <ProductThumbnail product={product} size="lg" />
                  <span
                    className={cn(
                      "absolute top-2.5 left-2.5 inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-medium border",
                      badge.className
                    )}
                  >
                    {badge.label}
                  </span>
                </Link>

                <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/admin/products/${product.id}`}
                        className="text-sm font-medium text-[#171717] hover:text-[#E85A24] transition-colors line-clamp-1"
                        title={product.name}
                      >
                        {product.name}
                      </Link>
                      <div className="mt-0.5 text-[#77736D]">
                        <CopyableSku sku={product.sku} size="xs" fallback="NO SKU" />
                      </div>
                    </div>

                    <ProductActionMenu
                      product={product}
                      canEdit={canEdit}
                      canDelete={canDelete}
                      isMutating={updateMutation.isPending || deleteMutation.isPending}
                      onToggleStatus={handleToggleStatus}
                      onDelete={handleDelete}
                    />
                  </div>

                  <div className="pt-2.5 border-t border-[#F0EDE6] flex items-end justify-between gap-2">
                    <div>
                      <span className="block text-[10.5px] text-[#A09B94]">Reference Price</span>
                      <span className="text-sm font-semibold text-[#171717] tabular-nums">
                        {formatReferencePrice(product.price)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-[11.5px] text-[#77736D]">
                      <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", stockInfo.dotClassName)} />
                      <span className="tabular-nums">
                        {stockInfo.isTracked ? `${stockInfo.label} (${stockInfo.quantity})` : stockInfo.label}
                      </span>
                    </div>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {/* 5. Pagination */}
      {!isLoading && !isError && (
        <UnifiedPagination
          variant="admin"
          currentPage={pagination.page}
          totalPages={pagination.totalPages}
          totalItems={pagination.total}
          itemsPerPage={itemsPerPage}
          itemLabel="products"
          onPageChange={setCurrentPage}
          onItemsPerPageChange={(newLimit) => {
            setItemsPerPage(newLimit)
            setCurrentPage(1)
          }}
          className="rounded-xl border border-gray-200"
        />
      )}

      <ConfirmDialog />
      <ExportWorkbookDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        module="products"
        hasActivePageFilters={hasAnyFilter}
        productsFilters={{
          status: statusFilter,
          category_id: categoryId,
          application_id: applicationId,
          search: debouncedSearch,
        }}
        categoryOptions={categoryOptions}
        applicationOptions={applicationOptions}
      />
    </div>
  )
}
