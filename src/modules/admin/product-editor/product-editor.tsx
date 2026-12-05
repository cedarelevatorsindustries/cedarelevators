"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AlertCircle, ArrowLeft, Loader2, Save } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { useConfirmDialog } from "@/hooks/use-confirm-dialog"
import { createProduct, updateProduct } from "@/lib/actions/products"
import { IdentityCard } from "./cards/identity-card"
import { MediaCard } from "./cards/media-card"
import { DescriptionSpecsCard } from "./cards/description-specs-card"
import { VariantsCard } from "./cards/variants-card"
import { ClassificationCard } from "./cards/classification-card"
import { PricingInventoryCard } from "./cards/pricing-inventory-card"
import { StatusSidebarCard } from "./cards/status-sidebar-card"
import { PreviewSidebarCard } from "./cards/preview-sidebar-card"
import { OrganizationSidebarCard } from "./cards/organization-sidebar-card"
import { TagsSidebarCard } from "./cards/tags-sidebar-card"
import { SeoSidebarCard } from "./cards/seo-sidebar-card"
import {
  sanitizeProductSlug,
  type ProductEditorFormData,
  type ProductEditorMode,
  type ProductEditorValidationErrors,
} from "./types"

interface ProductEditorProps {
  mode: ProductEditorMode
  product?: any
  applications?: any[]
  collections?: any[]
  elevatorTypes?: any[]
  variants?: any[]
  globalShowPrices?: boolean
  hiddenPriceMessage?: string
}

function normalizeEditorImages(product: any) {
  let rawImages: unknown = product?.images
  if (typeof rawImages === "string") {
    try {
      rawImages = JSON.parse(rawImages)
    } catch {
      rawImages = []
    }
  }

  const list = Array.isArray(rawImages)
    ? rawImages
        .map((img: any, index: number) => {
          if (typeof img === "string" && img.trim()) {
            return {
              id: `img-${index}`,
              url: img.trim(),
              alt: product?.name || "Product image",
              isPrimary: index === 0,
              sort_order: index,
            }
          }
          if (img && typeof img === "object" && (img.url || img.src)) {
            return {
              id: img.id || `img-${index}`,
              url: String(img.url || img.src).trim(),
              alt: img.alt || product?.name || "Product image",
              isPrimary: Boolean(img.isPrimary ?? img.is_primary ?? index === 0),
              public_id: img.public_id,
              sort_order: img.sort_order ?? index,
            }
          }
          return null
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x && x.url))
    : []

  const thumbUrl =
    typeof product?.thumbnail_url === "string" && product.thumbnail_url.trim()
      ? product.thumbnail_url.trim()
      : typeof product?.thumbnail === "string" && product.thumbnail.trim()
        ? product.thumbnail.trim()
        : ""

  if (thumbUrl && !list.some((img) => img.url === thumbUrl)) {
    list.unshift({
      id: "img-thumb",
      url: thumbUrl,
      alt: product?.name || "Product image",
      isPrimary: true,
      sort_order: 0,
    })
  }

  if (list.length > 0 && !list.some((img) => img.isPrimary)) {
    list[0].isPrimary = true
  }

  return list
}

function buildInitialFormData(mode: ProductEditorMode, product?: any): ProductEditorFormData {
  if (mode === "edit" && product) {
    return {
      title: product.name || "",
      shortDescription: product.short_description || "",
      status:
        product.status === "active" || product.status === "archived"
          ? product.status
          : "draft",
      images: normalizeEditorImages(product),
      thumbnail_url: product.thumbnail_url || undefined,
      description: product.description || "",
      attributes: Array.isArray(product.specifications)
        ? product.specifications.map((spec: any, idx: number) => ({
            id: `attr-${idx}`,
            key: spec?.key || "",
            value: spec?.value || "",
          }))
        : [],
      technical_specs:
        product.technical_specs && typeof product.technical_specs === "object"
          ? product.technical_specs
          : {},
      variantOptions: [],
      variants: [],
      application_ids: product.application_id
        ? [product.application_id]
        : product.application_ids || [],
      category_ids: product.category_id ? [product.category_id] : product.category_ids || [],
      subcategory_ids: product.subcategory_id
        ? [product.subcategory_id]
        : product.subcategory_ids || [],
      elevator_type_ids: product.elevator_type_ids || [],
      collection_ids: product.collection_ids || [],
      price: product.price !== null && product.price !== undefined ? String(product.price) : "",
      comparePrice:
        product.compare_at_price !== null && product.compare_at_price !== undefined
          ? String(product.compare_at_price)
          : "",
      trackInventory: Boolean(product.track_inventory),
      stockQuantity:
        product.stock_quantity !== null && product.stock_quantity !== undefined
          ? String(product.stock_quantity)
          : "0",
      lowStockThreshold:
        product.low_stock_threshold !== null && product.low_stock_threshold !== undefined
          ? String(product.low_stock_threshold)
          : "5",
      allowBackorders: Boolean(product.allow_backorders),
      showStorefrontPrice: Boolean(product.show_storefront_price),
      metaTitle: product.meta_title || "",
      metaDescription: product.meta_description || "",
      urlHandle: product.slug || "",
      tags: Array.isArray(product.tags) ? product.tags : [],
    }
  }

  return {
    title: "",
    shortDescription: "",
    status: "active",
    images: [],
    thumbnail_url: undefined,
    description: "",
    attributes: [],
    technical_specs: {},
    variantOptions: [],
    variants: [],
    application_ids: [],
    category_ids: [],
    subcategory_ids: [],
    elevator_type_ids: [],
    collection_ids: [],
    price: "",
    comparePrice: "",
    trackInventory: false,
    stockQuantity: "0",
    lowStockThreshold: "5",
    allowBackorders: false,
    showStorefrontPrice: false,
    metaTitle: "",
    metaDescription: "",
    urlHandle: "",
    tags: [],
  }
}

const EMPTY_VARIANTS: any[] = []

export function ProductEditor({
  mode,
  product,
  applications,
  collections,
  elevatorTypes,
  variants: initialLiveVariants = EMPTY_VARIANTS,
  globalShowPrices = false,
  hiddenPriceMessage = "Price on request. Contact us for a quotation.",
}: ProductEditorProps) {
  const router = useRouter()
  const { confirm, ConfirmDialog } = useConfirmDialog()
  const topHeaderRef = useRef<HTMLDivElement>(null)

  const initialData = useMemo(() => buildInitialFormData(mode, product), [mode, product])
  const [formData, setFormData] = useState<ProductEditorFormData>(initialData)
  const [liveVariants, setLiveVariants] = useState<any[]>(initialLiveVariants)
  const [errors, setErrors] = useState<ProductEditorValidationErrors>({})
  const [isSaving, setIsSaving] = useState(false)
  const [isUploadingMedia, setIsUploadingMedia] = useState(false)

  useEffect(() => {
    setFormData(initialData)
    setLiveVariants(initialLiveVariants)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, product?.id])

  const isDirty = useMemo(
    () => JSON.stringify(formData) !== JSON.stringify(initialData),
    [formData, initialData]
  )

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty && !isSaving) {
        e.preventDefault()
        e.returnValue = ""
      }
    }
    window.addEventListener("beforeunload", handleBeforeUnload)
    return () => window.removeEventListener("beforeunload", handleBeforeUnload)
  }, [isDirty, isSaving])

  const updateFormData = (updates: Partial<ProductEditorFormData>) => {
    setFormData((prev) => ({ ...prev, ...updates }))
    const updatedKeys = Object.keys(updates) as Array<keyof ProductEditorValidationErrors>
    if (updatedKeys.some((k) => errors[k])) {
      setErrors((prev) => {
        const next = { ...prev }
        for (const k of updatedKeys) delete next[k]
        return next
      })
    }
  }

  const hasVariants =
    mode === "edit" ? liveVariants.length > 0 : formData.variants.length > 0

  const validate = (): ProductEditorValidationErrors => {
    const next: ProductEditorValidationErrors = {}

    if (formData.title.trim().length < 3) {
      next.title = "Product title is required (minimum 3 characters)."
    }

    if (!formData.shortDescription.trim()) {
      next.shortDescription = "Short description is required."
    }

    if (formData.status !== "draft" && formData.description.trim().length < 50) {
      next.description = "Technical description must be at least 50 characters."
    }

    const parsedPrice = parseFloat(formData.price)
    if (!hasVariants && formData.status !== "draft") {
      if (!formData.price.trim() || !Number.isFinite(parsedPrice) || parsedPrice <= 0) {
        next.price = "Reference price must be greater than 0."
      }
    } else if (formData.price.trim() && (!Number.isFinite(parsedPrice) || parsedPrice < 0)) {
      next.price = "Reference price cannot be negative."
    }

    if (formData.trackInventory) {
      if (!hasVariants) {
        const stock = Number(formData.stockQuantity)
        if (!Number.isInteger(stock) || stock < 0) {
          next.stockQuantity = "Available quantity must be a non-negative whole number."
        }
      }
      const threshold = Number(formData.lowStockThreshold)
      if (!Number.isInteger(threshold) || threshold < 0) {
        next.lowStockThreshold = "Low-stock threshold must be a non-negative whole number."
      }
    }

    return next
  }

  const handleSave = async () => {
    if (isSaving) return
    if (isUploadingMedia) {
      toast.error("Please wait for image uploads to finish before saving.")
      return
    }
    const validationErrors = validate()
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      toast.error("Please fix the highlighted fields before saving.")
      return
    }

    setIsSaving(true)
    try {
      const slug = formData.urlHandle.trim()
        ? sanitizeProductSlug(formData.urlHandle)
        : sanitizeProductSlug(formData.title)

      const sanitizedImages = formData.images
        .filter((img) => img.url && !img.url.startsWith("data:"))
        .map((img, index) => ({
          id: img.id || `img-${index}`,
          url: img.url,
          alt: img.alt || formData.title.trim(),
          is_primary: img.isPrimary,
          public_id: img.public_id,
          sort_order: index,
        }))

      const rawThumb =
        formData.thumbnail_url ||
        sanitizedImages.find((img) => img.is_primary)?.url ||
        sanitizedImages[0]?.url

      const primaryImageUrl =
        rawThumb && !rawThumb.startsWith("data:") ? rawThumb : undefined

      const commonPayload: Record<string, any> = {
        name: formData.title.trim(),
        slug,
        short_description: formData.shortDescription.trim(),
        description: formData.description.trim(),
        status: formData.status,
        application_ids: formData.application_ids,
        category_ids: formData.category_ids,
        subcategory_ids: formData.subcategory_ids,
        elevator_type_ids: formData.elevator_type_ids,
        collection_ids: formData.collection_ids,
        price: parseFloat(formData.price) || 0,
        compare_at_price: formData.comparePrice ? parseFloat(formData.comparePrice) : null,
        track_inventory: formData.trackInventory,
        stock_quantity: parseInt(formData.stockQuantity, 10) || 0,
        low_stock_threshold: parseInt(formData.lowStockThreshold, 10) || 5,
        allow_backorders: formData.allowBackorders,
        show_storefront_price: formData.showStorefrontPrice,
        images: sanitizedImages,
        thumbnail_url: primaryImageUrl,
        specifications: formData.attributes
          .filter((attr) => attr.key.trim() && attr.value.trim())
          .map((attr) => ({ key: attr.key.trim(), value: attr.value.trim() })),
        technical_specs: formData.technical_specs || {},
        meta_title: formData.metaTitle.trim(),
        meta_description: formData.metaDescription.trim(),
        tags: formData.tags,
      }

      if (mode === "create") {
        const result = await createProduct({
          ...commonPayload,
          variants: formData.variants,
        } as any)

        if (!result.success) {
          throw new Error((result as any).error || "Failed to create product.")
        }

        toast.success("Product created successfully")
        const createdId = result.data?.id
        router.push(createdId ? `/admin/products/${createdId}` : "/admin/products")
        router.refresh()
      } else if (product?.id) {
        const result = await updateProduct(product.id, commonPayload)
        if (!result.success) {
          throw new Error((result as any).error || "Failed to update product.")
        }

        toast.success("Product updated successfully")
        router.push(`/admin/products/${product.id}`)
        router.refresh()
      }
    } catch (err: any) {
      console.error("[ProductEditor] Save error:", err)
      toast.error(err?.message || "Failed to save product.")
    } finally {
      setIsSaving(false)
    }
  }

  const handleCancel = async () => {
    const destination =
      mode === "edit" && product?.id ? `/admin/products/${product.id}` : "/admin/products"

    if (isDirty) {
      const ok = await confirm({
        title: "Discard unsaved changes?",
        description: "You have unsaved edits on this product. Leaving now will discard them.",
        confirmText: "Discard Changes",
        cancelText: "Keep Editing",
      })
      if (!ok) return
    }

    router.push(destination)
  }

  const errorList = Object.values(errors).filter(Boolean) as string[]
  const backHref =
    mode === "edit" && product?.id ? `/admin/products/${product.id}` : "/admin/products"

  return (
    <div className="space-y-5 pb-10" data-testid={`product-editor-${mode}`}>
      {/* Compact Page Header */}
      <div
        ref={topHeaderRef}
        className="bg-white rounded-xl border border-[#EAE8E2] px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-[#6B6760]">
            <Link
              href={backHref}
              className="inline-flex items-center gap-1 hover:text-[#171717] font-medium transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Products</span>
            </Link>
            <span className="text-[#A09B94]">/</span>
            <span className="text-[#171717] font-medium">
              {mode === "edit" ? "Edit Product" : "New Product"}
            </span>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="text-lg sm:text-xl font-semibold text-[#171717]">
              {mode === "edit" ? "Edit Product" : "Create Product"}
            </h1>
            {mode === "edit" && product?.name && (
              <span className="text-xs text-[#6B6760] truncate max-w-[320px]">
                {product.name}
              </span>
            )}
            {mode === "edit" && product?.sku && (
              <span className="text-[11px] font-mono text-[#77736D] bg-[#FAF9F6] border border-[#EAE8E2] px-2 py-0.5 rounded">
                {product.sku}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCancel}
            disabled={isSaving}
            className="h-9 border-[#EAE8E2] bg-white hover:bg-[#FAF9F6] text-xs font-medium"
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleSave}
            disabled={isSaving}
            className="h-9 bg-[#E85A24] hover:bg-[#D14D1B] text-white text-xs font-medium px-4"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5 mr-1.5" />
                {mode === "edit" ? "Save Changes" : "Save Product"}
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Validation Error Summary */}
      {errorList.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex items-start gap-2.5 text-xs text-red-800"
        >
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">
              Please resolve {errorList.length} validation{" "}
              {errorList.length === 1 ? "issue" : "issues"}:
            </p>
            <ul className="list-disc pl-4 space-y-0.5">
              {errorList.map((msg, idx) => (
                <li key={idx}>{msg}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Two-Column Shopify-Style Grid (~70% / ~30%) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN (~68-72%) */}
        <div className="lg:col-span-8 space-y-5 min-w-0">
          <IdentityCard
            formData={{
              title: formData.title,
              shortDescription: formData.shortDescription,
            }}
            errors={errors}
            existingSku={product?.sku}
            onChange={updateFormData}
          />

          <MediaCard
            images={formData.images}
            onImagesChange={(images, thumbnailUrl) =>
              updateFormData({ images, thumbnail_url: thumbnailUrl })
            }
            onUploadingChange={setIsUploadingMedia}
          />

          <DescriptionSpecsCard
            formData={{
              description: formData.description,
              attributes: formData.attributes,
            }}
            errors={errors}
            onChange={updateFormData}
          />

          <VariantsCard
            mode={mode}
            productId={product?.id}
            productName={formData.title || product?.name || "Product"}
            productTrackInventory={formData.trackInventory}
            productLowStockThreshold={parseInt(formData.lowStockThreshold, 10) || 5}
            productAllowBackorders={formData.allowBackorders}
            fallbackImageUrl={
              formData.images.find((i) => i.isPrimary)?.url || formData.images[0]?.url
            }
            liveVariants={liveVariants}
            onLiveVariantsChange={setLiveVariants}
            draftOptions={formData.variantOptions}
            draftVariants={formData.variants}
            onDraftChange={(variantOptions, variants) =>
              updateFormData({ variantOptions, variants })
            }
          />

          <ClassificationCard
            formData={{
              application_ids: formData.application_ids,
              category_ids: formData.category_ids,
              subcategory_ids: formData.subcategory_ids,
              elevator_type_ids: formData.elevator_type_ids,
            }}
            initialApplications={applications}
            initialElevatorTypes={elevatorTypes}
            onChange={updateFormData}
          />

          <PricingInventoryCard
            formData={{
              price: formData.price,
              comparePrice: formData.comparePrice,
              showStorefrontPrice: formData.showStorefrontPrice,
              trackInventory: formData.trackInventory,
              stockQuantity: formData.stockQuantity,
              lowStockThreshold: formData.lowStockThreshold,
              allowBackorders: formData.allowBackorders,
            }}
            errors={errors}
            hasVariants={hasVariants}
            globalShowPrices={globalShowPrices}
            onChange={updateFormData}
          />
        </div>

        {/* RIGHT SIDEBAR (~28-32%, 5 independent cards) */}
        <aside className="lg:col-span-4 space-y-5 min-w-0">
          <StatusSidebarCard status={formData.status} onChange={updateFormData} />

          <PreviewSidebarCard
            formData={{
              title: formData.title,
              shortDescription: formData.shortDescription,
              images: formData.images,
              price: formData.price,
              status: formData.status,
              showStorefrontPrice: formData.showStorefrontPrice,
            }}
            variantCount={hasVariants ? (mode === "edit" ? liveVariants.length : formData.variants.length) : 0}
            globalShowPrices={globalShowPrices}
            hiddenPriceMessage={hiddenPriceMessage}
          />

          <OrganizationSidebarCard
            collectionIds={formData.collection_ids}
            initialCollections={collections}
            onChange={(collection_ids) => updateFormData({ collection_ids })}
          />

          <TagsSidebarCard
            tags={formData.tags}
            onChange={(tags) => updateFormData({ tags })}
          />

          <SeoSidebarCard
            formData={{
              metaTitle: formData.metaTitle,
              metaDescription: formData.metaDescription,
              urlHandle: formData.urlHandle,
              title: formData.title,
              description: formData.description,
              shortDescription: formData.shortDescription,
            }}
            errors={errors}
            onChange={updateFormData}
          />
        </aside>
      </div>

      <ConfirmDialog />
    </div>
  )
}
