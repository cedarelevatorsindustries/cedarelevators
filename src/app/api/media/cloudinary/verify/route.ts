import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth/require-admin'
import { verifyUploadedCloudinaryAsset } from '@/lib/media'

export async function POST(request: NextRequest) {
  try {
    const adminCheck = await requireAdmin()
    if (!adminCheck.authorized) {
      return NextResponse.json({ error: adminCheck.error }, { status: adminCheck.status })
    }

    const body = await request.json().catch(() => ({}))
    const publicId = String(body?.publicId || '').trim()
    const resourceType = body?.resourceType === 'video' ? 'video' : 'image'

    if (!publicId) {
      return NextResponse.json({ error: 'publicId is required' }, { status: 400 })
    }

    const verified = await verifyUploadedCloudinaryAsset({
      publicId,
      resourceType,
      expectedPrefix: 'cedar/',
    })

    if (!verified.success) {
      return NextResponse.json({ error: verified.error || 'Verification failed' }, { status: 400 })
    }

    return NextResponse.json({
      success: true,
      url: verified.secureUrl,
      publicId: verified.publicId,
      resourceType: verified.resourceType,
      format: verified.format,
      width: verified.width,
      height: verified.height,
      bytes: verified.bytes,
    })
  } catch (error: any) {
    console.error('[api/media/cloudinary/verify] error:', error)
    return NextResponse.json(
      { error: error?.message || 'Failed to verify uploaded asset' },
      { status: 500 }
    )
  }
}
