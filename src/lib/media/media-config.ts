import type { MediaAssetCategory, MediaCategoryRule, MediaDeliveryPreset } from './media-types'

export const PRIVATE_DOCUMENTS_BUCKET = 'quote-documents'

const IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
] as const

const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif'] as const

const VIDEO_MIME_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'] as const
const VIDEO_EXTENSIONS = ['mp4', 'webm', 'mov'] as const

const QUOTE_ATTACHMENT_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
] as const

const QUOTE_ATTACHMENT_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png', 'webp'] as const

const MAX_IMAGE_BYTES = 10 * 1024 * 1024 // 10 MB
const MAX_VIDEO_BYTES = 100 * 1024 * 1024 // 100 MB
const MAX_QUOTE_ATTACHMENT_BYTES = 10 * 1024 * 1024 // 10 MB

export const MEDIA_CATEGORY_CONFIG: Record<MediaAssetCategory, MediaCategoryRule> = {
  'product-main': {
    category: 'product-main',
    provider: 'cloudinary',
    resourceType: 'image',
    baseDestination: 'cedar/products',
    allowedMimeTypes: IMAGE_MIME_TYPES,
    allowedExtensions: IMAGE_EXTENSIONS,
    maxSizeBytes: MAX_IMAGE_BYTES,
    isPrivate: false,
    requiresAdmin: true,
  },
  'product-gallery': {
    category: 'product-gallery',
    provider: 'cloudinary',
    resourceType: 'image',
    baseDestination: 'cedar/products',
    allowedMimeTypes: IMAGE_MIME_TYPES,
    allowedExtensions: IMAGE_EXTENSIONS,
    maxSizeBytes: MAX_IMAGE_BYTES,
    maxFiles: 10,
    isPrivate: false,
    requiresAdmin: true,
  },
  'product-variant': {
    category: 'product-variant',
    provider: 'cloudinary',
    resourceType: 'image',
    baseDestination: 'cedar/products',
    allowedMimeTypes: IMAGE_MIME_TYPES,
    allowedExtensions: IMAGE_EXTENSIONS,
    maxSizeBytes: MAX_IMAGE_BYTES,
    isPrivate: false,
    requiresAdmin: true,
  },
  category: {
    category: 'category',
    provider: 'cloudinary',
    resourceType: 'image',
    baseDestination: 'cedar/categories',
    allowedMimeTypes: IMAGE_MIME_TYPES,
    allowedExtensions: IMAGE_EXTENSIONS,
    maxSizeBytes: MAX_IMAGE_BYTES,
    isPrivate: false,
    requiresAdmin: true,
  },
  subcategory: {
    category: 'subcategory',
    provider: 'cloudinary',
    resourceType: 'image',
    baseDestination: 'cedar/subcategories',
    allowedMimeTypes: IMAGE_MIME_TYPES,
    allowedExtensions: IMAGE_EXTENSIONS,
    maxSizeBytes: MAX_IMAGE_BYTES,
    isPrivate: false,
    requiresAdmin: true,
  },
  application: {
    category: 'application',
    provider: 'cloudinary',
    resourceType: 'image',
    baseDestination: 'cedar/applications',
    allowedMimeTypes: IMAGE_MIME_TYPES,
    allowedExtensions: IMAGE_EXTENSIONS,
    maxSizeBytes: MAX_IMAGE_BYTES,
    isPrivate: false,
    requiresAdmin: true,
  },
  'elevator-type': {
    category: 'elevator-type',
    provider: 'cloudinary',
    resourceType: 'image',
    baseDestination: 'cedar/elevator-types',
    allowedMimeTypes: IMAGE_MIME_TYPES,
    allowedExtensions: IMAGE_EXTENSIONS,
    maxSizeBytes: MAX_IMAGE_BYTES,
    isPrivate: false,
    requiresAdmin: true,
  },
  collection: {
    category: 'collection',
    provider: 'cloudinary',
    resourceType: 'image',
    baseDestination: 'cedar/collections',
    allowedMimeTypes: IMAGE_MIME_TYPES,
    allowedExtensions: IMAGE_EXTENSIONS,
    maxSizeBytes: MAX_IMAGE_BYTES,
    isPrivate: false,
    requiresAdmin: true,
  },
  'banner-homepage': {
    category: 'banner-homepage',
    provider: 'cloudinary',
    resourceType: 'image',
    baseDestination: 'cedar/banners/homepage',
    allowedMimeTypes: IMAGE_MIME_TYPES,
    allowedExtensions: IMAGE_EXTENSIONS,
    maxSizeBytes: MAX_IMAGE_BYTES,
    isPrivate: false,
    requiresAdmin: true,
  },
  'banner-promotional': {
    category: 'banner-promotional',
    provider: 'cloudinary',
    resourceType: 'image',
    baseDestination: 'cedar/banners/promotional',
    allowedMimeTypes: IMAGE_MIME_TYPES,
    allowedExtensions: IMAGE_EXTENSIONS,
    maxSizeBytes: MAX_IMAGE_BYTES,
    isPrivate: false,
    requiresAdmin: true,
  },
  'banner-entity': {
    category: 'banner-entity',
    provider: 'cloudinary',
    resourceType: 'image',
    baseDestination: 'cedar/banners/entity',
    allowedMimeTypes: IMAGE_MIME_TYPES,
    allowedExtensions: IMAGE_EXTENSIONS,
    maxSizeBytes: MAX_IMAGE_BYTES,
    isPrivate: false,
    requiresAdmin: true,
  },
  'website-cms': {
    category: 'website-cms',
    provider: 'cloudinary',
    resourceType: 'image',
    baseDestination: 'cedar/website',
    allowedMimeTypes: IMAGE_MIME_TYPES,
    allowedExtensions: IMAGE_EXTENSIONS,
    maxSizeBytes: 5 * 1024 * 1024,
    isPrivate: false,
    requiresAdmin: true,
  },
  'video-product': {
    category: 'video-product',
    provider: 'cloudinary',
    resourceType: 'video',
    baseDestination: 'cedar/videos/products',
    allowedMimeTypes: VIDEO_MIME_TYPES,
    allowedExtensions: VIDEO_EXTENSIONS,
    maxSizeBytes: MAX_VIDEO_BYTES,
    isPrivate: false,
    requiresAdmin: true,
  },
  'video-promotional': {
    category: 'video-promotional',
    provider: 'cloudinary',
    resourceType: 'video',
    baseDestination: 'cedar/videos/promotional',
    allowedMimeTypes: VIDEO_MIME_TYPES,
    allowedExtensions: VIDEO_EXTENSIONS,
    maxSizeBytes: MAX_VIDEO_BYTES,
    isPrivate: false,
    requiresAdmin: true,
  },
  'quote-attachment': {
    category: 'quote-attachment',
    provider: 'supabase',
    resourceType: 'raw',
    baseDestination: PRIVATE_DOCUMENTS_BUCKET,
    subPath: 'attachments',
    allowedMimeTypes: QUOTE_ATTACHMENT_MIME_TYPES,
    allowedExtensions: QUOTE_ATTACHMENT_EXTENSIONS,
    maxSizeBytes: MAX_QUOTE_ATTACHMENT_BYTES,
    maxFiles: 2,
    isPrivate: true,
    requiresAdmin: false,
  },
  'quote-pdf': {
    category: 'quote-pdf',
    provider: 'supabase',
    resourceType: 'raw',
    baseDestination: PRIVATE_DOCUMENTS_BUCKET,
    allowedMimeTypes: ['application/pdf'],
    allowedExtensions: ['pdf'],
    maxSizeBytes: 25 * 1024 * 1024,
    isPrivate: true,
    requiresAdmin: true,
  },
}

export const DELIVERY_TRANSFORM_PRESETS: Record<MediaDeliveryPreset, string> = {
  thumbnail: 'f_auto,q_auto:good,w_400,c_limit',
  card: 'f_auto,q_auto:good,w_640,c_limit',
  gallery: 'f_auto,q_auto:good,w_1200,c_limit',
  detail: 'f_auto,q_auto:good,w_1600,c_limit',
  banner: 'f_auto,q_auto:good,w_1920,c_limit',
  original: 'f_auto,q_auto:good',
}

export function isSupportedMediaCategory(value: string): value is MediaAssetCategory {
  return value in MEDIA_CATEGORY_CONFIG
}
