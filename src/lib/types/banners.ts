/**
 * Banner Management Types for Cedar Elevators
 *
 * Supports exactly two homepage banner placements:
 * 1. 'homepage-hero'         — Hero Banner (top of homepage, conditionally replaces default hero)
 * 2. 'shop-by-elevator-type' — Secondary promotional banner/carousel before Shop by Elevator Type
 */

export type HomepageBannerPlacement = 'homepage-hero' | 'shop-by-elevator-type'

// Keep legacy union members only for untouched legacy catalog consumers
export type BannerPlacement =
  | HomepageBannerPlacement
  | 'hero-carousel'
  | 'all-products-carousel'

export type BannerCtaType = 'button' | 'image' | 'none'

// Legacy compatibility types
export type BannerLinkType = 'application' | 'category' | 'elevator-type' | 'collection'
export type BannerTargetType = BannerLinkType
export type BannerCtaStyle = 'primary' | 'secondary' | 'outline'
export type BannerStatus = 'active' | 'scheduled' | 'expired' | 'disabled'

export interface BannerSlide {
  id: string
  banner_id?: string
  image_url: string
  mobile_image_url?: string | null
  image_alt?: string | null
  link?: string | null
  sort_order: number
  created_at?: string
  updated_at?: string
}

export interface Banner {
  id: string
  internal_name: string
  title?: string | null
  subtitle?: string | null
  image_url: string
  image_alt?: string | null
  mobile_image_url?: string | null
  placement: BannerPlacement
  cta_type: BannerCtaType
  cta_text?: string | null
  cta_link?: string | null
  cta_style?: BannerCtaStyle | null
  is_active: boolean
  position: number
  // Legacy optional fields
  collection_id?: string | null
  link_type?: BannerLinkType | null
  link_id?: string | null
  target_type?: BannerTargetType | null
  target_id?: string | null
  start_date?: string | null
  end_date?: string | null
  background_color?: string | null
  text_color?: string | null
  slides?: BannerSlide[] | null
  created_at: string
  updated_at: string
  created_by?: string | null
}

export interface BannerWithStatus extends Banner {
  status: BannerStatus
}

export type BannerWithSlides = Banner

export interface BannerFormData {
  internal_name: string
  placement: HomepageBannerPlacement
  image_url: string
  image_alt?: string | null
  title?: string | null
  subtitle?: string | null
  cta_type?: BannerCtaType
  cta_text?: string | null
  cta_link?: string | null
  is_active: boolean
  position?: number
  // Legacy optional compatibility fields
  mobile_image_url?: string | null
  collection_id?: string | null
  link_type?: BannerLinkType | null
  link_id?: string | null
  target_type?: BannerTargetType | null
  target_id?: string | null
  cta_style?: BannerCtaStyle
  start_date?: string | null
  end_date?: string | null
  background_color?: string | null
  text_color?: string | null
  slides?: BannerSlide[]
}

export interface BannerFilters {
  placement?: HomepageBannerPlacement | 'all' | BannerPlacement
  status?: 'all' | 'active' | 'disabled' | BannerStatus
  target_type?: BannerTargetType
  search?: string
}

export interface BannerStats {
  total: number
  active: number
  heroCount: number
  secondaryCount: number
  scheduled: number
  expired: number
  disabled: number
}

export interface PlacementConfig {
  id: HomepageBannerPlacement
  label: string
  shortLabel: string
  description: string
  aspectRatio: string
  recommendedSize: string
}

export const HOMEPAGE_BANNER_PLACEMENTS: PlacementConfig[] = [
  {
    id: 'homepage-hero',
    label: 'Hero Banner',
    shortLabel: 'Hero Banner',
    description:
      'Replaces the default homepage hero when active. Supports image-only, clickable image, or direct CTA button.',
    aspectRatio: '21:9',
    recommendedSize: '1920 × 720 px',
  },
  {
    id: 'shop-by-elevator-type',
    label: 'Shop by Elevator Type',
    shortLabel: 'Elevator Type Banner',
    description:
      'Appears immediately before the Shop by Elevator Type section. Displays as a single clickable image or carousel when multiple are active.',
    aspectRatio: '21:6',
    recommendedSize: '1600 × 450 px',
  },
]

export const BANNER_PLACEMENTS = HOMEPAGE_BANNER_PLACEMENTS

export function getPlacementLabel(placement: string): string {
  if (placement === 'homepage-hero') return 'Hero Banner'
  if (placement === 'shop-by-elevator-type') return 'Shop by Elevator Type'
  return placement.replace(/-/g, ' ')
}

export function getCtaTypeLabel(ctaType?: string | null): string {
  if (ctaType === 'button') return 'Direct CTA Button'
  if (ctaType === 'image') return 'Clickable Image'
  return 'Image Only'
}

export function computeBannerStatus(banner: Banner): BannerStatus {
  if (!banner.is_active) return 'disabled'
  return 'active'
}

export function withStatus(banners: Banner[]): BannerWithStatus[] {
  return banners.map((banner) => ({
    ...banner,
    cta_type: (banner.cta_type || 'none') as BannerCtaType,
    status: computeBannerStatus(banner),
  }))
}
