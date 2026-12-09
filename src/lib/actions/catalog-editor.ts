'use server'

import { revalidatePath, revalidateTag } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/server'
import { requireAdmin } from '@/lib/auth/require-admin'
import { createCategory, updateCategory } from './categories'
import { createSubcategory, updateSubcategory } from './subcategories'
import { syncCategoryDrawerProducts } from './category-pdp'
import { createApplication, updateApplication } from './applications'
import { syncApplicationDrawerCategories } from './catalog-pdp'
import { createElevatorType, updateElevatorType } from './elevator-types'
import { createCollection, updateCollection } from './collections'
import type { CategoryFormData, CategoryStatus } from '@/lib/types/categories'
import type { ApplicationFormData } from '@/lib/types/applications'
import type { ElevatorTypeFormData, ElevatorTypeStatus } from '@/lib/types/elevator-types'
import type {
  CollectionContextType,
  CollectionFormData,
  CollectionStatus,
} from '@/lib/types/collections'

export type CatalogEditorEntityType =
  | 'categories'
  | 'applications'
  | 'elevator-types'
  | 'collections'

export interface EditorParentCategoryOption {
  id: string
  name: string
  slug: string
  status: string
}

export interface EditorSelectableProduct {
  id: string
  name: string
  slug: string | null
  sku: string | null
  thumbnail_url: string | null
  status: string | null
}

export interface EditorSelectableCategory {
  id: string
  name: string
  slug: string | null
  thumbnail: string | null
  status: string
  product_count: number
}

export interface CategoryEditorRecord {
  id: string
  isSubcategory: boolean
  name: string
  slug: string
  description: string
  parent_id: string | null
  thumbnail_image: string
  banner_url: string
  categories_card_position: string
  status: CategoryStatus
  seo_meta_title: string
  seo_meta_description: string
  assignedProductIds: string[]
}

export interface ApplicationEditorRecord {
  id: string
  name: string
  slug: string
  subtitle: string
  description: string
  thumbnail_image: string
  banner_image: string
  badge_text: string
  badge_color: string
  card_position: number
  sort_order: number
  default_sort: 'newest' | 'popular' | 'manual' | 'price-low' | 'price-high'
  status: 'active' | 'draft' | 'archived'
  seo_meta_title: string
  seo_meta_description: string
  assignedCategoryIds: string[]
}

export interface ElevatorTypeEditorRecord {
  id: string
  title: string
  subtitle: string
  slug: string
  description: string
  thumbnail_image: string
  banner_image: string
  status: ElevatorTypeStatus
  visibility: string
  meta_title: string
  meta_description: string
  assignedProductIds: string[]
  productQuantities?: Record<string, number>
}

export interface CollectionEditorRecord {
  id: string
  title: string
  slug: string
  description: string
  collection_type: CollectionContextType
  category_id: string
  display_order: number
  show_in_guest: boolean
  is_business_only: boolean
  status: CollectionStatus
  meta_title: string
  meta_description: string
  orderedProductIds: string[]
}

export interface CatalogEditorBootstrapData {
  parentCategories: EditorParentCategoryOption[]
  products: EditorSelectableProduct[]
  categories: EditorSelectableCategory[]
  record:
    | { entity: 'categories'; data: CategoryEditorRecord }
    | { entity: 'applications'; data: ApplicationEditorRecord }
    | { entity: 'elevator-types'; data: ElevatorTypeEditorRecord }
    | { entity: 'collections'; data: CollectionEditorRecord }
    | null
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function getCatalogEditorBootstrap(params: {
  entity: CatalogEditorEntityType
  recordId?: string | null
  parentIdHint?: string | null
}): Promise<{ success: boolean; data?: CatalogEditorBootstrapData; error?: string }> {
  try {
    const authCheck = await requireAdmin('staff')
    if (!authCheck.authorized) {
      return { success: false, error: authCheck.error }
    }

    const supabase = createAdminClient()

    const [catRowsRes, productRowsRes, prodCatCountsRes] = await Promise.all([
      supabase
        .from('categories')
        .select('id, title, slug, handle, thumbnail, status, categories_card_position')
        .order('categories_card_position', { ascending: true, nullsFirst: false })
        .order('title', { ascending: true }),
      supabase
        .from('products')
        .select('id, name, slug, sku, thumbnail_url, status')
        .order('name', { ascending: true }),
      supabase.from('product_categories').select('category_id'),
    ])

    if (catRowsRes.error) throw catRowsRes.error
    if (productRowsRes.error) throw productRowsRes.error

    const prodCountByCat: Record<string, number> = {}
    for (const row of prodCatCountsRes.data || []) {
      prodCountByCat[row.category_id] = (prodCountByCat[row.category_id] || 0) + 1
    }

    const catRows = (catRowsRes.data || []) as Array<{
      id: string
      title: string
      slug: string | null
      handle: string | null
      thumbnail: string | null
      status: string | null
    }>
    const productRows = (productRowsRes.data || []) as Array<{
      id: string
      name: string
      slug: string | null
      sku: string | null
      thumbnail_url: string | null
      status: string | null
    }>

    const parentCategories: EditorParentCategoryOption[] = catRows.map((c) => ({
      id: c.id,
      name: c.title,
      slug: c.slug || c.handle || c.id,
      status: c.status || 'active',
    }))

    const categories: EditorSelectableCategory[] = catRows.map((c) => ({
      id: c.id,
      name: c.title,
      slug: c.slug || c.handle || c.id,
      thumbnail: c.thumbnail || null,
      status: c.status || 'active',
      product_count: prodCountByCat[c.id] || 0,
    }))

    const products: EditorSelectableProduct[] = productRows.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug || null,
      sku: p.sku || null,
      thumbnail_url: p.thumbnail_url || null,
      status: p.status || 'active',
    }))

    const idOrSlug = params.recordId?.trim() || ''
    if (!idOrSlug) {
      return {
        success: true,
        data: { parentCategories, products, categories, record: null },
      }
    }

    const isUuid = UUID_REGEX.test(idOrSlug)
    let record: CatalogEditorBootstrapData['record'] = null

    if (params.entity === 'categories') {
      const preferSub = Boolean(params.parentIdHint)
      let catRow: {
        id: string
        title: string | null
        slug: string | null
        handle: string | null
        description: string | null
        thumbnail: string | null
        banner_url: string | null
        categories_card_position: number | null
        status: string | null
        is_active: boolean | null
        seo_meta_title: string | null
        seo_meta_description: string | null
      } | null = null

      if (!preferSub) {
        const q = supabase
          .from('categories')
          .select(
            'id, title, slug, handle, description, thumbnail, banner_url, categories_card_position, status, is_active, seo_meta_title, seo_meta_description'
          )
        const { data } = isUuid
          ? await q.eq('id', idOrSlug).maybeSingle()
          : await q.or(`slug.eq.${idOrSlug},handle.eq.${idOrSlug}`).maybeSingle()
        catRow = data
      }

      if (catRow) {
        const { data: prodLinks } = await supabase
          .from('product_categories')
          .select('product_id')
          .eq('category_id', catRow.id)

        record = {
          entity: 'categories',
          data: {
            id: catRow.id,
            isSubcategory: false,
            name: catRow.title || '',
            slug: catRow.slug || catRow.handle || '',
            description: catRow.description || '',
            parent_id: null,
            thumbnail_image: catRow.thumbnail || '',
            banner_url: catRow.banner_url || '',
            categories_card_position:
              catRow.categories_card_position !== null && catRow.categories_card_position !== undefined
                ? String(catRow.categories_card_position)
                : '',
            status: (catRow.status as CategoryStatus) || (catRow.is_active ? 'active' : 'draft'),
            seo_meta_title: String(catRow.seo_meta_title || ''),
            seo_meta_description: String(catRow.seo_meta_description || ''),
            assignedProductIds: [
              ...new Set(
                ((prodLinks || []) as Array<{ product_id: string | null }>)
                  .map((l) => l.product_id)
                  .filter((pid): pid is string => Boolean(pid))
              ),
            ],
          },
        }
      } else {
        const subQ = supabase
          .from('subcategories')
          .select(
            'id, title, slug, handle, description, thumbnail, thumbnail_image, categories_card_position, status, seo_meta_title, seo_meta_description'
          )
        const { data: subRow } = isUuid
          ? await subQ.eq('id', idOrSlug).maybeSingle()
          : await subQ.or(`slug.eq.${idOrSlug},handle.eq.${idOrSlug}`).maybeSingle()

        if (!subRow) {
          return { success: false, error: 'Category not found' }
        }

        const [parentLinkRes, prodLinksRes] = await Promise.all([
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

        record = {
          entity: 'categories',
          data: {
            id: subRow.id,
            isSubcategory: true,
            name: subRow.title || '',
            slug: subRow.handle || subRow.slug || '',
            description: subRow.description || '',
            parent_id: parentLinkRes.data?.[0]?.category_id || params.parentIdHint || null,
            thumbnail_image: subRow.thumbnail_image || subRow.thumbnail || '',
            banner_url: '',
            categories_card_position:
              subRow.categories_card_position !== null && subRow.categories_card_position !== undefined
                ? String(subRow.categories_card_position)
                : '',
            status: (subRow.status as CategoryStatus) || 'active',
            seo_meta_title: subRow.seo_meta_title || '',
            seo_meta_description: subRow.seo_meta_description || '',
            assignedProductIds: [
              ...new Set(
                ((prodLinksRes.data || []) as Array<{ product_id: string | null }>)
                  .map((l) => l.product_id)
                  .filter((pid): pid is string => Boolean(pid))
              ),
            ],
          },
        }
      }
    } else if (params.entity === 'applications') {
      const appQ = supabase
        .from('applications')
        .select(
          'id, title, handle, subtitle, description, thumbnail, banner_url, is_active, status, product_card_position, metadata, seo_meta_title, seo_meta_description'
        )
      const { data: appRow } = isUuid
        ? await appQ.eq('id', idOrSlug).maybeSingle()
        : await appQ.eq('handle', idOrSlug).maybeSingle()

      if (!appRow) {
        return { success: false, error: 'Application not found' }
      }

      const { data: catLinks } = await supabase
        .from('application_categories')
        .select('category_id')
        .eq('application_id', appRow.id)

      const meta = (appRow.metadata as Record<string, unknown> | null) || {}
      const rawDefaultSort = String(meta.default_sort || 'newest')
      const defaultSort = (
        ['newest', 'popular', 'manual', 'price-low', 'price-high'].includes(rawDefaultSort)
          ? rawDefaultSort
          : 'newest'
      ) as ApplicationEditorRecord['default_sort']

      record = {
        entity: 'applications',
        data: {
          id: appRow.id,
          name: appRow.title || '',
          slug: appRow.handle || '',
          subtitle: appRow.subtitle || '',
          description: appRow.description || '',
          thumbnail_image: appRow.thumbnail || (typeof meta.image_url === 'string' ? meta.image_url : '') || '',
          banner_image: appRow.banner_url || '',
          badge_text: typeof meta.badge_text === 'string' ? meta.badge_text : '',
          badge_color: typeof meta.badge_color === 'string' ? meta.badge_color : '#E85A24',
          card_position: Number(appRow.product_card_position) || 0,
          sort_order: Number(meta.sort_order) || 0,
          default_sort: defaultSort,
          status:
            (appRow.status as 'active' | 'draft' | 'archived') ||
            (appRow.is_active ? 'active' : 'draft'),
          seo_meta_title: appRow.seo_meta_title || '',
          seo_meta_description: appRow.seo_meta_description || '',
          assignedCategoryIds: [
            ...new Set(
              ((catLinks || []) as Array<{ category_id: string | null }>)
                .map((l) => l.category_id)
                .filter((cid): cid is string => Boolean(cid))
            ),
          ],
        },
      }
    } else if (params.entity === 'elevator-types') {
      const etQ = supabase
        .from('elevator_types')
        .select(
          'id, title, subtitle, slug, description, thumbnail_image, banner_image, status, visibility, meta_title, meta_description'
        )
      const { data: etRow } = isUuid
        ? await etQ.eq('id', idOrSlug).maybeSingle()
        : await etQ.eq('slug', idOrSlug).maybeSingle()

      if (!etRow) {
        return { success: false, error: 'Elevator type not found' }
      }

      const { data: petLinks } = await supabase
        .from('product_elevator_types')
        .select('product_id, default_quantity, display_order')
        .eq('elevator_type_id', etRow.id)
        .order('display_order', { ascending: true })

      const productQuantities: Record<string, number> = {}
      for (const link of (petLinks || []) as Array<{ product_id: string | null; default_quantity?: number | null }>) {
        if (link.product_id) {
          productQuantities[link.product_id] = Math.max(1, Number(link.default_quantity) || 1)
        }
      }

      record = {
        entity: 'elevator-types',
        data: {
          id: etRow.id,
          title: etRow.title || '',
          subtitle: etRow.subtitle || '',
          slug: etRow.slug || '',
          description: etRow.description || '',
          thumbnail_image: etRow.thumbnail_image || '',
          banner_image: etRow.banner_image || '',
          status: (etRow.status as ElevatorTypeStatus) || 'draft',
          visibility: etRow.visibility || 'public',
          meta_title: etRow.meta_title || '',
          meta_description: etRow.meta_description || '',
          assignedProductIds: [
            ...new Set(
              ((petLinks || []) as Array<{ product_id: string | null }>)
                .map((l) => l.product_id)
                .filter((pid): pid is string => Boolean(pid))
            ),
          ],
          productQuantities,
        },
      }
    } else if (params.entity === 'collections') {
      const colQ = supabase
        .from('collections')
        .select(
          'id, title, slug, description, collection_type, category_id, display_order, show_in_guest, is_business_only, status, is_active, meta_title, meta_description'
        )
      const { data: colRow } = isUuid
        ? await colQ.eq('id', idOrSlug).maybeSingle()
        : await colQ.eq('slug', idOrSlug).maybeSingle()

      if (!colRow) {
        return { success: false, error: 'Collection not found' }
      }

      const { data: colProds } = await supabase
        .from('product_collections')
        .select('product_id, position')
        .eq('collection_id', colRow.id)
        .order('position', { ascending: true })

      const seen = new Set<string>()
      const orderedProductIds: string[] = []
      for (const row of colProds || []) {
        if (row.product_id && !seen.has(row.product_id)) {
          seen.add(row.product_id)
          orderedProductIds.push(row.product_id)
        }
      }

      record = {
        entity: 'collections',
        data: {
          id: colRow.id,
          title: colRow.title || '',
          slug: colRow.slug || '',
          description: colRow.description || '',
          collection_type: (colRow.collection_type || 'general') as CollectionContextType,
          category_id: colRow.category_id || '',
          display_order: Number(colRow.display_order) || 0,
          show_in_guest: colRow.show_in_guest ?? true,
          is_business_only: Boolean(colRow.is_business_only),
          status: (colRow.status as CollectionStatus) || (colRow.is_active ? 'active' : 'draft'),
          meta_title: colRow.meta_title || '',
          meta_description: colRow.meta_description || '',
          orderedProductIds,
        },
      }
    }

    return {
      success: true,
      data: { parentCategories, products, categories, record },
    }
  } catch (error) {
    console.error('[getCatalogEditorBootstrap] error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to load catalog workspace',
    }
  }
}

export async function syncElevatorTypeProducts(
  elevatorTypeId: string,
  productIds: string[],
  productQuantities?: Record<string, number>
): Promise<{ success: boolean; error?: string }> {
  try {
    const authCheck = await requireAdmin('staff')
    if (!authCheck.authorized) {
      return { success: false, error: authCheck.error }
    }

    const supabase = createAdminClient()
    const { data: existingRows, error: fetchError } = await supabase
      .from('product_elevator_types')
      .select('product_id')
      .eq('elevator_type_id', elevatorTypeId)

    if (fetchError) throw fetchError

    const existingSet = new Set(
      ((existingRows || []) as Array<{ product_id: string }>).map((r) => r.product_id)
    )
    const uniqueDesired = [...new Set(productIds.filter(Boolean))]
    const desiredSet = new Set(uniqueDesired)

    const toAdd = uniqueDesired.filter((pid) => !existingSet.has(pid))
    const toKeep = uniqueDesired.filter((pid) => existingSet.has(pid))
    const toRemove = [...existingSet].filter((pid) => !desiredSet.has(pid))

    if (toRemove.length > 0) {
      const { error: delError } = await supabase
        .from('product_elevator_types')
        .delete()
        .eq('elevator_type_id', elevatorTypeId)
        .in('product_id', toRemove)
      if (delError) throw delError
    }

    if (toAdd.length > 0) {
      const { error: insError } = await supabase
        .from('product_elevator_types')
        .insert(
          toAdd.map((product_id) => ({
            elevator_type_id: elevatorTypeId,
            product_id,
            default_quantity: Math.max(1, Math.min(10000, Math.floor(Number(productQuantities?.[product_id]) || 1))),
            display_order: uniqueDesired.indexOf(product_id),
          }))
        )
      if (insError) throw insError
    }

    if (toKeep.length > 0 && productQuantities) {
      await Promise.all(
        toKeep.map((product_id) =>
          supabase
            .from('product_elevator_types')
            .update({
              default_quantity: Math.max(1, Math.min(10000, Math.floor(Number(productQuantities[product_id]) || 1))),
              display_order: uniqueDesired.indexOf(product_id),
            })
            .eq('elevator_type_id', elevatorTypeId)
            .eq('product_id', product_id)
        )
      )
    }

    revalidateTag('elevator-types', 'max')
    revalidatePath('/admin/elevator-types')
    revalidatePath(`/admin/elevator-types/${elevatorTypeId}`)
    revalidatePath('/products')
    return { success: true }
  } catch (error) {
    console.error('[syncElevatorTypeProducts] error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to sync elevator type products',
    }
  }
}

export async function syncCollectionProducts(
  collectionId: string,
  orderedProductIds: string[]
): Promise<{ success: boolean; error?: string }> {
  try {
    const authCheck = await requireAdmin('staff')
    if (!authCheck.authorized) {
      return { success: false, error: authCheck.error }
    }

    const supabase = createAdminClient()
    const desiredUnique: string[] = []
    const seen = new Set<string>()
    for (const pid of orderedProductIds) {
      if (pid && !seen.has(pid)) {
        seen.add(pid)
        desiredUnique.push(pid)
      }
    }

    const { data: existingRows, error: fetchError } = await supabase
      .from('product_collections')
      .select('id, product_id, position')
      .eq('collection_id', collectionId)

    if (fetchError) throw fetchError

    const existingMap = new Map<string, { id: string; position: number }>()
    for (const row of existingRows || []) {
      if (!existingMap.has(row.product_id)) {
        existingMap.set(row.product_id, { id: row.id, position: row.position ?? 0 })
      }
    }

    const desiredSet = new Set(desiredUnique)
    const toRemoveIds = [...existingMap.keys()].filter((pid) => !desiredSet.has(pid))

    if (toRemoveIds.length > 0) {
      const { error: delError } = await supabase
        .from('product_collections')
        .delete()
        .eq('collection_id', collectionId)
        .in('product_id', toRemoveIds)
      if (delError) throw delError
    }

    const toInsert: Array<{ collection_id: string; product_id: string; position: number }> = []
    const toUpdate: Array<PromiseLike<unknown>> = []

    desiredUnique.forEach((productId, idx) => {
      const existing = existingMap.get(productId)
      if (!existing) {
        toInsert.push({ collection_id: collectionId, product_id: productId, position: idx })
      } else if (existing.position !== idx) {
        toUpdate.push(
          supabase
            .from('product_collections')
            .update({ position: idx })
            .eq('id', existing.id)
        )
      }
    })

    if (toInsert.length > 0) {
      const { error: insError } = await supabase.from('product_collections').insert(toInsert)
      if (insError) throw insError
    }
    if (toUpdate.length > 0) {
      await Promise.all(toUpdate)
    }

    revalidateTag('collections', 'max')
    revalidatePath('/admin/collections')
    revalidatePath(`/admin/collections/${collectionId}`)
    return { success: true }
  } catch (error) {
    console.error('[syncCollectionProducts] error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to sync collection products',
    }
  }
}

export async function saveUnifiedCategoryAction(input: {
  mode: 'create' | 'edit'
  id?: string
  isSubcategory: boolean
  formData: CategoryFormData
  assignedProductIds: string[]
}): Promise<{ success: boolean; recordId?: string; slug?: string; isSubcategory?: boolean; error?: string }> {
  const authCheck = await requireAdmin('staff')
  if (!authCheck.authorized) {
    return { success: false, error: authCheck.error }
  }

  const supabase = createAdminClient()
  const targetTable = input.formData.parent_id || input.isSubcategory ? 'subcategories' : 'categories'

  // Pre-check slug uniqueness so failed saves never leave orphaned relations
  if (input.formData.slug) {
    let dupQuery = supabase
      .from(targetTable)
      .select('id')
      .or(`slug.eq.${input.formData.slug},handle.eq.${input.formData.slug}`)
    if (input.mode === 'edit' && input.id) {
      dupQuery = dupQuery.neq('id', input.id)
    }
    const { data: dupRow } = await dupQuery.maybeSingle()
    if (dupRow) {
      return { success: false, error: 'This slug is already in use by another record.' }
    }
  }

  let savedId = input.id
  let savedSlug = input.formData.slug
  const syncKind: 'category' | 'subcategory' =
    input.formData.parent_id || input.isSubcategory ? 'subcategory' : 'category'

  if (input.mode === 'create') {
    const res = input.formData.parent_id
      ? await createSubcategory(input.formData)
      : await createCategory(input.formData)

    if (!res.success || !res.category?.id) {
      return { success: false, error: res.error || 'Failed to create category' }
    }
    savedId = res.category.id
    savedSlug = res.category.slug || res.category.handle || input.formData.slug
  } else {
    if (!input.id) return { success: false, error: 'Missing category ID for update' }
    const res = input.isSubcategory
      ? await updateSubcategory(input.id, input.formData)
      : await updateCategory(input.id, input.formData)

    if (!res.success) {
      return { success: false, error: res.error || 'Failed to update category' }
    }
    savedSlug = res.category?.slug || res.category?.handle || input.formData.slug
  }

  if (savedId) {
    const syncRes = await syncCategoryDrawerProducts(syncKind, savedId, input.assignedProductIds)
    if (!syncRes.success) {
      return {
        success: false,
        recordId: savedId,
        slug: savedSlug,
        error: syncRes.error || 'Saved category details, but failed to update product assignments.',
      }
    }
  }

  revalidatePath('/admin/categories')
  return {
    success: true,
    recordId: savedId,
    slug: savedSlug,
    isSubcategory: syncKind === 'subcategory',
  }
}

export async function saveUnifiedApplicationAction(input: {
  mode: 'create' | 'edit'
  id?: string
  formData: ApplicationFormData
  assignedCategoryIds: string[]
}): Promise<{ success: boolean; recordId?: string; error?: string }> {
  const authCheck = await requireAdmin('staff')
  if (!authCheck.authorized) {
    return { success: false, error: authCheck.error }
  }

  const supabase = createAdminClient()
  if (input.formData.slug) {
    let dupQ = supabase
      .from('applications')
      .select('id')
      .eq('handle', input.formData.slug)
    if (input.mode === 'edit' && input.id) dupQ = dupQ.neq('id', input.id)
    const { data: dupRow } = await dupQ.maybeSingle()
    if (dupRow) {
      return { success: false, error: 'This application slug is already in use.' }
    }
  }

  let savedId = input.id
  if (input.mode === 'create') {
    const res = await createApplication(input.formData)
    if (!res.success || !res.application?.id) {
      return { success: false, error: res.error || 'Failed to create application' }
    }
    savedId = res.application.id
  } else {
    if (!input.id) return { success: false, error: 'Missing application ID' }
    const res = await updateApplication(input.id, input.formData)
    if (!res.success) {
      return { success: false, error: res.error || 'Failed to update application' }
    }
  }

  if (savedId) {
    const syncRes = await syncApplicationDrawerCategories(savedId, input.assignedCategoryIds)
    if (!syncRes.success) {
      return {
        success: false,
        recordId: savedId,
        error: syncRes.error || 'Saved application details, but failed to sync categories.',
      }
    }
  }

  return { success: true, recordId: savedId }
}

export async function saveUnifiedElevatorTypeAction(input: {
  mode: 'create' | 'edit'
  id?: string
  formData: ElevatorTypeFormData & { visibility?: string }
  assignedProductIds: string[]
  productQuantities?: Record<string, number>
}): Promise<{ success: boolean; recordId?: string; error?: string }> {
  const authCheck = await requireAdmin('staff')
  if (!authCheck.authorized) {
    return { success: false, error: authCheck.error }
  }

  let savedId = input.id
  if (input.mode === 'create') {
    const res = await createElevatorType(input.formData)
    if (!res.success || !res.elevatorType?.id) {
      return { success: false, error: res.error || 'Failed to create elevator type' }
    }
    savedId = res.elevatorType.id
  } else {
    if (!input.id) return { success: false, error: 'Missing elevator type ID' }
    const res = await updateElevatorType(input.id, input.formData)
    if (!res.success) {
      return { success: false, error: res.error || 'Failed to update elevator type' }
    }
  }

  if (savedId && input.formData.visibility) {
    const supabase = createAdminClient()
    await supabase
      .from('elevator_types')
      .update({ visibility: input.formData.visibility })
      .eq('id', savedId)
  }

  if (savedId) {
    const syncRes = await syncElevatorTypeProducts(
      savedId,
      input.assignedProductIds,
      input.productQuantities
    )
    if (!syncRes.success) {
      return {
        success: false,
        recordId: savedId,
        error: syncRes.error || 'Saved elevator type, but failed to assign products.',
      }
    }
  }

  return { success: true, recordId: savedId }
}

export async function saveUnifiedCollectionAction(input: {
  mode: 'create' | 'edit'
  id?: string
  formData: CollectionFormData
  orderedProductIds: string[]
}): Promise<{ success: boolean; recordId?: string; error?: string }> {
  const authCheck = await requireAdmin('staff')
  if (!authCheck.authorized) {
    return { success: false, error: authCheck.error }
  }

  const supabase = createAdminClient()
  if (input.formData.slug) {
    let dupQ = supabase.from('collections').select('id').eq('slug', input.formData.slug)
    if (input.mode === 'edit' && input.id) dupQ = dupQ.neq('id', input.id)
    const { data: dupRow } = await dupQ.maybeSingle()
    if (dupRow) {
      return { success: false, error: 'This collection slug is already in use.' }
    }
  }

  let savedId = input.id
  if (input.mode === 'create') {
    const res = await createCollection({ ...input.formData, product_ids: [] })
    if (!res.success || !res.collection?.id) {
      return { success: false, error: res.error || 'Failed to create collection' }
    }
    savedId = res.collection.id
  } else {
    if (!input.id) return { success: false, error: 'Missing collection ID' }
    const res = await updateCollection(input.id, input.formData)
    if (!res.success) {
      return { success: false, error: res.error || 'Failed to update collection' }
    }
  }

  if (savedId) {
    const syncRes = await syncCollectionProducts(savedId, input.orderedProductIds)
    if (!syncRes.success) {
      return {
        success: false,
        recordId: savedId,
        error: syncRes.error || 'Saved collection, but failed to sync products.',
      }
    }
  }

  return { success: true, recordId: savedId }
}
