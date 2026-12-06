import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth/require-admin'
import {
  isSupportedMediaCategory,
  MEDIA_CATEGORY_CONFIG,
  uploadMediaToCloudinary,
} from '@/lib/media'

export async function POST(request: NextRequest) {
  try {
    const adminCheck = await requireAdmin()
    if (!adminCheck.authorized) {
      return NextResponse.json({ error: adminCheck.error }, { status: adminCheck.status })
    }

    const formData = await request.formData()
    const file = formData.get('file') as File | null
    const category = String(formData.get('category') || '').trim()

    if (!file) {
      return NextResponse.json({ error: 'No file provided.' }, { status: 400 })
    }

    if (!isSupportedMediaCategory(category)) {
      return NextResponse.json(
        { error: `Unsupported media category: ${category || 'missing'}` },
        { status: 400 }
      )
    }

    const rule = MEDIA_CATEGORY_CONFIG[category]
    if (rule.provider !== 'cloudinary') {
      return NextResponse.json(
        { error: `Category ${category} must use private storage.` },
        { status: 400 }
      )
    }

    const result = await uploadMediaToCloudinary(file, category, {
      entitySlug: (formData.get('entitySlug') as string) || undefined,
      variantSlug: (formData.get('variantSlug') as string) || undefined,
      sectionName: (formData.get('sectionName') as string) || undefined,
      assetName: (formData.get('assetName') as string) || file.name.replace(/\.[^.]+$/, ''),
      index: formData.get('index') !== null ? Number(formData.get('index')) : undefined,
    })

    if (!result.success) {
      return NextResponse.json({ error: result.error || 'Upload failed' }, { status: 400 })
    }

    return NextResponse.json({
      success: true,
      url: result.secureUrl,
      secureUrl: result.secureUrl,
      publicId: result.publicId,
      resourceType: result.resourceType,
      format: result.format,
      width: result.width,
      height: result.height,
      bytes: result.bytes,
    })
  } catch (error: any) {
    console.error('[api/media/upload] error:', error)
    return NextResponse.json(
      { error: error?.message || 'Internal server error' },
      { status: 500 }
    )
  }
}
