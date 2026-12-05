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
  ChevronDown,
  SlidersHorizontal,
  LayoutList,
  LayoutGrid,
  AlertTriangle,
  Info,
  ArrowUpDown,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { UnifiedPagination } from "@/components/ui/pagination"
import {
  useProducts,
  useProductStats,
  useDeleteProduct,
  useUpdateProduct,
} from "@/hooks/queries/useProducts"
import { useApplications } from "@/hooks/queries/useApplications"
import { useCategories } from "@/hooks/queries/useCategories"
import { useElevatorTypes } from "@/hooks/queries/useElevatorTypes"
import { useDebounce } from "@/hooks/useDebounce"
import { useAdminRole } from "@/hooks/use-admin-role"
import { useConfirmDialog } from "@/hooks/use-confirm-dialog"
import { ProductActionMenu } from "@/modules/admin/products/product-action-menu"
import {
  SearchableFilterSelect,
  type FilterOptionItem,
} from "@/modules/admin/products/searchable-filter-select"
import type { Product, ProductSortOption, ProductStatus } from "@/lib/types/products"
import { cn } from "@/lib/utils"

type ViewMode = "list" | "grid"

const VIEW_STORAGE_KEY = "cedar-admin-products-view-mode"

function getProductImageUrl(product: Product): string | null {
  if (product.thumbnail_url) return product.thumbnail_url
  if (Array.isArray(product.images) && product.images.length > 0) {
    const primary = product.images.find((img) => img.is_primary || img.isPrimary)
    return primary?.url || product.images[0]?.url || null
  }
  return null
}

function getStatusBadge(status: ProductStatus): { label: string; className: string } {
  switch (status) {
    case "active":
      return {
        label: "Active",
        className: "bg-[#ECFDF5] text-[#238A62] border-[#A7F3D0]",
      }
    case "draft":
      return {
        label: "Draft",
        className: "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]",
      }
    case "archived":
    default:
      return {
        label: "Inactive",
        className: "bg-[#F5F4F2] text-[#77736D] border-[#EAE8E2]",
      }
  }
}

function formatReferencePrice(price?: number | null): string {
  if (price === undefined || price === null || Number(price) <= 0) {
    return "Not set"
  }
  return `₹${Number(price).toLocaleString("en-IN")}`
}

export default function ProductsPage() {
  // Search, status, advanced filters, sort & pagination
  const [searchInput, setSearchInput] = useState("")
  const debouncedSearch = useDebounce(searchInput, 400)
  const [statusFilter, setStatusFilter] = useState<"all" | ProductStatus>("all")
  const [applicationId, setApplicationId] = useState<string>("all")
  const [categoryId, setCategoryId] = useState<string>("all")
  const [elevatorTypeId, setElevatorTypeId] = useState<string>("all")
  const [sortBy, setSortBy] = useState<ProductSortOption>("newest")
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(20)

  // UI toggles
  const [isOverviewOpen, setIsOverviewOpen] = useState(false)
  const [isMoreFiltersOpen, setIsMoreFiltersOpen] = useState(false)
  const [viewMode, setViewMode] = useState<ViewMode>("list")

  // Hydration-safe view preference persistence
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

  // Permissions & confirmation dialog
  const { hasRole, isLoading: roleLoading } = useAdminRole()
  const canCreate = !roleLoading && hasRole("manager")
  const canEdit = !roleLoading && hasRole("manager")
  const canDelete = !roleLoading && hasRole("admin")
  const { confirm, ConfirmDialog } = useConfirmDialog()

  // Data queries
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
    elevator_type_id: elevatorTypeId !== "all" ? elevatorTypeId : undefined,
    sort: sortBy,
    page: currentPage,
    limit: itemsPerPage,
  })

  const { data: stats, refetch: refetchStats } = useProductStats()
  const { data: applicationsData } = useApplications()
  const { data: categoriesData } = useCategories()
  const { data: elevatorTypesData } = useElevatorTypes()

  const deleteMutation = useDeleteProduct()
  const updateMutation = useUpdateProduct()

  const products = data?.products || []
  const productStats = stats || {
    total: 0,
    active: 0,
    draft: 0,
    archived: 0,
    out_of_stock: 0,
    low_stock: 0,
  }
  const pagination = {
    page: data?.page || currentPage,
    limit: data?.limit || itemsPerPage,
    total: data?.total || 0,
    totalPages: data?.totalPages || 1,
  }

  const applicationOptions: FilterOptionItem[] = useMemo(
    () =>
      (applicationsData?.applications || []).map((app: any) => ({
        id: app.id,
        label: app.name || app.title || "Untitled",
      })),
    [applicationsData]
  )

  const categoryOptions: FilterOptionItem[] = useMemo(
    () =>
      (categoriesData?.categories || []).map((cat: any) => ({
        id: cat.id,
        label: cat.name || cat.title || "Untitled",
      })),
    [categoriesData]
  )

  const elevatorTypeOptions: FilterOptionItem[] = useMemo(
    () =>
      (elevatorTypesData?.elevatorTypes || []).map((et: any) => ({
        id: et.id,
        label: et.title || et.name || "Untitled",
      })),
    [elevatorTypesData]
  )

  const activeAdvancedCount =
    (applicationId !== "all" ? 1 : 0) +
    (categoryId !== "all" ? 1 : 0) +
    (elevatorTypeId !== "all" ? 1 : 0)

  const hasAnyFilter =
    Boolean(searchInput.trim()) || statusFilter !== "all" || activeAdvancedCount > 0

  const handleClearFilters = () => {
    setSearchInput("")
    setStatusFilter("all")
    setApplicationId("all")
    setCategoryId("all")
    setElevatorTypeId("all")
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

  const statusTabs: Array<{
    value: "all" | ProductStatus
    label: string
    count: number
  }> = [
    { value: "all", label: "All Products", count: productStats.total },
    { value: "active", label: "Active", count: productStats.active },
    { value: "archived", label: "Inactive", count: productStats.archived },
    { value: "draft", label: "Draft", count: productStats.draft },
  ]

  const listingHeading =
    statusFilter === "all"
      ? "All Products"
      : statusFilter === "active"
        ? "Active Products"
        : statusFilter === "archived"
          ? "Inactive Products"
          : "Draft Products"

  return (
    <TooltipProvider delayDuration={200}>
      <div className="w-full max-w-full overflow-x-hidden bg-[#F5F4F2] min-h-screen px-4 py-5 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-4">
          {/* 1. Compact Page Header */}
          <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#171717]">
                Products
              </h1>
              <p className="text-xs sm:text-sm text-[#77736D] mt-0.5">
                Manage your elevator components catalogue.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRefresh}
                disabled={isFetching}
                className="h-9 bg-white border-[#EAE8E2] text-[#171717] hover:bg-[#F9F8F5] text-xs font-medium"
              >
                <RefreshCw
                  className={cn("h-3.5 w-3.5 mr-1.5 text-[#77736D]", isFetching && "animate-spin")}
                />
                Refresh
              </Button>

              {canCreate && (
                <>
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="h-9 bg-white border-[#EAE8E2] text-[#171717] hover:bg-[#F9F8F5] text-xs font-medium"
                  >
                    <Link href="/admin/products/import">
                      <Upload className="mr-1.5 h-3.5 w-3.5 text-[#77736D]" />
                      Bulk Import
                    </Link>
                  </Button>

                  <Button
                    asChild
                    size="sm"
                    className="h-9 bg-[#E85A24] hover:bg-[#D14D1B] text-white text-xs font-medium shadow-xs"
                  >
                    <Link href="/admin/products/create">
                      <Plus className="mr-1.5 h-3.5 w-3.5" />
                      Create Product
                    </Link>
                  </Button>
                </>
              )}
            </div>
          </header>

          {/* 2. Collapsible Catalogue Overview (collapsed by default) */}
          <section className="bg-white border border-[#EAE8E2] rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setIsOverviewOpen((prev) => !prev)}
              aria-expanded={isOverviewOpen}
              className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#FAF9F6] transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-xs font-semibold text-[#171717]">
                  Catalogue Overview
                </span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F5F4F2] text-[#77736D] border border-[#EAE8E2]">
                  {productStats.total.toLocaleString("en-IN")} products
                </span>
              </div>
              <ChevronDown
                className={cn(
                  "w-4 h-4 text-[#77736D] transition-transform duration-150 shrink-0",
                  isOverviewOpen && "rotate-180"
                )}
              />
            </button>

            {isOverviewOpen && (
              <div className="px-4 pb-3.5 pt-2 border-t border-[#F0EDE6] grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#FAF9F6]/60">
                <div className="bg-white border border-[#EAE8E2] rounded-lg px-3 py-2.5">
                  <p className="text-[11px] font-medium text-[#77736D]">Total Products</p>
                  <p className="text-lg font-semibold text-[#171717] mt-0.5 tabular-nums">
                    {productStats.total.toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="bg-white border border-[#EAE8E2] rounded-lg px-3 py-2.5">
                  <p className="text-[11px] font-medium text-[#77736D]">Active Products</p>
                  <p className="text-lg font-semibold text-[#238A62] mt-0.5 tabular-nums">
                    {productStats.active.toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="bg-white border border-[#EAE8E2] rounded-lg px-3 py-2.5">
                  <p className="text-[11px] font-medium text-[#77736D]">Inactive Products</p>
                  <p className="text-lg font-semibold text-[#77736D] mt-0.5 tabular-nums">
                    {productStats.archived.toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="bg-white border border-[#EAE8E2] rounded-lg px-3 py-2.5">
                  <p className="text-[11px] font-medium text-[#77736D]">Draft Products</p>
                  <p className="text-lg font-semibold text-[#1D4ED8] mt-0.5 tabular-nums">
                    {productStats.draft.toLocaleString("en-IN")}
                  </p>
                </div>
              </div>
            )}
          </section>

          {/* 3. Search, Status Tabs, More Filters & Sorting */}
          <section className="bg-white border border-[#EAE8E2] rounded-xl p-3.5 sm:p-4 space-y-3">
            {/* Top row: Search + More Filters + Sort */}
            <div className="flex flex-col md:flex-row md:items-center gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#A09B94] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  value={searchInput}
                  onChange={(e) => {
                    setSearchInput(e.target.value)
                    setCurrentPage(1)
                  }}
                  placeholder="Search by product name, SKU or handle..."
                  aria-label="Search products"
                  className="h-9 pl-9 pr-8 text-xs sm:text-sm bg-[#FAF9F6] border-[#EAE8E2] focus-visible:ring-[#E85A24]/25 focus-visible:border-[#E85A24]"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput("")
                      setCurrentPage(1)
                    }}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#A09B94] hover:text-[#171717]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsMoreFiltersOpen((prev) => !prev)}
                  aria-expanded={isMoreFiltersOpen}
                  className={cn(
                    "h-9 px-3 text-xs font-medium bg-white border-[#EAE8E2] hover:bg-[#F9F8F5]",
                    (isMoreFiltersOpen || activeAdvancedCount > 0) &&
                      "border-[#E85A24]/60 text-[#D14D1B] bg-[#FFF0E8]/40"
                  )}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 mr-1.5" />
                  More Filters
                  {activeAdvancedCount > 0 && (
                    <span className="ml-1.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#E85A24] text-white text-[10px] font-semibold">
                      {activeAdvancedCount}
                    </span>
                  )}
                </Button>

                <Select
                  value={sortBy}
                  onValueChange={(val) => {
                    setSortBy(val as ProductSortOption)
                    setCurrentPage(1)
                  }}
                >
                  <SelectTrigger
                    aria-label="Sort products"
                    className="h-9 w-[195px] bg-white border-[#EAE8E2] text-xs text-[#171717]"
                  >
                    <ArrowUpDown className="w-3.5 h-3.5 mr-1.5 text-[#77736D] shrink-0" />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white border-[#EAE8E2]">
                    <SelectItem value="newest">Recently Added</SelectItem>
                    <SelectItem value="name_asc">Product Name: A–Z</SelectItem>
                    <SelectItem value="name_desc">Product Name: Z–A</SelectItem>
                    <SelectItem value="updated_desc">Recently Updated</SelectItem>
                    <SelectItem value="price_asc">Reference Price: Low to High</SelectItem>
                    <SelectItem value="price_desc">Reference Price: High to Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Expandable More Filters (Application, Category, Elevator Type) */}
            {isMoreFiltersOpen && (
              <div className="pt-3 border-t border-[#F0EDE6] space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <SearchableFilterSelect
                    label="Application"
                    placeholder="All Applications"
                    value={applicationId}
                    options={applicationOptions}
                    onChange={(val) => {
                      setApplicationId(val)
                      setCurrentPage(1)
                    }}
                  />

                  <SearchableFilterSelect
                    label="Category"
                    placeholder="All Categories"
                    value={categoryId}
                    options={categoryOptions}
                    onChange={(val) => {
                      setCategoryId(val)
                      setCurrentPage(1)
                    }}
                  />

                  <SearchableFilterSelect
                    label="Elevator Type"
                    placeholder="All Elevator Types"
                    value={elevatorTypeId}
                    options={elevatorTypeOptions}
                    onChange={(val) => {
                      setElevatorTypeId(val)
                      setCurrentPage(1)
                    }}
                  />
                </div>

                {hasAnyFilter && (
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleClearFilters}
                      className="h-7 px-2.5 text-xs text-[#77736D] hover:text-[#171717]"
                    >
                      <X className="w-3.5 h-3.5 mr-1" />
                      Clear Filters
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* Status Tabs */}
            <div
              role="tablist"
              aria-label="Filter products by status"
              className="flex items-center gap-1.5 overflow-x-auto pt-1 border-t border-[#F0EDE6]"
            >
              {statusTabs.map((tab) => {
                const isActive = statusFilter === tab.value
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setStatusFilter(tab.value)
                      setCurrentPage(1)
                    }}
                    className={cn(
                      "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors border",
                      isActive
                        ? "bg-[#FFF0E8] text-[#D14D1B] border-[#E85A24]/40"
                        : "bg-transparent text-[#77736D] border-transparent hover:bg-[#F5F4F2] hover:text-[#171717]"
                    )}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={cn(
                        "text-[11px] tabular-nums px-1.5 py-0.2 rounded-full",
                        isActive
                          ? "bg-white/80 text-[#D14D1B]"
                          : "bg-[#F5F4F2] text-[#77736D]"
                      )}
                    >
                      {tab.count.toLocaleString("en-IN")}
                    </span>
                  </button>
                )
              })}

              {hasAnyFilter && !isMoreFiltersOpen && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="ml-auto inline-flex items-center gap-1 px-2.5 py-1 text-xs text-[#77736D] hover:text-[#171717] whitespace-nowrap"
                >
                  <X className="w-3 h-3" />
                  Clear Filters
                </button>
              )}
            </div>
          </section>

          {/* 4. Product Listing Section + View Switcher */}
          <section className="bg-white border border-[#EAE8E2] rounded-xl overflow-hidden">
            {/* Listing Header */}
            <div className="px-4 py-3 border-b border-[#F0EDE6] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="text-sm font-semibold text-[#171717] truncate">
                  {listingHeading}
                </h2>
                <span className="text-xs text-[#77736D] tabular-nums">
                  ({pagination.total.toLocaleString("en-IN")})
                </span>
              </div>

              {/* View Switcher */}
              <div
                role="group"
                aria-label="Product layout view"
                className="inline-flex items-center p-0.5 rounded-lg bg-[#F5F4F2] border border-[#EAE8E2]"
              >
                <button
                  type="button"
                  onClick={() => handleViewChange("list")}
                  aria-pressed={viewMode === "list"}
                  aria-label="Horizontal List View"
                  className={cn(
                    "h-7 px-2.5 rounded-md inline-flex items-center gap-1.5 text-xs font-medium transition-colors",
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
                    "h-7 px-2.5 rounded-md inline-flex items-center gap-1.5 text-xs font-medium transition-colors",
                    viewMode === "grid"
                      ? "bg-white text-[#E85A24] shadow-2xs"
                      : "text-[#77736D] hover:text-[#171717]"
                  )}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Grid</span>
                </button>
              </div>
            </div>

            {/* Listing Body */}
            {isError ? (
              <div className="px-6 py-12 text-center space-y-3">
                <AlertTriangle className="w-8 h-8 text-[#C84B42] mx-auto" />
                <div className="space-y-1">
                  <h3 className="text-sm font-medium text-[#171717]">
                    Unable to load products
                  </h3>
                  <p className="text-xs text-[#77736D] max-w-md mx-auto">
                    {error instanceof Error
                      ? error.message
                      : "A database error occurred while loading the product catalogue."}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => refetch()}
                  className="h-8 text-xs bg-white border-[#EAE8E2]"
                >
                  <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                  Retry
                </Button>
              </div>
            ) : isLoading ? (
              viewMode === "list" ? (
                <div className="divide-y divide-[#F0EDE6]">
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="px-4 py-3 flex items-center gap-3.5 animate-pulse"
                    >
                      <div className="w-12 h-12 rounded-lg bg-[#F5F4F2] shrink-0" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3.5 w-48 rounded bg-[#EAE8E2]" />
                        <div className="h-3 w-28 rounded bg-[#F5F4F2]" />
                      </div>
                      <div className="hidden sm:block h-3.5 w-24 rounded bg-[#F5F4F2]" />
                      <div className="h-6 w-16 rounded-full bg-[#F5F4F2]" />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {Array.from({ length: 8 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="border border-[#EAE8E2] rounded-xl overflow-hidden animate-pulse"
                    >
                      <div className="aspect-[4/3] bg-[#F5F4F2]" />
                      <div className="p-3.5 space-y-2.5">
                        <div className="h-3.5 w-3/4 rounded bg-[#EAE8E2]" />
                        <div className="h-3 w-1/2 rounded bg-[#F5F4F2]" />
                        <div className="h-4 w-1/3 rounded bg-[#F5F4F2]" />
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : products.length === 0 ? (
              <div className="px-6 py-14 text-center space-y-3">
                <Package className="mx-auto h-10 w-10 text-[#DCD8CE]" />
                {hasAnyFilter ? (
                  <>
                    <div className="space-y-1">
                      <h3 className="text-sm font-medium text-[#171717]">
                        No products match your search or selected filters.
                      </h3>
                      <p className="text-xs text-[#77736D]">
                        Try clearing or adjusting your active search and filter criteria.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleClearFilters}
                      className="h-8 text-xs bg-white border-[#EAE8E2]"
                    >
                      Clear Filters
                    </Button>
                  </>
                ) : (
                  <>
                    <div className="space-y-1">
                      <h3 className="text-sm font-medium text-[#171717]">
                        No products in catalogue
                      </h3>
                      <p className="text-xs text-[#77736D]">
                        Get started by adding your first elevator component.
                      </p>
                    </div>
                    {canCreate && (
                      <Button
                        asChild
                        size="sm"
                        className="h-8 text-xs bg-[#E85A24] hover:bg-[#D14D1B] text-white"
                      >
                        <Link href="/admin/products/create">
                          <Plus className="mr-1.5 h-3.5 w-3.5" />
                          Create Product
                        </Link>
                      </Button>
                    )}
                  </>
                )}
              </div>
            ) : viewMode === "list" ? (
              /* Horizontal List View */
              <div className="divide-y divide-[#F0EDE6]">
                {products.map((product: Product) => {
                  const imageUrl = getProductImageUrl(product)
                  const badge = getStatusBadge(product.status)
                  const stockQty = Number(product.stock_quantity ?? 0)

                  return (
                    <div
                      key={product.id}
                      className="px-4 py-3 flex items-center gap-3 sm:gap-4 hover:bg-[#FAF9F6] transition-colors"
                    >
                      {/* Thumbnail */}
                      <Link
                        href={`/admin/products/${product.id}`}
                        className="w-12 h-12 sm:w-13 sm:h-13 rounded-lg border border-[#EAE8E2] bg-[#F9F8F5] overflow-hidden shrink-0 flex items-center justify-center"
                      >
                        {imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={imageUrl}
                            alt={product.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Package className="w-5 h-5 text-[#A09B94]" />
                        )}
                      </Link>

                      {/* Main Info: Name, SKU, Status */}
                      <div className="flex-1 min-w-0 grid grid-cols-1 md:grid-cols-12 gap-1.5 md:gap-4 items-center">
                        <div className="md:col-span-6 min-w-0">
                          <div className="flex items-center gap-2 min-w-0">
                            <Link
                              href={`/admin/products/${product.id}`}
                              className="text-sm font-medium text-[#171717] hover:text-[#E85A24] transition-colors truncate"
                              title={product.name}
                            >
                              {product.name}
                            </Link>
                            <span
                              className={cn(
                                "inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-medium border shrink-0",
                                badge.className
                              )}
                            >
                              {badge.label}
                            </span>
                          </div>
                          <p className="text-[11.5px] font-mono text-[#77736D] truncate mt-0.5">
                            {product.sku || "NO SKU"}
                          </p>
                        </div>

                        {/* Secondary Info: Stock & Internal Reference Price */}
                        <div className="md:col-span-3 flex items-center gap-1.5 text-xs text-[#77736D]">
                          <span
                            className={cn(
                              "w-1.5 h-1.5 rounded-full shrink-0",
                              stockQty === 0
                                ? "bg-[#C84B42]"
                                : stockQty < 10
                                  ? "bg-[#C48A32]"
                                  : "bg-[#238A62]"
                            )}
                          />
                          <span className="tabular-nums">{stockQty} in stock</span>
                        </div>

                        <div className="md:col-span-3 md:text-right">
                          <div className="inline-flex md:flex md:flex-col md:items-end items-center gap-1.5 md:gap-0">
                            <span className="inline-flex items-center gap-1 text-[10.5px] text-[#A09B94]">
                              <span>Reference Price</span>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Info className="w-3 h-3 text-[#A09B94] cursor-help" />
                                </TooltipTrigger>
                                <TooltipContent className="max-w-[220px] text-xs">
                                  Internal default price used when adding this product to a quotation. Not displayed on the public storefront.
                                </TooltipContent>
                              </Tooltip>
                            </span>
                            <span className="text-xs sm:text-sm font-semibold text-[#171717] tabular-nums">
                              {formatReferencePrice(product.price)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Three-Dot Action Menu */}
                      <div className="shrink-0">
                        <ProductActionMenu
                          product={product}
                          canEdit={canEdit}
                          canDelete={canDelete}
                          isMutating={updateMutation.isPending || deleteMutation.isPending}
                          onToggleStatus={handleToggleStatus}
                          onDelete={handleDelete}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              /* Grid View */
              <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {products.map((product: Product) => {
                  const imageUrl = getProductImageUrl(product)
                  const badge = getStatusBadge(product.status)
                  const stockQty = Number(product.stock_quantity ?? 0)

                  return (
                    <article
                      key={product.id}
                      className="flex flex-col border border-[#EAE8E2] rounded-xl overflow-hidden bg-white hover:border-[#DCD8CE] transition-colors"
                    >
                      <Link
                        href={`/admin/products/${product.id}`}
                        className="relative aspect-[4/3] bg-[#F9F8F5] border-b border-[#F0EDE6] flex items-center justify-center overflow-hidden"
                      >
                        {imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={imageUrl}
                            alt={product.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Package className="w-9 h-9 text-[#DCD8CE]" />
                        )}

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
                          <div className="min-w-0">
                            <Link
                              href={`/admin/products/${product.id}`}
                              className="text-sm font-medium text-[#171717] hover:text-[#E85A24] transition-colors line-clamp-2 leading-snug"
                              title={product.name}
                            >
                              {product.name}
                            </Link>
                            <p className="text-[11px] font-mono text-[#77736D] truncate mt-1">
                              {product.sku || "NO SKU"}
                            </p>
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
                            <span className="block text-[10.5px] text-[#A09B94]">
                              Reference Price
                            </span>
                            <span className="text-sm font-semibold text-[#171717] tabular-nums">
                              {formatReferencePrice(product.price)}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5 text-[11.5px] text-[#77736D]">
                            <span
                              className={cn(
                                "w-1.5 h-1.5 rounded-full",
                                stockQty === 0
                                  ? "bg-[#C84B42]"
                                  : stockQty < 10
                                    ? "bg-[#C48A32]"
                                    : "bg-[#238A62]"
                              )}
                            />
                            <span className="tabular-nums">{stockQty} in stock</span>
                          </div>
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </section>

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
            />
          )}
        </div>

        <ConfirmDialog />
      </div>
    </TooltipProvider>
  )
}
