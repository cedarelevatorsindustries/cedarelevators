import { DELIVERY_TRANSFORM_PRESETS } from './media-config'

export type MediaDeliveryPreset = keyof typeof DELIVERY_TRANSFORM_PRESETS

/**
 * Client-safe image URL optimizer.
 * Transforms Cloudinary upload URLs using standard delivery presets without
 * importing the server-only `cloudinary` Node SDK into client bundles.
 */
export function getOptimizedImageUrl(
  url: string | null | undefined,
  preset: MediaDeliveryPreset = 'thumbnail'
): string | null {
  if (!url) return null
  const trimmed = url.trim()
  if (!trimmed || trimmed.startsWith('blob:')) return null

  const transform = DELIVERY_TRANSFORM_PRESETS[preset] ?? DELIVERY_TRANSFORM_PRESETS.thumbnail

  if (trimmed.includes('res.cloudinary.com') && trimmed.includes('/image/upload/')) {
    // Avoid double-applying transforms if already present
    const marker = '/image/upload/'
    const idx = trimmed.indexOf(marker)
    if (idx !== -1) {
      const prefix = trimmed.slice(0, idx + marker.length)
      const rest = trimmed.slice(idx + marker.length)
      if (rest.startsWith('f_auto') || rest.startsWith('w_') || rest.startsWith('c_')) {
        return trimmed
      }
      return `${prefix}${transform}/${rest}`
    }
  }

  return trimmed
}
