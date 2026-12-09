import Link from 'next/link'
import { ArrowUpRight, Boxes, Package } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { getOptimizedImageUrl } from '@/lib/media/image-url'
import type { ProductSetWithItems } from '@/lib/types/product-sets'

export function ProductSetsShowcase({ sets }: { sets: ProductSetWithItems[] }) {
  if (!sets || sets.length === 0) return null

  return (
    <section className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Boxes className="w-5 h-5 text-orange-700" />
          <h2 className="text-lg sm:text-xl font-semibold text-gray-900">
            Product Bundles &amp; Component Sets
          </h2>
        </div>
        <span className="text-xs text-gray-500">{sets.length} available</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {sets.map((set) => {
          const cover =
            set.image_url ||
            set.items.find((i) => i.product?.thumbnail_url)?.product?.thumbnail_url ||
            null

          return (
            <Link
              key={set.id}
              href={`/products/${set.slug}`}
              className="group bg-white rounded-2xl border border-gray-200 p-4 hover:border-orange-300 hover:shadow-sm transition-all flex flex-col gap-3"
            >
              <div className="aspect-[4/3] rounded-xl bg-gray-50 overflow-hidden flex items-center justify-center border border-gray-100">
                {cover ? (
                  <img
                    src={getOptimizedImageUrl(cover, 'card') || cover}
                    alt={set.name}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                  />
                ) : (
                  <Package className="w-10 h-10 text-gray-300" />
                )}
              </div>

              <div className="space-y-1.5 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <Badge
                    variant="outline"
                    className="text-[10px] border-orange-200 bg-orange-50 text-orange-800"
                  >
                    {set.set_type === 'bundle' ? 'Product Bundle' : 'Component Set'}
                  </Badge>
                  <span className="text-[11px] text-gray-500">
                    {set.items.length} {set.items.length === 1 ? 'item' : 'items'}
                  </span>
                </div>

                <h3 className="text-sm font-semibold text-gray-900 group-hover:text-orange-700 line-clamp-1">
                  {set.name}
                </h3>

                {set.description && (
                  <p className="text-xs text-gray-500 line-clamp-2">{set.description}</p>
                )}
              </div>

              <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-xs font-medium text-orange-700">
                <span>View Included Components</span>
                <ArrowUpRight className="w-4 h-4" />
              </div>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
