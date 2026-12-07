'use server'

import { revalidatePath, revalidateTag, unstable_cache } from 'next/cache'
import { createAdminClient, createServerSupabaseClient } from '@/lib/supabase/server'
import { requirePermission } from '@/lib/auth/rbac-server'
import type {
  Banner,
  BannerWithStatus,
  BannerFormData,
  BannerFilters,
  BannerStats,
  BannerPlacement,
  BannerCtaType,
  HomepageBannerPlacement,
} from '@/lib/types/banners'
import { withStatus, computeBannerStatus } from '@/lib/types/banners'

const VALID_HOMEPAGE_PLACEMENTS: HomepageBannerPlacement[] = [
  'homepage-hero',
  'shop-by-elevator-type',
]

function isHomepagePlacement(value: string): value is HomepageBannerPlacement {
  return VALID_HOMEPAGE_PLACEMENTS.includes(value as HomepageBannerPlacement)
}

function normalizeUrl(raw?: string | null): string | null {
  const trimmed = (raw || '').trim()
  return trimmed.length > 0 ? trimmed : null
}

function validateBannerPayload(data: Partial<BannerFormData>, requireAll: boolean): string | null {
  if (requireAll) {
    if (!data.internal_name?.trim()) {
      return 'Banner name is required.'
    }
    if (!data.image_url?.trim()) {
      return 'Banner image is required.'
    }
  }

  const placement = data.placement
  if (placement && !isHomepagePlacement(placement)) {
    return 'Placement must be either Hero Banner or Shop by Elevator Type.'
  }

  if (placement === 'homepage-hero') {
    const ctaType: BannerCtaType = data.cta_type || 'none'
    if (ctaType === 'button') {
      if (!data.cta_text?.trim()) {
        return 'CTA button label is required when CTA type is Direct CTA Button.'
      }
      if (!data.cta_link?.trim()) {
        return 'Destination URL is required when CTA type is Direct CTA Button.'
      }
    } else if (ctaType === 'image') {
      if (!data.cta_link?.trim()) {
        return 'Destination URL is required when CTA type is Clickable Banner Image.'
      }
    }
  } else if (placement === 'shop-by-elevator-type') {
    if (requireAll && !data.cta_link?.trim()) {
      return 'Destination URL is required for Shop by Elevator Type banners.'
    }
  }

  return null
}

/**
 * Admin listing: fetch homepage banners with optional placement, status, and search filters.
 */
export async function getBanners(filters?: BannerFilters): Promise<{
  success: boolean
  banners: BannerWithStatus[]
  stats: BannerStats
  error?: string
}> {
  const emptyStats: BannerStats = {
    total: 0,
    active: 0,
    heroCount: 0,
    secondaryCount: 0,
    scheduled: 0,
    expired: 0,
    disabled: 0,
  }

  try {
    const supabase = createAdminClient()

    const { data, error } = await supabase
      .from('banners')
      .select('*')
      .in('placement', VALID_HOMEPAGE_PLACEMENTS)
      .order('position', { ascending: true })
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Error fetching banners:', error)
      return { success: false, banners: [], stats: emptyStats, error: error.message }
    }

    const allBanners = withStatus((data || []) as Banner[])

    const stats: BannerStats = {
      total: allBanners.length,
      active: allBanners.filter((b) => b.is_active).length,
      heroCount: allBanners.filter((b) => b.placement === 'homepage-hero').length,
      secondaryCount: allBanners.filter((b) => b.placement === 'shop-by-elevator-type').length,
      scheduled: 0,
      expired: 0,
      disabled: allBanners.filter((b) => !b.is_active).length,
    }

    let filtered = allBanners
    if (filters?.placement && filters.placement !== 'all') {
      filtered = filtered.filter((b) => b.placement === filters.placement)
    }
    if (filters?.status && filters.status !== 'all') {
      if (filters.status === 'active') {
        filtered = filtered.filter((b) => b.is_active)
      } else if (filters.status === 'disabled') {
        filtered = filtered.filter((b) => !b.is_active)
      }
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase()
      filtered = filtered.filter(
        (b) =>
          (b.internal_name || '').toLowerCase().includes(q) ||
          (b.title || '').toLowerCase().includes(q) ||
          (b.cta_link || '').toLowerCase().includes(q)
      )
    }

    return { success: true, banners: filtered, stats }
  } catch (error: any) {
    console.error('Error in getBanners:', error)
    return { success: false, banners: [], stats: emptyStats, error: error.message }
  }
}

/**
 * Get a single banner by ID
 */
export async function getBannerById(id: string): Promise<{
  success: boolean
  banner?: BannerWithStatus
  error?: string
}> {
  try {
    const supabase = createAdminClient()

    const { data, error } = await supabase
      .from('banners')
      .select('*')
      .eq('id', id)
      .single()

    if (error) {
      console.error('Error fetching banner:', error)
      return { success: false, error: error.message }
    }

    const banner = data as Banner
    return {
      success: true,
      banner: {
        ...banner,
        cta_type: (banner.cta_type || 'none') as BannerCtaType,
        status: computeBannerStatus(banner),
      },
    }
  } catch (error: any) {
    console.error('Error in getBannerById:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Public cached storefront query for the two homepage banner placements.
 * Returns ONLY active banners with valid image URLs.
 */
const _getCachedHomepageBanners = unstable_cache(
  async (): Promise<{
    heroBanner: Banner | null
    secondaryBanners: Banner[]
  }> => {
    try {
      const supabase = createServerSupabaseClient()
      if (!supabase) {
        return { heroBanner: null, secondaryBanners: [] }
      }

      const { data, error } = await supabase
        .from('banners')
        .select(
          'id, internal_name, title, subtitle, image_url, image_alt, placement, cta_type, cta_text, cta_link, is_active, position, slides, created_at, updated_at'
        )
        .in('placement', VALID_HOMEPAGE_PLACEMENTS)
        .eq('is_active', true)
        .order('position', { ascending: true })
        .order('created_at', { ascending: false })

      if (error || !data) {
        if (error) console.error('Error fetching homepage banners:', error)
        return { heroBanner: null, secondaryBanners: [] }
      }

      const active = (data as Banner[]).filter(
        (b) => b.is_active && typeof b.image_url === 'string' && b.image_url.trim().length > 0
      )

      const heroBanner =
        active.find((b) => b.placement === 'homepage-hero') || null

      const secondaryBanners = active
        .filter((b) => b.placement === 'shop-by-elevator-type')
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))

      return { heroBanner, secondaryBanners }
    } catch (err) {
      console.error('Unexpected error fetching homepage banners:', err)
      return { heroBanner: null, secondaryBanners: [] }
    }
  },
  ['public-homepage-banners-v2'],
  { revalidate: 300, tags: ['banners'] }
)

export async function getHomepageBanners(): Promise<{
  heroBanner: Banner | null
  secondaryBanners: Banner[]
}> {
  return _getCachedHomepageBanners()
}

/**
 * Legacy compatibility helper for untouched catalog carousel consumers.
 */
export async function getBannersByPlacement(
  placement: BannerPlacement,
  _targetId?: string
): Promise<{
  success: boolean
  banners: Banner[]
  error?: string
}> {
  try {
    const { heroBanner, secondaryBanners } = await _getCachedHomepageBanners()
    if (placement === 'homepage-hero') {
      return { success: true, banners: heroBanner ? [heroBanner] : [] }
    }
    if (placement === 'shop-by-elevator-type') {
      return { success: true, banners: secondaryBanners }
    }
    return { success: true, banners: [] }
  } catch (error: any) {
    return { success: false, banners: [], error: error.message }
  }
}

export async function getBannersByCollection(
  _collectionId: string,
  _placement: BannerPlacement = 'homepage-hero'
): Promise<{
  success: boolean
  banners: Banner[]
  error?: string
}> {
  return { success: true, banners: [] }
}

/**
 * Create a new homepage banner
 */
export async function createBanner(data: BannerFormData): Promise<{
  success: boolean
  banner?: Banner
  error?: string
}> {
  const auth = await requirePermission('cms.homepage')
  if (!auth.authorized) {
    return { success: false, error: auth.error }
  }

  const validationError = validateBannerPayload(data, true)
  if (validationError) {
    return { success: false, error: validationError }
  }

  try {
    const supabase = createAdminClient()
    const isHero = data.placement === 'homepage-hero'
    const ctaType: BannerCtaType = isHero ? data.cta_type || 'none' : 'image'

    const insertPayload = {
      internal_name: data.internal_name.trim(),
      placement: data.placement,
      image_url: data.image_url.trim(),
      image_alt: data.image_alt?.trim() || data.title?.trim() || data.internal_name.trim(),
      title: isHero ? data.title?.trim() || null : null,
      subtitle: isHero ? data.subtitle?.trim() || null : null,
      cta_type: ctaType,
      cta_text: isHero && ctaType === 'button' ? data.cta_text?.trim() || null : null,
      cta_link: ctaType === 'none' ? null : normalizeUrl(data.cta_link),
      cta_style: 'primary',
      is_active: data.is_active ?? true,
      position: isHero ? 0 : Math.max(0, Number(data.position) || 0),
      text_color: 'white',
      slides: !isHero && Array.isArray(data.slides) ? data.slides : [],
    }

    const { data: banner, error } = await supabase
      .from('banners')
      .insert(insertPayload)
      .select()
      .single()

    if (error) {
      console.error('Error creating banner:', error)
      return { success: false, error: error.message }
    }

    revalidateTag('banners', 'max')
    revalidatePath('/admin/banners')
    revalidatePath('/')

    return { success: true, banner: banner as Banner }
  } catch (error: any) {
    console.error('Error in createBanner:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Update an existing homepage banner
 */
export async function updateBanner(
  id: string,
  data: Partial<BannerFormData>
): Promise<{
  success: boolean
  banner?: Banner
  error?: string
}> {
  const auth = await requirePermission('cms.homepage')
  if (!auth.authorized) {
    return { success: false, error: auth.error }
  }

  const validationError = validateBannerPayload(data, false)
  if (validationError) {
    return { success: false, error: validationError }
  }

  try {
    const supabase = createAdminClient()

    const isHero = data.placement === 'homepage-hero'
    const isSecondary = data.placement === 'shop-by-elevator-type'

    const updateData: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    }

    if (data.internal_name !== undefined) {
      updateData.internal_name = data.internal_name.trim()
    }
    if (data.placement !== undefined) {
      updateData.placement = data.placement
    }
    if (data.image_url !== undefined) {
      updateData.image_url = data.image_url.trim()
    }
    if (data.image_alt !== undefined) {
      updateData.image_alt = data.image_alt?.trim() || null
    }
    if (data.is_active !== undefined) {
      updateData.is_active = Boolean(data.is_active)
    }

    if (isHero) {
      const ctaType: BannerCtaType = data.cta_type || 'none'
      updateData.title = data.title?.trim() || null
      updateData.subtitle = data.subtitle?.trim() || null
      updateData.cta_type = ctaType
      updateData.cta_text = ctaType === 'button' ? data.cta_text?.trim() || null : null
      updateData.cta_link = ctaType === 'none' ? null : normalizeUrl(data.cta_link)
      updateData.position = 0
      updateData.slides = []
    } else if (isSecondary) {
      updateData.title = null
      updateData.subtitle = null
      updateData.cta_type = 'image'
      updateData.cta_text = null
      updateData.cta_link = normalizeUrl(data.cta_link)
      updateData.position = Math.max(0, Number(data.position) || 0)
      updateData.slides = Array.isArray(data.slides) ? data.slides : []
    } else {
      if (data.title !== undefined) updateData.title = data.title?.trim() || null
      if (data.subtitle !== undefined) updateData.subtitle = data.subtitle?.trim() || null
      if (data.cta_type !== undefined) updateData.cta_type = data.cta_type
      if (data.cta_text !== undefined) updateData.cta_text = data.cta_text?.trim() || null
      if (data.cta_link !== undefined) updateData.cta_link = normalizeUrl(data.cta_link)
      if (data.position !== undefined) updateData.position = Math.max(0, Number(data.position) || 0)
    }

    const { data: banner, error } = await supabase
      .from('banners')
      .update(updateData)
      .eq('id', id)
      .select()
      .single()

    if (error) {
      console.error('Error updating banner:', error)
      return { success: false, error: error.message }
    }

    revalidateTag('banners', 'max')
    revalidatePath('/admin/banners')
    revalidatePath(`/admin/banners/${id}/edit`)
    revalidatePath('/')

    return { success: true, banner: banner as Banner }
  } catch (error: any) {
    console.error('Error in updateBanner:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Delete a banner
 */
export async function deleteBanner(id: string): Promise<{
  success: boolean
  error?: string
}> {
  const auth = await requirePermission('cms.homepage')
  if (!auth.authorized) {
    return { success: false, error: auth.error }
  }

  try {
    const supabase = createAdminClient()

    const { error } = await supabase.from('banners').delete().eq('id', id)

    if (error) {
      console.error('Error deleting banner:', error)
      return { success: false, error: error.message }
    }

    revalidateTag('banners', 'max')
    revalidatePath('/admin/banners')
    revalidatePath('/')

    return { success: true }
  } catch (error: any) {
    console.error('Error in deleteBanner:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Toggle banner active / inactive status
 */
export async function toggleBannerStatus(id: string): Promise<{
  success: boolean
  banner?: Banner
  error?: string
}> {
  const auth = await requirePermission('cms.homepage')
  if (!auth.authorized) {
    return { success: false, error: auth.error }
  }

  try {
    const supabase = createAdminClient()

    const { data: current, error: fetchError } = await supabase
      .from('banners')
      .select('is_active')
      .eq('id', id)
      .single()

    if (fetchError) {
      return { success: false, error: fetchError.message }
    }

    const { data: banner, error } = await supabase
      .from('banners')
      .update({
        is_active: !current.is_active,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single()

    if (error) {
      console.error('Error toggling banner status:', error)
      return { success: false, error: error.message }
    }

    revalidateTag('banners', 'max')
    revalidatePath('/admin/banners')
    revalidatePath('/')

    return { success: true, banner: banner as Banner }
  } catch (error: any) {
    console.error('Error in toggleBannerStatus:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Reorder banners within a placement
 */
export async function reorderBanners(
  placement: BannerPlacement,
  orderedIds: string[]
): Promise<{
  success: boolean
  error?: string
}> {
  const auth = await requirePermission('cms.homepage')
  if (!auth.authorized) {
    return { success: false, error: auth.error }
  }

  try {
    const supabase = createAdminClient()

    const updates = orderedIds.map((id, index) =>
      supabase
        .from('banners')
        .update({ position: index })
        .eq('id', id)
        .eq('placement', placement)
    )

    await Promise.all(updates)

    revalidateTag('banners', 'max')
    revalidatePath('/admin/banners')
    revalidatePath('/')

    return { success: true }
  } catch (error: any) {
    console.error('Error in reorderBanners:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Upload banner image via existing Cloudinary pipeline
 */
export async function uploadBannerImage(file: File): Promise<{
  success: boolean
  url?: string
  error?: string
}> {
  try {
    const { uploadToCloudinary } = await import('@/lib/cloudinary/upload')
    const result = await uploadToCloudinary(file, 'cedar/banners')
    if (!result.success || !result.url) {
      throw new Error(result.error || 'Failed to upload image')
    }
    return { success: true, url: result.url }
  } catch (error: any) {
    console.error('Error in uploadBannerImage:', error)
    return { success: false, error: error.message }
  }
}
