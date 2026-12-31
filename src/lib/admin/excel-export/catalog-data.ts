import { createAdminClient } from '@/lib/supabase/server'
import { getSiteUrl } from '@/lib/config/urls'
import type { Category } from '@/lib/types/categories'
import type { Product, ProductVariant } from '@/lib/types/products'
import { fetchAllBatched } from './workbook-builder'

export interface HydratedCatalogData {
  categories: Category[]
  categoryMap: Map<string, Category>
  products: Product[]
  variants: ProductVariant[]
  variantsByProductId: Map<string, ProductVariant[]>
  productCategoryIds: Map<string, Set<string>>
  productCategoryNames: Map<string, { applications: string[]; categories: string[]; subcategories: string[] }>
  productElevatorTypes: Map<string, string[]>
  productCountByCategoryId: Map<string, number>
}

export function formatVariantAttributes(v: ProductVariant): string {
  const parts: string[] = []
  if (v.option1_name && v.option1_value) parts.push(`${v.option1_name}: ${v.option1_value}`)
  else if (v.option1_value) parts.push(v.option1_value)

  if (v.option2_name && v.option2_value) parts.push(`${v.option2_name}: ${v.option2_value}`)
  else if (v.option2_value) parts.push(v.option2_value)

  if (v.option3_name && v.option3_value) parts.push(`${v.option3_name}: ${v.option3_value}`)
  else if (v.option3_value) parts.push(v.option3_value)

  return parts.join('; ')
}

export function extractProductImageUrls(product: Product): string[] {
  const urls: string[] = []
  if (product.thumbnail_url && typeof product.thumbnail_url === 'string') {
    urls.push(product.thumbnail_url.trim())
  }

  let images: unknown = product.images
  if (typeof images === 'string') {
    const rawImages = images
    try {
      images = JSON.parse(rawImages)
    } catch {
      if (rawImages.trim()) urls.push(rawImages.trim())
      images = []
    }
  }

  if (Array.isArray(images)) {
    for (const img of images) {
      if (typeof img === 'string' && img.trim()) {
        urls.push(img.trim())
      } else if (img && typeof img === 'object') {
        const candidate = (img as { url?: string; src?: string }).url || (img as { src?: string }).src
        if (typeof candidate === 'string' && candidate.trim()) {
          urls.push(candidate.trim())
        }
      }
    }
  }

  return Array.from(new Set(urls.filter(Boolean)))
}

export function buildProductUrl(slug?: string | null): string {
  if (!slug) return ''
  const base = getSiteUrl().replace(/\/$/, '')
  return `${base}/products/${slug}`
}

export function getCategoryLevelLabel(
  cat: Category,
  categoryMap: Map<string, Category>
): 'Application' | 'Category' | 'Subcategory' {
  if (!cat.parent_id) return 'Application'
  const parent = categoryMap.get(cat.parent_id)
  if (parent && !parent.parent_id) return 'Category'
  return 'Subcategory'
}

export async function loadCatalogDataset(): Promise<HydratedCatalogData> {
  const supabase = createAdminClient()

  const [
    categories,
    products,
    variants,
    prodCatJunc,
    prodAppJunc,
    prodSubJunc,
    prodElevJunc,
    elevatorTypesRes,
    applicationsRes,
    subcategoriesRes,
  ] = await Promise.all([
    fetchAllBatched<Category>(async (from, to) => {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .order('title', { ascending: true })
        .range(from, to)
      if (error) throw new Error(`Failed to fetch categories: ${error.message}`)
      return ((data || []) as Array<Category & { title?: string }>).map((c) => ({
        ...c,
        name: c.name || c.title || '',
      }))
    }),
    fetchAllBatched<Product>(async (from, to) => {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .order('created_at', { ascending: false })
        .range(from, to)
      if (error) throw new Error(`Failed to fetch products: ${error.message}`)
      return (data || []) as Product[]
    }),
    fetchAllBatched<ProductVariant>(async (from, to) => {
      const { data, error } = await supabase
        .from('product_variants')
        .select('*')
        .order('product_id', { ascending: true })
        .order('name', { ascending: true })
        .range(from, to)
      if (error) throw new Error(`Failed to fetch product variants: ${error.message}`)
      return (data || []) as ProductVariant[]
    }),
    fetchAllBatched<{ product_id: string; category_id: string }>(async (from, to) => {
      const { data, error } = await supabase
        .from('product_categories')
        .select('product_id, category_id')
        .range(from, to)
      if (error) return []
      return (data || []) as { product_id: string; category_id: string }[]
    }),
    fetchAllBatched<{ product_id: string; application_id: string }>(async (from, to) => {
      const { data, error } = await supabase
        .from('product_applications')
        .select('product_id, application_id')
        .range(from, to)
      if (error) return []
      return (data || []) as { product_id: string; application_id: string }[]
    }),
    fetchAllBatched<{ product_id: string; subcategory_id: string }>(async (from, to) => {
      const { data, error } = await supabase
        .from('product_subcategories')
        .select('product_id, subcategory_id')
        .range(from, to)
      if (error) return []
      return (data || []) as { product_id: string; subcategory_id: string }[]
    }),
    fetchAllBatched<{ product_id: string; elevator_type_id: string }>(async (from, to) => {
      const { data, error } = await supabase
        .from('product_elevator_types')
        .select('product_id, elevator_type_id')
        .range(from, to)
      if (error) return []
      return (data || []) as { product_id: string; elevator_type_id: string }[]
    }),
    supabase.from('elevator_types').select('id, title'),
    supabase.from('applications').select('id, title'),
    supabase.from('subcategories').select('id, title'),
  ])

  const categoryMap = new Map<string, Category>()
  for (const c of categories) {
    categoryMap.set(c.id, c)
  }

  const elevatorTypeMap = new Map<string, string>()
  for (const et of (elevatorTypesRes.data || []) as Array<{ id: string; title?: string; name?: string }>) {
    const label = et.title || et.name
    if (label) elevatorTypeMap.set(et.id, label)
  }

  const applicationMap = new Map<string, string>()
  for (const app of (applicationsRes.data || []) as Array<{ id: string; title?: string; name?: string }>) {
    const label = app.title || app.name
    if (label) applicationMap.set(app.id, label)
  }

  const subcategoryMap = new Map<string, string>()
  for (const sub of (subcategoriesRes.data || []) as Array<{ id: string; title?: string; name?: string }>) {
    const label = sub.title || sub.name
    if (label) subcategoryMap.set(sub.id, label)
  }

  const variantsByProductId = new Map<string, ProductVariant[]>()
  for (const v of variants) {
    if (!v.product_id) continue
    const list = variantsByProductId.get(v.product_id) || []
    list.push(v)
    variantsByProductId.set(v.product_id, list)
  }

  const productCategoryNames = new Map<
    string,
    { applications: string[]; categories: string[]; subcategories: string[] }
  >()
  const productCountByCategoryId = new Map<string, number>()

  const ensureEntry = (productId: string) => {
    let entry = productCategoryNames.get(productId)
    if (!entry) {
      entry = { applications: [], categories: [], subcategories: [] }
      productCategoryNames.set(productId, entry)
    }
    return entry
  }

  const trackCategoryLink = (productId: string, catId: string | undefined | null) => {
    if (!catId) return
    const cat = categoryMap.get(catId)
    if (!cat) return
    const entry = ensureEntry(productId)
    const level = getCategoryLevelLabel(cat, categoryMap)
    if (level === 'Application') {
      if (!entry.applications.includes(cat.name)) entry.applications.push(cat.name)
    } else if (level === 'Category') {
      if (!entry.categories.includes(cat.name)) entry.categories.push(cat.name)
    } else {
      if (!entry.subcategories.includes(cat.name)) entry.subcategories.push(cat.name)
    }
    productCountByCategoryId.set(catId, (productCountByCategoryId.get(catId) || 0) + 1)
  }

  // Deduplicate category IDs per product across direct columns and junction tables
  const productCatIds = new Map<string, Set<string>>()
  const addLink = (productId: string, catId?: string | null) => {
    if (!productId || !catId) return
    let set = productCatIds.get(productId)
    if (!set) {
      set = new Set<string>()
      productCatIds.set(productId, set)
    }
    set.add(catId)
  }

  for (const p of products) {
    addLink(p.id, p.application_id)
    addLink(p.id, p.category_id)
    addLink(p.id, p.subcategory_id)
    if (p.application_id) {
      const appName = applicationMap.get(p.application_id)
      if (appName) {
        const entry = ensureEntry(p.id)
        if (!entry.applications.includes(appName)) entry.applications.push(appName)
      }
    }
    if (p.subcategory_id) {
      const subName = subcategoryMap.get(p.subcategory_id)
      if (subName) {
        const entry = ensureEntry(p.id)
        if (!entry.subcategories.includes(subName)) entry.subcategories.push(subName)
      }
    }
  }
  for (const row of prodCatJunc) addLink(row.product_id, row.category_id)
  for (const row of prodAppJunc) {
    addLink(row.product_id, row.application_id)
    const appName = applicationMap.get(row.application_id)
    if (appName) {
      const entry = ensureEntry(row.product_id)
      if (!entry.applications.includes(appName)) entry.applications.push(appName)
    }
  }
  for (const row of prodSubJunc) {
    addLink(row.product_id, row.subcategory_id)
    const subName = subcategoryMap.get(row.subcategory_id)
    if (subName) {
      const entry = ensureEntry(row.product_id)
      if (!entry.subcategories.includes(subName)) entry.subcategories.push(subName)
    }
  }

  for (const [productId, catIds] of productCatIds.entries()) {
    for (const catId of catIds) {
      const cat = categoryMap.get(catId)
      if (!cat) continue
      const entry = ensureEntry(productId)
      const label = cat.name || (cat as unknown as { title?: string }).title || ''
      if (label && !entry.categories.includes(label)) entry.categories.push(label)
      productCountByCategoryId.set(catId, (productCountByCategoryId.get(catId) || 0) + 1)
    }
  }

  const productElevatorTypes = new Map<string, string[]>()
  for (const row of prodElevJunc) {
    const name = elevatorTypeMap.get(row.elevator_type_id)
    if (!name) continue
    const list = productElevatorTypes.get(row.product_id) || []
    if (!list.includes(name)) list.push(name)
    productElevatorTypes.set(row.product_id, list)
  }

  return {
    categories,
    categoryMap,
    products,
    variants,
    variantsByProductId,
    productCategoryIds: productCatIds,
    productCategoryNames,
    productElevatorTypes,
    productCountByCategoryId,
  }
}
