import { getSupabaseClient } from "@/lib/supabase/client"
import { ProductCategory } from "@/lib/types/domain"

const PUBLIC_CATEGORY_COLUMNS =
  "id, title, handle, slug, description, thumbnail, banner_url, categories_card_position, seo_meta_title, seo_meta_description, status, is_active, created_at, updated_at"

export async function listCategories(params?: {
  parent_id?: string | null
  include_descendants_tree?: boolean
}): Promise<ProductCategory[]> {
  try {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('categories')
      .select(PUBLIC_CATEGORY_COLUMNS)

    if (error) {
      console.error("Error fetching categories:", error)
      return []
    }

    return data.map((cat: any) => ({
      ...cat,
      handle: cat.handle || cat.slug,
      name: cat.title
    })) as ProductCategory[]
  } catch (error) {
    console.error("Error fetching categories from Supabase:", error)
    return []
  }
}

export async function getCategory(idOrHandle: string): Promise<ProductCategory | null> {
  try {
    const supabase = getSupabaseClient()
    const isId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrHandle)

    let query = supabase
      .from('categories')
      .select(PUBLIC_CATEGORY_COLUMNS)

    if (isId) {
      query = query.eq('id', idOrHandle)
    } else {
      query = query.or(`handle.eq.${idOrHandle},slug.eq.${idOrHandle}`)
    }

    const { data, error } = await query.maybeSingle()

    if (error || !data) return null

    return {
      ...data,
      handle: data.handle || data.slug,
      name: data.title
    } as ProductCategory
  } catch (error) {
    console.error("Error fetching category from Supabase:", error)
    return null
  }
}

