'use server'

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/server'
import { requireAdmin } from '@/lib/auth/require-admin'

export type CategoryPdpKind = 'parent' | 'subcategory'

export interface CategoryPdpProduct {
  id: string
  name: string
  slug: string | null
  sku: string | null
  thumbnail_url: string | null
  status: string | null
  created_at: string | null
}

export interface CategoryPdpSubcategory {
  id: string
  name: string
  slug: string | null
  handle: string | null
  description: string | null
  thumbnail: string | null
  status: string
  updated_at: string | null
  product_count: number
  products: CategoryPdpProduct[]
}

export interface CategoryPdpParentSummary {
  id: string
  name: string
  slug: string | null
  handle: string | null
  status: string
}

export interface CategoryPdpEntity {
  id: string
  name: string
  description: string | null
  thumbnail: string | null
  banner_url: string | null
  status: string
  is_active: boolean
  created_at: string | null
  updated_at: string | null
}

export interface CategoryPdpData {
  kind: CategoryPdpKind
  entity: CategoryPdpEntity
  parentCategory: CategoryPdpParentSummary | null
  subcategories: CategoryPdpSubcategory[]
  directProducts: CategoryPdpProduct[]
  stats: {
    subcategoryCount: number
    totalUniqueProducts: number
    directOnlyProductCount: number
    subcategoryProductCount: number
  }
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function getCategoryPdpData(slugOrId: string): Promise<{
  data: CategoryPdpData | null
  success: boolean
  error?: string
}> {
  try {
    const authCheck = await requireAdmin('staff')
    if (!authCheck.authorized) {
      return { data: null, success: false, error: authCheck.error }
    }

    const supabase = createAdminClient()
    const isUuid = UUID_REGEX.test(slugOrId)

    // 1. Try resolving as a Parent Category first
    const catQuery = supabase
      .from('categories')
      .select('id, title, description, thumbnail, banner_url, status, is_active, created_at, updated_at')

    const { data: catRow } = isUuid
      ? await catQuery.eq('id', slugOrId).maybeSingle()
      : await catQuery.or(`slug.eq.${slugOrId},handle.eq.${slugOrId}`).maybeSingle()

    if (catRow) {
      // Fetch subcategory links & direct product links in parallel
      const [subLinksRes, directLinksRes] = await Promise.all([
        supabase
          .from('category_subcategories')
          .select('subcategory_id')
          .eq('category_id', catRow.id),
        supabase
          .from('product_categories')
          .select('product_id')
          .eq('category_id', catRow.id),
      ])

      const subcategoryIds = (subLinksRes.data || []).map((r) => r.subcategory_id).filter(Boolean)
      const directProductIds = (directLinksRes.data || []).map((r) => r.product_id).filter(Boolean)

      // Batch-fetch subcategories and subcategory->product links
      const [subsRes, subProductLinksRes] = await Promise.all([
        subcategoryIds.length > 0
          ? supabase
              .from('subcategories')
              .select(
                'id, title, slug, handle, description, thumbnail, thumbnail_image, status, updated_at, categories_card_position'
              )
              .in('id', subcategoryIds)
              .order('categories_card_position', { ascending: true, nullsFirst: false })
              .order('title', { ascending: true })
          : Promise.resolve({ data: [] as any[] }),
        subcategoryIds.length > 0
          ? supabase
              .from('product_subcategories')
              .select('subcategory_id, product_id')
              .in('subcategory_id', subcategoryIds)
          : Promise.resolve({ data: [] as Array<{ subcategory_id: string; product_id: string }> }),
      ])

      const subProductLinks = (subProductLinksRes.data || []) as Array<{
        subcategory_id: string
        product_id: string
      }>

      const subcatProductIdSet = new Set<string>()
      const productIdsBySubcat = new Map<string, Set<string>>()

      for (const link of subProductLinks) {
        subcatProductIdSet.add(link.product_id)
        if (!productIdsBySubcat.has(link.subcategory_id)) {
          productIdsBySubcat.set(link.subcategory_id, new Set())
        }
        productIdsBySubcat.get(link.subcategory_id)!.add(link.product_id)
      }

      // Direct-only products: linked to parent category but NOT already in any of its subcategories
      const directOnlyProductIds = directProductIds.filter((pid) => !subcatProductIdSet.has(pid))
      const allUniqueProductIds = [...new Set([...subcatProductIdSet, ...directProductIds])]

      // Single batched product query
      const { data: productsRows } =
        allUniqueProductIds.length > 0
          ? await supabase
              .from('products')
              .select('id, name, slug, sku, thumbnail_url, status, created_at')
              .in('id', allUniqueProductIds)
              .order('name', { ascending: true })
          : { data: [] as CategoryPdpProduct[] }

      const productById = new Map<string, CategoryPdpProduct>(
        (productsRows || []).map((p: CategoryPdpProduct) => [p.id, p])
      )

      const subcategories: CategoryPdpSubcategory[] = (subsRes.data || []).map((sub: any) => {
        const subProdIds = productIdsBySubcat.get(sub.id)
        const subProducts: CategoryPdpProduct[] = []
        if (subProdIds) {
          for (const pid of subProdIds) {
            const prod = productById.get(pid)
            if (prod) subProducts.push(prod)
          }
        }
        subProducts.sort((a, b) => a.name.localeCompare(b.name))

        return {
          id: sub.id,
          name: sub.title,
          slug: sub.slug || null,
          handle: sub.handle || null,
          description: sub.description || null,
          thumbnail: sub.thumbnail_image || sub.thumbnail || null,
          status: sub.status || 'active',
          updated_at: sub.updated_at || null,
          product_count: subProducts.length,
          products: subProducts,
        }
      })

      const directProducts: CategoryPdpProduct[] = directOnlyProductIds
        .map((pid) => productById.get(pid))
        .filter((p): p is CategoryPdpProduct => !!p)
        .sort((a, b) => a.name.localeCompare(b.name))

      return {
        success: true,
        data: {
          kind: 'parent',
          entity: {
            id: catRow.id,
            name: catRow.title,
            description: catRow.description || null,
            thumbnail: catRow.thumbnail || null,
            banner_url: catRow.banner_url || null,
            status: catRow.status || (catRow.is_active ? 'active' : 'draft'),
            is_active: !!catRow.is_active,
            created_at: catRow.created_at || null,
            updated_at: catRow.updated_at || null,
          },
          parentCategory: null,
          subcategories,
          directProducts,
          stats: {
            subcategoryCount: subcategories.length,
            totalUniqueProducts: allUniqueProductIds.length,
            directOnlyProductCount: directProducts.length,
            subcategoryProductCount: subcatProductIdSet.size,
          },
        },
      }
    }

    // 2. Fallback: resolve as a Subcategory
    const subQuery = supabase
      .from('subcategories')
      .select(
        'id, title, description, thumbnail, thumbnail_image, status, created_at, updated_at'
      )

    const { data: subRow } = isUuid
      ? await subQuery.eq('id', slugOrId).maybeSingle()
      : await subQuery.or(`slug.eq.${slugOrId},handle.eq.${slugOrId}`).maybeSingle()

    if (!subRow) {
      return { data: null, success: false, error: 'Category not found' }
    }

    // Fetch parent link and product links in parallel
    const [parentLinkRes, subProductLinksRes] = await Promise.all([
      supabase
        .from('category_subcategories')
        .select('category_id')
        .eq('subcategory_id', subRow.id)
        .limit(1),
      supabase
        .from('product_subcategories')
        .select('product_id')
        .eq('subcategory_id', subRow.id),
    ])

    const parentId = parentLinkRes.data?.[0]?.category_id || null
    const subProductIds = [
      ...new Set((subProductLinksRes.data || []).map((r) => r.product_id).filter(Boolean)),
    ]

    const [parentRes, productsRes] = await Promise.all([
      parentId
        ? supabase
            .from('categories')
            .select('id, title, slug, handle, status')
            .eq('id', parentId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      subProductIds.length > 0
        ? supabase
            .from('products')
            .select('id, name, slug, sku, thumbnail_url, status, created_at')
            .in('id', subProductIds)
            .order('name', { ascending: true })
        : Promise.resolve({ data: [] as CategoryPdpProduct[] }),
    ])

    const parentData = parentRes.data as any
    const directProducts = (productsRes.data || []) as CategoryPdpProduct[]

    return {
      success: true,
      data: {
        kind: 'subcategory',
        entity: {
          id: subRow.id,
          name: subRow.title,
          description: subRow.description || null,
          thumbnail: subRow.thumbnail_image || subRow.thumbnail || null,
          banner_url: null,
          status: subRow.status || 'active',
          is_active: (subRow.status || 'active') === 'active',
          created_at: subRow.created_at || null,
          updated_at: subRow.updated_at || null,
        },
        parentCategory: parentData
          ? {
              id: parentData.id,
              name: parentData.title,
              slug: parentData.slug || null,
              handle: parentData.handle || null,
              status: parentData.status || 'active',
            }
          : null,
        subcategories: [],
        directProducts,
        stats: {
          subcategoryCount: 0,
          totalUniqueProducts: directProducts.length,
          directOnlyProductCount: directProducts.length,
          subcategoryProductCount: 0,
        },
      },
    }
  } catch (error) {
    console.error('Error fetching Category PDP data:', error)
    return {
      data: null,
      success: false,
      error: error instanceof Error ? error.message : 'Failed to load category',
    }
  }
}

export interface DrawerAssignableProduct {
  id: string
  name: string
  sku: string | null
  thumbnail_url: string | null
  status: string | null
}

export async function getAssignableProductsForCategoryDrawer(
  kind: 'category' | 'subcategory',
  entityId?: string
): Promise<{
  products: DrawerAssignableProduct[]
  assignedProductIds: string[]
  success: boolean
  error?: string
}> {
  try {
    const authCheck = await requireAdmin('staff')
    if (!authCheck.authorized) {
      return { products: [], assignedProductIds: [], success: false, error: authCheck.error }
    }

    const supabase = createAdminClient()

    const [productsRes, assignedRes] = await Promise.all([
      supabase
        .from('products')
        .select('id, name, sku, thumbnail_url, status')
        .order('name', { ascending: true }),
      entityId
        ? kind === 'category'
          ? supabase
              .from('product_categories')
              .select('product_id')
              .eq('category_id', entityId)
          : supabase
              .from('product_subcategories')
              .select('product_id')
              .eq('subcategory_id', entityId)
        : Promise.resolve({ data: [] as Array<{ product_id: string }> }),
    ])

    if (productsRes.error) throw productsRes.error

    const assignedProductIds = [
      ...new Set((assignedRes.data || []).map((r) => r.product_id).filter(Boolean)),
    ]

    return {
      products: (productsRes.data || []) as DrawerAssignableProduct[],
      assignedProductIds,
      success: true,
    }
  } catch (error) {
    console.error('Error loading assignable products for drawer:', error)
    return {
      products: [],
      assignedProductIds: [],
      success: false,
      error: error instanceof Error ? error.message : 'Failed to load products',
    }
  }
}

export async function syncCategoryDrawerProducts(
  kind: 'category' | 'subcategory',
  entityId: string,
  productIds: string[]
): Promise<{ success: boolean; error?: string }> {
  try {
    const authCheck = await requireAdmin('staff')
    if (!authCheck.authorized) {
      return { success: false, error: authCheck.error }
    }

    const supabase = createAdminClient()
    const table = kind === 'category' ? 'product_categories' : 'product_subcategories'
    const fkColumn = kind === 'category' ? 'category_id' : 'subcategory_id'

    const { data: existingRows, error: fetchError } = await supabase
      .from(table)
      .select('product_id')
      .eq(fkColumn, entityId)

    if (fetchError) throw fetchError

    const existingSet = new Set((existingRows || []).map((r: any) => r.product_id))
    const desiredSet = new Set(productIds)

    const toAdd = [...desiredSet].filter((pid) => !existingSet.has(pid))
    const toRemove = [...existingSet].filter((pid) => !desiredSet.has(pid))

    if (toRemove.length > 0) {
      const { error: delError } = await supabase
        .from(table)
        .delete()
        .eq(fkColumn, entityId)
        .in('product_id', toRemove)
      if (delError) throw delError
    }

    if (toAdd.length > 0) {
      const insertPayload = toAdd.map((product_id) => ({
        [fkColumn]: entityId,
        product_id,
      }))
      const { error: insError } = await supabase.from(table).insert(insertPayload)
      if (insError) throw insError
    }

    revalidatePath('/admin/categories')
    return { success: true }
  } catch (error) {
    console.error('Error syncing category products:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to update assigned products',
    }
  }
}
