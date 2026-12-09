import { Metadata } from "next"
import { listProducts } from "@/lib/data/products"
import {
  getCachedCategories,
  getCachedCategory,
  getCachedApplications,
  getCachedApplicationBySlug,
  getCachedElevatorTypes,
  getCachedElevatorTypeBySlug,
} from "@/lib/data/cached-catalog"
import CatalogTemplate from "@/modules/catalog/templates/catalog-template"
import { MobileCatalogTemplate } from "@/modules/catalog/templates/mobile"
import { getBannersByPlacement, getBannersByCollection } from "@/lib/actions/banners"
import { getActiveProductSets } from "@/lib/actions/product-sets"
import { ElevatorTypeConfigurationView } from "@/modules/catalog/components/elevator-type-configuration-view"
import { ProductSetsShowcase } from "@/modules/catalog/components/product-sets-showcase"
import { BannerWithSlides } from "@/lib/types/banners"

interface ProductsPageProps {
  searchParams: Promise<{
    type?: string
    category?: string
    application?: string
    collection?: string
    search?: string
    q?: string
    view?: string
    tab?: string
    app?: string
    page?: string
    sort?: string
    availability?: string
    categories?: string
    subcategories?: string
    applications?: string
    [key: string]: string | undefined
  }>
}

export const revalidate = 300

export async function generateMetadata({ searchParams }: ProductsPageProps): Promise<Metadata> {
  const params = await searchParams

  // Search results page - support both 'q' and 'search' params
  const searchQuery = params.q || params.search
  if (searchQuery) {
    return {
      title: `Search Results for "${searchQuery}" | Cedar Elevators`,
      description: `Find ${searchQuery} and related elevator components. ISO certified quality with pan-India delivery. Browse our complete catalog of premium parts.`,
      openGraph: {
        title: `Search: ${searchQuery} | Cedar Elevators`,
        description: `Find ${searchQuery} and related elevator components with ISO certified quality.`,
      },
      keywords: `${searchQuery}, elevator parts, elevator components, Cedar Elevators`,
    }
  }

  // Category page
  if (params.category) {
    return {
      title: `${params.category.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')} - Cedar Elevators`,
      description: `Browse ${params.category.split('-').join(' ')} for elevators. Premium quality components with pan-India delivery.`,
    }
  }

  // Application page
  if (params.application || params.app) {
    const appName = (params.application || params.app)!.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
    return {
      title: `${appName} Components - Cedar Elevators`,
      description: `Premium elevator components for ${appName.toLowerCase()}. ISO certified quality with pan-India delivery.`,
    }
  }

  // Elevator type page
  if (params.type) {
    const typeName = params.type.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
    return {
      title: `${typeName} - Cedar Elevators | Premium Components`,
      description: `Browse premium components for ${typeName.toLowerCase()}. ISO certified quality with pan-India delivery.`,
    }
  }

  // Default catalog page
  return {
    title: "Product Catalog - Cedar Elevators | Premium Elevator Components",
    description: "Browse our complete catalog of premium elevator components. ISO certified quality with pan-India delivery.",
    openGraph: {
      title: "Product Catalog | Cedar Elevators",
      description: "Premium elevator components with ISO certified quality.",
    },
  }
}

export default async function ProductsPage({ searchParams }: ProductsPageProps) {
  const params = await searchParams

  const isAuthenticated = false
  const page = Math.max(1, parseInt(params.page || '1', 10) || 1)
  const searchQuery = params.q || params.search
  const applicationSlug = params.application || params.app

  // Use server-side pagination (24 items) unless client-side URL facet filters or special sort/collection mode require the wider pool
  const hasClientSideFacetParams = Boolean(
    params.collection ||
    params.availability ||
    params.categories ||
    params.subcategories ||
    params.applications ||
    (params.sort && params.sort !== 'featured') ||
    Object.keys(params).some((k) => k.startsWith('option_'))
  )
  const itemsPerPage = applicationSlug ? 10 : 24
  const queryParams: any = hasClientSideFacetParams || params.type
    ? { limit: 100 }
    : { limit: itemsPerPage, offset: (page - 1) * itemsPerPage }

  if (searchQuery) {
    queryParams.q = searchQuery
  }

  // Parallelize all independent taxonomy & banner fetches
  const [
    categories,
    applications,
    elevatorTypes,
    generalBannersResult,
    categoryObj,
    applicationObj,
    elevatorTypeObj,
    collectionResult,
  ] = await Promise.all([
    getCachedCategories(),
    getCachedApplications(),
    getCachedElevatorTypes(),
    getBannersByPlacement('hero-carousel'),
    params.category
      ? getCachedCategory(params.category)
      : Promise.resolve(null),
    applicationSlug ? getCachedApplicationBySlug(applicationSlug) : Promise.resolve(null),
    params.type ? getCachedElevatorTypeBySlug(params.type) : Promise.resolve(null),
    params.collection
      ? import('@/lib/actions/collections').then((m) => m.getCollectionBySlug(params.collection!))
      : Promise.resolve(null),
  ])

  let activeCategory = null
  let activeApplication: any = undefined
  let activeType: any = undefined
  let activeCollection: any = undefined

  if (categoryObj) {
    queryParams.category_id = [categoryObj.id]
  }
  if (applicationObj) {
    queryParams.application_id = applicationObj.id
    activeApplication = applicationObj
  }
  if (elevatorTypeObj) {
    queryParams.type = params.type
    queryParams.elevator_type_id = elevatorTypeObj.id
    activeType = elevatorTypeObj
  }
  if (collectionResult?.success && collectionResult.collection) {
    activeCollection = collectionResult.collection
  }

  // Fetch subcategory children / application categories / collection banners in parallel
  const [subcategoriesResult, appCategoriesResult, collectionBannersResult] = await Promise.all([
    categoryObj
      ? import('@/lib/actions/subcategories').then((m) => m.getSubcategoriesByParentId(categoryObj.id))
      : Promise.resolve(null),
    applicationObj
      ? import('@/lib/actions/application-categories').then((m) => m.getApplicationCategories(applicationObj.id))
      : Promise.resolve(null),
    activeCollection
      ? getBannersByCollection(activeCollection.id)
      : Promise.resolve(null),
  ])

  if (categoryObj) {
    const children = subcategoriesResult?.success ? subcategoriesResult.subcategories : []
    activeCategory = {
      ...categoryObj,
      category_children: children,
    }
  }

  if (applicationObj && appCategoriesResult?.success && appCategoriesResult.links.length > 0) {
    const categoryIds = appCategoriesResult.links.map((link: any) => link.category.id)
    queryParams.category_id = queryParams.category_id
      ? queryParams.category_id.filter((id: string) => categoryIds.includes(id))
      : categoryIds

    activeApplication = {
      ...applicationObj,
      categories: appCategoriesResult.links.map((link: any) => ({
        ...link.category,
        name: link.category.title || link.category.name,
      })),
    }
  }

  const showSetsShowcase =
    !activeType &&
    !activeCategory &&
    !activeApplication &&
    !activeCollection &&
    !searchQuery &&
    page === 1

  const [{ response }, activeProductSets] = await Promise.all([
    listProducts({ queryParams }),
    showSetsShowcase ? getActiveProductSets() : Promise.resolve([]),
  ])
  const products = response?.products || []
  const totalCount = response?.count ?? products.length

  if (activeType) {
    return (
      <ElevatorTypeConfigurationView
        activeType={activeType}
        products={products}
      />
    )
  }

  const banners: any[] =
    collectionBannersResult?.banners && collectionBannersResult.banners.length > 0
      ? collectionBannersResult.banners
      : generalBannersResult.banners || []

  const categoryCollections: any[] = []

  return (
    <>
      {/* Desktop View */}
      <div className="hidden md:block">
        <CatalogTemplate
          products={products}
          categories={categories}
          activeCategory={activeCategory || undefined}
          activeApplication={activeApplication}
          activeCollection={activeCollection}
          activeType={activeType}
          searchParams={{ ...params, search: searchQuery }}
          banners={banners as BannerWithSlides[]}
          tab={params.tab}
          app={applicationSlug}
          serverPagination={
            !hasClientSideFacetParams
              ? { page, limit: itemsPerPage, totalCount }
              : undefined
          }
        />
      </div>

      {/* Mobile View */}
      <div className="block md:hidden">
        <MobileCatalogTemplate
          products={products}
          categories={categories}
          applications={applications}
          elevatorTypes={elevatorTypes}
          collections={categoryCollections}
          activeCategory={activeCategory || undefined}
          activeApplication={activeApplication}
          activeCollection={activeCollection}
          activeType={activeType}
          banners={banners as BannerWithSlides[]}
          tab={params.tab}
          app={applicationSlug}
          isAuthenticated={isAuthenticated}
        />
      </div>
      {/* Product Bundles & Component Sets Showcase */}
      {showSetsShowcase && activeProductSets.length > 0 && (
        <ProductSetsShowcase sets={activeProductSets} />
      )}
    </>
  )
}
