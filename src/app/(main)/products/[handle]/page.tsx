/**
 * Product Detail Page
 * Consolidated PDP using unified product card and components
 */

import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import ProductDetailPage from '@/modules/products/templates/desktop-pdp-page'
import MobileProductDetailPage from '@/modules/products/templates/mobile-pdp-page'
import { getProductByHandle, listProducts } from '@/lib/data/products'
import { getProductReviews } from '@/lib/actions/reviews'
import { getCanonicalUrl } from '@/lib/config/urls'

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
  }>
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { handle } = await params

  const product = await getProductByHandle(handle)

  if (!product) {
    return {
      title: 'Product Not Found - Cedar Elevators'
    }
  }

  const canonicalUrl = getCanonicalUrl(`/products/${handle}`)

  return {
    title: `${product.title} - Cedar Elevators | Premium Elevator Components`,
    description: product.description || '',
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: product.title || '',
      description: product.description || '',
      url: canonicalUrl,
      images: product.thumbnail ? [product.thumbnail] : [],
      type: 'website'
    }
  }
}

export default async function ProductPage({ params, searchParams }: ProductPageProps) {
  const { handle } = await params
  const catalogContext = await searchParams

  // Get product (deduplicated with generateMetadata via React cache)
  const product = await getProductByHandle(handle)

  if (!product) {
    notFound()
  }

  const primaryCategoryId =
    product.categories && product.categories.length > 0
      ? product.categories[0].id
      : null

  // Fetch related products, bundle candidates, and reviews in parallel
  const [relatedResult, bundleResult, reviewsResult] = await Promise.all([
    primaryCategoryId
      ? listProducts({ queryParams: { category_id: [primaryCategoryId], limit: 5 } })
      : Promise.resolve(null),
    listProducts({ queryParams: { limit: 4 } }),
    getProductReviews(product.id),
  ])

  const relatedProducts = relatedResult
    ? relatedResult.response.products.filter(p => p.id !== product.id).slice(0, 4)
    : []
  const bundleProducts = bundleResult.response.products
    .filter(p => p.id !== product.id)
    .slice(0, 3)
  const productReviews = reviewsResult.reviews || []

  return (
    <>
      <div className="hidden md:block">
        <ProductDetailPage
          product={product}
          relatedProducts={relatedProducts}
          bundleProducts={bundleProducts}
          catalogContext={catalogContext}
          reviews={productReviews}
        />
      </div>
      <div className="block md:hidden">
        <MobileProductDetailPage
          product={product}
          relatedProducts={relatedProducts}
          bundleProducts={bundleProducts}
          catalogContext={catalogContext}
          reviews={productReviews}
        />
      </div>
    </>
  )
}
