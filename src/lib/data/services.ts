import { createServerSupabaseClient } from '@/lib/supabase/server'

export interface ServiceGalleryRecord {
  url: string
  alt?: string
  caption?: string
}

export interface ServiceFaqRecord {
  question: string
  answer: string
}

export interface CedarService {
  id: string
  name: string
  slug: string
  short_description: string
  full_description: string
  scope_items: string[]
  image_url: string
  gallery_images: ServiceGalleryRecord[]
  faqs: ServiceFaqRecord[]
  display_order: number
  is_active: boolean
  created_at: string
  updated_at: string
}

export function normalizeGalleryImages(raw: unknown): ServiceGalleryRecord[] {
  if (!Array.isArray(raw)) return []
  const result: ServiceGalleryRecord[] = []
  for (const item of raw) {
    if (typeof item === 'string' && item.trim()) {
      result.push({ url: item.trim() })
    } else if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>
      const url = typeof rec.url === 'string' ? rec.url.trim() : ''
      if (!url) continue
      result.push({
        url,
        alt: typeof rec.alt === 'string' && rec.alt.trim() ? rec.alt.trim() : undefined,
        caption: typeof rec.caption === 'string' && rec.caption.trim() ? rec.caption.trim() : undefined,
      })
    }
  }
  return result
}

export function normalizeServiceFaqs(raw: unknown): ServiceFaqRecord[] {
  if (!Array.isArray(raw)) return []
  const result: ServiceFaqRecord[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const rec = item as Record<string, unknown>
    const question = typeof rec.question === 'string' ? rec.question.trim() : ''
    const answer = typeof rec.answer === 'string' ? rec.answer.trim() : ''
    if (!question || !answer) continue
    result.push({ question, answer })
  }
  return result
}

export function normalizeServiceRow(row: Record<string, unknown>): CedarService {
  const scope = Array.isArray(row.scope_items)
    ? row.scope_items.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).map((s) => s.trim())
    : []

  return {
    id: String(row.id ?? ''),
    name: String(row.name ?? ''),
    slug: String(row.slug ?? ''),
    short_description: String(row.short_description ?? ''),
    full_description: String(row.full_description ?? ''),
    scope_items: scope,
    image_url: typeof row.image_url === 'string' ? row.image_url.trim() : '',
    gallery_images: normalizeGalleryImages(row.gallery_images),
    faqs: normalizeServiceFaqs(row.faqs),
    display_order: Number(row.display_order) || 0,
    is_active: Boolean(row.is_active),
    created_at: String(row.created_at ?? ''),
    updated_at: String(row.updated_at ?? ''),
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

    return data.map((row) => normalizeServiceRow(row as Record<string, unknown>))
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
    return normalizeServiceRow(data as Record<string, unknown>)
  } catch {
    return null
  }
}
