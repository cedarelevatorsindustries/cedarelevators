import {
    extractCloudinaryPublicId,
    safeDeleteCloudinaryAsset,
    uploadMediaToCloudinary,
    type MediaAssetCategory,
} from '@/lib/media'

function mapFolderToCategory(folder: string): MediaAssetCategory {
    const f = (folder || '').toLowerCase()
    if (f.includes('categories')) return 'category'
    if (f.includes('subcategories')) return 'subcategory'
    if (f.includes('applications')) return 'application'
    if (f.includes('elevator-types')) return 'elevator-type'
    if (f.includes('collections')) return 'collection'
    if (f.includes('entity-banners')) return 'banner-entity'
    if (f.includes('banners')) return 'banner-homepage'
    if (f.includes('variants')) return 'product-variant'
    if (f.includes('products')) return 'product-main'
    return 'website-cms'
}

/**
 * Legacy wrapper delegating to the centralized media service.
 * Kept for compatibility with entity server actions.
 */
export async function uploadToCloudinary(
    file: File | string,
    folder: string = 'cedar/website',
    publicId?: string
): Promise<{ success: boolean; secure_url?: string; public_id?: string; url?: string; error?: string }> {
    if (typeof file === 'string') {
        return { success: false, error: 'String data-URI uploads are deprecated; pass a File object.' }
    }

    const category = mapFolderToCategory(folder)
    const entitySlug = publicId || file.name.replace(/\.[^/.]+$/, '')
    const res = await uploadMediaToCloudinary(file, category, {
        entitySlug,
        assetName: entitySlug,
        sectionName: 'general',
    })

    return {
        success: res.success,
        secure_url: res.secureUrl,
        public_id: res.publicId,
        url: res.secureUrl,
        error: res.error,
    }
}

export async function deleteFromCloudinary(
    publicId: string
): Promise<{ success: boolean; error?: string }> {
    return safeDeleteCloudinaryAsset(publicId, { resourceType: 'image' })
}

export async function getPublicIdFromUrl(url: string): Promise<string> {
    return extractCloudinaryPublicId(url) || ''
}
