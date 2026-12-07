import { getSupabaseClient } from "@/lib/supabase/client"

const PUBLIC_APPLICATION_COLUMNS =
  "id, title, subtitle, handle, thumbnail, banner_url, product_card_position, status, created_at, updated_at"

export interface Application {
  id: string
  name: string
  slug: string
  description?: string
  image_url?: string
  thumbnail_image?: string
  banner_image?: string
  image_alt?: string
  icon?: string
  card_position?: number
  sort_order: number
  is_active: boolean
  status: string
  created_at: string
  updated_at: string
}

export async function listApplications(): Promise<Application[]> {
  try {
    const supabase = getSupabaseClient()

    const { data, error } = await supabase
      .from('applications')
      .select(PUBLIC_APPLICATION_COLUMNS)
      .eq('status', 'active')

    if (error) {
      console.error("Error fetching applications:", error)
      return []
    }

    const applications = (data || []).map((app: any) => ({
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
      is_active: app.status === 'active',
      status: app.status,
      created_at: app.created_at,
      updated_at: app.updated_at
    }))

    const positioned = applications.filter((app: any) => Number(app.card_position || 0) > 0)
    const unpositioned = applications.filter((app: any) => !app.card_position || Number(app.card_position) === 0)
    unpositioned.sort((a: any, b: any) => (a.name || '').localeCompare(b.name || ''))

    const result: Application[] = []
    const maxPosition = positioned.length > 0 ? Math.max(...positioned.map((app: any) => Number(app.card_position))) : 0
    let unpositionedIndex = 0

    for (let i = 1; i <= maxPosition; i++) {
      const itemAtPosition = positioned.find((app: any) => Number(app.card_position) === i)
      if (itemAtPosition) {
        result.push(itemAtPosition)
      } else if (unpositionedIndex < unpositioned.length) {
        result.push(unpositioned[unpositionedIndex])
        unpositionedIndex++
      }
    }

    if (unpositionedIndex < unpositioned.length) {
      result.push(...unpositioned.slice(unpositionedIndex))
    }

    return result
  } catch (error) {
    console.error("Error fetching applications from Supabase:", error)
    return []
  }
}

export async function getApplicationBySlug(slug: string): Promise<Application | null> {
  try {
    const supabase = getSupabaseClient()

    const { data, error } = await supabase
      .from('applications')
      .select(PUBLIC_APPLICATION_COLUMNS)
      .eq('handle', slug)
      .eq('status', 'active')
      .maybeSingle()

    if (error || !data) {
      return null
    }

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
      is_active: data.status === 'active',
      status: data.status,
      created_at: data.created_at,
      updated_at: data.updated_at
    }
  } catch (error) {
    console.error("Error fetching application by slug:", error)
    return null
  }
}

