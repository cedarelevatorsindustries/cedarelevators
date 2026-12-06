import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth/require-admin'
import {
  createSignedCloudinaryUpload,
  isSupportedMediaCategory,
  MEDIA_CATEGORY_CONFIG,
} from '@/lib/media'

export async function POST(request: NextRequest) {
  try {
    const adminCheck = await requireAdmin()
    if (!adminCheck.authorized) {
      return NextResponse.json({ error: adminCheck.error }, { status: adminCheck.status })
    }

    const body = await request.json().catch(() => ({}))
    const category = String(body?.category || '').trim()

    if (!isSupportedMediaCategory(category)) {
      return NextResponse.json(
        { error: `Unsupported media category: ${category || 'missing'}` },
        { status: 400 }
      )
    }

    if (MEDIA_CATEGORY_CONFIG[category].provider !== 'cloudinary') {
      return NextResponse.json(
        { error: `Category ${category} does not support Cloudinary signed upload.` },
        { status: 400 }
      )
    }

    const signed = createSignedCloudinaryUpload(category, {
      entitySlug: typeof body?.entitySlug === 'string' ? body.entitySlug : undefined,
      variantSlug: typeof body?.variantSlug === 'string' ? body.variantSlug : undefined,
      sectionName: typeof body?.sectionName === 'string' ? body.sectionName : undefined,
      assetName: typeof body?.assetName === 'string' ? body.assetName : undefined,
      index: typeof body?.index === 'number' ? body.index : undefined,
    })

    return NextResponse.json(signed)
  } catch (error: any) {
    console.error('[api/media/cloudinary/sign] error:', error)
    return NextResponse.json(
      { error: error?.message || 'Failed to generate upload signature' },
      { status: 500 }
    )
  }
}
