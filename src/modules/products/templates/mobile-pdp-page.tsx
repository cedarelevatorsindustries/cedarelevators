
"use client"

import { useState, useEffect, useRef, useTransition } from "react"
import { Product } from "@/lib/types/domain"
import { useUser } from "@/lib/auth/client"
import { useUserPricing } from "@/lib/hooks/useUserPricing"
import { usePriceVisibility } from "@/lib/hooks/use-price-visibility"
import { isStorefrontPriceVisible } from "@/lib/utils/price-visibility"
import { ChevronLeft, Share2, Heart, ShoppingCart, MessageSquare, Package, Check } from "lucide-react"
import Link from "next/link"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

// Sections
import TitleBadgesSection from "../sections/02-title-badges-section"
import PricingBlockSection from "../sections/04-pricing-block-section"
import ProductTabsSection from "../sections/14-product-tabs-section"
import ReviewsSection from "../sections/15-reviews-section"
import FrequentlyBoughtTogetherSection from "../sections/12-frequently-bought-together-section"
import RelatedRecentlyViewedSection from "../sections/13-related-recently-viewed-section"

// Import actions
import { addItemToCart } from "@/lib/actions/cart"
import { useAddToCart } from "@/lib/hooks/use-cart-query"

import { toggleFavorite, checkIsFavorite } from "@/lib/actions/user-lists"
import { addToQuoteBasket } from "@/lib/actions/quote-basket"

import { Review } from "@/lib/actions/reviews"
import { resolveInitialVariantSelection } from "@/lib/utils/variant-search"
import { useWishlist } from "@/lib/hooks/use-wishlist"
import WhatsIncludedSection from "../sections/whats-included-section"
import type { ProductSetWithItems } from "@/lib/types/product-sets"

interface CatalogContext {
  from?: string
  category?: string
  application?: string
  search?: string
  variant?: string
  sku?: string
}

interface MobileProductDetailPageProps {
  product: Product
  productSet?: ProductSetWithItems
  relatedProducts?: Product[]
  bundleProducts?: Product[]
  catalogContext?: CatalogContext
  reviews?: Review[]
}

function MobileVariantGroupSelector({
  variantGroup,
  selectedValue = "",
  onSelect
}: {
  variantGroup: any
  selectedValue?: string
  onSelect?: (value: string) => void
}) {
  const [internalSelected, setInternalSelected] = useState(selectedValue)
  const selectedVariant = onSelect ? selectedValue : internalSelected

  const handleSelect = (optionId: string) => {
    setInternalSelected(optionId)
    onSelect?.(optionId)
  }

  return (
    <div key={variantGroup.type} className="space-y-3">
      <h3 className="text-xs font-bold text-gray-900 tracking-wide uppercase">
        {variantGroup.type}
      </h3>

      <div className="flex flex-wrap gap-2">
        {variantGroup.options.map((option: any) => {
          const isSelected = selectedVariant === option.id
          const isDisabled = !option.inStock

          return (
            <button
              key={option.id}
              onClick={() => !isDisabled && handleSelect(option.id)}
              disabled={isDisabled}
              className={`
                relative px-4 py-1.5 rounded-full font-medium text-xs sm:text-sm transition-all
                ${isSelected
                  ? "bg-orange-50/90 text-orange-800 border-2 border-orange-500 shadow-2xs"
                  : "bg-white text-zinc-700 border border-zinc-300 hover:border-orange-300"
                }
                ${isDisabled
                  ? "opacity-40 cursor-not-allowed"
                  : "cursor-pointer"
                }
              `}
            >
              {isSelected && (
                <Check className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-orange-600" />
              )}
              <span className={isSelected ? "ml-3.5" : ""}>{option.value}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default function MobileProductDetailPage({
  product,
  productSet,
  relatedProducts = [],
  bundleProducts = [],
  catalogContext,
  reviews = []
}: MobileProductDetailPageProps) {
  const { user } = useUser()
  const router = useRouter()
  const addToCartMutation = useAddToCart()
  const reviewsSectionRef = useRef<HTMLDivElement>(null)
  const [showReviewForm, setShowReviewForm] = useState(false)
  const imageScrollRef = useRef<HTMLDivElement>(null)
  const fullScreenScrollRef = useRef<HTMLDivElement>(null)
  const [currentImageIndex, setCurrentImageIndex] = useState(0)
  const ctaSectionRef = useRef<HTMLDivElement>(null)
  const [showFloatingBar, setShowFloatingBar] = useState(false)
  const { initialVariant, initialOptions } = resolveInitialVariantSelection(
    product.variants as any[],
    catalogContext?.variant,
    catalogContext?.sku
  )
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>(initialOptions)
  const [isFavorite, setIsFavorite] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [isAddingSet, setIsAddingSet] = useState(false)
  const { addItems } = useWishlist()
  const [isFullScreenOpen, setIsFullScreenOpen] = useState(false)
  const [fullScreenImageIndex, setFullScreenImageIndex] = useState(0)

  // User type and pricing logic - Use hook for correct pricing visibility
  const { userType, isVerified, canSeePrices } = useUserPricing()
  const { showPrices: globalShowPrices } = usePriceVisibility()
  const isGuest = userType === 'guest'
  const isBusiness = userType === 'business'
  const showPrice = canSeePrices && isStorefrontPriceVisible(globalShowPrices, product.show_storefront_price)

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
        { label: "Category", value: (product as any).category || product.category_id || "Elevator Component" }
      ]
  // const reviews = product.metadata?.reviews as any[] || []
  const features = product.tags || []

  // Transform variants from product.variants using options JSONB
  const variants = product.variants ? (() => {
    const groups: Record<string, Set<string>> = {}

    product.variants.forEach((v: any) => {
      if (v.options && typeof v.options === 'object') {
        Object.entries(v.options).forEach(([key, value]) => {
          if (!groups[key]) groups[key] = new Set()
          groups[key].add(value as string)
        })
      }
    })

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

  // Check if all variants are selected
  const allVariantsSelected = variants.length === 0 ||
    variants.every((variantGroup: any) => selectedVariants[variantGroup.type])

  // Back URL
  const getBackUrl = () => {
    if (catalogContext?.category) return `/catalog?category=${catalogContext.category}`
    if (catalogContext?.application) return `/catalog?application=${catalogContext.application}`
    if (catalogContext?.search) return `/catalog?search=${catalogContext.search}`
    return "/catalog"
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

  // Handlers
  const handleAddToCart = (quantity: number) => {
    addToCartMutation.mutate({
      productId: product.id,
      quantity
    })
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

    // Add variant_id if a variant is selected (mobile uses selectedVariants state)
    if (Object.keys(selectedVariants).length > 0) {
      const matchingVariant = product.variants?.find((v: any) => {
        if (!v.options) return false
        return Object.entries(selectedVariants).every(([key, value]) => v.options[key] === value)
      })
      if (matchingVariant && matchingVariant.id !== product.id) {
        params.set('variantId', matchingVariant.id)
      }
    } else if (product.variants?.length === 1 && product.variants[0]?.id && product.variants[0].id !== product.id) {
      params.set('variantId', product.variants[0].id)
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
        // Use mutation for main product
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
    if (reviews.length === 0) {
      setShowReviewForm(true)
    }
    setTimeout(() => {
      reviewsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 50)
  }

  const handleOpenReviewForm = () => {
    setShowReviewForm(true)
    setTimeout(() => {
      reviewsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 50)
  }

  // Track image scroll
  useEffect(() => {
    const scrollContainer = imageScrollRef.current
    if (!scrollContainer) return

    const handleImageScroll = () => {
      const scrollLeft = scrollContainer.scrollLeft
      const width = scrollContainer.offsetWidth
      const index = Math.round(scrollLeft / width)
      setCurrentImageIndex(index)
    }

    scrollContainer.addEventListener('scroll', handleImageScroll)
    return () => scrollContainer.removeEventListener('scroll', handleImageScroll)
  }, [])

  // Track scroll to show/hide floating bar after CTA section
  useEffect(() => {
    const handleScroll = () => {
      if (ctaSectionRef.current) {
        const rect = ctaSectionRef.current.getBoundingClientRect()
        // Show floating bar when CTA section is scrolled past
        setShowFloatingBar(rect.bottom < 0)
      }
    }

    window.addEventListener('scroll', handleScroll)
    handleScroll() // Check initial state
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  // Sync full-screen carousel scroll with image index
  useEffect(() => {
    if (isFullScreenOpen && fullScreenScrollRef.current) {
      const scrollLeft = fullScreenImageIndex * fullScreenScrollRef.current.offsetWidth
      fullScreenScrollRef.current.scrollTo({
        left: scrollLeft,
        behavior: 'smooth'
      })
    }
  }, [fullScreenImageIndex, isFullScreenOpen])

  return (
    <>
      <style jsx global>{`
  .scrollbar - hide {
  -ms - overflow - style: none;
  scrollbar - width: none;
}
        .scrollbar - hide:: -webkit - scrollbar {
  display: none;
}
        .pb - safe {
  padding - bottom: env(safe - area - inset - bottom);
}
`}</style>

      <div className="bg-gray-50">
        {/* Mobile Hero Image Carousel - Full Screen */}
        <div className="relative">
          {/* Mobile Header Overlay */}
          <div className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-4 py-3">
            <Link href={getBackUrl()} className="p-2 -ml-2 bg-black/30 backdrop-blur-sm hover:bg-black/40 rounded-lg transition-colors">
              <ChevronLeft size={24} className="text-white" />
            </Link>
            <div className="flex items-center gap-2">
              <button
                onClick={handleShare}
                className="p-2 bg-black/30 backdrop-blur-sm hover:bg-black/40 rounded-lg transition-colors"
              >
                <Share2 size={20} className="text-white" />
              </button>
              <button
                onClick={handleWishlist}
                className="p-2 bg-black/30 backdrop-blur-sm hover:bg-black/40 rounded-lg transition-colors"
              >
                <Heart size={20} className="text-white" />
              </button>
            </div>
          </div>

          {/* Dark Gradient Overlay for Header Visibility */}
          <div
            className="absolute top-0 left-0 right-0 h-32 z-10"
            style={{
              background: 'linear-gradient(to bottom, rgba(0, 0, 0, 0.6) 0%, rgba(0, 0, 0, 0.4) 50%, transparent 100%)'
            }}
            aria-hidden="true"
          />

          {/* Image Carousel */}
          <div
            ref={imageScrollRef}
            className="flex overflow-x-auto snap-x snap-mandatory scrollbar-hide"
          >
            {allImages.length > 0 ? (
              allImages.map((image, i) => (
                <div key={i} className="flex-shrink-0 w-full snap-center">
                  <div
                    className="aspect-[3/4] bg-white relative cursor-pointer"
                    onClick={() => {
                      setFullScreenImageIndex(i)
                      setIsFullScreenOpen(true)
                    }}
                  >
                    <img
                      src={image}
                      alt={`${product.title} - View ${i + 1}`}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                        const placeholder = e.currentTarget.nextElementSibling as HTMLElement;
                        if (placeholder) placeholder.style.display = 'flex';
                      }}
                    />
                    <div className="hidden w-full h-full absolute inset-0 items-center justify-center bg-gray-100">
                      <Package className="w-24 h-24 text-gray-300" />
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="flex-shrink-0 w-full snap-center">
                <div className="aspect-square bg-gray-100 relative flex items-center justify-center">
                  <Package className="w-24 h-24 text-gray-300" />
                </div>
              </div>
            )}
          </div>

          {/* Indicators */}
          <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-1.5 z-10">
            {allImages.map((_, i) => (
              <button
                key={i}
                onClick={() => {
                  imageScrollRef.current?.scrollTo({
                    left: i * (imageScrollRef.current?.offsetWidth || 0),
                    behavior: 'smooth'
                  })
                }}
                className={`h-1.5 rounded-full transition-all ${i === currentImageIndex ? "bg-white w-6" : "bg-white/50 w-1.5"
                  }`}
                aria-label={`Go to image ${i + 1}`}
              />
            ))}
          </div>

          {/* Thumbnail Gallery */}
          {allImages.length > 1 && (
            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent pt-16 pb-4 px-4">
              <div className="flex gap-2 overflow-x-auto scrollbar-hide">
                {allImages.map((image, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      imageScrollRef.current?.scrollTo({
                        left: i * (imageScrollRef.current?.offsetWidth || 0),
                        behavior: 'smooth'
                      })
                    }}
                    className={`flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden border-2 transition-all ${i === currentImageIndex
                      ? 'border-white opacity-100 scale-105'
                      : 'border-white/30 opacity-60'
                      }`}
                  >
                    <img
                      src={image}
                      alt={`Thumbnail ${i + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Full-Screen Image Viewer Modal */}
        {isFullScreenOpen && (
          <div className="fixed inset-0 bg-black z-[100] flex flex-col">
            {/* Header */}
            <div className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between px-4 py-3 bg-gradient-to-b from-black/80 to-transparent">
              <button
                onClick={() => setIsFullScreenOpen(false)}
                className="p-2 hover:bg-white/10 rounded-lg transition-colors"
              >
                <ChevronLeft size={24} className="text-white" />
              </button>
              <span className="text-white text-sm font-medium">
                {fullScreenImageIndex + 1} / {allImages.length}
              </span>
              <div className="w-10" /> {/* Spacer for centering */}
            </div>

            {/* Image Carousel */}
            <div
              ref={fullScreenScrollRef}
              className="flex-1 flex items-center overflow-x-auto snap-x snap-mandatory scrollbar-hide"
            >
              {allImages.map((image, i) => (
                <div key={i} className="flex-shrink-0 w-full h-full snap-center flex items-center justify-center">
                  <img
                    src={image}
                    alt={`${product.title} - View ${i + 1}`}
                    className="max-w-full max-h-full object-contain"
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect()
                      const clickX = e.clientX - rect.left
                      const width = rect.width

                      if (clickX < width / 3 && fullScreenImageIndex > 0) {
                        // Click left third - previous image
                        setFullScreenImageIndex(fullScreenImageIndex - 1)
                      } else if (clickX > (width * 2) / 3 && fullScreenImageIndex < allImages.length - 1) {
                        // Click right third - next image
                        setFullScreenImageIndex(fullScreenImageIndex + 1)
                      }
                    }}
                  />
                </div>
              ))}
            </div>

            {/* Navigation Arrows */}
            {fullScreenImageIndex > 0 && (
              <button
                onClick={() => setFullScreenImageIndex(fullScreenImageIndex - 1)}
                className="absolute left-4 top-1/2 -translate-y-1/2 p-3 bg-black/50 hover:bg-black/70 rounded-full transition-colors"
              >
                <ChevronLeft size={24} className="text-white" />
              </button>
            )}
            {fullScreenImageIndex < allImages.length - 1 && (
              <button
                onClick={() => setFullScreenImageIndex(fullScreenImageIndex + 1)}
                className="absolute right-4 top-1/2 -translate-y-1/2 p-3 bg-black/50 hover:bg-black/70 rounded-full transition-colors"
              >
                <ChevronLeft size={24} className="text-white rotate-180" />
              </button>
            )}

            {/* Thumbnail Strip at Bottom */}
            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent pt-8 pb-4 px-4">
              <div className="flex gap-2 overflow-x-auto scrollbar-hide justify-center">
                {allImages.map((image, i) => (
                  <button
                    key={i}
                    onClick={() => setFullScreenImageIndex(i)}
                    className={`flex-shrink-0 w-14 h-14 rounded-lg overflow-hidden border-2 transition-all ${i === fullScreenImageIndex
                      ? 'border-white opacity-100'
                      : 'border-white/30 opacity-50'
                      }`}
                  >
                    <img
                      src={image}
                      alt={`Thumbnail ${i + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Main Content */}
        <div className="px-4 pt-6 pb-4 space-y-6">
          {/* Product Info - Order: Badges → Title → Description → SKU → Stars → Price → Buttons */}
          <div className="bg-white -mx-4 px-4 py-4 space-y-4">
            <TitleBadgesSection
              title={product.title || ""}
              sku={selectedVariant?.sku || (product as any).sku || null}
              badges={badges}
              description={product.description || ""}
              rating={reviews.length > 0 ? reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length : undefined}
              reviewCount={reviews.length}
              onClickReviews={scrollToReviews}
            />
          </div>

          {/* Variant Selector - Under Name and Description */}
          {variants.length > 0 && (
            <div className="bg-white -mx-4 px-4 py-5 space-y-5">
              {variants.map((variantGroup) => (
                <MobileVariantGroupSelector
                  key={variantGroup.type}
                  variantGroup={variantGroup}
                  selectedValue={selectedVariants[variantGroup.type] || ""}
                  onSelect={(val) =>
                    setSelectedVariants((prev) => ({ ...prev, [variantGroup.type]: val }))
                  }
                />
              ))}
            </div>
          )}

          {/* Pricing Block (Commercial Quotation Available — adapted for Product Sets when applicable) */}
          <div className="bg-white -mx-4 px-4 py-4">
            <PricingBlockSection
              price={price}
              originalPrice={originalPrice}
              onAddToCart={handleAddToCart}
              onRequestQuote={handleRequestQuote}
              isMobile={true}
              actionDisabled={isOutOfStock}
              isOutOfStock={isOutOfStock}
              productId={product.id}
              productName={product.title}
              variantLabel={selectedVariant?.title || null}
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



          {/* Product Tabs: Description, Attributes, Reviews */}
          <ProductTabsSection
            description={product.description || ""}
            features={features}
            specifications={specifications}
            reviews={reviews}
            onScrollToReviews={scrollToReviews}
            onOpenReviewForm={handleOpenReviewForm}
          />

          {/* What's Included (Product Bundles & Component Sets only, placed before FBT) */}
          {productSet && (
            <WhatsIncludedSection productSet={productSet} isMobile={true} />
          )}

          {/* Frequently Bought Together */}
          {bundleProducts.length > 0 && (
            <FrequentlyBoughtTogetherSection
              mainProduct={product}
              bundleProducts={bundleProducts}
              onAddBundle={handleAddBundle}
              isMobile={true}
            />
          )}

          {/* Reviews Section - Full Detail */}
          <ReviewsSection
            ref={reviewsSectionRef}
            reviews={reviews}
            productId={product.id}
            showReviewForm={showReviewForm}
            setShowReviewForm={setShowReviewForm}
          />

          {/* Related + Recently Viewed */}
          <RelatedRecentlyViewedSection
            relatedProducts={relatedProducts}
            catalogContext={catalogContext}
            isMobile={true}
          />
        </div>

        {/* Floating Bottom Bar - Shows after scrolling past CTA section */}
        <div
          className={`fixed bottom - 0 left - 0 right - 0 bg - white border - t border - gray - 200 shadow - lg transition - transform duration - 300 z - 50 ${showFloatingBar ? 'translate-y-0' : 'translate-y-full'
            } `}
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          <div className="px-4 py-3">
            <div className="flex items-center gap-3">
              {/* Price Info */}
              <div className="flex-1">
                {showPrice && price ? (
                  <>
                    <p className="text-xs text-gray-500">Price</p>
                    <p className="text-lg font-bold text-gray-900">
                      ₹{Number(price).toLocaleString("en-IN")}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-xs text-gray-500">Commercial</p>
                    <p className="text-sm font-semibold text-orange-600">
                      Price on Request
                    </p>
                  </>
                )}
              </div>

              {/* Phase 1 Action Buttons */}
              <div className="flex gap-2">
                <a
                  href={`https://wa.me/917871731844?text=${encodeURIComponent(
                    `Hi Cedar Elevators, I am inquiring about product: ${product.title}`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2.5 bg-green-50 text-green-700 border border-green-200 rounded-lg font-semibold hover:bg-green-100 transition-colors flex items-center gap-1.5 text-xs"
                >
                  WhatsApp
                </a>

                <button
                  onClick={() => handleRequestQuote(1)}
                  className="px-4 py-2.5 bg-orange-600 text-white rounded-lg font-semibold hover:bg-orange-700 transition-colors flex items-center gap-1.5 text-sm shadow-sm"
                >
                  <MessageSquare className="w-4 h-4" />
                  Request Quote
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

