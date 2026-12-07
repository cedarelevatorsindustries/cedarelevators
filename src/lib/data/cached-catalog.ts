import { cache } from "react"
import { unstable_cache } from "next/cache"
import { createServerSupabaseClient } from "@/lib/supabase/server"
import type { ProductCategory } from "@/lib/types/domain"
import type { Application } from "@/lib/data/applications"
import type { ElevatorType } from "@/lib/data/elevator-types"

const PUBLIC_CATEGORY_COLUMNS =
  "id, title, handle, slug, description, thumbnail, banner_url, categories_card_position, seo_meta_title, seo_meta_description, status, is_active, created_at, updated_at"

const PUBLIC_APPLICATION_COLUMNS =
  "id, title, subtitle, handle, thumbnail, banner_url, product_card_position, status, created_at, updated_at"

const PUBLIC_ELEVATOR_TYPE_COLUMNS =
  "id, title, slug, subtitle, description, thumbnail_image, banner_image, status, created_at, updated_at"

const _getCachedCategories = unstable_cache(
  async (): Promise<ProductCategory[]> => {
    const supabase = createServerSupabaseClient()
    if (!supabase) return []
    const { data, error } = await supabase.from("categories").select(PUBLIC_CATEGORY_COLUMNS)
    if (error || !data) return []
    return data.map((cat: any) => ({
      ...cat,
      handle: cat.handle || cat.slug,
      name: cat.title,
    })) as ProductCategory[]
  },
  ["public-categories-list"],
  { revalidate: 3600, tags: ["categories"] }
)

export const getCachedCategories = cache(async (): Promise<ProductCategory[]> => _getCachedCategories())

const _getCachedCategory = unstable_cache(
  async (idOrHandle: string): Promise<ProductCategory | null> => {
    const supabase = createServerSupabaseClient()
    if (!supabase) return null
    const isId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrHandle)
    let query = supabase.from("categories").select(PUBLIC_CATEGORY_COLUMNS)
    query = isId ? query.eq("id", idOrHandle) : query.or(`handle.eq.${idOrHandle},slug.eq.${idOrHandle}`)
    const { data, error } = await query.maybeSingle()
    if (error || !data) return null
    return {
      ...data,
      handle: data.handle || data.slug,
      name: data.title,
    } as ProductCategory
  },
  ["public-category-by-handle"],
  { revalidate: 3600, tags: ["categories"] }
)

export const getCachedCategory = cache(async (idOrHandle: string) => _getCachedCategory(idOrHandle))

const _getCachedApplications = unstable_cache(
  async (): Promise<Application[]> => {
    const supabase = createServerSupabaseClient()
    if (!supabase) return []
    const { data, error } = await supabase
      .from("applications")
      .select(PUBLIC_APPLICATION_COLUMNS)
      .eq("status", "active")
    if (error || !data) return []

    const applications = data.map((app: any) => ({
      id: app.id,
      name: app.title,
      slug: app.handle,
      description: app.subtitle,
      image_url: app.banner_url,
      thumbnail_image: app.thumbnail,
      banner_image: app.banner_url,
      image_alt: app.title,
      icon: app.title?.toLowerCase(),
      card_position: app.product_card_position || 0,
      sort_order: 0,
      is_active: app.status === "active",
      status: app.status,
      created_at: app.created_at,
      updated_at: app.updated_at,
    }))

    const positioned = applications.filter((a: any) => Number(a.card_position || 0) > 0)
    const unpositioned = applications.filter((a: any) => !a.card_position || Number(a.card_position) === 0)
    unpositioned.sort((a: any, b: any) => (a.name || "").localeCompare(b.name || ""))

    const result: Application[] = []
    const maxPos = positioned.length > 0 ? Math.max(...positioned.map((a: any) => Number(a.card_position))) : 0
    let idx = 0
    for (let i = 1; i <= maxPos; i++) {
      const match = positioned.find((a: any) => Number(a.card_position) === i)
      if (match) result.push(match)
      else if (idx < unpositioned.length) result.push(unpositioned[idx++])
    }
    if (idx < unpositioned.length) result.push(...unpositioned.slice(idx))
    return result
  },
  ["public-applications-list"],
  { revalidate: 3600, tags: ["applications"] }
)

export const getCachedApplications = cache(async (): Promise<Application[]> => _getCachedApplications())

const _getCachedApplicationBySlug = unstable_cache(
  async (slug: string): Promise<Application | null> => {
    const supabase = createServerSupabaseClient()
    if (!supabase) return null
    const { data, error } = await supabase
      .from("applications")
      .select(PUBLIC_APPLICATION_COLUMNS)
      .eq("handle", slug)
      .eq("status", "active")
      .maybeSingle()
    if (error || !data) return null
    return {
      id: data.id,
      name: data.title,
      slug: data.handle,
      description: data.subtitle,
      image_url: data.banner_url,
      thumbnail_image: data.thumbnail,
      banner_image: data.banner_url,
      image_alt: data.title,
      icon: data.title?.toLowerCase(),
      sort_order: 0,
      is_active: data.status === "active",
      status: data.status,
      created_at: data.created_at,
      updated_at: data.updated_at,
    }
  },
  ["public-application-by-slug"],
  { revalidate: 3600, tags: ["applications"] }
)

export const getCachedApplicationBySlug = cache(async (slug: string) => _getCachedApplicationBySlug(slug))

const _getCachedElevatorTypes = unstable_cache(
  async (): Promise<ElevatorType[]> => {
    const supabase = createServerSupabaseClient()
    if (!supabase) return []
    const { data, error } = await supabase
      .from("elevator_types")
      .select(PUBLIC_ELEVATOR_TYPE_COLUMNS)
      .eq("status", "active")
      .order("title", { ascending: true })
    if (error || !data) return []
    return data as ElevatorType[]
  },
  ["public-elevator-types-list"],
  { revalidate: 3600, tags: ["elevator-types"] }
)

export const getCachedElevatorTypes = cache(async (): Promise<ElevatorType[]> => _getCachedElevatorTypes())

const _getCachedElevatorTypeBySlug = unstable_cache(
  async (slug: string): Promise<ElevatorType | null> => {
    const supabase = createServerSupabaseClient()
    if (!supabase) return null
    const { data, error } = await supabase
      .from("elevator_types")
      .select(PUBLIC_ELEVATOR_TYPE_COLUMNS)
      .eq("slug", slug)
      .eq("status", "active")
      .maybeSingle()
    if (error || !data) return null
    return data as ElevatorType
  },
  ["public-elevator-type-by-slug"],
  { revalidate: 3600, tags: ["elevator-types"] }
)

export const getCachedElevatorTypeBySlug = cache(async (slug: string) => _getCachedElevatorTypeBySlug(slug))
