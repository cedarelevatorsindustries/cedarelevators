import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import { ProductDetailView } from '@/modules/admin/product-detail/product-detail-view'
import { getProductWithVariants } from '@/lib/actions/products'
import { getStoreSettings } from '@/lib/services/settings'

interface ProductDetailPageProps {
  params: Promise<{ id: string }>
}

export default async function ProductDetailPage({ params }: ProductDetailPageProps) {
  try {
    const { id } = await params
    const [product, storeSettings] = await Promise.all([
      getProductWithVariants(id, true),
      getStoreSettings().catch(() => null),
    ])

    if (!product) {
      notFound()
    }

    const globalShowPrices = storeSettings?.data?.show_product_prices ?? true
    const hiddenPriceMessage =
      storeSettings?.data?.hidden_price_message ||
      'Price on request. Contact us for a quotation.'

    return (
      <Suspense fallback={<ProductDetailSkeleton />}>
        <ProductDetailView
          product={product}
          variants={product.product_variants || []}
          globalShowPrices={globalShowPrices}
          hiddenPriceMessage={hiddenPriceMessage}
        />
      </Suspense>
    )
  } catch (error) {
    console.error('Error in ProductDetailPage:', error)
    notFound()
  }
}

function ProductDetailSkeleton() {
  return (
    <div className="space-y-5">
      <div className="h-20 bg-white border border-[#EAE8E2] rounded-xl animate-pulse" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 space-y-5">
          <div className="h-56 bg-white border border-[#EAE8E2] rounded-xl animate-pulse" />
          <div className="h-36 bg-white border border-[#EAE8E2] rounded-xl animate-pulse" />
          <div className="h-48 bg-white border border-[#EAE8E2] rounded-xl animate-pulse" />
        </div>
        <div className="lg:col-span-4 space-y-5">
          <div className="h-64 bg-white border border-[#EAE8E2] rounded-xl animate-pulse" />
          <div className="h-40 bg-white border border-[#EAE8E2] rounded-xl animate-pulse" />
          <div className="h-32 bg-white border border-[#EAE8E2] rounded-xl animate-pulse" />
        </div>
      </div>
    </div>
  )
}
