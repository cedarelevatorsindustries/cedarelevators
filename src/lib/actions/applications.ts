"use server"

import { revalidatePath, revalidateTag } from "next/cache"
import { createServerSupabaseClient, createAdminClient } from "@/lib/supabase/server"
import { requirePermission } from "@/lib/auth/rbac-server"
import type {
  Application,
  ApplicationWithStats,
  ApplicationFormData,
  ApplicationFilters,
  ApplicationStats
} from "@/lib/types/applications"

// Helper for public/read-only catalogue queries (never falls back to service-role client)
function ensurePublicSupabase() {
  const client = createServerSupabaseClient()
  if (!client) {
    throw new Error('Failed to initialize Supabase client')
  }
  return client
}

// =============================================
// GET APPLICATIONS
// =============================================

export async function getApplications(filters?: ApplicationFilters) {
  try {
    const supabase = ensurePublicSupabase()

    // Calculate pagination
    const page = filters?.page || 1
    const limit = filters?.limit || 20
    const offset = (page - 1) * limit

    // Get applications from applications table
    let query = supabase
      .from('applications')
      .select('*, slug:handle, thumbnail_image:thumbnail, banner_image:banner_url, meta_title:seo_meta_title, meta_description:seo_meta_description, card_position:product_card_position', { count: 'exact' })

    const sortBy = filters?.sortBy || 'position'
    const ascending = (filters?.sortOrder || 'asc') === 'asc'

    if (sortBy === 'name') {
      query = query.order('title', { ascending })
    } else if (sortBy === 'updated_at') {
      query = query.order('updated_at', { ascending })
    } else {
      query = query
        .order('product_card_position', { ascending })
        .order('title', { ascending: true })
    }

    // Apply filters
    if (filters?.status) {
      query = query.eq('status', filters.status)
    }

    if (filters?.is_active !== undefined) {
      query = query.eq('is_active', filters.is_active)
    }

    if (filters?.search) {
      query = query.or(`title.ilike.%${filters.search}%,description.ilike.%${filters.search}%`)
    }

    // Apply pagination
    query = query.range(offset, offset + limit - 1)

    const { data, error, count } = await query

    if (error) throw error

    // Batch fetch category and product counts (eliminates N+1 queries)
    const appIds = (data || []).map(app => app.id)
    const { data: appCategoriesData } = appIds.length > 0
      ? await supabase
          .from('application_categories')
          .select('application_id, category_id')
          .in('application_id', appIds)
      : { data: [] as Array<{ application_id: string; category_id: string }> }

    const categoryIdsByApp = new Map<string, Set<string>>()
    const allCategoryIds = new Set<string>()
    for (const row of appCategoriesData || []) {
      if (!categoryIdsByApp.has(row.application_id)) {
        categoryIdsByApp.set(row.application_id, new Set())
      }
      categoryIdsByApp.get(row.application_id)!.add(row.category_id)
      allCategoryIds.add(row.category_id)
    }

    const uniqueCategoryIds = [...allCategoryIds]
    const { data: productCategoriesData } = uniqueCategoryIds.length > 0
      ? await supabase
          .from('product_categories')
          .select('category_id, product_id')
          .in('category_id', uniqueCategoryIds)
      : { data: [] as Array<{ category_id: string; product_id: string }> }

    const productIdsByCategory = new Map<string, Set<string>>()
    for (const row of productCategoriesData || []) {
      if (!productIdsByCategory.has(row.category_id)) {
        productIdsByCategory.set(row.category_id, new Set())
      }
      productIdsByCategory.get(row.category_id)!.add(row.product_id)
    }

    const applicationsWithStats: ApplicationWithStats[] = (data || []).map((app) => {
      const appCatSet = categoryIdsByApp.get(app.id)
      const categoryCount = appCatSet ? appCatSet.size : 0
      const uniqueProducts = new Set<string>()
      if (appCatSet) {
        for (const catId of appCatSet) {
          const prodSet = productIdsByCategory.get(catId)
          if (prodSet) {
            for (const prodId of prodSet) uniqueProducts.add(prodId)
          }
        }
      }

      const metadata = app.metadata || {}

      return {
        ...app,
        category_count: categoryCount,
        product_count: uniqueProducts.size,
        image_alt: metadata.image_alt,
        icon: metadata.icon,
        badge_text: metadata.badge_text,
        badge_color: metadata.badge_color,
        image_url: metadata.image_url || app.image_url
      }
    })

    return {
      applications: applicationsWithStats,
      success: true,
      pagination: {
        page,
        limit,
        total: count || 0,
        totalPages: Math.ceil((count || 0) / limit)
      }
    }
  } catch (error) {
    console.error('Error fetching applications:', error)
    return { applications: [], error: 'Failed to fetch applications', success: false }
  }
}

// =============================================
// GET APPLICATION BY ID
// =============================================

export async function getApplicationById(id: string) {
  try {
    const supabase = ensurePublicSupabase()

    const { data, error } = await supabase
      .from('applications')
      .select('*, slug:handle, thumbnail_image:thumbnail, banner_image:banner_url, meta_title:seo_meta_title, meta_description:seo_meta_description, card_position:product_card_position')
      .eq('id', id)
      .single()

    if (error) throw error

    // Get category count via junction table
    const { count: categoryCount } = await supabase
      .from('application_categories')
      .select('*', { count: 'exact', head: true })
      .eq('application_id', id)

    // Get product count
    const { data: appCategories } = await supabase
      .from('application_categories')
      .select('category_id')
      .eq('application_id', id)

    let productCount = 0
    if (appCategories && appCategories.length > 0) {
      const categoryIds = appCategories.map(ac => ac.category_id)
      const { data: productCategories } = await supabase
        .from('product_categories')
        .select('product_id')
        .in('category_id', categoryIds)
      const uniqueProductIds = [...new Set((productCategories || []).map(pc => pc.product_id))]
      productCount = uniqueProductIds.length
    }

    const application: ApplicationWithStats = {
      ...data,
      category_count: categoryCount || 0,
      product_count: productCount
    }

    return { application, success: true }
  } catch (error) {
    console.error('Error fetching application:', error)
    return { application: null, error: 'Failed to fetch application', success: false }
  }
}

// =============================================
// CREATE APPLICATION
// =============================================

export async function createApplication(formData: ApplicationFormData) {
  try {
    const authCheck = await requirePermission('catalogue.applications')
    if (!authCheck.authorized) {
      return { application: null, error: authCheck.error, success: false }
    }

    const supabase = createAdminClient()

    const { data, error } = await supabase
      .from('applications')
      .insert({
        title: formData.name,
        handle: formData.slug,
        subtitle: formData.subtitle,
        description: formData.description,
        thumbnail: formData.thumbnail_image,
        banner_url: formData.banner_image,
        is_active: formData.is_active !== false,
        status: formData.status || 'active',
        seo_meta_title: formData.meta_title,
        seo_meta_description: formData.meta_description,
        product_card_position: formData.card_position || 0,
        metadata: {
          image_alt: formData.image_alt,
          icon: formData.icon,
          badge_text: formData.badge_text,
          badge_color: formData.badge_color,
          image_url: formData.image_url,
          sort_order: formData.sort_order || 0
        }
      })
      .select()
      .single()

    if (error) throw error

    revalidateTag('applications', 'max')
    revalidatePath('/admin/applications')

    return { application: data, success: true }
  } catch (error) {
    console.error('Error creating application:', error)
    return { application: null, error: 'Failed to create application', success: false }
  }
}

// =============================================
// UPDATE APPLICATION
// =============================================

export async function updateApplication(id: string, formData: Partial<ApplicationFormData>) {
  try {
    const authCheck = await requirePermission('catalogue.applications')
    if (!authCheck.authorized) {
      return { application: null, error: authCheck.error, success: false }
    }

    const supabase = createAdminClient()

    // Map Partial<ApplicationFormData> to DB columns
    const updatePayload: any = {
      updated_at: new Date().toISOString(),
    }

    if (formData.name !== undefined) updatePayload.title = formData.name
    if (formData.subtitle !== undefined) updatePayload.subtitle = formData.subtitle
    if (formData.slug !== undefined) updatePayload.handle = formData.slug
    if (formData.description !== undefined) updatePayload.description = formData.description
    if (formData.thumbnail_image !== undefined) updatePayload.thumbnail = formData.thumbnail_image
    if (formData.banner_image !== undefined) updatePayload.banner_url = formData.banner_image
    if (formData.is_active !== undefined) updatePayload.is_active = formData.is_active
    if (formData.status !== undefined) updatePayload.status = formData.status
    if (formData.meta_title !== undefined) updatePayload.seo_meta_title = formData.meta_title
    if (formData.meta_description !== undefined) updatePayload.seo_meta_description = formData.meta_description
    if (formData.card_position !== undefined) updatePayload.product_card_position = formData.card_position

    // Handle metadata updates - need to merge or overwrite? 
    // Usually overwrite or we need to fetch existing first. 
    // For now simple overwrite of keys if present
    const metadataUpdates: any = {}
    if (formData.image_alt !== undefined) metadataUpdates.image_alt = formData.image_alt
    if (formData.icon !== undefined) metadataUpdates.icon = formData.icon
    if (formData.badge_text !== undefined) metadataUpdates.badge_text = formData.badge_text
    if (formData.badge_color !== undefined) metadataUpdates.badge_color = formData.badge_color
    if (formData.sort_order !== undefined) metadataUpdates.sort_order = formData.sort_order
    if (formData.image_url !== undefined) metadataUpdates.image_url = formData.image_url

    // If we have metadata updates, we might want to be careful not to wipe existing metadata
    // But since this is a partial update, we trust the caller. 
    // Ideally we jsonb_set or merge. For simplicity, we'll assume we can merge into existing metadata column if we could.
    // Since we can't easily doing deep merge in one UPDATE call without raw SQL or fetch-update, 
    // we will check if we have metadata updates. if so, we might need to fetch first?
    // Let's just put them in 'metadata' column. 
    // WARNING: This replaces the metadata object if we just say metadata: {...}. 
    // To do a merge: metadata: supabase.raw(`metadata || '${JSON.stringify(metadataUpdates)}'`) - but this requires .raw which might not be exposed easily on update helper?
    // Let's stick to simple mapping for now. The safe way is to just update what we have.

    if (Object.keys(metadataUpdates).length > 0) {
      // Fetch existing to merge
      const { data: existing } = await supabase.from('applications').select('metadata').eq('id', id).single()
      updatePayload.metadata = { ...(existing?.metadata || {}), ...metadataUpdates }
    }

    const { data, error } = await supabase
      .from('applications')
      .update(updatePayload)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error

    revalidateTag('applications', 'max')
    revalidatePath('/admin/applications')
    revalidatePath(`/admin/applications/${id}`)

    return { application: data, success: true }
  } catch (error) {
    console.error('Error updating application:', error)
    return { application: null, error: 'Failed to update application', success: false }
  }
}

// =============================================
// DELETE APPLICATION
// =============================================

export async function deleteApplication(id: string) {
  try {
    const authCheck = await requirePermission('catalogue.applications')
    if (!authCheck.authorized) {
      return { success: false, error: authCheck.error }
    }

    const supabase = createAdminClient()

    // Check if application has categories via junction table
    const { count: categoryCount } = await supabase
      .from('application_categories')
      .select('*', { count: 'exact', head: true })
      .eq('application_id', id)

    if (categoryCount && categoryCount > 0) {
      return {
        success: false,
        error: `Cannot delete application with ${categoryCount} categories. Remove category assignments first.`
      }
    }

    const { error } = await supabase
      .from('applications')
      .delete()
      .eq('id', id)

    if (error) throw error

    revalidateTag('applications', 'max')
    revalidatePath('/admin/applications')

    return { success: true }
  } catch (error) {
    console.error('Error deleting application:', error)
    return { success: false, error: 'Failed to delete application' }
  }
}

// =============================================
// GET APPLICATION STATS
// =============================================

export async function getApplicationStats(): Promise<ApplicationStats> {
  try {
    const supabase = ensurePublicSupabase()

    // Total applications
    const { count: total } = await supabase
      .from('applications')
      .select('*', { count: 'exact', head: true })

    // Active applications
    const { count: active } = await supabase
      .from('applications')
      .select('*', { count: 'exact', head: true })
      .eq('is_active', true)

    // Get all application IDs
    const { data: applications } = await supabase
      .from('applications')
      .select('id')

    const appIds = (applications || []).map((app: any) => app.id)

    // Total categories via junction table
    const { count: totalCategories } = await supabase
      .from('application_categories')
      .select('*', { count: 'exact', head: true })
      .in('application_id', appIds)

    // Total products (unique across all categories in these applications)
    let totalProducts = 0
    if (appIds.length > 0) {
      const { data: appCats } = await supabase
        .from('application_categories')
        .select('category_id')
        .in('application_id', appIds)

      if (appCats && appCats.length > 0) {
        const categoryIds = appCats.map((ac: any) => ac.category_id)
        const { data: prodCats } = await supabase
          .from('product_categories')
          .select('product_id')
          .in('category_id', categoryIds)
        const uniqueProductIds = [...new Set((prodCats || []).map((pc: any) => pc.product_id))]
        totalProducts = uniqueProductIds.length
      }
    }

    return {
      total: total || 0,
      active: active || 0,
      inactive: (total || 0) - (active || 0),
      total_categories: totalCategories || 0,
      total_subcategories: 0, // Not applicable with junction tables
      total_products: totalProducts
    }
  } catch (error) {
    console.error('Error fetching application stats:', error)
    return {
      total: 0,
      active: 0,
      inactive: 0,
      total_categories: 0,
      total_subcategories: 0,
      total_products: 0
    }
  }
}

// =============================================
// UPLOAD APPLICATION IMAGE
// =============================================

export async function uploadApplicationImage(file: File) {
  try {
    const authCheck = await requirePermission('catalogue.applications')
    if (!authCheck.authorized) {
      return { url: null, error: authCheck.error, success: false }
    }

    const { uploadToCloudinary } = await import('@/lib/cloudinary/upload')

    const result = await uploadToCloudinary(file, 'cedar/applications')

    if (!result.success || !result.url) {
      throw new Error(result.error || 'Failed to upload image')
    }

    return { url: result.url, success: true }
  } catch (error) {
    console.error('Error uploading image:', error)
    return { url: null, error: 'Failed to upload image', success: false }
  }
}

