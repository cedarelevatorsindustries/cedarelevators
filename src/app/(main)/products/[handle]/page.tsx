/**
 * Product Detail Page
 * Consolidated PDP using unified product card and components
 */

import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import ProductDetailPage from '@/modules/products/templates/desktop-pdp-page'
import MobileProductDetailPage from '@/modules/products/templates/mobile-pdp-page'
import { getProductByHandle, listProducts } from '@/lib/data/products'
import { getActiveProductSetBySlug } from '@/lib/actions/product-sets'
import { getProductReviews } from '@/lib/actions/reviews'
import { getCanonicalUrl } from '@/lib/config/urls'
import type { Product } from '@/lib/types/domain'
import type { ProductSetWithItems } from '@/lib/types/product-sets'

export const revalidate = 3600

interface ProductPageProps {
  params: Promise<{
    handle: string
  }>
  searchParams: Promise<{
    from?: string
    category?: string
    application?: string
    search?: string
    variant?: string
    sku?: string
  }>
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { handle } = await params

  const product = await getProductByHandle(handle)
  const productSet = !product ? await getActiveProductSetBySlug(handle) : null

  if (!product && !productSet) {
    return {
      title: 'Product Not Found - Cedar Elevators'
    }
  }

  const title = product?.title || productSet?.name || ''
  const description = product?.description || productSet?.description || ''
  const image = product?.thumbnail || productSet?.image_url || null
  const canonicalUrl = getCanonicalUrl(`/products/${handle}`)

  return {
    title: `${title} - Cedar Elevators | Premium Elevator Components`,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      images: image ? [image] : [],
      type: 'website'
    }
  }
}

function mapProductSetToProduct(set: ProductSetWithItems): Product {
  const fallbackImg = set.image_url || set.items.find((i) => i.product?.thumbnail_url)?.product?.thumbnail_url || ''
  return {
    id: set.id,
    title: set.name,
    handle: set.slug,
    description: set.description || '',
    thumbnail: fallbackImg,
    images: fallbackImg ? [{ id: set.id, url: fallbackImg }] : [],
    variants: [],
    metadata: {
      set_type: set.set_type,
      item_count: set.items.length,
    },
    show_storefront_price: false,
    ...(set.sku ? { sku: set.sku } : {}),
  } as Product
}

export default async function ProductPage({ params, searchParams }: ProductPageProps) {
  const { handle } = await params
  const catalogContext = await searchParams

  // Get product (deduplicated with generateMetadata via React cache) or active Product Set
  const product = await getProductByHandle(handle)
  const productSet = !product ? await getActiveProductSetBySlug(handle) : null

  if (!product && !productSet) {
    notFound()
  }

  const resolvedProduct: Product = product || mapProductSetToProduct(productSet!)

  const primaryCategoryId =
    resolvedProduct.categories && resolvedProduct.categories.length > 0
      ? resolvedProduct.categories[0].id
      : null

  // Fetch related products, bundle candidates, and reviews in parallel
  const [relatedResult, bundleResult, reviewsResult] = await Promise.all([
    primaryCategoryId
      ? listProducts({ queryParams: { category_id: [primaryCategoryId], limit: 5 } })
      : Promise.resolve(null),
    listProducts({ queryParams: { limit: 4 } }),
    product ? getProductReviews(product.id) : Promise.resolve({ reviews: [] }),
  ])

  const relatedProducts = relatedResult
    ? relatedResult.response.products.filter(p => p.id !== resolvedProduct.id).slice(0, 4)
    : []
  const bundleProducts = bundleResult.response.products
    .filter(p => p.id !== resolvedProduct.id)
    .slice(0, 3)
  const productReviews = reviewsResult.reviews || []

  return (
    <>
      <div className="hidden md:block">
        <ProductDetailPage
          product={resolvedProduct}
          productSet={productSet || undefined}
          relatedProducts={relatedProducts}
          bundleProducts={bundleProducts}
          catalogContext={catalogContext}
          reviews={productReviews}
        />
      </div>
      <div className="block md:hidden">
        <MobileProductDetailPage
          product={resolvedProduct}
          productSet={productSet || undefined}
          relatedProducts={relatedProducts}
          bundleProducts={bundleProducts}
          catalogContext={catalogContext}
          reviews={productReviews}
        />
      </div>
    </>
  )
}
