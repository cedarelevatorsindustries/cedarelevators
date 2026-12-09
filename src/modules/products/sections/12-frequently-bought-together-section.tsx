"use client"

import { useState } from "react"
import { Product } from "@/lib/types/domain"
import { Bookmark, Check, Package, LoaderCircle } from "lucide-react"
import { useUser } from "@/lib/auth/client"
import { useWishlist } from "@/lib/hooks/use-wishlist"
import { getOptimizedImageUrl } from "@/lib/media/image-url"
import { toast } from "sonner"

interface FrequentlyBoughtTogetherSectionProps {
  mainProduct: Product
  bundleProducts: Product[]
  onAddBundle?: () => void
  isMobile?: boolean
}

export default function FrequentlyBoughtTogetherSection({
  mainProduct,
  bundleProducts,
  isMobile = false
}: FrequentlyBoughtTogetherSectionProps) {
  const { user } = useUser()
  const { addItem, isInWishlist } = useWishlist()
  const [isAdding, setIsAdding] = useState(false)

  // Show up to 4 bundle products for mobile, 3 for desktop
  const limitedBundleProducts = bundleProducts.slice(0, isMobile ? 6 : 3)

  // All products including main product
  const allProducts = [mainProduct, ...limitedBundleProducts]

  // State for selected products (all selected by default)
  const [selectedProducts, setSelectedProducts] = useState<Set<string>>(
    new Set(allProducts.map(p => p.id))
  )

  if (bundleProducts.length === 0) return null

  // User type and pricing logic
  const isGuest = !user
  const accountType = user?.unsafeMetadata?.accountType as string | undefined
  const isBusiness = accountType === "business"
  const isVerified = user?.unsafeMetadata?.is_verified === true
  const showPrice = isBusiness && isVerified

  const toggleProduct = (productId: string) => {
    const newSelected = new Set(selectedProducts)
    if (newSelected.has(productId)) {
      newSelected.delete(productId)
    } else {
      newSelected.add(productId)
    }
    setSelectedProducts(newSelected)
  }

  // Calculate total price for selected products
  const totalPrice = allProducts.reduce((sum, product) => {
    if (selectedProducts.has(product.id)) {
      return sum + (product.variants?.[0]?.calculated_price?.calculated_amount || 0)
    }
    return sum
  }, 0)

  const selectedCount = selectedProducts.size

  const handleAddBundleToList = async () => {
    const itemsToAdd = allProducts.filter((p) => selectedProducts.has(p.id))
    if (itemsToAdd.length === 0) return

    setIsAdding(true)
    try {
      let addedCount = 0
      for (const product of itemsToAdd) {
        const variantId = product.variants?.[0]?.id || product.id || ""
        if (!variantId || isInWishlist(variantId)) continue
        const price =
          product.variants?.[0]?.calculated_price?.calculated_amount ||
          product.variants?.[0]?.price ||
          (product as any).price ||
          0
        await addItem(
          variantId,
          product.id,
          product.title || "",
          product.thumbnail || null,
          price
        )
        addedCount++
      }

      if (addedCount > 0) {
        toast.success(`Added ${addedCount} ${addedCount === 1 ? "item" : "items"} to your list`)
      } else {
        toast.info("Selected items are already in your list")
      }
    } catch (error) {
      console.error("Error adding bundle to list:", error)
      toast.error("Failed to add bundle to list")
    } finally {
      setIsAdding(false)
    }
  }

  return (
    <div className={`bg-white rounded-xl border border-zinc-200/85 shadow-2xs ${isMobile ? 'p-4' : 'p-5 lg:p-6'}`}>
      <h2 className={`font-semibold tracking-tight text-zinc-900 mb-5 ${isMobile ? 'text-base' : 'text-xl'}`}>
        Frequently Bought Together
      </h2>

      {/* Products Grid */}
      <div className={`${isMobile ? 'flex overflow-x-auto pb-4 gap-4 scrollbar-hide -mx-4 px-4 snap-x' : 'grid grid-cols-4 gap-4 mb-6'}`}>
        {allProducts.map((product) => {
          const productPrice = product.variants?.[0]?.calculated_price?.calculated_amount || 0
          const formattedPrice = productPrice ? `₹${Number(productPrice).toLocaleString("en-IN")}` : null
          const isSelected = selectedProducts.has(product.id)

          return (
            <div
              key={product.id}
              className={`group relative bg-gradient-to-b from-white to-zinc-50/70 border border-zinc-200/80 rounded-xl p-3 hover:border-orange-200 hover:shadow-xs transition-all duration-200 ${isMobile ? 'min-w-[160px] w-[160px] flex-shrink-0 snap-start' : ''
                }`}
            >
              {/* Product Image */}
              <div className={`aspect-square bg-white rounded-lg border border-zinc-100 relative overflow-hidden mb-2.5 transition-opacity ${!isSelected ? 'opacity-40' : ''
                }`}>
                {product.thumbnail ? (
                  <img
                    src={getOptimizedImageUrl(product.thumbnail, "card") || product.thumbnail}
                    alt={product.title || ""}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-contain p-2 group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-zinc-50/50">
                    <Package className="w-10 h-10 text-zinc-300" />
                  </div>
                )}

                {/* Checkbox - Inside Image, Top Left */}
                <button
                  onClick={() => toggleProduct(product.id)}
                  aria-label={`Select ${product.title || 'product'}`}
                  className={`absolute top-2.5 left-2.5 z-10 w-5 h-5 rounded-md border flex items-center justify-center transition-all shadow-xs ${isSelected
                    ? 'bg-orange-600 border-orange-600'
                    : 'bg-white/95 border-zinc-300 hover:border-orange-400'
                    }`}
                >
                  {isSelected && (
                    <Check className="w-3.5 h-3.5 text-white" />
                  )}
                </button>
              </div>

              {/* Product Content */}
              <div className={`space-y-1.5 transition-opacity ${!isSelected ? 'opacity-40' : ''}`}>
                {/* Title */}
                <h3 className={`${isMobile ? 'text-xs' : 'text-sm'} font-semibold text-zinc-900 line-clamp-2 leading-tight`}>
                  {product.title}
                </h3>

                {/* Description - Always show for all cards */}
                <p className={`text-zinc-500 line-clamp-2 ${isMobile ? 'text-[11px]' : 'text-xs'} min-h-[2rem]`}>
                  {product.description || "High-quality product for your needs"}
                </p>

                {/* Price - Only for verified business users */}
                {showPrice && formattedPrice && (
                  <p className={`font-bold text-zinc-900 ${isMobile ? 'text-xs' : 'text-sm'}`}>
                    {formattedPrice}
                  </p>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Add to Bundle Bar - Fixed at Bottom */}
      {selectedCount > 0 && (
        <div className="bg-gradient-to-r from-orange-50/90 via-amber-50/60 to-orange-50/40 rounded-xl p-3.5 sm:p-4 border border-orange-200/80">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs text-zinc-600 mb-0.5">
                {selectedCount} {selectedCount === 1 ? 'item' : 'items'} selected
              </p>
              {showPrice && totalPrice > 0 ? (
                <p className="text-xl font-bold text-zinc-900">
                  ₹{Number(totalPrice).toLocaleString("en-IN")}
                </p>
              ) : (
                <p className="text-sm sm:text-base font-semibold text-orange-700">
                  Request Quote for Bundle
                </p>
              )}
            </div>

            <button
              onClick={handleAddBundleToList}
              disabled={isAdding}
              className="h-9 px-4 bg-gradient-to-b from-orange-600 to-orange-700 hover:from-orange-700 hover:to-orange-800 text-white rounded-lg font-semibold disabled:opacity-60 transition-all flex items-center justify-center gap-1.5 shadow-xs text-xs sm:text-sm whitespace-nowrap"
            >
              {isAdding ? (
                <LoaderCircle className="w-4 h-4 animate-spin" />
              ) : (
                <Bookmark className="w-4 h-4" />
              )}
              {isAdding ? "Adding..." : "Add Bundle"}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

