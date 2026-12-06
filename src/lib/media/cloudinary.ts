import { v2 as cloudinary } from 'cloudinary'
import { DELIVERY_TRANSFORM_PRESETS } from './media-config'
import { resolveMediaDestination } from './media-router'
import { validateFileMagicBytes, validateMediaFile } from './media-validation'
import type {
  CloudinaryUploadResult,
  MediaAssetCategory,
  MediaDeliveryPreset,
  MediaNamingParams,
  MediaResourceType,
} from './media-types'

function ensureConfigured(): { cloudName: string; apiKey: string; apiSecret: string } {
  const cfg = cloudinary.config()
  const cloudName =
    cfg.cloud_name ||
    process.env.CLOUDINARY_CLOUD_NAME ||
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME ||
    ''
  const apiKey = cfg.api_key || process.env.CLOUDINARY_API_KEY || ''
  const apiSecret = cfg.api_secret || process.env.CLOUDINARY_API_SECRET || ''

  if (process.env.CLOUDINARY_URL && (!cloudName || !apiKey || !apiSecret)) {
    cloudinary.config({ cloudinary_url: process.env.CLOUDINARY_URL, secure: true })
  } else if (cloudName && apiKey && apiSecret) {
    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
      secure: true,
    })
  }

  const finalCfg = cloudinary.config()
  return {
    cloudName: finalCfg.cloud_name || cloudName,
    apiKey: finalCfg.api_key || apiKey,
    apiSecret: finalCfg.api_secret || apiSecret,
  }
}

export function extractCloudinaryPublicId(url: string): string | null {
  if (!url || typeof url !== 'string' || !url.includes('res.cloudinary.com')) {
    return null
  }
  const match = url.match(/\/upload\/(?:[^/]+\/)*?(?:v\d+\/)?([^?#]+)$/)
  if (!match) return null
  return match[1].replace(/\.[^/.]+$/, '')
}

export function getOptimizedCloudinaryUrl(
  urlOrPublicId: string,
  preset: MediaDeliveryPreset = 'card'
): string {
  if (!urlOrPublicId) return ''
  const transform = DELIVERY_TRANSFORM_PRESETS[preset] || DELIVERY_TRANSFORM_PRESETS.card

  if (urlOrPublicId.includes('res.cloudinary.com')) {
    if (urlOrPublicId.includes('/image/upload/')) {
      return urlOrPublicId.replace(/\/image\/upload\/(?:[^/]+\/)?(v\d+\/)?/, `/image/upload/${transform}/$1`)
    }
    if (urlOrPublicId.includes('/video/upload/')) {
      return urlOrPublicId.replace(/\/video\/upload\/(?:[^/]+\/)?(v\d+\/)?/, `/video/upload/f_auto,q_auto/$1`)
    }
    return urlOrPublicId
  }

  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || 'dfjmqeigc'
  return `https://res.cloudinary.com/${cloudName}/image/upload/${transform}/${urlOrPublicId}`
}

export function createSignedCloudinaryUpload(
  category: MediaAssetCategory,
  params: MediaNamingParams = {}
) {
  const { cloudName, apiKey, apiSecret } = ensureConfigured()
  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error('Cloudinary is not configured on the server')
  }

  const dest = resolveMediaDestination(category, params)
  if (dest.rule.provider !== 'cloudinary' || !dest.folder || !dest.publicId) {
    throw new Error(`Category ${category} does not route to Cloudinary`)
  }

  const timestamp = Math.round(Date.now() / 1000)
  const paramsToSign: Record<string, string | number> = {
    asset_folder: dest.folder,
    display_name: dest.displayName || dest.publicId.split('/').pop() || 'asset',
    public_id: dest.publicId,
    timestamp,
  }

  const signature = cloudinary.utils.api_sign_request(paramsToSign, apiSecret)

  return {
    signature,
    timestamp,
    cloudName,
    apiKey,
    folder: dest.folder,
    publicId: dest.publicId,
    displayName: paramsToSign.display_name,
    resourceType: dest.rule.resourceType,
  }
}

export async function verifyUploadedCloudinaryAsset(params: {
  publicId: string
  resourceType?: MediaResourceType
  expectedPrefix?: string
}): Promise<CloudinaryUploadResult> {
  const { cloudName, apiKey, apiSecret } = ensureConfigured()
  if (!cloudName || !apiKey || !apiSecret) {
    return { success: false, provider: 'cloudinary', error: 'Cloudinary not configured' }
  }

  if (params.expectedPrefix && !params.publicId.startsWith(params.expectedPrefix)) {
    return {
      success: false,
      provider: 'cloudinary',
      error: 'Uploaded public_id does not match expected Cedar folder prefix.',
    }
  }

  try {
    const resource = await cloudinary.api.resource(params.publicId, {
      resource_type: params.resourceType || 'image',
    })
    return {
      success: true,
      provider: 'cloudinary',
      publicId: resource.public_id,
      secureUrl: resource.secure_url,
      url: resource.secure_url,
      resourceType: resource.resource_type,
      format: resource.format,
      width: resource.width,
      height: resource.height,
      bytes: resource.bytes,
    }
  } catch (err: any) {
    return {
      success: false,
      provider: 'cloudinary',
      error: err?.error?.message || err?.message || 'Failed to verify uploaded asset',
    }
  }
}

export async function uploadMediaToCloudinary(
  file: File,
  category: MediaAssetCategory,
  params: MediaNamingParams = {}
): Promise<CloudinaryUploadResult> {
  const { cloudName, apiKey, apiSecret } = ensureConfigured()
  if (!cloudName || !apiKey || !apiSecret) {
    return { success: false, provider: 'cloudinary', error: 'Cloudinary not configured' }
  }

  const validation = validateMediaFile(category, {
    name: file.name,
    type: file.type,
    size: file.size,
  })
  if (!validation.valid) {
    return { success: false, provider: 'cloudinary', error: validation.error }
  }

  const dest = resolveMediaDestination(category, params)
  if (dest.rule.provider !== 'cloudinary' || !dest.folder || !dest.publicId) {
    return { success: false, provider: 'cloudinary', error: 'Invalid Cloudinary category' }
  }

  try {
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    if (!validateFileMagicBytes(buffer, file.type)) {
      return {
        success: false,
        provider: 'cloudinary',
        error: 'File content does not match declared MIME type.',
      }
    }

    const dataUri = `data:${file.type};base64,${buffer.toString('base64')}`
    const result = await cloudinary.uploader.upload(dataUri, {
      public_id: dest.publicId,
      asset_folder: dest.folder,
      display_name: dest.displayName,
      resource_type: dest.rule.resourceType,
      overwrite: false,
    })

    return {
      success: true,
      provider: 'cloudinary',
      publicId: result.public_id,
      secureUrl: result.secure_url,
      url: result.secure_url,
      resourceType: result.resource_type as MediaResourceType,
      format: result.format,
      width: result.width,
      height: result.height,
      bytes: result.bytes,
    }
  } catch (error: any) {
    return {
      success: false,
      provider: 'cloudinary',
      error: error?.message || 'Cloudinary upload failed',
    }
  }
}

export async function safeDeleteCloudinaryAsset(
  publicIdOrUrl: string,
  options: {
    resourceType?: MediaResourceType
    isSharedCheck?: (publicId: string) => Promise<boolean>
  } = {}
): Promise<{ success: boolean; skipped?: boolean; error?: string }> {
  const { cloudName, apiKey, apiSecret } = ensureConfigured()
  if (!cloudName || !apiKey || !apiSecret) {
    return { success: false, error: 'Cloudinary not configured' }
  }

  const publicId = publicIdOrUrl.includes('res.cloudinary.com')
    ? extractCloudinaryPublicId(publicIdOrUrl)
    : publicIdOrUrl

  if (!publicId) {
    return { success: false, error: 'Invalid Cloudinary public_id or URL' }
  }

  if (options.isSharedCheck && (await options.isSharedCheck(publicId))) {
    return { success: true, skipped: true }
  }

  try {
    await cloudinary.uploader.destroy(publicId, {
      resource_type: options.resourceType || 'image',
      invalidate: true,
    })
    return { success: true }
  } catch (error: any) {
    return { success: false, error: error?.message || 'Failed to delete asset' }
  }
}
