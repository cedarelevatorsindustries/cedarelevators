import { createServerSupabaseClient } from '@/lib/supabase/server'

export interface CedarService {
  id: string
  name: string
  slug: string
  short_description: string
  full_description: string
  scope_items: string[]
  image_url: string
  display_order: number
  is_active: boolean
  created_at: string
  updated_at: string
}

function normalizeServiceRow(row: any): CedarService {
  const scope = Array.isArray(row.scope_items)
    ? row.scope_items.filter((item: unknown): item is string => typeof item === 'string')
    : []

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    short_description: row.short_description,
    full_description: row.full_description,
    scope_items: scope,
    image_url: row.image_url,
    display_order: Number(row.display_order) || 0,
    is_active: Boolean(row.is_active),
    created_at: row.created_at,
    updated_at: row.updated_at,
  }
}

export async function getActiveServices(): Promise<CedarService[]> {
  try {
    const supabase = createServerSupabaseClient()
    if (!supabase) return []

    const { data, error } = await supabase
      .from('services')
      .select('*')
      .eq('is_active', true)
      .order('display_order', { ascending: true })

    if (error || !data) {
      console.error('[Services] Failed to fetch active services:', error?.message)
      return []
    }

    return data.map(normalizeServiceRow)
  } catch (err) {
    console.error('[Services] Unexpected error fetching active services:', err)
    return []
  }
}

export async function getServiceBySlug(slug: string): Promise<CedarService | null> {
  if (!slug || typeof slug !== 'string') return null
  try {
    const supabase = createServerSupabaseClient()
    if (!supabase) return null

    const { data, error } = await supabase
      .from('services')
      .select('*')
      .eq('slug', slug.trim().toLowerCase())
      .eq('is_active', true)
      .maybeSingle()

    if (error || !data) return null
    return normalizeServiceRow(data)
  } catch {
    return null
  }
}
