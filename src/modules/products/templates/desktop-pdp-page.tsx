"use client"

import { Product } from "@/lib/types/domain"
import { useUser } from "@/lib/auth/client"
import { useUserPricing } from "@/lib/hooks/useUserPricing"
import { ChevronRight } from "lucide-react"
import Link from "next/link"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

// Import desktop sections
import ProductHeroSection from "../sections/01-product-hero-section"
import TitleBadgesSection from "../sections/02-title-badges-section"
import PricingBlockSection from "../sections/04-pricing-block-section"
import ProductTabsSection from "../sections/14-product-tabs-section"
import ReviewsSection from "../sections/15-reviews-section"
import FrequentlyBoughtTogetherSection from "../sections/12-frequently-bought-together-section"
import RelatedRecentlyViewedSection from "../sections/13-related-recently-viewed-section"
import WhatsIncludedSection from "../sections/whats-included-section"
import VariantSelector from "../components/product/variant-selector"
import type { ProductSetWithItems } from "@/lib/types/product-sets"
import { useRef, useState, useEffect, useTransition } from "react"

// Import actions
import { addItemToCart } from "@/lib/actions/cart"
import { useAddToCart } from "@/lib/hooks/use-cart-query"

import { toggleFavorite, checkIsFavorite } from "@/lib/actions/user-lists"
import { addToQuoteBasket } from "@/lib/actions/quote-basket"
import { resolveInitialVariantSelection } from "@/lib/utils/variant-search"
import { useWishlist } from "@/lib/hooks/use-wishlist"

interface CatalogContext {
  from?: string
  category?: string
  application?: string
  search?: string
  variant?: string
  sku?: string
}

import { Review } from "@/lib/actions/reviews"

interface ProductDetailPageProps {
  product: Product
  productSet?: ProductSetWithItems
  relatedProducts?: Product[]
  bundleProducts?: Product[]
  catalogContext?: CatalogContext
  reviews?: Review[]
}

export default function ProductDetailPage({
  product,
  productSet,
  relatedProducts = [],
  bundleProducts = [],
  catalogContext,
  reviews = []
}: ProductDetailPageProps) {
  const { user } = useUser()
  const router = useRouter()
  const addToCartMutation = useAddToCart()
  const reviewsSectionRef = useRef<HTMLDivElement>(null)
  const { initialVariant, initialOptions } = resolveInitialVariantSelection(
    product.variants as any[],
    catalogContext?.variant,
    catalogContext?.sku
  )
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>(initialOptions)
  const [isFavorite, setIsFavorite] = useState(false)
  const [showReviewForm, setShowReviewForm] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [isAddingSet, setIsAddingSet] = useState(false)
  const { addItems } = useWishlist()

  // User type and pricing logic - Use hook for correct pricing visibility
  const { userType, isVerified, canSeePrices } = useUserPricing()
  const isGuest = userType === 'guest'
  const isBusiness = userType === 'business'
  const showPrice = canSeePrices

  const selectedVariant =
    (Object.keys(selectedVariants).length > 0
      ? product.variants?.find((v: any) => {
          if (!v.options || typeof v.options !== 'object') return false
          return Object.entries(selectedVariants).every(([key, value]) =>
            v.options[key] === value
          )
        })
      : undefined) || initialVariant

  const price = selectedVariant
    ? (Number(selectedVariant.price) || 0)
    : ((product as any).price || product.price?.amount || 0)

  const originalPrice = selectedVariant
    ? (Number(selectedVariant.compare_at_price) || null)
    : ((product as any).compare_at_price || (product.metadata?.compare_at_price as number) || null)

  // Only enforce out-of-stock when inventory tracking is enabled and backorders are not allowed
  const isInventoryTracked = (product as any).track_inventory === true
  const allowBackorders = (product as any).allow_backorders === true
  const effectiveStock = selectedVariant
    ? Number((selectedVariant as any).inventory_quantity ?? (selectedVariant as any).stock_quantity ?? 0)
    : Number((product as any).stock_quantity ?? 0)
  const isOutOfStock = isInventoryTracked && !allowBackorders && effectiveStock <= 0

  // Check favorite status on mount
  useEffect(() => {
    if (user && product.id) {
      checkIsFavorite(product.id).then(result => {
        setIsFavorite(result.isFavorite)
      })
    }
  }, [user, product.id])

  // Images - Use images array if available, otherwise fallback to thumbnail
  const images = product.images || []
  const allImages = images.length > 0
    ? images.map(img => img.url).filter(Boolean) as string[]
    : (product.thumbnail ? [product.thumbnail] : []) as string[]

  // Calculate average rating from reviews
  const averageRating = reviews.length > 0
    ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
    : 0

  // Extract metadata
  const badges = product.metadata?.badges as any[] || []
  const specifications = productSet
    ? [
        { label: "SKU", value: productSet.sku || (product as any).sku || "—" },
        { label: "Set Type", value: productSet.set_type === "bundle" ? "Product Bundle" : "Component Set" },
        { label: "Included Components", value: String(productSet.items.length) },
        {
          label: "Total Component Units",
          value: String(productSet.items.reduce((sum, item) => sum + item.quantity, 0)),
        },
      ]
    : product.specifications?.map(s => ({ label: s.key, value: s.value })) || [
        { label: "SKU", value: (product as any).sku || product.id },
        { label: "Category", value: product.category_id || "N/A" }
      ]
  // const reviews = product.metadata?.reviews as any[] || []
  const features = product.tags || []

  // Transform variants for selector
  const variants = product.variants ? (() => {
    const groups: Record<string, Set<string>> = {}

    // Collect all unique option values from options JSONB
    product.variants.forEach((v: any) => {
      if (v.options && typeof v.options === 'object') {
        Object.entries(v.options).forEach(([key, value]) => {
          if (!groups[key]) groups[key] = new Set()
          groups[key].add(value as string)
        })
      }
    })

    // Convert to selector format
    return Object.entries(groups).map(([type, values]) => ({
      type,
      options: Array.from(values).map(val => ({
        id: val,
        name: val,
        value: val,
        inStock: true
      }))
    }))
  })() : []

  // Back URL
  const getBackUrl = () => {
    if (catalogContext?.category) return `/catalog?category=${catalogContext.category}`
    if (catalogContext?.application) return `/catalog?application=${catalogContext.application}`
    if (catalogContext?.search) return `/catalog?search=${catalogContext.search}`
    return "/catalog"
  }

  // Check if all variants are selected
  const allVariantsSelected = variants.length === 0 ||
    variants.every((variantGroup: any) => selectedVariants[variantGroup.type])

  // Find selected variant
  const getSelectedVariantId = () => {
    if (!product.variants || product.variants.length === 0) return product.id

    // Find variant matching selected options
    const matchingVariant = product.variants.find((v: any) => {
      if (!v.options || typeof v.options !== 'object') return false

      return Object.entries(selectedVariants).every(([key, value]) =>
        v.options[key] === value
      )
    })
    return matchingVariant?.id || product.variants[0]?.id || product.id
  }

  // Get selected variant title
  const getSelectedVariantTitle = () => {
    if (!product.variants || product.variants.length === 0 || !allVariantsSelected) return undefined

    const matchingVariant = product.variants.find((v: any) => {
      if (!v.options || typeof v.options !== 'object') return false
      return Object.entries(selectedVariants).every(([key, value]) =>
        v.options[key] === value
      )
    })
    return matchingVariant?.variant_title
  }

  // Handlers
  const handleVariantChange = (variantType: string, variantId: string) => {
    setSelectedVariants(prev => ({ ...prev, [variantType]: variantId }))
  }

  const handleAddToCart = (quantity: number) => {
    if (!allVariantsSelected) {
      toast.error("Please select all options")
      return
    }

    const variantId = getSelectedVariantId()
    addToCartMutation.mutate({
      productId: product.id,
      variantId: variantId || undefined,
      quantity
    })
  }

  const handleAddCompleteSet = async (setQuantity: number = 1) => {
    if (!productSet || isAddingSet) return
    const activeItems = (productSet.items || []).filter(
      (item) => item.product && item.product.status === "active"
    )
    if (activeItems.length === 0) return
    setIsAddingSet(true)
    try {
      const multiplier = Math.max(1, Math.floor(setQuantity))
      const res = await addItems(
        activeItems.map((item) => ({
          product_id: item.product_id,
          variant_id: item.product?.variants?.[0]?.id || item.product_id,
          quantity: Math.max(1, item.quantity * multiplier),
          notes: `${productSet.set_type === "bundle" ? "Bundle" : "Component Set"}: ${productSet.name}`,
        }))
      )
      const totalHandled = res.addedCount + res.updatedCount
      if (totalHandled > 0) {
        toast.success(
          `Added complete set "${productSet.name}" (${totalHandled} ${
            totalHandled === 1 ? "product" : "products"
          }) to your Quote List`
        )
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to add complete set to Quote List")
    } finally {
      setIsAddingSet(false)
    }
  }

  const handleRequestQuote = (quantity: number = 1) => {
    const params = new URLSearchParams({
      productId: product.id,
      productName: product.title || "",
      quantity: quantity.toString()
    })
    if (product.handle) {
      params.set('product', product.handle)
    }

    // Add variant_id if a distinct variant is selected
    const selectedVariantId = getSelectedVariantId()
    if (selectedVariantId && selectedVariantId !== product.id) {
      params.set('variantId', selectedVariantId)
    }

    router.push(`/quotes/new?${params.toString()}`)
  }

  const handleWishlist = () => {
    if (isGuest) {
      toast.error("Please sign in to save favorites")
      return
    }

    startTransition(async () => {
      try {
        const result = await toggleFavorite(product.id)
        if (result.success) {
          setIsFavorite(result.isFavorite || false)
          toast.success(result.isFavorite ? "Added to favorites" : "Removed from favorites")
        } else {
          toast.error(result.error || "Failed to update favorites")
        }
      } catch (error: any) {
        toast.error(error.message || "Failed to update favorites")
      }
    })
  }

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: product.title,
        text: product.description || "",
        url: window.location.href
      })
    } else {
      navigator.clipboard.writeText(window.location.href)
      toast.success("Link copied to clipboard")
    }
  }

  const handleAddBundle = () => {
    startTransition(async () => {
      try {
        // Add main product
        addToCartMutation.mutate({ productId: product.id, quantity: 1 })
        // Add bundle products
        for (const bundleProduct of bundleProducts) {
          addToCartMutation.mutate({ productId: bundleProduct.id, quantity: 1 })
        }
        toast.success("Bundle added to cart")
      } catch (error: any) {
        toast.error(error.message || "Failed to add bundle")
      }
    })
  }

  const scrollToReviews = () => {
    reviewsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }
    )
  }

  const handleOpenReviewForm = () => {
    setShowReviewForm(true)
    reviewsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const primaryCategory = product.categories?.[0]

  return (
    <div className="bg-[#FAF9F6] min-h-screen">
      <div className="max-w-[1400px] mx-auto px-8 pt-[92px] pb-16">
        {/* Clean Breadcrumb Trail */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs sm:text-sm text-zinc-500 mb-5 flex-wrap">
          <Link href="/" className="hover:text-orange-700 transition-colors">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          <Link href="/products" className="hover:text-orange-700 transition-colors">
            Products
          </Link>
          {primaryCategory && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <Link
                href={`/products?category=${encodeURIComponent(primaryCategory.handle || primaryCategory.name)}`}
                className="hover:text-orange-700 transition-colors"
              >
                {primaryCategory.name}
              </Link>
            </>
          )}
          {!primaryCategory && productSet && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <span className="text-zinc-500">
                {productSet.set_type === 'bundle' ? 'Product Bundles' : 'Component Sets'}
              </span>
            </>
          )}
          <ChevronRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          <span className="text-zinc-900 font-medium truncate max-w-[360px]">
            {product.title}
          </span>
        </nav>

        {/* 2-Column Product Info Section */}
          <div className="grid grid-cols-2 gap-8 mb-8 items-start">
            {/* Left Column - Sticky Image Section */}
            <div className="sticky top-24 self-start">
              <ProductHeroSection
                images={allImages}
                productTitle={product.title || "Product"}
              />
            </div>

            {/* Right Column - Scrollable Content */}
            <div className="space-y-6">
              {/* Product Info Section */}
              <div className="bg-white rounded-xl border border-zinc-200/80 shadow-2xs px-5 sm:px-6 pt-7 sm:pt-8 pb-6 space-y-5">
                {/* Badges → Title → SKU → Description → Stars */}
                <TitleBadgesSection
                  title={product.title || ""}
                  sku={selectedVariant?.sku || (product as any).sku || null}
                  badges={badges}
                  description={product.description || ""}
                  rating={reviews.length > 0 ? averageRating : undefined}
                  reviewCount={reviews.length}
                  onClickReviews={scrollToReviews}
                />

                {/* Variant Selector */}
                {variants.length > 0 && (
                  <VariantSelector
                    variants={variants}
                    selectedVariants={selectedVariants}
                    selectedVariantTitle={getSelectedVariantTitle()}
                    onVariantChange={handleVariantChange}
                  />
                )}

                {/* Pricing Block (Commercial Quotation Available — adapted for Product Sets when applicable) */}
                <PricingBlockSection
                  price={price}
                  originalPrice={originalPrice}
                  onAddToCart={handleAddToCart}
                  onRequestQuote={handleRequestQuote}
                  actionDisabled={!allVariantsSelected || isOutOfStock}
                  isOutOfStock={isOutOfStock}
                  productId={product.id}
                  productName={product.title}
                  variantLabel={getSelectedVariantTitle() || null}
                  showProductPrice={product.show_storefront_price}
                  setInfo={
                    productSet
                      ? {
                          setType: productSet.set_type,
                          itemCount: productSet.items.length,
                          onAddSetToQuoteList: handleAddCompleteSet,
                          isAddingSet,
                        }
                      : undefined
                  }
                />

              </div>

              {/* Product Tabs: Description, Tech Specs, Reviews */}
              <ProductTabsSection
                description={product.description || ""}
                features={features}
                specifications={specifications}
                reviews={reviews}
                onScrollToReviews={scrollToReviews}
                onOpenReviewForm={handleOpenReviewForm}
              />
            </div>
          </div>

          {/* Full Width Sections Below */}
          <div className="space-y-8">
            {/* What's Included (Product Bundles & Component Sets only, placed before FBT) */}
            {productSet && (
              <WhatsIncludedSection productSet={productSet} />
            )}

            {/* Reviews Section - Full Width */}
            <ReviewsSection
              ref={reviewsSectionRef}
              reviews={reviews}
              productId={product.id}
              showReviewForm={showReviewForm}
              setShowReviewForm={setShowReviewForm}
            />

            {/* Frequently Bought Together */}
            {bundleProducts.length > 0 && (
              <FrequentlyBoughtTogetherSection
                mainProduct={product}
                bundleProducts={bundleProducts}
                onAddBundle={handleAddBundle}
              />
            )}

            {/* Related + Recently Viewed */}
            <RelatedRecentlyViewedSection
              relatedProducts={relatedProducts}
              catalogContext={catalogContext}
            />
          </div>
      </div>
    </div>
  )
}

