import { NextRequest, NextResponse } from 'next/server'
import { getAdminManifest, isAdminHost } from '@/lib/pwa/manifest-config'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const rawHost =
    request.headers.get('x-forwarded-host') ||
    request.headers.get('host') ||
    request.nextUrl.hostname ||
    ''

  const isSubdomain = isAdminHost(rawHost)
  const manifest = getAdminManifest(isSubdomain)

  return NextResponse.json(manifest, {
    status: 200,
    headers: {
      'Content-Type': 'application/manifest+json; charset=utf-8',
      'Cache-Control': 'public, max-age=0, must-revalidate',
      Vary: 'Host, X-Forwarded-Host',
    },
  })
}
