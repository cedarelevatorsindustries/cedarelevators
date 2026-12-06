import { MEDIA_CATEGORY_CONFIG, isSupportedMediaCategory } from './media-config'
import { buildCloudinaryFolderAndPublicId, buildPrivateQuoteAttachmentPath } from './media-naming'
import type { MediaAssetCategory, MediaCategoryRule, MediaNamingParams } from './media-types'

export interface ResolvedMediaDestination {
  rule: MediaCategoryRule
  folder?: string
  publicId?: string
  displayName?: string
  bucket?: string
  storagePath?: string
}

export function resolveMediaDestination(
  category: string,
  params: MediaNamingParams = {}
): ResolvedMediaDestination {
  if (!isSupportedMediaCategory(category)) {
    throw new Error(`Unsupported media category: ${category}`)
  }

  const rule = MEDIA_CATEGORY_CONFIG[category as MediaAssetCategory]

  if (rule.provider === 'cloudinary') {
    const { folder, publicId, displayName } = buildCloudinaryFolderAndPublicId(category, params)
    return { rule, folder, publicId, displayName }
  }

  const scope = params.quoteId || 'pending'
  const storagePath =
    category === 'quote-pdf'
      ? `quotations/${scope}/quote.pdf`
      : buildPrivateQuoteAttachmentPath(scope, params.originalFilename)

  return {
    rule,
    bucket: rule.baseDestination,
    storagePath,
  }
}
