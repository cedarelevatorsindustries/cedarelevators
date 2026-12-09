'use server'

import { revalidatePath, revalidateTag } from 'next/cache'
import { createAdminClient, createServerSupabaseClient } from '@/lib/supabase/server'
import { requirePermission } from '@/lib/auth/rbac-server'
import type {
  ProductSetFormData,
  ProductSetItem,
  ProductSetStatus,
  ProductSetType,
  ProductSetWithItems,
} from '@/lib/types/product-sets'

function toCleanSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

function mapSetItems(rawItems: any[] | null | undefined, activeOnly: boolean): ProductSetItem[] {
  if (!Array.isArray(rawItems)) return []
  return rawItems
    .filter((row) => row && row.product && (!activeOnly || row.product.status === 'active'))
    .sort((a, b) => (Number(a.display_order) || 0) - (Number(b.display_order) || 0))
    .map((row) => ({
      id: row.id,
      product_set_id: row.product_set_id,
      product_id: row.product_id,
      quantity: Math.max(1, Math.floor(Number(row.quantity) || 1)),
      display_order: Number(row.display_order) || 0,
      product: {
        id: row.product.id,
        name: row.product.name,
        slug: row.product.slug,
        sku: row.product.sku ?? null,
        thumbnail_url: row.product.thumbnail_url ?? null,
        price: row.product.price ?? null,
        compare_at_price: row.product.compare_at_price ?? null,
        status: row.product.status,
        variants: Array.isArray(row.product.product_variants) ? row.product.product_variants : [],
      },
    }))
}

// =============================================
// PUBLIC QUERIES (Storefront)
// =============================================

export async function getActiveProductSets(setType?: ProductSetType): Promise<ProductSetWithItems[]> {
  try {
    const supabase = createServerSupabaseClient()
    if (!supabase) return []

    let query = supabase
      .from('product_sets')
      .select(`
        id, name, slug, sku, set_type, description, image_url, status, created_at, updated_at,
        items:product_set_items(
          id, product_set_id, product_id, quantity, display_order,
          product:products(id, name, slug, sku, thumbnail_url, price, compare_at_price, status)
        )
      `)
      .eq('status', 'active')
      .order('created_at', { ascending: false })

    if (setType) {
      query = query.eq('set_type', setType)
    }

    const { data, error } = await query
    if (error) {
      console.error('[getActiveProductSets] Error:', error)
      return []
    }

    return (data || []).map((row: any) => {
      const items = mapSetItems(row.items, true)
      return {
        id: row.id,
        name: row.name,
        slug: row.slug,
        sku: row.sku ?? null,
        set_type: row.set_type,
        description: row.description,
        image_url: row.image_url,
        status: row.status,
        created_at: row.created_at,
        updated_at: row.updated_at,
        items,
        item_count: items.length,
      }
    })
  } catch (error) {
    console.error('[getActiveProductSets] Exception:', error)
    return []
  }
}

export async function getActiveProductSetBySlug(slug: string): Promise<ProductSetWithItems | null> {
  try {
    const supabase = createServerSupabaseClient()
    if (!supabase) return null

    const cleanSlug = decodeURIComponent(slug || '').trim()
    if (!cleanSlug) return null

    const { data, error } = await supabase
      .from('product_sets')
      .select(`
        id, name, slug, sku, set_type, description, image_url, status, created_at, updated_at,
        items:product_set_items(
          id, product_set_id, product_id, quantity, display_order,
          product:products(
            id, name, slug, sku, thumbnail_url, price, compare_at_price, status,
            product_variants(id, name, variant_title, sku, price)
          )
        )
      `)
      .eq('slug', cleanSlug)
      .eq('status', 'active')
      .maybeSingle()

    if (error || !data) return null

    const items = mapSetItems((data as any).items, true)
    return {
      id: data.id,
      name: data.name,
      slug: data.slug,
      sku: (data as any).sku ?? null,
      set_type: data.set_type as ProductSetType,
      description: data.description,
      image_url: data.image_url,
      status: data.status as ProductSetStatus,
      created_at: data.created_at,
      updated_at: data.updated_at,
      items,
      item_count: items.length,
    }
  } catch (error) {
    console.error('[getActiveProductSetBySlug] Exception:', error)
    return null
  }
}

// =============================================
// ADMIN QUERIES & MUTATIONS
// =============================================

export async function getAdminProductSets(filters?: {
  search?: string
  setType?: ProductSetType | 'all'
  status?: ProductSetStatus | 'all'
}) {
  try {
    const perm = await requirePermission('products.view')
    if (!perm.authorized) return { success: false, sets: [] as ProductSetWithItems[], error: perm.error }
    const supabase = createAdminClient()

    let query = supabase
      .from('product_sets')
      .select(`
        id, name, slug, sku, set_type, description, image_url, status, created_at, updated_at,
        items:product_set_items(id, product_id, quantity)
      `)
      .order('updated_at', { ascending: false })

    if (filters?.setType && filters.setType !== 'all') {
      query = query.eq('set_type', filters.setType)
    }
    if (filters?.status && filters.status !== 'all') {
      query = query.eq('status', filters.status)
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim()
      query = query.or(`name.ilike.%${q}%,slug.ilike.%${q}%,description.ilike.%${q}%`)
    }

    const { data, error } = await query
    if (error) throw error

    const sets: ProductSetWithItems[] = (data || []).map((row: any) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      sku: row.sku ?? null,
      set_type: row.set_type,
      description: row.description,
      image_url: row.image_url,
      status: row.status,
      created_at: row.created_at,
      updated_at: row.updated_at,
      items: [],
      item_count: Array.isArray(row.items) ? row.items.length : 0,
    }))

    return { success: true, sets }
  } catch (error) {
    console.error('[getAdminProductSets] Error:', error)
    return {
      success: false,
      sets: [] as ProductSetWithItems[],
      error: error instanceof Error ? error.message : 'Failed to load product sets',
    }
  }
}

export async function getAdminProductSetById(id: string) {
  try {
    const perm = await requirePermission('products.view')
    if (!perm.authorized) return { success: false, set: null, error: perm.error }
    const supabase = createAdminClient()

    const { data, error } = await supabase
      .from('product_sets')
      .select(`
        id, name, slug, sku, set_type, description, image_url, status, created_at, updated_at,
        items:product_set_items(
          id, product_set_id, product_id, quantity, display_order,
          product:products(id, name, slug, sku, thumbnail_url, price, compare_at_price, status)
        )
      `)
      .eq('id', id)
      .single()

    if (error || !data) {
      return { success: false, error: 'Product set not found', set: null }
    }

    const items = mapSetItems((data as any).items, false)
    const set: ProductSetWithItems = {
      id: data.id,
      name: data.name,
      slug: data.slug,
      sku: (data as any).sku ?? null,
      set_type: data.set_type as ProductSetType,
      description: data.description,
      image_url: data.image_url,
      status: data.status as ProductSetStatus,
      created_at: data.created_at,
      updated_at: data.updated_at,
      items,
      item_count: items.length,
    }

    return { success: true, set }
  } catch (error) {
    console.error('[getAdminProductSetById] Error:', error)
    return {
      success: false,
      set: null,
      error: error instanceof Error ? error.message : 'Failed to load product set',
    }
  }
}

export async function searchCatalogProductsForSet(query: string = '') {
  try {
    const perm = await requirePermission('products.view')
    if (!perm.authorized) return { success: false, products: [] }
    const supabase = createAdminClient()
    const clean = query.trim()

    let req = supabase
      .from('products')
      .select('id, name, slug, sku, thumbnail_url, price, status')
      .order('name', { ascending: true })
      .limit(30)

    if (clean) {
      req = req.or(`name.ilike.%${clean}%,sku.ilike.%${clean}%,slug.ilike.%${clean}%`)
    }

    const { data, error } = await req
    if (error) throw error
    return { success: true, products: data || [] }
  } catch (error) {
    console.error('[searchCatalogProductsForSet] Error:', error)
    return { success: false, products: [] }
  }
}

function validateAndNormalizeSetPayload(formData: ProductSetFormData) {
  const name = (formData.name || '').trim()
  if (!name) throw new Error('Set name is required.')

  const slug = toCleanSlug(formData.slug || name)
  if (!slug) throw new Error('A valid URL slug is required.')

  const setType: ProductSetType = formData.set_type === 'component_set' ? 'component_set' : 'bundle'
  const status: ProductSetStatus = formData.status === 'inactive' ? 'inactive' : 'active'

  const rawItems = Array.isArray(formData.items) ? formData.items : []
  if (rawItems.length === 0) {
    throw new Error('Select at least one existing product for this set.')
  }

  const seen = new Set<string>()
  const normalizedItems: Array<{ product_id: string; quantity: number; display_order: number }> = []
  for (let idx = 0; idx < rawItems.length; idx++) {
    const item = rawItems[idx]
    const pid = (item?.product_id || '').trim()
    if (!pid) continue
    if (seen.has(pid)) {
      throw new Error('Duplicate products are not allowed in the same set.')
    }
    seen.add(pid)
    normalizedItems.push({
      product_id: pid,
      quantity: Math.max(1, Math.min(10000, Math.floor(Number(item.quantity) || 1))),
      display_order: idx,
    })
  }

  if (normalizedItems.length === 0) {
    throw new Error('Select at least one valid product for this set.')
  }

  return {
    name,
    slug,
    sku: formData.sku?.trim().toUpperCase() || null,
    set_type: setType,
    description: formData.description?.trim() || null,
    image_url: formData.image_url?.trim() || null,
    status,
    items: normalizedItems,
  }
}

async function generateNextSetSku(
  supabase: ReturnType<typeof createAdminClient>,
  setType: ProductSetType
): Promise<string> {
  const prefix = setType === 'bundle' ? 'CED-BND-' : 'CED-SET-'
  const { data } = await supabase
    .from('product_sets')
    .select('sku')
    .ilike('sku', `${prefix}%`)

  let maxNum = 0
  for (const row of (data || []) as Array<{ sku: string | null }>) {
    const match = (row.sku || '').match(/(\d+)$/)
    if (match) {
      const n = parseInt(match[1], 10)
      if (n > maxNum) maxNum = n
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(3, '0')}`
}

function revalidateProductSetCaches(slug?: string) {
  revalidateTag('product-sets', 'max')
  revalidatePath('/admin/product-sets')
  revalidatePath('/products')
  if (slug) {
    revalidatePath(`/products/${slug}`)
  }
}

export async function createProductSet(formData: ProductSetFormData) {
  try {
    const perm = await requirePermission('products.create')
    if (!perm.authorized) return { success: false, error: perm.error || 'Forbidden' }
    const supabase = createAdminClient()
    const payload = validateAndNormalizeSetPayload(formData)

    // Verify all mapped product IDs exist
    const pids = payload.items.map((i) => i.product_id)
    const { data: existingProducts, error: prodErr } = await supabase
      .from('products')
      .select('id')
      .in('id', pids)

    if (prodErr) throw prodErr
    if ((existingProducts || []).length !== pids.length) {
      return { success: false, error: 'One or more selected products no longer exist.' }
    }

    const resolvedSku = payload.sku || (await generateNextSetSku(supabase, payload.set_type))

    const { data: createdSet, error: setErr } = await supabase
      .from('product_sets')
      .insert({
        name: payload.name,
        slug: payload.slug,
        sku: resolvedSku,
        set_type: payload.set_type,
        description: payload.description,
        image_url: payload.image_url,
        status: payload.status,
      })
      .select('id, slug')
      .single()

    if (setErr) {
      if (setErr.code === '23505') {
        return { success: false, error: `A product set with slug "${payload.slug}" already exists.` }
      }
      throw setErr
    }

    const { error: itemsErr } = await supabase.from('product_set_items').insert(
      payload.items.map((item) => ({
        product_set_id: createdSet.id,
        product_id: item.product_id,
        quantity: item.quantity,
        display_order: item.display_order,
      }))
    )

    if (itemsErr) {
      await supabase.from('product_sets').delete().eq('id', createdSet.id)
      throw itemsErr
    }

    revalidateProductSetCaches(createdSet.slug)
    return { success: true, id: createdSet.id, slug: createdSet.slug }
  } catch (error) {
    console.error('[createProductSet] Error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create product set',
    }
  }
}

export async function updateProductSet(id: string, formData: ProductSetFormData) {
  try {
    const perm = await requirePermission('products.edit')
    if (!perm.authorized) return { success: false, error: perm.error || 'Forbidden' }
    const supabase = createAdminClient()
    const payload = validateAndNormalizeSetPayload(formData)

    const resolvedSku = payload.sku || (await generateNextSetSku(supabase, payload.set_type))

    const { data: updatedSet, error: setErr } = await supabase
      .from('product_sets')
      .update({
        name: payload.name,
        slug: payload.slug,
        sku: resolvedSku,
        set_type: payload.set_type,
        description: payload.description,
        image_url: payload.image_url,
        status: payload.status,
      })
      .eq('id', id)
      .select('id, slug')
      .single()

    if (setErr) {
      if (setErr.code === '23505') {
        return { success: false, error: `A product set with slug "${payload.slug}" already exists.` }
      }
      throw setErr
    }

    // Replace item mappings atomically for this set
    const { error: delErr } = await supabase
      .from('product_set_items')
      .delete()
      .eq('product_set_id', id)

    if (delErr) throw delErr

    const { error: insErr } = await supabase.from('product_set_items').insert(
      payload.items.map((item) => ({
        product_set_id: id,
        product_id: item.product_id,
        quantity: item.quantity,
        display_order: item.display_order,
      }))
    )

    if (insErr) throw insErr

    revalidateProductSetCaches(updatedSet.slug)
    revalidatePath(`/admin/product-sets/${id}/edit`)
    return { success: true, id: updatedSet.id, slug: updatedSet.slug }
  } catch (error) {
    console.error('[updateProductSet] Error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to update product set',
    }
  }
}

export async function toggleProductSetStatus(id: string, nextStatus: ProductSetStatus) {
  try {
    const perm = await requirePermission('products.edit')
    if (!perm.authorized) return { success: false, error: perm.error || 'Forbidden' }
    const supabase = createAdminClient()
    const status: ProductSetStatus = nextStatus === 'inactive' ? 'inactive' : 'active'

    const { data, error } = await supabase
      .from('product_sets')
      .update({ status })
      .eq('id', id)
      .select('id, slug')
      .single()

    if (error) throw error
    revalidateProductSetCaches(data?.slug)
    return { success: true }
  } catch (error) {
    console.error('[toggleProductSetStatus] Error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to update status',
    }
  }
}

export async function deleteProductSet(id: string) {
  try {
    const perm = await requirePermission('products.delete')
    if (!perm.authorized) return { success: false, error: perm.error || 'Forbidden' }
    const supabase = createAdminClient()

    const { data: existing } = await supabase
      .from('product_sets')
      .select('slug')
      .eq('id', id)
      .maybeSingle()

    const { error } = await supabase.from('product_sets').delete().eq('id', id)
    if (error) throw error

    revalidateProductSetCaches(existing?.slug)
    return { success: true }
  } catch (error) {
    console.error('[deleteProductSet] Error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to delete product set',
    }
  }
}
