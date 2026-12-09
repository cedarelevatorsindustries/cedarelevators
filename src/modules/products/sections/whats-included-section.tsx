'use client'

import { useState } from 'react'
import Link from 'next/link'
import { BookmarkPlus, Loader2, Package } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { CopyableSku } from '@/components/common/copyable-sku'
import { useWishlist } from '@/lib/hooks/use-wishlist'
import { getOptimizedImageUrl } from '@/lib/media/image-url'
import type { ProductSetWithItems } from '@/lib/types/product-sets'

interface WhatsIncludedSectionProps {
  productSet: ProductSetWithItems
  isMobile?: boolean
}

export default function WhatsIncludedSection({
  productSet,
  isMobile = false,
}: WhatsIncludedSectionProps) {
  const { addItems } = useWishlist()
  const [isAdding, setIsAdding] = useState(false)

  const activeItems = (productSet.items || []).filter(
    (item) => item.product && item.product.status === 'active'
  )

  if (activeItems.length === 0) {
    return null
  }

  const handleAddCompleteSet = async () => {
    if (isAdding) return
    setIsAdding(true)
    try {
      const payload = activeItems.map((item) => ({
        product_id: item.product_id,
        variant_id: item.product?.variants?.[0]?.id || item.product_id,
        quantity: Math.max(1, item.quantity),
        notes: `${productSet.set_type === 'bundle' ? 'Bundle' : 'Component Set'}: ${productSet.name}`,
      }))

      const result = await addItems(payload)
      const totalHandled = result.addedCount + result.updatedCount
      if (totalHandled > 0) {
        toast.success(
          `Added complete set "${productSet.name}" (${totalHandled} ${
            totalHandled === 1 ? 'product' : 'products'
          }) to your Quote List`
        )
      } else {
        toast.info('No eligible active products were available to add.')
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Failed to add complete set to Quote List'
      )
    } finally {
      setIsAdding(false)
    }
  }

  return (
    <section
      aria-labelledby="whats-included-heading"
      className={`bg-white rounded-xl border border-zinc-200/85 shadow-2xs ${isMobile ? 'p-4' : 'p-5 lg:p-6'}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-5 border-b border-zinc-100">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge
              variant="outline"
              className="border-orange-200/80 bg-gradient-to-r from-orange-50 to-amber-50 text-orange-800 text-[11px]"
            >
              {productSet.set_type === 'bundle' ? 'Product Bundle' : 'Component Set'}
            </Badge>
            <span className="text-xs text-zinc-500">
              {activeItems.length} {activeItems.length === 1 ? 'component' : 'components'}
            </span>
          </div>
          <h2
            id="whats-included-heading"
            className={`font-semibold tracking-tight text-zinc-900 ${isMobile ? 'text-base' : 'text-xl'}`}
          >
            What&apos;s Included
          </h2>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={handleAddCompleteSet}
          disabled={isAdding}
          className="h-9 px-4 text-xs sm:text-sm bg-gradient-to-b from-orange-600 to-orange-700 hover:from-orange-700 hover:to-orange-800 text-white shadow-xs shrink-0"
        >
          {isAdding ? (
            <>
              <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
              Adding Set...
            </>
          ) : (
            <>
              <BookmarkPlus className="w-3.5 h-3.5 mr-1.5" />
              Add Complete Set to Quote List
            </>
          )}
        </Button>
      </div>

      <div className={`grid gap-3.5 ${isMobile ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'}`}>
        {activeItems.map((item) => {
          const prod = item.product!
          return (
            <div
              key={item.product_id}
              className="flex items-center gap-3 p-3 rounded-xl border border-zinc-200/80 bg-gradient-to-b from-white to-zinc-50/70 hover:border-orange-200 transition-colors"
            >
              <Link
                href={`/products/${prod.slug}`}
                className="w-16 h-16 rounded-lg bg-white border border-gray-200 overflow-hidden shrink-0 flex items-center justify-center"
              >
                {prod.thumbnail_url ? (
                  <img
                    src={getOptimizedImageUrl(prod.thumbnail_url, 'thumbnail') || prod.thumbnail_url}
                    alt={prod.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Package className="w-6 h-6 text-gray-400" />
                )}
              </Link>

              <div className="flex-1 min-w-0 space-y-1">
                <Link
                  href={`/products/${prod.slug}`}
                  className="text-sm font-medium text-gray-900 hover:text-orange-700 line-clamp-2 block"
                >
                  {prod.name}
                </Link>
                {prod.sku && (
                  <CopyableSku sku={prod.sku} label="SKU:" size="xs" pill />
                )}
                <p className="text-xs font-semibold text-orange-800">
                  Qty: {item.quantity}
                </p>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
