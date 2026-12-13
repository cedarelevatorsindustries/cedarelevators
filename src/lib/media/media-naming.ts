import crypto from 'node:crypto'
import type { MediaAssetCategory, MediaNamingParams } from './media-types'

export function toKebabSlug(input: string | undefined | null, fallback = 'asset'): string {
  const slug = String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
  return slug || fallback
}

export function generateShortId(): string {
  return crypto.randomBytes(4).toString('hex')
}

export function sanitizeSafeFilename(originalFilename: string | undefined): string {
  const raw = (originalFilename || 'document').trim()
  const lastDot = raw.lastIndexOf('.')
  const base = lastDot > 0 ? raw.slice(0, lastDot) : raw
  const ext = lastDot > 0 ? raw.slice(lastDot + 1).toLowerCase().replace(/[^a-z0-9]/g, '') : ''
  const safeBase = toKebabSlug(base, 'file')
  return ext ? `${safeBase}.${ext}` : safeBase
}

export function buildCloudinaryFolderAndPublicId(
  category: MediaAssetCategory,
  params: MediaNamingParams = {}
): { folder: string; publicId: string; displayName: string } {
  const shortId = generateShortId()
  const slug = toKebabSlug(params.entitySlug, 'item')
  const assetName = toKebabSlug(params.assetName, 'media')

  let folder: string
  let fileBase: string

  switch (category) {
    case 'product-main':
      folder = `cedar/products/${slug}/main`
      fileBase = `${slug}-main-${shortId}`
      break
    case 'product-gallery': {
      const idx = params.index !== undefined ? String(params.index + 1).padStart(2, '0') : '01'
      folder = `cedar/products/${slug}/gallery`
      fileBase = `${slug}-gallery-${idx}-${shortId}`
      break
    }
    case 'product-variant': {
      const vSlug = toKebabSlug(params.variantSlug, 'variant')
      folder = `cedar/products/${slug}/variants/${vSlug}`
      fileBase = `${vSlug}-${shortId}`
      break
    }
    case 'category':
      folder = `cedar/categories/${slug}`
      fileBase = `${slug}-cover-${shortId}`
      break
    case 'subcategory':
      folder = `cedar/subcategories/${slug}`
      fileBase = `${slug}-cover-${shortId}`
      break
    case 'application':
      folder = `cedar/applications/${slug}`
      fileBase = `${slug}-cover-${shortId}`
      break
    case 'elevator-type':
      folder = `cedar/elevator-types/${slug}`
      fileBase = `${slug}-cover-${shortId}`
      break
    case 'collection':
      folder = `cedar/collections/${slug}`
      fileBase = `${slug}-cover-${shortId}`
      break
    case 'service-main':
      folder = `cedar/services/${slug}/main`
      fileBase = `${slug}-main-${shortId}`
      break
    case 'service-gallery': {
      const idx = params.index !== undefined ? String(params.index + 1).padStart(2, '0') : '01'
      folder = `cedar/services/${slug}/gallery`
      fileBase = `${slug}-gallery-${idx}-${shortId}`
      break
    }
    case 'banner-homepage':
      folder = 'cedar/banners/homepage'
      fileBase = `${toKebabSlug(params.entitySlug || params.assetName, 'banner')}-${shortId}`
      break
    case 'banner-promotional':
      folder = 'cedar/banners/promotional'
      fileBase = `${toKebabSlug(params.entitySlug || params.assetName, 'promo')}-${shortId}`
      break
    case 'banner-entity':
      folder = `cedar/banners/entity/${slug}`
      fileBase = `${slug}-banner-${shortId}`
      break
    case 'website-cms': {
      const section = toKebabSlug(params.sectionName, 'general')
      folder = `cedar/website/${section}`
      fileBase = `${assetName}-${shortId}`
      break
    }
    case 'video-product':
      folder = 'cedar/videos/products'
      fileBase = `${toKebabSlug(params.entitySlug || params.assetName, 'product-video')}-${shortId}`
      break
    case 'video-promotional':
      folder = 'cedar/videos/promotional'
      fileBase = `${toKebabSlug(params.entitySlug || params.assetName, 'promo-video')}-${shortId}`
      break
    default:
      throw new Error(`Category ${category} is not a Cloudinary category`)
  }

  return {
    folder,
    publicId: `${folder}/${fileBase}`,
    displayName: fileBase,
  }
}

export function buildPrivateQuoteAttachmentPath(
  quoteIdOrSession: string,
  originalFilename?: string
): string {
  const safeScope = toKebabSlug(quoteIdOrSession, 'pending')
  const uuid = crypto.randomUUID()
  const safeFile = sanitizeSafeFilename(originalFilename)
  return `attachments/${safeScope}/${uuid}-${safeFile}`
}
