import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import { ProductEditForm } from '@/modules/admin/product-edit/product-edit-form'
import { getProductWithVariants, getProductVariants, getProductElevatorTypes, getProductCollections } from '@/lib/actions/products'
import { getApplications, getCollections, getElevatorTypes } from '@/lib/actions/catalog'
import { getStoreSettings } from '@/lib/services/settings'

interface ProductEditPageProps {
  params: Promise<{ id: string }>
}

export default async function ProductEditPage({ params }: ProductEditPageProps) {
  // In Next.js 15+, params is a Promise that must be awaited
  const { id } = await params

  // Fetch all required data in parallel
  const [
    productData,
    applicationsResult,
    collectionsResult,
    elevatorTypesResult,
    storeSettings,
  ] = await Promise.all([
    getProductWithVariants(id, true),
    getApplications(),
    getCollections(),
    getElevatorTypes(),
    getStoreSettings().catch(() => null),
  ])

  const globalShowPrices = storeSettings?.data?.show_product_prices ?? false
  const hiddenPriceMessage =
    storeSettings?.data?.hidden_price_message ||
    'Price on request. Contact us for a quotation.'

  if (!productData) {
    notFound()
  }

  if (!applicationsResult.success || !collectionsResult.success || !elevatorTypesResult.success) {
    throw new Error('Failed to load form data')
  }

  // Extract classification IDs from the fetched data
  const application_ids = productData.applications?.map((app: any) => app.id) || []
  const category_ids = productData.categories?.map((cat: any) => cat.id) || []
  const subcategory_ids = productData.subcategories?.map((sub: any) => sub.id) || []
  const elevator_type_ids = productData.elevator_types?.map((type: any) => type.id) || []
  const collection_ids = productData.collections?.map((col: any) => col.id) || []

  // Merge the association IDs into the product object
  const product = {
    ...productData,
    application_ids,
    category_ids,
    subcategory_ids,
    elevator_type_ids,
    collection_ids
  }

  return (
    <div className="max-w-7xl mx-auto">
      <Suspense fallback={<ProductEditSkeleton />}>
        <ProductEditForm
          product={product}
          applications={applicationsResult.data || []}
          collections={collectionsResult.data || []}
          elevatorTypes={elevatorTypesResult.data || []}
          variants={productData.product_variants || []}
          globalShowPrices={globalShowPrices}
          hiddenPriceMessage={hiddenPriceMessage}
        />
      </Suspense>
    </div>
  )
}

function ProductEditSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-8 bg-gray-200 rounded animate-pulse" />
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-3 space-y-6">
          <div className="h-96 bg-gray-200 rounded animate-pulse" />
          <div className="h-64 bg-gray-200 rounded animate-pulse" />
        </div>
        <div className="space-y-4">
          <div className="h-48 bg-gray-200 rounded animate-pulse" />
          <div className="h-32 bg-gray-200 rounded animate-pulse" />
        </div>
      </div>
    </div>
  )
}