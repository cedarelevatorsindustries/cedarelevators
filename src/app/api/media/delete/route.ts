import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth/require-admin'
import { createAdminClient } from '@/lib/supabase/server'
import { extractCloudinaryPublicId, safeDeleteCloudinaryAsset } from '@/lib/media'

async function isPublicIdStillReferenced(publicId: string): Promise<boolean> {
  const supabase = createAdminClient()
  const pattern = `%${publicId}%`

  const checks = await Promise.all([
    supabase
      .from('products')
      .select('id', { count: 'exact', head: true })
      .or(`thumbnail_url.ilike.${pattern},images::text.ilike.${pattern}`),
    supabase
      .from('product_variants')
      .select('id', { count: 'exact', head: true })
      .ilike('image_url', pattern),
    supabase
      .from('categories')
      .select('id', { count: 'exact', head: true })
      .or(`thumbnail.ilike.${pattern},banner_url.ilike.${pattern}`),
    supabase
      .from('subcategories')
      .select('id', { count: 'exact', head: true })
      .or(`thumbnail.ilike.${pattern},thumbnail_image.ilike.${pattern}`),
    supabase
      .from('applications')
      .select('id', { count: 'exact', head: true })
      .or(`thumbnail.ilike.${pattern},banner_url.ilike.${pattern}`),
    supabase
      .from('elevator_types')
      .select('id', { count: 'exact', head: true })
      .or(`thumbnail_image.ilike.${pattern},banner_image.ilike.${pattern}`),
    supabase
      .from('banners')
      .select('id', { count: 'exact', head: true })
      .or(`image_url.ilike.${pattern},mobile_image_url.ilike.${pattern}`),
    supabase
      .from('services')
      .select('id', { count: 'exact', head: true })
      .or(`image_url.ilike.${pattern},gallery_images::text.ilike.${pattern}`),
  ])

  return checks.some((c) => (c.count || 0) > 0)
}

export async function POST(request: NextRequest) {
  try {
    const adminCheck = await requireAdmin()
    if (!adminCheck.authorized) {
      return NextResponse.json({ error: adminCheck.error }, { status: adminCheck.status })
    }

    const body = await request.json().catch(() => ({}))
    const rawTarget = String(body?.publicId || body?.url || '').trim()
    const resourceType = body?.resourceType === 'video' ? 'video' : 'image'

    const publicId = rawTarget.includes('res.cloudinary.com')
      ? extractCloudinaryPublicId(rawTarget)
      : rawTarget

    if (!publicId) {
      return NextResponse.json({ error: 'Valid publicId or URL is required' }, { status: 400 })
    }

    const result = await safeDeleteCloudinaryAsset(publicId, {
      resourceType,
      isSharedCheck: isPublicIdStillReferenced,
    })

    if (!result.success) {
      return NextResponse.json({ error: result.error || 'Delete failed' }, { status: 500 })
    }

    return NextResponse.json({ success: true, skipped: Boolean(result.skipped) })
  } catch (error: any) {
    console.error('[api/media/delete] error:', error)
    return NextResponse.json(
      { error: error?.message || 'Failed to delete asset' },
      { status: 500 }
    )
  }
}
