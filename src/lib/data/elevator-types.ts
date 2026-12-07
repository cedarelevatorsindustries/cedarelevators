import { getSupabaseClient } from "@/lib/supabase/client"

export interface ElevatorType {
  id: string
  title: string
  slug: string
  subtitle?: string
  description?: string
  thumbnail_image?: string
  banner_image?: string
  status: 'active' | 'draft' | 'archived'
  created_at: string
  updated_at: string
}

const PUBLIC_ELEVATOR_TYPE_COLUMNS =
  "id, title, slug, subtitle, description, thumbnail_image, banner_image, status, created_at, updated_at"

export async function listElevatorTypes(): Promise<ElevatorType[]> {
  try {
    const supabase = getSupabaseClient()

    const { data, error } = await supabase
      .from('elevator_types')
      .select(PUBLIC_ELEVATOR_TYPE_COLUMNS)
      .eq('status', 'active')
      .order('title', { ascending: true })

    if (error) {
      console.error("Error fetching elevator types:", error)
      return []
    }

    return (data as ElevatorType[]) || []
  } catch (error) {
    console.error("Error fetching elevator types from Supabase:", error)
    return []
  }
}

export async function getElevatorTypeBySlug(slug: string): Promise<ElevatorType | null> {
  try {
    const supabase = getSupabaseClient()

    const { data, error } = await supabase
      .from('elevator_types')
      .select(PUBLIC_ELEVATOR_TYPE_COLUMNS)
      .eq('slug', slug)
      .eq('status', 'active')
      .maybeSingle()

    if (error || !data) {
      return null
    }

    return data as ElevatorType
  } catch (error) {
    console.error("Error fetching elevator type by slug:", error)
    return null
  }
}
