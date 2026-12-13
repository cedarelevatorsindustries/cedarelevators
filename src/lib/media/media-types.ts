export type MediaProvider = 'cloudinary' | 'supabase'

export type MediaResourceType = 'image' | 'video' | 'raw'

export type MediaAssetCategory =
  | 'product-main'
  | 'product-gallery'
  | 'product-variant'
  | 'category'
  | 'subcategory'
  | 'application'
  | 'elevator-type'
  | 'collection'
  | 'service-main'
  | 'service-gallery'
  | 'banner-homepage'
  | 'banner-promotional'
  | 'banner-entity'
  | 'website-cms'
  | 'video-product'
  | 'video-promotional'
  | 'quote-attachment'
  | 'quote-pdf'

export type MediaDeliveryPreset =
  | 'thumbnail'
  | 'card'
  | 'gallery'
  | 'detail'
  | 'banner'
  | 'original'

export interface MediaCategoryRule {
  category: MediaAssetCategory
  provider: MediaProvider
  resourceType: MediaResourceType
  /** Cloudinary root folder prefix or Supabase bucket name */
  baseDestination: string
  /** Optional subpath inside Supabase bucket */
  subPath?: string
  allowedMimeTypes: readonly string[]
  allowedExtensions: readonly string[]
  maxSizeBytes: number
  maxFiles?: number
  isPrivate: boolean
  requiresAdmin: boolean
}

export interface MediaNamingParams {
  entitySlug?: string
  variantSlug?: string
  assetName?: string
  sectionName?: string
  index?: number
  quoteId?: string
  originalFilename?: string
}

export interface CloudinaryUploadResult {
  success: boolean
  provider: 'cloudinary'
  publicId?: string
  secureUrl?: string
  url?: string
  resourceType?: MediaResourceType
  format?: string
  width?: number
  height?: number
  bytes?: number
  error?: string
}

export interface SupabasePrivateUploadResult {
  success: boolean
  provider: 'supabase'
  bucket: string
  storagePath?: string
  originalFilename?: string
  mimeType?: string
  fileSize?: number
  error?: string
}
