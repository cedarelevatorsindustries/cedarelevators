'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowDown, BookmarkPlus, Check, Loader2, Package } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { CopyableSku } from '@/components/common/copyable-sku'
import { useWishlist } from '@/lib/hooks/use-wishlist'
import { getOptimizedImageUrl } from '@/lib/media/image-url'
import type { Product } from '@/lib/types/domain'

interface ElevatorTypeConfigurationViewProps {
  activeType: {
    id: string
    title?: string
    name?: string
    slug: string
    sku?: string | null
    subtitle?: string | null
    description?: string | null
    banner_image?: string | null
    thumbnail_image?: string | null
  }
  products: Array<Product & { elevator_type_quantity?: number }>
}

export function ElevatorTypeConfigurationView({
  activeType,
  products,
}: ElevatorTypeConfigurationViewProps) {
  const { addItems } = useWishlist()
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(products.map((p) => p.id))
  )
  const [isAdding, setIsAdding] = useState(false)

  const title = activeType.title || activeType.name || 'Elevator Type Configuration'
  const description =
    activeType.description ||
    activeType.subtitle ||
    'Predefined elevator configuration with the components associated with this elevator type.'
  const heroImage =
    activeType.banner_image || activeType.thumbnail_image || '/images/image.png'

  const allSelected = products.length > 0 && selectedIds.size === products.length
  const selectedCount = selectedIds.size

  const selectedProducts = useMemo(
    () => products.filter((p) => selectedIds.has(p.id)),
    [products, selectedIds]
  )

  const toggleProduct = (productId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(productId)) {
        next.delete(productId)
      } else {
        next.add(productId)
      }
      return next
    })
  }

  const handleToggleAll = () => {
    if (allSelected) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(products.map((p) => p.id)))
    }
  }

  const handleBulkAddToQuoteList = async () => {
    if (selectedProducts.length === 0 || isAdding) return
    setIsAdding(true)
    try {
      const payload = selectedProducts.map((product) => ({
        product_id: product.id,
        variant_id: product.variants?.[0]?.id || product.id,
        quantity: Math.max(1, Number(product.elevator_type_quantity) || 1),
        notes: `Elevator Type: ${title}`,
      }))
      const res = await addItems(payload)
      const totalHandled = res.addedCount + res.updatedCount
      if (totalHandled > 0) {
        toast.success(
          `Added ${totalHandled} ${totalHandled === 1 ? 'component' : 'components'} from "${title}" to your Quote List`
        )
      } else {
        toast.info('No eligible active products were available to add.')
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Failed to add selected products to Quote List'
      )
    } finally {
      setIsAdding(false)
    }
  }

  const scrollToIncluded = () => {
    const el = document.getElementById('included-products-section')
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  const bulkButtonLabel = allSelected
    ? 'Add All to Quote List'
    : `Add Selected (${selectedCount}) to Quote List`

  return (
    <div className="min-h-screen bg-[#FAF9F6] pt-[72px] pb-20">
      {/* Hero Banner */}
      <section className="relative w-full h-[280px] sm:h-[340px] lg:h-[380px] overflow-hidden bg-zinc-900">
        <img
          src={getOptimizedImageUrl(heroImage, 'banner') || heroImage}
          alt={title}
          className="w-full h-full object-cover opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/45 to-black/25" />

        <div className="absolute inset-0 max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col justify-end pb-8 sm:pb-10">
          <div className="flex flex-wrap items-center gap-2.5 mb-2">
            <p className="type-eyebrow text-orange-400">Predefined Configuration</p>
            {activeType.sku && (
              <CopyableSku sku={activeType.sku} label="SKU:" size="xs" pill />
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight text-white max-w-3xl">
            {title}
          </h1>
          <p className="text-sm sm:text-base text-zinc-200 mt-2 max-w-2xl line-clamp-2">
            {description}
          </p>
          <div className="mt-5">
            <Button
              type="button"
              onClick={scrollToIncluded}
              className="bg-orange-700 hover:bg-orange-800 text-white shadow-sm"
            >
              <span>View Included Products</span>
              <ArrowDown className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </div>
      </section>

      {/* Included Products Selection Section */}
      <section
        id="included-products-section"
        className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10"
      >
        {/* Selection Toolbar + Single Bulk Quote List Action */}
        <div className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-5 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-semibold text-gray-900">
              Included Components ({products.length})
            </h2>
            <p className="text-xs sm:text-sm text-gray-600">
              {selectedCount} of {products.length} selected for quotation. Uncheck any items you do not need.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {products.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleToggleAll}
                className="text-xs border-gray-300"
              >
                {allSelected ? 'Deselect All' : 'Select All'}
              </Button>
            )}

            <Button
              type="button"
              onClick={handleBulkAddToQuoteList}
              disabled={selectedCount === 0 || isAdding}
              className="bg-orange-700 hover:bg-orange-800 text-white shadow-sm disabled:opacity-50"
            >
              {isAdding ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Adding to Quote List...
                </>
              ) : (
                <>
                  <BookmarkPlus className="w-4 h-4 mr-2" />
                  {bulkButtonLabel}
                </>
              )}
            </Button>
          </div>
        </div>

        {products.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center">
            <Package className="w-10 h-10 text-gray-300 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-900">
              No components mapped to this elevator type yet
            </p>
            <p className="text-xs text-gray-500 mt-1">
              Check back soon or browse the full product catalogue.
            </p>
            <Link
              href="/products"
              className="inline-flex mt-4 text-sm font-medium text-orange-700 hover:underline"
            >
              Browse All Products
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
            {products.map((product) => {
              const isChecked = selectedIds.has(product.id)
              const qty = Math.max(1, Number(product.elevator_type_quantity) || 1)
              const sku = (product as any).sku as string | undefined

              return (
                <div
                  key={product.id}
                  className={`relative rounded-2xl border p-4 transition-all bg-white flex flex-col gap-3 ${
                    isChecked
                      ? 'border-orange-500 ring-1 ring-orange-500/20 shadow-xs'
                      : 'border-gray-200 opacity-75'
                  }`}
                >
                  {/* Individual Selection Checkbox */}
                  <div className="flex items-start justify-between gap-2">
                    <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleProduct(product.id)}
                        className="sr-only"
                        aria-label={`Include ${product.title} in quotation`}
                      />
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                          isChecked
                            ? 'bg-orange-700 border-orange-700 text-white'
                            : 'bg-white border-gray-300'
                        }`}
                      >
                        {isChecked && <Check className="w-3.5 h-3.5" />}
                      </span>
                      <span className="text-xs font-medium text-gray-700">
                        {isChecked ? 'Included' : 'Excluded'}
                      </span>
                    </label>

                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-orange-50 text-orange-800 border border-orange-200">
                      Qty: {qty}
                    </span>
                  </div>

                  {/* Product Image */}
                  <Link
                    href={`/products/${product.handle}`}
                    className="aspect-square rounded-xl bg-gray-50 overflow-hidden flex items-center justify-center border border-gray-100"
                  >
                    {product.thumbnail ? (
                      <img
                        src={getOptimizedImageUrl(product.thumbnail, 'card') || product.thumbnail}
                        alt={product.title}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Package className="w-12 h-12 text-gray-300" />
                    )}
                  </Link>

                  {/* Product Info */}
                  <div className="space-y-1.5 flex-1">
                    <Link
                      href={`/products/${product.handle}`}
                      className="text-sm font-medium text-gray-900 hover:text-orange-700 line-clamp-2 block"
                    >
                      {product.title}
                    </Link>

                    {sku && <CopyableSku sku={sku} label="SKU:" size="xs" pill />}

                    {product.description && (
                      <p className="text-xs text-gray-500 line-clamp-2">
                        {product.description}
                      </p>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
