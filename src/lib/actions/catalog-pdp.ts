'use server'

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/server'
import { requireAdmin } from '@/lib/auth/require-admin'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface CatalogPdpProduct {
  id: string
  name: string
  slug: string | null
  sku: string | null
  thumbnail_url: string | null
  status: string | null
  position?: number | null
}

// =============================================
// APPLICATIONS PDP
// =============================================

export interface ApplicationPdpCategory {
  id: string
  name: string
  slug: string | null
  handle: string | null
  thumbnail: string | null
  status: string
  product_count: number
  products: CatalogPdpProduct[]
}

export interface ApplicationPdpData {
  entity: {
    id: string
    name: string
    subtitle: string | null
    description: string | null
    thumbnail: string | null
    banner_url: string | null
    badge: string | null
    status: string
    is_active: boolean
    created_at: string | null
    updated_at: string | null
  }
  categories: ApplicationPdpCategory[]
  products: CatalogPdpProduct[]
  stats: {
    categoryCount: number
    totalUniqueProducts: number
  }
}

export async function getApplicationPdpData(idOrHandle: string): Promise<{
  data: ApplicationPdpData | null
  success: boolean
  error?: string
}> {
  try {
    const authCheck = await requireAdmin('staff')
    if (!authCheck.authorized) {
      return { data: null, success: false, error: authCheck.error }
    }

    const supabase = createAdminClient()
    const isUuid = UUID_REGEX.test(idOrHandle)

    const appQuery = supabase
      .from('applications')
      .select(
        'id, title, subtitle, description, handle, thumbnail, banner_url, status, is_active, metadata, Badge, created_at, updated_at'
      )

    const { data: appRow } = isUuid
      ? await appQuery.eq('id', idOrHandle).maybeSingle()
      : await appQuery.eq('handle', idOrHandle).maybeSingle()

    if (!appRow) {
      return { data: null, success: false, error: 'Application not found' }
    }

    const { data: appCatLinks } = await supabase
      .from('application_categories')
      .select('category_id')
      .eq('application_id', appRow.id)

    const categoryIds = [...new Set((appCatLinks || []).map((r) => r.category_id).filter(Boolean))]

    const [categoriesRes, prodCatLinksRes] = await Promise.all([
      categoryIds.length > 0
        ? supabase
            .from('categories')
            .select('id, title, slug, handle, thumbnail, status, categories_card_position')
            .in('id', categoryIds)
            .order('categories_card_position', { ascending: true, nullsFirst: false })
            .order('title', { ascending: true })
        : Promise.resolve({ data: [] as any[] }),
      categoryIds.length > 0
        ? supabase
            .from('product_categories')
            .select('category_id, product_id')
            .in('category_id', categoryIds)
        : Promise.resolve({ data: [] as Array<{ category_id: string; product_id: string }> }),
    ])

    const prodCatLinks = (prodCatLinksRes.data || []) as Array<{
      category_id: string
      product_id: string
    }>

    const productIdsByCat = new Map<string, Set<string>>()
    const uniqueProductIdSet = new Set<string>()
    for (const link of prodCatLinks) {
      uniqueProductIdSet.add(link.product_id)
      if (!productIdsByCat.has(link.category_id)) {
        productIdsByCat.set(link.category_id, new Set())
      }
      productIdsByCat.get(link.category_id)!.add(link.product_id)
    }

    const uniqueProductIds = [...uniqueProductIdSet]
    const { data: productsRows } =
      uniqueProductIds.length > 0
        ? await supabase
            .from('products')
            .select('id, name, slug, sku, thumbnail_url, status')
            .in('id', uniqueProductIds)
            .order('name', { ascending: true })
        : { data: [] as CatalogPdpProduct[] }

    const products = (productsRows || []) as CatalogPdpProduct[]
    const productById = new Map(products.map((p) => [p.id, p]))

    const categories: ApplicationPdpCategory[] = (categoriesRes.data || []).map((cat: any) => {
      const pids = productIdsByCat.get(cat.id)
      const catProducts: CatalogPdpProduct[] = []
      if (pids) {
        for (const pid of pids) {
          const p = productById.get(pid)
          if (p) catProducts.push(p)
        }
      }
      catProducts.sort((a, b) => a.name.localeCompare(b.name))

      return {
        id: cat.id,
        name: cat.title,
        slug: cat.slug || null,
        handle: cat.handle || null,
        thumbnail: cat.thumbnail || null,
        status: cat.status || 'active',
        product_count: catProducts.length,
        products: catProducts,
      }
    })

    const meta = (appRow.metadata as Record<string, any> | null) || {}

    return {
      success: true,
      data: {
        entity: {
          id: appRow.id,
          name: appRow.title,
          subtitle: appRow.subtitle || null,
          description: appRow.description || null,
          thumbnail: appRow.thumbnail || meta.image_url || null,
          banner_url: appRow.banner_url || null,
          badge: appRow.Badge || meta.badge_text || null,
          status: appRow.status || (appRow.is_active ? 'active' : 'draft'),
          is_active: !!appRow.is_active,
          created_at: appRow.created_at || null,
          updated_at: appRow.updated_at || null,
        },
        categories,
        products,
        stats: {
          categoryCount: categories.length,
          totalUniqueProducts: products.length,
        },
      },
    }
  } catch (error) {
    console.error('Error fetching Application PDP data:', error)
    return {
      data: null,
      success: false,
      error: error instanceof Error ? error.message : 'Failed to load application',
    }
  }
}

// =============================================
// ELEVATOR TYPES PDP
// =============================================

export interface ElevatorTypePdpData {
  entity: {
    id: string
    name: string
    subtitle: string | null
    description: string | null
    thumbnail: string | null
    banner_url: string | null
    status: string
    visibility: string | null
    created_at: string | null
    updated_at: string | null
  }
  products: CatalogPdpProduct[]
  stats: {
    totalUniqueProducts: number
  }
}

export async function getElevatorTypePdpData(idOrSlug: string): Promise<{
  data: ElevatorTypePdpData | null
  success: boolean
  error?: string
}> {
  try {
    const authCheck = await requireAdmin('staff')
    if (!authCheck.authorized) {
      return { data: null, success: false, error: authCheck.error }
    }

    const supabase = createAdminClient()
    const isUuid = UUID_REGEX.test(idOrSlug)

    const etQuery = supabase
      .from('elevator_types')
      .select(
        'id, title, subtitle, description, status, visibility, thumbnail_image, banner_image, created_at, updated_at'
      )

    const { data: etRow } = isUuid
      ? await etQuery.eq('id', idOrSlug).maybeSingle()
      : await etQuery.eq('slug', idOrSlug).maybeSingle()

    if (!etRow) {
      return { data: null, success: false, error: 'Elevator type not found' }
    }

    const { data: petLinks } = await supabase
      .from('product_elevator_types')
      .select('product_id')
      .eq('elevator_type_id', etRow.id)

    const uniqueProductIds = [...new Set((petLinks || []).map((r) => r.product_id).filter(Boolean))]

    const { data: productsRows } =
      uniqueProductIds.length > 0
        ? await supabase
            .from('products')
            .select('id, name, slug, sku, thumbnail_url, status')
            .in('id', uniqueProductIds)
            .order('name', { ascending: true })
        : { data: [] as CatalogPdpProduct[] }

    const products = (productsRows || []) as CatalogPdpProduct[]

    return {
      success: true,
      data: {
        entity: {
          id: etRow.id,
          name: etRow.title,
          subtitle: etRow.subtitle || null,
          description: etRow.description || null,
          thumbnail: etRow.thumbnail_image || null,
          banner_url: etRow.banner_image || null,
          status: etRow.status || 'active',
          visibility: etRow.visibility || null,
          created_at: etRow.created_at || null,
          updated_at: etRow.updated_at || null,
        },
        products,
        stats: {
          totalUniqueProducts: products.length,
        },
      },
    }
  } catch (error) {
    console.error('Error fetching Elevator Type PDP data:', error)
    return {
      data: null,
      success: false,
      error: error instanceof Error ? error.message : 'Failed to load elevator type',
    }
  }
}

// =============================================
// COLLECTIONS PDP
// =============================================

export interface CollectionPdpData {
  entity: {
    id: string
    name: string
    description: string | null
    status: string
    is_active: boolean
    collection_type: 'general' | 'category_specific' | 'business_specific'
    is_business_only: boolean
    show_in_guest: boolean
    created_at: string | null
    updated_at: string | null
  }
  previewImages: string[]
  products: CatalogPdpProduct[]
  stats: {
    totalUniqueProducts: number
  }
}

export async function getCollectionPdpData(idOrSlug: string): Promise<{
  data: CollectionPdpData | null
  success: boolean
  error?: string
}> {
  try {
    const authCheck = await requireAdmin('staff')
    if (!authCheck.authorized) {
      return { data: null, success: false, error: authCheck.error }
    }

    const supabase = createAdminClient()
    const isUuid = UUID_REGEX.test(idOrSlug)

    const colQuery = supabase
      .from('collections')
      .select(
        'id, title, description, is_active, status, collection_type, is_business_only, show_in_guest, created_at, updated_at'
      )

    const { data: colRow } = isUuid
      ? await colQuery.eq('id', idOrSlug).maybeSingle()
      : await colQuery.eq('slug', idOrSlug).maybeSingle()

    if (!colRow) {
      return { data: null, success: false, error: 'Collection not found' }
    }

    const { data: colProductRows } = await supabase
      .from('product_collections')
      .select('product_id, position, product:products(id, name, slug, sku, thumbnail_url, status)')
      .eq('collection_id', colRow.id)
      .order('position', { ascending: true })

    // Deduplicate by product_id and safely ignore unavailable/deleted products
    const seen = new Set<string>()
    const products: CatalogPdpProduct[] = []
    const previewImages: string[] = []

    for (const row of colProductRows || []) {
      const p = (row as any).product as CatalogPdpProduct | null
      if (!p || !p.id || seen.has(p.id)) continue
      seen.add(p.id)
      products.push({
        id: p.id,
        name: p.name,
        slug: p.slug || null,
        sku: p.sku || null,
        thumbnail_url: p.thumbnail_url || null,
        status: p.status || null,
        position: typeof row.position === 'number' ? row.position : products.length + 1,
      })
      if (
        p.thumbnail_url &&
        !p.thumbnail_url.startsWith('blob:') &&
        previewImages.length < 4 &&
        !previewImages.includes(p.thumbnail_url)
      ) {
        previewImages.push(p.thumbnail_url)
      }
    }

    return {
      success: true,
      data: {
        entity: {
          id: colRow.id,
          name: colRow.title,
          description: colRow.description || null,
          status: colRow.status || (colRow.is_active ? 'active' : 'draft'),
          is_active: !!colRow.is_active,
          collection_type: (colRow.collection_type || 'general') as
            | 'general'
            | 'category_specific'
            | 'business_specific',
          is_business_only: !!colRow.is_business_only,
          show_in_guest: colRow.show_in_guest ?? true,
          created_at: colRow.created_at || null,
          updated_at: colRow.updated_at || null,
        },
        previewImages,
        products,
        stats: {
          totalUniqueProducts: products.length,
        },
      },
    }
  } catch (error) {
    console.error('Error fetching Collection PDP data:', error)
    return {
      data: null,
      success: false,
      error: error instanceof Error ? error.message : 'Failed to load collection',
    }
  }
}

// =============================================
// APPLICATION DRAWER: ASSIGNABLE CATEGORIES
// =============================================

export interface DrawerAssignableCategory {
  id: string
  name: string
  thumbnail: string | null
  status: string
  product_count: number
}

export async function getAssignableCategoriesForApplicationDrawer(
  applicationId: string
): Promise<{
  categories: DrawerAssignableCategory[]
  assignedCategoryIds: string[]
  success: boolean
  error?: string
}> {
  try {
    const authCheck = await requireAdmin('staff')
    if (!authCheck.authorized) {
      return { categories: [], assignedCategoryIds: [], success: false, error: authCheck.error }
    }

    const supabase = createAdminClient()

    const [categoriesRes, assignedRes, prodCatsRes] = await Promise.all([
      supabase
        .from('categories')
        .select('id, title, thumbnail, status, categories_card_position')
        .order('categories_card_position', { ascending: true, nullsFirst: false })
        .order('title', { ascending: true }),
      supabase
        .from('application_categories')
        .select('category_id')
        .eq('application_id', applicationId),
      supabase.from('product_categories').select('category_id'),
    ])

    if (categoriesRes.error) throw categoriesRes.error

    const countMap: Record<string, number> = {}
    for (const row of prodCatsRes.data || []) {
      countMap[row.category_id] = (countMap[row.category_id] || 0) + 1
    }

    const categories: DrawerAssignableCategory[] = (categoriesRes.data || []).map((c: any) => ({
      id: c.id,
      name: c.title,
      thumbnail: c.thumbnail || null,
      status: c.status || 'active',
      product_count: countMap[c.id] || 0,
    }))

    const assignedCategoryIds = [
      ...new Set((assignedRes.data || []).map((r) => r.category_id).filter(Boolean)),
    ]

    return {
      categories,
      assignedCategoryIds,
      success: true,
    }
  } catch (error) {
    console.error('Error loading assignable categories for application:', error)
    return {
      categories: [],
      assignedCategoryIds: [],
      success: false,
      error: error instanceof Error ? error.message : 'Failed to load categories',
    }
  }
}

export async function syncApplicationDrawerCategories(
  applicationId: string,
  categoryIds: string[]
): Promise<{ success: boolean; error?: string }> {
  try {
    const authCheck = await requireAdmin('staff')
    if (!authCheck.authorized) {
      return { success: false, error: authCheck.error }
    }

    const supabase = createAdminClient()

    const { data: existingRows, error: fetchError } = await supabase
      .from('application_categories')
      .select('category_id')
      .eq('application_id', applicationId)

    if (fetchError) throw fetchError

    const existingSet = new Set((existingRows || []).map((r) => r.category_id))
    const desiredSet = new Set(categoryIds)

    const toAdd = [...desiredSet].filter((cid) => !existingSet.has(cid))
    const toRemove = [...existingSet].filter((cid) => !desiredSet.has(cid))

    if (toRemove.length > 0) {
      const { error: delError } = await supabase
        .from('application_categories')
        .delete()
        .eq('application_id', applicationId)
        .in('category_id', toRemove)
      if (delError) throw delError
    }

    if (toAdd.length > 0) {
      const insertPayload = toAdd.map((category_id) => ({
        application_id: applicationId,
        category_id,
      }))
      const { error: insError } = await supabase
        .from('application_categories')
        .insert(insertPayload)
      if (insError) throw insError
    }

    revalidatePath('/admin/applications')
    revalidatePath(`/admin/applications/${applicationId}`)
    return { success: true }
  } catch (error) {
    console.error('Error syncing application categories:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to update assigned categories',
    }
  }
}
