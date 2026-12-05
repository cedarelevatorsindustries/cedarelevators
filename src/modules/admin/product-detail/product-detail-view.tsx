"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  Archive,
  ArrowLeft,
  Check,
  ChevronDown,
  Edit,
  Expand,
  ExternalLink,
  Eye,
  EyeOff,
  FolderTree,
  Image as ImageIcon,
  IndianRupee,
  MoreHorizontal,
  Package,
  Plus,
  RotateCcw,
  Trash2,
  Warehouse,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useAdminRole } from "@/hooks/use-admin-role"
import { useConfirmDialog } from "@/hooks/use-confirm-dialog"
import {
  deleteProduct,
  updateProductPriceVisibility,
  updateProductStatus,
} from "@/lib/actions/products"
import { toggleVariantStatus } from "@/lib/actions/variants"
import { isStorefrontPriceVisible } from "@/lib/utils/price-visibility"
import { calculateStockStatus } from "@/lib/utils/stock-status"
import { VariantDrawer } from "./variant-drawer"
import { ClassificationDrawer, type ClassificationUpdateResult } from "./classification-drawer"
import { InventoryDrawer } from "./inventory-drawer"
import { cn } from "@/lib/utils"

interface NormalizedImage {
  url: string
  alt: string
  isPrimary: boolean
}

interface ProductDetailViewProps {
  product: any
  variants?: any[]
  globalShowPrices?: boolean
  hiddenPriceMessage?: string
}

function normalizeProductImages(product: any): NormalizedImage[] {
  let rawImages: unknown = product?.images
  if (typeof rawImages === "string") {
    const rawStr = rawImages
    try {
      rawImages = JSON.parse(rawStr)
    } catch {
      rawImages = rawStr.trim() ? [rawStr.trim()] : []
    }
  }

  const list: NormalizedImage[] = []
  if (Array.isArray(rawImages)) {
    rawImages.forEach((item: any, idx: number) => {
      if (typeof item === "string" && item.trim()) {
        list.push({
          url: item.trim(),
          alt: `${product?.name || "Product"} image ${idx + 1}`,
          isPrimary: idx === 0,
        })
      } else if (item && typeof item === "object" && typeof (item.url || item.src) === "string") {
        const url = (item.url || item.src).trim()
        if (url) {
          list.push({
            url,
            alt: item.alt || `${product?.name || "Product"} image ${idx + 1}`,
            isPrimary: Boolean(item.is_primary || item.isPrimary),
          })
        }
      }
    })
  }

  const fallbackThumb =
    (typeof product?.thumbnail_url === "string" && product.thumbnail_url.trim()) ||
    (typeof product?.thumbnail === "string" && product.thumbnail.trim()) ||
    ""

  if (fallbackThumb && !list.some((img) => img.url === fallbackThumb)) {
    list.unshift({
      url: fallbackThumb,
      alt: product?.name || "Product",
      isPrimary: true,
    })
  }

  if (list.length > 0 && !list.some((img) => img.isPrimary)) {
    list[0].isPrimary = true
  }

  return list
}

function formatINRValue(amount?: number | null): string {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) {
    return "Not set"
  }
  return `₹${Number(amount).toLocaleString("en-IN")}`
}

function formatDate(value?: string | null): string {
  if (!value) return "—"
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return "—"
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

function getStatusPill(status?: string): { label: string; className: string } {
  switch (status) {
    case "active":
      return {
        label: "Active",
        className: "bg-emerald-50 text-emerald-700 border-emerald-200",
      }
    case "archived":
      return {
        label: "Archived",
        className: "bg-gray-100 text-gray-600 border-gray-200",
      }
    case "draft":
    default:
      return {
        label: "Draft",
        className: "bg-amber-50 text-amber-700 border-amber-200",
      }
  }
}

export function ProductDetailView({
  product,
  variants = [],
  globalShowPrices = true,
  hiddenPriceMessage = "Price on request. Contact us for a quotation.",
}: ProductDetailViewProps) {
  const router = useRouter()
  const { hasRole, isLoading: roleLoading } = useAdminRole()
  const canEdit = !roleLoading && hasRole("manager")
  const canDelete = !roleLoading && hasRole("admin")
  const { confirm, ConfirmDialog } = useConfirmDialog()

  const [productStatus, setProductStatus] = useState<string>(product.status || "draft")
  const [isMutatingStatus, setIsMutatingStatus] = useState(false)

  const [showStorefrontPrice, setShowStorefrontPrice] = useState<boolean>(
    Boolean(product.show_storefront_price)
  )
  const [isSavingVisibility, setIsSavingVisibility] = useState(false)

  const [variantsList, setVariantsList] = useState<any[]>(variants)
  const [variantDrawerOpen, setVariantDrawerOpen] = useState(false)
  const [variantDrawerMode, setVariantDrawerMode] = useState<"create" | "edit">("create")
  const [editingVariant, setEditingVariant] = useState<any | null>(null)

  useEffect(() => {
    setVariantsList(variants)
    setVariantStatuses(
      variants.reduce<Record<string, boolean>>((acc, v) => {
        acc[v.id] = v.status === "active"
        return acc
      }, {})
    )
  }, [variants])

  const [variantStatuses, setVariantStatuses] = useState<Record<string, boolean>>(() =>
    variants.reduce<Record<string, boolean>>((acc, v) => {
      acc[v.id] = v.status === "active"
      return acc
    }, {})
  )
  const [updatingVariantId, setUpdatingVariantId] = useState<string | null>(null)

  const openCreateVariantDrawer = () => {
    setVariantDrawerMode("create")
    setEditingVariant(null)
    setVariantDrawerOpen(true)
  }

  const openEditVariantDrawer = (variant: any) => {
    setVariantDrawerMode("edit")
    setEditingVariant(variant)
    setVariantDrawerOpen(true)
  }

  const handleVariantDrawerSuccess = (
    savedVariant: any,
    action: "create" | "edit" | "delete"
  ) => {
    if (action === "create" && savedVariant) {
      setVariantsList((prev) => [...prev, savedVariant])
      setVariantStatuses((prev) => ({
        ...prev,
        [savedVariant.id]: savedVariant.status === "active",
      }))
    } else if (action === "edit" && savedVariant) {
      setVariantsList((prev) =>
        prev.map((v) => (v.id === savedVariant.id ? { ...v, ...savedVariant } : v))
      )
      setVariantStatuses((prev) => ({
        ...prev,
        [savedVariant.id]: savedVariant.status === "active",
      }))
    } else if (action === "delete" && savedVariant?.id) {
      setVariantsList((prev) => prev.filter((v) => v.id !== savedVariant.id))
    }
    router.refresh()
  }

  const images = useMemo(() => normalizeProductImages(product), [product])
  const [selectedImageIdx, setSelectedImageIdx] = useState<number>(0)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({})

  const activeImage = images[selectedImageIdx] || images[0] || null
  const statusPill = getStatusPill(productStatus)

  const tags: string[] = Array.isArray(product.tags) ? product.tags.filter(Boolean) : []
  const specifications: Array<{ key: string; value: string }> = Array.isArray(product.specifications)
    ? product.specifications
    : []
  const techSpecsEntries =
    product.technical_specs && typeof product.technical_specs === "object"
      ? Object.entries(product.technical_specs)
      : []

  const [isInventoryTracked, setIsInventoryTracked] = useState<boolean>(
    product.track_inventory !== false
  )
  const [totalStock, setTotalStock] = useState<number>(Number(product.stock_quantity ?? 0))
  const [lowStockThreshold, setLowStockThreshold] = useState<number>(
    Number(product.low_stock_threshold ?? 5)
  )
  const [allowBackorders, setAllowBackorders] = useState<boolean>(
    Boolean(product.allow_backorders)
  )
  const [inventoryDrawerOpen, setInventoryDrawerOpen] = useState(false)
  const [classificationDrawerOpen, setClassificationDrawerOpen] = useState(false)

  const [productTags, setProductTags] = useState<string[]>(tags)
  const [applications, setApplications] = useState<any[]>(product.applications || [])
  const [categories, setCategories] = useState<any[]>(product.categories || [])
  const [subcategories, setSubcategories] = useState<any[]>(product.subcategories || [])
  const [elevatorTypes, setElevatorTypes] = useState<any[]>(product.elevator_types || [])
  const [collections, setCollections] = useState<any[]>(product.collections || [])

  useEffect(() => {
    setProductTags(Array.isArray(product.tags) ? product.tags.filter(Boolean) : [])
    setApplications(product.applications || [])
    setCategories(product.categories || [])
    setSubcategories(product.subcategories || [])
    setElevatorTypes(product.elevator_types || [])
    setCollections(product.collections || [])
  }, [product])

  const stockInfo = calculateStockStatus({
    trackInventory: isInventoryTracked,
    quantity: totalStock,
    lowStockThreshold,
  })

  const handleChangeProductStatus = async (nextStatus: "active" | "draft" | "archived") => {
    if (!canEdit || isMutatingStatus || nextStatus === productStatus) return
    setIsMutatingStatus(true)
    const result = await updateProductStatus(product.id, nextStatus)
    setIsMutatingStatus(false)

    if (!result.success) {
      toast.error(result.error || "Failed to update product status")
      return
    }

    setProductStatus(nextStatus)
    toast.success(`Product marked ${nextStatus}`)
    router.refresh()
  }

  const handleClassificationsSuccess = (updated: ClassificationUpdateResult) => {
    setCategories(updated.categories)
    setSubcategories(updated.subcategories)
    setApplications(updated.applications)
    setElevatorTypes(updated.elevator_types)
    setCollections(updated.collections)
    setProductTags(updated.tags)
    router.refresh()
  }

  const handleInventoryDrawerSuccess = (updated: {
    track_inventory: boolean
    stock_quantity: number
    low_stock_threshold: number
    allow_backorders: boolean
  }) => {
    setIsInventoryTracked(updated.track_inventory)
    setTotalStock(updated.stock_quantity)
    setLowStockThreshold(updated.low_stock_threshold)
    setAllowBackorders(updated.allow_backorders)
    router.refresh()
  }

  const effectiveStorefrontVisible = isStorefrontPriceVisible(
    globalShowPrices,
    showStorefrontPrice
  )

  const handleToggleStorefrontPrice = async (next: boolean) => {
    if (!canEdit || isSavingVisibility) return
    const previous = showStorefrontPrice
    setShowStorefrontPrice(next)
    setIsSavingVisibility(true)

    const result = await updateProductPriceVisibility(product.id, next)
    setIsSavingVisibility(false)

    if (!result.success) {
      setShowStorefrontPrice(previous)
      toast.error(result.error || "Failed to update storefront price visibility")
      return
    }

    toast.success(
      next
        ? "Storefront price visibility enabled for this product"
        : "Storefront price hidden for this product"
    )
    router.refresh()
  }

  const handleToggleProductArchive = async () => {
    if (!canEdit || isMutatingStatus) return
    const nextStatus = productStatus === "archived" ? "active" : "archived"
    setIsMutatingStatus(true)
    const result = await updateProductStatus(product.id, nextStatus)
    setIsMutatingStatus(false)

    if (!result.success) {
      toast.error(result.error || "Failed to update product status")
      return
    }

    setProductStatus(nextStatus)
    toast.success(nextStatus === "archived" ? "Product archived" : "Product restored to active")
    router.refresh()
  }

  const handleDeleteProduct = async () => {
    if (!canDelete) return
    const confirmed = await confirm({
      title: "Delete Product",
      description: `Are you sure you want to delete "${product.name}"? This action cannot be undone.`,
      confirmText: "Delete",
      cancelText: "Cancel",
    })
    if (!confirmed) return

    const result = await deleteProduct(product.id)
    if (!result.success) {
      toast.error(result.error || "Failed to delete product")
      return
    }
    toast.success("Product deleted")
    router.push("/admin/products")
  }

  const handleVariantStatusToggle = async (variantId: string) => {
    if (!canEdit || updatingVariantId === variantId) return
    const prev = Boolean(variantStatuses[variantId])
    const next = !prev
    setVariantStatuses((s) => ({ ...s, [variantId]: next }))
    setUpdatingVariantId(variantId)

    const result = await toggleVariantStatus(
      variantId,
      product.id,
      next ? "active" : "inactive"
    )
    setUpdatingVariantId(null)

    if (!result.success) {
      setVariantStatuses((s) => ({ ...s, [variantId]: prev }))
      toast.error(result.error || "Failed to update variant status")
      return
    }

    setVariantsList((list) =>
      list.map((v) =>
        v.id === variantId ? { ...v, status: next ? "active" : "inactive" } : v
      )
    )
    toast.success(`Variant marked ${next ? "active" : "inactive"}`)
    router.refresh()
  }

  return (
    <div className="space-y-5" data-testid="admin-product-detail">
      {/* 1. Compact Product Header */}
      <header className="bg-white rounded-xl border border-[#EAE8E2] p-4 sm:p-5 space-y-4">
        {/* Breadcrumb inside header card */}
        <div className="flex items-center gap-2 text-xs text-[#6B6760]">
          <Link
            href="/admin/products"
            className="inline-flex items-center gap-1.5 hover:text-[#171717] font-medium transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Products</span>
          </Link>
          <span className="text-[#A09B94]">/</span>
          <span className="text-[#171717] font-medium truncate max-w-[320px]">{product.name}</span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] flex items-center justify-center overflow-hidden shrink-0">
              {activeImage && !failedUrls[activeImage.url] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={activeImage.url}
                  alt={activeImage.alt}
                  onError={() =>
                    setFailedUrls((prev) => ({ ...prev, [activeImage.url]: true }))
                  }
                  className="w-full h-full object-cover"
                />
              ) : (
                <Package className="w-6 h-6 text-[#A09B94]" />
              )}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-semibold text-[#171717] truncate">
                  {product.name}
                </h1>
                <span
                  className={cn(
                    "inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border",
                    statusPill.className
                  )}
                >
                  {isMutatingStatus ? "Updating..." : statusPill.label}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-[#77736D]">
                {product.sku && (
                  <span>
                    SKU: <span className="font-mono text-[#171717]">{product.sku}</span>
                  </span>
                )}
                <span className="font-mono text-[#A09B94]">#{product.id.slice(-8)}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              className="h-9 border-[#EAE8E2] bg-white text-[#171717] hover:bg-[#FAF9F6] text-xs font-medium"
              asChild
            >
              <Link
                href={`/products/${product.slug}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink className="w-3.5 h-3.5 mr-1.5 text-[#77736D]" />
                View Storefront
              </Link>
            </Button>

            {canEdit && (
              <Button
                size="sm"
                className="h-9 bg-[#E85A24] hover:bg-[#D14D1B] text-white text-xs font-medium"
                asChild
              >
                <Link href={`/admin/products/${product.id}/edit`}>
                  <Edit className="w-3.5 h-3.5 mr-1.5" />
                  Edit Product
                </Link>
              </Button>
            )}

            {(canEdit || canDelete) && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="More product actions"
                    className="h-9 w-9 border-[#EAE8E2] bg-white hover:bg-[#FAF9F6]"
                  >
                    <MoreHorizontal className="w-4 h-4 text-[#171717]" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="w-64 rounded-xl border border-[#EAE8E2] bg-white p-1.5 shadow-lg"
                >
                  {canEdit && (
                    <>
                      <div className="px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-[#77736D]">
                        Product Status
                      </div>
                      {(
                        [
                          {
                            value: "active",
                            label: "Active",
                            desc: "Published and eligible for storefront",
                          },
                          {
                            value: "draft",
                            label: "Draft",
                            desc: "Not published to storefront",
                          },
                          {
                            value: "archived",
                            label: "Archived",
                            desc: "Retained in admin, hidden from catalog",
                          },
                        ] as const
                      ).map((opt) => {
                        const isCurrent = productStatus === opt.value
                        return (
                          <DropdownMenuItem
                            key={opt.value}
                            disabled={isMutatingStatus}
                            onClick={() => handleChangeProductStatus(opt.value)}
                            className="flex items-start justify-between gap-2 rounded-lg px-2.5 py-2 cursor-pointer focus:bg-[#FAF9F6]"
                          >
                            <div>
                              <p className="text-xs font-medium text-[#171717]">{opt.label}</p>
                              <p className="text-[11px] text-[#77736D] leading-snug">{opt.desc}</p>
                            </div>
                            {isCurrent && (
                              <Check className="w-3.5 h-3.5 text-[#E85A24] mt-0.5 shrink-0" />
                            )}
                          </DropdownMenuItem>
                        )
                      })}
                    </>
                  )}
                  {canEdit && canDelete && <DropdownMenuSeparator className="my-1.5 bg-[#F0EDE6]" />}
                  {canDelete && (
                    <DropdownMenuItem
                      onClick={handleDeleteProduct}
                      className="rounded-lg px-2.5 py-2 text-xs font-medium text-red-600 focus:text-red-600 focus:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5 mr-2" />
                      Delete Product
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      </header>

      {/* 2. Balanced 65:35 Two-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN (~65%) */}
        <div className="lg:col-span-8 space-y-5">
          {/* 1) Product Information */}
          <Card className="border-[#EAE8E2] shadow-none py-0">
            <CardHeader className="px-5 py-3.5 border-b border-[#F0EDE6]">
              <CardTitle className="text-sm font-semibold text-[#171717]">
                Product Information
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5">
                <div>
                  <span className="block text-[11px] font-medium uppercase tracking-wider text-[#77736D]">
                    Product Name
                  </span>
                  <p className="text-sm font-medium text-[#171717] mt-0.5">{product.name}</p>
                </div>

                <div>
                  <span className="block text-[11px] font-medium uppercase tracking-wider text-[#77736D]">
                    Handle
                  </span>
                  <p className="text-sm font-mono text-[#171717] mt-0.5 break-all">
                    {product.slug || "—"}
                  </p>
                </div>

                <div>
                  <span className="block text-[11px] font-medium uppercase tracking-wider text-[#77736D]">
                    SKU
                  </span>
                  <p className="text-sm font-mono text-[#171717] mt-0.5">
                    {product.sku || "Not assigned"}
                  </p>
                </div>

                <div>
                  <span className="block text-[11px] font-medium uppercase tracking-wider text-[#77736D]">
                    Status
                  </span>
                  <p className="text-sm font-medium text-[#171717] mt-0.5 capitalize">
                    {productStatus}
                  </p>
                </div>

                <div>
                  <span className="block text-[11px] font-medium uppercase tracking-wider text-[#77736D]">
                    Created
                  </span>
                  <p className="text-sm text-[#171717] mt-0.5 tabular-nums">
                    {formatDate(product.created_at)}
                  </p>
                </div>

                <div>
                  <span className="block text-[11px] font-medium uppercase tracking-wider text-[#77736D]">
                    Last Updated
                  </span>
                  <p className="text-sm text-[#171717] mt-0.5 tabular-nums">
                    {formatDate(product.updated_at)}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-[#F0EDE6]">
                <span className="block text-[11px] font-medium uppercase tracking-wider text-[#77736D]">
                  Short Description
                </span>
                {product.short_description ? (
                  <p className="text-sm text-[#171717] mt-1 leading-relaxed">
                    {product.short_description}
                  </p>
                ) : (
                  <p className="text-xs text-[#A09B94] italic mt-1">
                    No short description provided.
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-[#F0EDE6]">
                <span className="block text-[11px] font-medium uppercase tracking-wider text-[#77736D]">
                  Tags
                </span>
                {productTags.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {productTags.map((tag, idx) => (
                      <span
                        key={`${tag}-${idx}`}
                        className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium bg-[#FAF9F6] text-[#171717] border border-[#EAE8E2]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#A09B94] italic mt-1">No tags assigned.</p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* 2) Internal Reference Pricing */}
          <Card className="border-[#EAE8E2] shadow-none py-0">
            <CardHeader className="px-5 py-3.5 border-b border-[#F0EDE6] flex flex-row items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <IndianRupee className="w-4 h-4 text-[#E85A24]" />
                <CardTitle className="text-sm font-semibold text-[#171717]">
                  Internal Reference Pricing
                </CardTitle>
              </div>
              <span className="text-[11px] font-medium text-[#77736D] bg-[#FAF9F6] border border-[#EAE8E2] px-2 py-0.5 rounded">
                Admin Quotation Reference
              </span>
            </CardHeader>
            <CardContent className="p-5 space-y-3.5">
              <p className="text-xs text-[#77736D] leading-relaxed">
                Stored for internal administrative use to prefill quotation line items. Public
                display is controlled separately under Storefront Price Visibility.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                <div className="rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] px-3.5 py-2.5">
                  <span className="block text-[11px] font-medium text-[#77736D]">
                    Reference Price
                  </span>
                  <span className="block text-base font-semibold text-[#171717] mt-0.5 tabular-nums">
                    {formatINRValue(product.price)}
                  </span>
                </div>

                {product.compare_at_price !== null &&
                  product.compare_at_price !== undefined && (
                    <div className="rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] px-3.5 py-2.5">
                      <span className="block text-[11px] font-medium text-[#77736D]">
                        Compare Price
                      </span>
                      <span className="block text-base font-medium text-[#77736D] line-through mt-0.5 tabular-nums">
                        {formatINRValue(product.compare_at_price)}
                      </span>
                    </div>
                  )}

                {product.cost_per_item !== null && product.cost_per_item !== undefined && (
                  <div className="rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] px-3.5 py-2.5">
                    <span className="block text-[11px] font-medium text-[#77736D]">
                      Cost per Item
                    </span>
                    <span className="block text-base font-medium text-[#171717] mt-0.5 tabular-nums">
                      {formatINRValue(product.cost_per_item)}
                    </span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* 3) Product Variants */}
          <Card className="border-[#EAE8E2] shadow-none py-0 overflow-hidden">
            <CardHeader className="px-5 py-3.5 border-b border-[#F0EDE6] flex flex-row items-center justify-between gap-3">
              <CardTitle className="text-sm font-semibold text-[#171717]">
                Product Variants ({variantsList.length})
              </CardTitle>
              {canEdit && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={openCreateVariantDrawer}
                  className="h-8 border-[#EAE8E2] bg-white hover:bg-[#FAF9F6] text-xs font-medium"
                >
                  <Plus className="w-3.5 h-3.5 mr-1.5 text-[#E85A24]" />
                  Add Variant
                </Button>
              )}
            </CardHeader>

            {variantsList.length === 0 ? (
              <CardContent className="p-5">
                <div className="rounded-lg border border-dashed border-[#EAE8E2] bg-[#FAF9F6]/60 px-4 py-5 text-center space-y-1.5">
                  <p className="text-xs font-medium text-[#171717]">
                    Single-configuration product
                  </p>
                  <p className="text-xs text-[#77736D]">
                    No separate variants defined. Pricing and stock are managed at the product
                    level.
                  </p>
                </div>
              </CardContent>
            ) : (
              <>
                {/* Desktop Compact Table */}
                <div className="hidden md:block overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-[#FAF9F6] hover:bg-[#FAF9F6] border-[#F0EDE6]">
                        <TableHead className="w-[68px] pl-5 text-[11px] font-medium uppercase tracking-wider text-[#77736D]">
                          Image
                        </TableHead>
                        <TableHead className="text-[11px] font-medium uppercase tracking-wider text-[#77736D]">
                          Variant
                        </TableHead>
                        <TableHead className="text-[11px] font-medium uppercase tracking-wider text-[#77736D]">
                          SKU
                        </TableHead>
                        <TableHead className="text-[11px] font-medium uppercase tracking-wider text-[#77736D] text-right">
                          Ref. Price
                        </TableHead>
                        <TableHead className="text-[11px] font-medium uppercase tracking-wider text-[#77736D] text-right">
                          Stock
                        </TableHead>
                        <TableHead className="text-[11px] font-medium uppercase tracking-wider text-[#77736D]">
                          Status
                        </TableHead>
                        <TableHead className="pr-5 text-[11px] font-medium uppercase tracking-wider text-[#77736D] text-right">
                          Action
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {variantsList.map((variant) => {
                        const qty =
                          variant.inventory_items?.[0]?.quantity ??
                          variant.inventory_quantity ??
                          0
                        const isActive = Boolean(variantStatuses[variant.id])

                        return (
                          <TableRow key={variant.id} className="border-[#F0EDE6]">
                            <TableCell className="py-2.5 pl-5">
                              <VariantThumbnail
                                variantImageUrl={variant.image_url}
                                fallbackImageUrl={activeImage?.url}
                                alt={variant.name || product.name}
                              />
                            </TableCell>
                            <TableCell className="text-xs font-medium text-[#171717]">
                              {variant.name || "Default Variant"}
                            </TableCell>
                            <TableCell className="font-mono text-xs text-[#77736D]">
                              {variant.sku || "—"}
                            </TableCell>
                            <TableCell className="text-right text-xs font-semibold text-[#171717] tabular-nums">
                              {formatINRValue(variant.price)}
                            </TableCell>
                            <TableCell className="text-right text-xs text-[#171717] tabular-nums">
                              {qty}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1.5">
                                <Switch
                                  checked={isActive}
                                  disabled={!canEdit || updatingVariantId === variant.id}
                                  onCheckedChange={() => handleVariantStatusToggle(variant.id)}
                                  aria-label={`Toggle ${variant.name || "variant"} status`}
                                  className="scale-75 origin-left"
                                />
                                <span className="text-xs text-[#77736D]">
                                  {isActive ? "Active" : "Inactive"}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell className="text-right pr-5">
                              {canEdit ? (
                                <button
                                  type="button"
                                  onClick={() => openEditVariantDrawer(variant)}
                                  className="text-xs font-medium text-[#E85A24] hover:underline cursor-pointer"
                                >
                                  Edit
                                </button>
                              ) : (
                                <span className="text-xs text-[#A09B94]">—</span>
                              )}
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>

                {/* Mobile Compact Cards */}
                <div className="md:hidden divide-y divide-[#F0EDE6]">
                  {variantsList.map((variant) => {
                    const qty =
                      variant.inventory_items?.[0]?.quantity ?? variant.inventory_quantity ?? 0
                    const isActive = Boolean(variantStatuses[variant.id])

                    return (
                      <div key={variant.id} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <VariantThumbnail
                              variantImageUrl={variant.image_url}
                              fallbackImageUrl={activeImage?.url}
                              alt={variant.name || product.name}
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[#171717] truncate">
                                {variant.name || "Default Variant"}
                              </p>
                              <p className="text-xs font-mono text-[#77736D] mt-0.5">
                                {variant.sku || "NO SKU"}
                              </p>
                            </div>
                          </div>
                          <span className="text-sm font-semibold text-[#171717] tabular-nums shrink-0">
                            {formatINRValue(variant.price)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between pt-1 text-xs">
                          <span className="text-[#77736D] tabular-nums">Stock: {qty}</span>
                          <div className="flex items-center gap-3">
                            <div className="flex items-center gap-1.5">
                              <Switch
                                checked={isActive}
                                disabled={!canEdit || updatingVariantId === variant.id}
                                onCheckedChange={() => handleVariantStatusToggle(variant.id)}
                              />
                              <span className="text-[#77736D]">
                                {isActive ? "Active" : "Inactive"}
                              </span>
                            </div>
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => openEditVariantDrawer(variant)}
                                className="font-medium text-[#E85A24] hover:underline cursor-pointer"
                              >
                                Edit
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </>
            )}
          </Card>

          {/* 4) Product Classifications */}
          <Card className="border-[#EAE8E2] shadow-none py-0">
            <CardHeader className="px-5 py-3.5 border-b border-[#F0EDE6] flex flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <FolderTree className="w-4 h-4 text-[#E85A24]" />
                <CardTitle className="text-sm font-semibold text-[#171717]">
                  Product Classifications
                </CardTitle>
              </div>
              {canEdit && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setClassificationDrawerOpen(true)}
                  className="h-8 border-[#EAE8E2] bg-white hover:bg-[#FAF9F6] text-xs font-medium"
                >
                  <Edit className="w-3.5 h-3.5 mr-1.5 text-[#77736D]" />
                  Edit Classifications
                </Button>
              )}
            </CardHeader>
            <CardContent className="p-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <ClassificationGroup label="Applications" items={applications} />
                <ClassificationGroup label="Category" items={categories} />
                <ClassificationGroup label="Subcategories" items={subcategories} />
                <ClassificationGroup label="Elevator Types" items={elevatorTypes} />
                <div className="sm:col-span-2">
                  <ClassificationGroup label="Collections" items={collections} />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 5) Description (+ Technical / Elevator Specifications if present) */}
          <Card className="border-[#EAE8E2] shadow-none py-0">
            <CardHeader className="px-5 py-3.5 border-b border-[#F0EDE6]">
              <CardTitle className="text-sm font-semibold text-[#171717]">
                Description
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              {product.description ? (
                <p className="text-sm text-[#171717] leading-relaxed whitespace-pre-wrap">
                  {product.description}
                </p>
              ) : (
                <p className="text-xs text-[#A09B94] italic">
                  No full description has been added for this product.
                </p>
              )}

              {(specifications.length > 0 ||
                techSpecsEntries.length > 0 ||
                product.voltage ||
                product.load_capacity_kg ||
                product.speed_ms) && (
                <div className="pt-4 border-t border-[#F0EDE6] space-y-2.5">
                  <span className="block text-[11px] font-medium uppercase tracking-wider text-[#77736D]">
                    Technical Specifications
                  </span>
                  <div className="divide-y divide-[#F0EDE6] border border-[#EAE8E2] rounded-lg">
                    {specifications.map((spec, idx) => (
                      <div
                        key={`spec-${idx}`}
                        className="flex justify-between items-start gap-4 px-3.5 py-2 text-xs"
                      >
                        <span className="font-medium text-[#77736D]">{spec.key}</span>
                        <span className="text-[#171717] text-right">{spec.value}</span>
                      </div>
                    ))}
                    {techSpecsEntries.map(([key, value]) => (
                      <div
                        key={`tech-${key}`}
                        className="flex justify-between items-start gap-4 px-3.5 py-2 text-xs"
                      >
                        <span className="font-medium text-[#77736D] capitalize">
                          {key.replace(/_/g, " ")}
                        </span>
                        <span className="text-[#171717] text-right">{String(value)}</span>
                      </div>
                    ))}
                    {product.voltage && (
                      <div className="flex justify-between items-start gap-4 px-3.5 py-2 text-xs">
                        <span className="font-medium text-[#77736D]">Voltage</span>
                        <span className="text-[#171717]">{product.voltage}</span>
                      </div>
                    )}
                    {product.load_capacity_kg && (
                      <div className="flex justify-between items-start gap-4 px-3.5 py-2 text-xs">
                        <span className="font-medium text-[#77736D]">Load Capacity</span>
                        <span className="text-[#171717]">{product.load_capacity_kg} kg</span>
                      </div>
                    )}
                    {product.speed_ms && (
                      <div className="flex justify-between items-start gap-4 px-3.5 py-2 text-xs">
                        <span className="font-medium text-[#77736D]">Speed</span>
                        <span className="text-[#171717]">{product.speed_ms} m/s</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* RIGHT COLUMN (~35%) */}
        <div className="lg:col-span-4 space-y-5">
          {/* 1) Product Images */}
          <Card className="border-[#EAE8E2] shadow-none py-0">
            <CardHeader className="px-5 py-3.5 border-b border-[#F0EDE6] flex flex-row items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#E85A24]" />
                <CardTitle className="text-sm font-semibold text-[#171717]">
                  Product Images
                </CardTitle>
              </div>
              {images.length > 0 && (
                <span className="text-[11px] text-[#77736D] tabular-nums">
                  {images.length} {images.length === 1 ? "image" : "images"}
                </span>
              )}
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              {activeImage && !failedUrls[activeImage.url] ? (
                <>
                  <div className="relative aspect-[4/3] w-full rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] overflow-hidden group">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activeImage.url}
                      alt={activeImage.alt}
                      onError={() =>
                        setFailedUrls((prev) => ({ ...prev, [activeImage.url]: true }))
                      }
                      className="w-full h-full object-contain cursor-pointer"
                      onClick={() => setPreviewOpen(true)}
                    />
                    {activeImage.isPrimary && (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-white/95 border border-[#EAE8E2] text-[10.5px] font-medium text-[#171717]">
                        Primary
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setPreviewOpen(true)}
                      aria-label="Open larger image preview"
                      className="absolute bottom-2 right-2 p-1.5 rounded-md bg-white/95 border border-[#EAE8E2] text-[#171717] hover:bg-white transition-colors"
                    >
                      <Expand className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {images.length > 1 && (
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {images.map((img, idx) => (
                        <button
                          key={`${img.url}-${idx}`}
                          type="button"
                          onClick={() => setSelectedImageIdx(idx)}
                          className={cn(
                            "relative w-14 h-14 rounded-md border overflow-hidden shrink-0 bg-[#FAF9F6] transition-colors",
                            idx === selectedImageIdx
                              ? "border-[#E85A24] ring-1 ring-[#E85A24]/30"
                              : "border-[#EAE8E2] hover:border-[#D4CFC5]"
                          )}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={img.url}
                            alt={img.alt}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <div className="aspect-[4/3] w-full rounded-lg border border-dashed border-[#EAE8E2] bg-[#FAF9F6] flex flex-col items-center justify-center gap-1.5 text-center p-4">
                  <ImageIcon className="w-8 h-8 text-[#A09B94]" />
                  <p className="text-xs font-medium text-[#77736D]">No product image</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* 2) Inventory Summary */}
          <Card className="border-[#EAE8E2] shadow-none py-0">
            <CardHeader className="px-5 py-3.5 border-b border-[#F0EDE6] flex flex-row items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Warehouse className="w-4 h-4 text-[#E85A24]" />
                <CardTitle className="text-sm font-semibold text-[#171717]">
                  Inventory Summary
                </CardTitle>
              </div>
              {canEdit && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setInventoryDrawerOpen(true)}
                  className="h-7 px-2.5 text-xs border-[#EAE8E2] bg-white hover:bg-[#FAF9F6]"
                >
                  Update Stock
                </Button>
              )}
            </CardHeader>
            <CardContent className="p-5 space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-xs text-[#77736D]">Total Stock</span>
                <div className="flex items-center gap-2">
                  {stockInfo.isTracked && (
                    <span className="font-semibold text-[#171717] tabular-nums">
                      {totalStock.toLocaleString("en-IN")}
                    </span>
                  )}
                  <span
                    className={cn(
                      "inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border",
                      stockInfo.badgeClassName
                    )}
                  >
                    {stockInfo.label}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between text-sm">
                <span className="text-xs text-[#77736D]">Inventory Tracking</span>
                <span className="text-xs font-medium text-[#171717]">
                  {stockInfo.isTracked ? "Enabled" : "Disabled"}
                </span>
              </div>

              {stockInfo.isTracked && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-xs text-[#77736D]">Low-Stock Threshold</span>
                  <span className="text-xs font-medium text-[#171717] tabular-nums">
                    {lowStockThreshold.toLocaleString("en-IN")}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between text-sm">
                <span className="text-xs text-[#77736D]">Backorders</span>
                <span className="text-xs font-medium text-[#171717]">
                  {allowBackorders ? "Allowed" : "Not Allowed"}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* 3) Storefront Price Visibility */}
          <Card className="border-[#EAE8E2] shadow-none py-0">
            <CardHeader className="px-5 py-3.5 border-b border-[#F0EDE6] flex flex-row items-center gap-2">
              {effectiveStorefrontVisible ? (
                <Eye className="w-4 h-4 text-[#E85A24]" />
              ) : (
                <EyeOff className="w-4 h-4 text-[#77736D]" />
              )}
              <CardTitle className="text-sm font-semibold text-[#171717]">
                Storefront Price Visibility
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#171717]">
                    Display Price on Storefront
                  </p>
                  <p className="text-[11px] text-[#77736D] mt-0.5">
                    {showStorefrontPrice ? "ON for this product" : "OFF for this product"}
                  </p>
                </div>
                <Switch
                  checked={showStorefrontPrice}
                  disabled={!canEdit || isSavingVisibility}
                  onCheckedChange={handleToggleStorefrontPrice}
                  aria-label="Display Price on Storefront"
                />
              </div>

              <div className="rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] px-3 py-2.5 text-xs space-y-1">
                {!globalShowPrices ? (
                  <>
                    <p className="font-medium text-[#171717]">
                      Hidden by global storefront setting
                    </p>
                    <p className="text-[#77736D] leading-relaxed">
                      Global price visibility is currently OFF, so prices are hidden across the
                      entire storefront.
                    </p>
                  </>
                ) : showStorefrontPrice ? (
                  <p className="text-[#77736D] leading-relaxed">
                    Effective storefront status:{" "}
                    <span className="font-medium text-emerald-700">Visible</span>. Internal
                    reference pricing remains active for quotations.
                  </p>
                ) : (
                  <>
                    <p className="font-medium text-[#171717]">
                      Hidden on public storefront
                    </p>
                    <p className="text-[#77736D] leading-relaxed">
                      Public message shown: &ldquo;{hiddenPriceMessage}&rdquo;
                    </p>
                  </>
                )}
              </div>
            </CardContent>
          </Card>

          {/* 4) SEO Information */}
          <Card className="border-[#EAE8E2] shadow-none py-0">
            <CardHeader className="px-5 py-3.5 border-b border-[#F0EDE6]">
              <CardTitle className="text-sm font-semibold text-[#77736D]">
                SEO Information
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 space-y-3">
              <div>
                <span className="block text-[11px] font-medium uppercase tracking-wider text-[#77736D]">
                  Meta Title
                </span>
                {product.meta_title ? (
                  <p className="text-xs text-[#171717] mt-0.5">{product.meta_title}</p>
                ) : (
                  <p className="text-xs text-[#A09B94] italic mt-0.5">
                    Using default product name as meta title.
                  </p>
                )}
              </div>

              <div>
                <span className="block text-[11px] font-medium uppercase tracking-wider text-[#77736D]">
                  Meta Description
                </span>
                {product.meta_description ? (
                  <p className="text-xs text-[#171717] mt-0.5 leading-relaxed">
                    {product.meta_description}
                  </p>
                ) : (
                  <p className="text-xs text-[#A09B94] italic mt-0.5">
                    No custom meta description set.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Image Lightbox Modal */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-2xl bg-white border-[#EAE8E2]">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold text-[#171717] truncate">
              {product.name}
            </DialogTitle>
          </DialogHeader>
          {activeImage && (
            <div className="relative aspect-[4/3] w-full rounded-lg bg-[#FAF9F6] border border-[#EAE8E2] overflow-hidden flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeImage.url}
                alt={activeImage.alt}
                className="max-h-full max-w-full object-contain"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>

      <VariantDrawer
        open={variantDrawerOpen}
        mode={variantDrawerMode}
        productId={product.id}
        productName={product.name}
        variant={editingVariant}
        productTrackInventory={isInventoryTracked}
        productLowStockThreshold={lowStockThreshold}
        productAllowBackorders={allowBackorders}
        canDelete={canDelete}
        onOpenChange={setVariantDrawerOpen}
        onSuccess={handleVariantDrawerSuccess}
      />

      <ClassificationDrawer
        open={classificationDrawerOpen}
        productId={product.id}
        productName={product.name}
        initialCategories={categories}
        initialSubcategories={subcategories}
        initialApplications={applications}
        initialElevatorTypes={elevatorTypes}
        initialCollections={collections}
        initialTags={productTags}
        onOpenChange={setClassificationDrawerOpen}
        onSuccess={handleClassificationsSuccess}
      />

      <InventoryDrawer
        open={inventoryDrawerOpen}
        productId={product.id}
        productName={product.name}
        currentStock={totalStock}
        trackInventory={isInventoryTracked}
        lowStockThreshold={lowStockThreshold}
        allowBackorders={allowBackorders}
        onOpenChange={setInventoryDrawerOpen}
        onSuccess={handleInventoryDrawerSuccess}
      />

      <ConfirmDialog />
    </div>
  )
}

function VariantThumbnail({
  variantImageUrl,
  fallbackImageUrl,
  alt,
}: {
  variantImageUrl?: string | null
  fallbackImageUrl?: string | null
  alt: string
}) {
  const src =
    (typeof variantImageUrl === "string" && variantImageUrl.trim()) ||
    (typeof fallbackImageUrl === "string" && fallbackImageUrl.trim()) ||
    null
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [src])

  return (
    <div className="w-9 h-9 rounded-md border border-[#EAE8E2] bg-[#FAF9F6] overflow-hidden shrink-0 flex items-center justify-center">
      {src && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <Package className="w-4 h-4 text-[#A09B94]" />
      )}
    </div>
  )
}

function ClassificationGroup({ label, items }: { label: string; items: any[] }) {
  return (
    <div>
      <span className="block text-[11px] font-medium uppercase tracking-wider text-[#77736D]">
        {label}
      </span>
      {items.length > 0 ? (
        <div className="flex flex-wrap gap-1.5 mt-1.5">
          {items.map((item: any) => (
            <span
              key={item.id}
              className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium bg-[#FAF9F6] text-[#171717] border border-[#EAE8E2]"
            >
              {item.title || item.name}
            </span>
          ))}
        </div>
      ) : (
        <p className="text-xs text-[#A09B94] italic mt-1">None assigned</p>
      )}
    </div>
  )
}
