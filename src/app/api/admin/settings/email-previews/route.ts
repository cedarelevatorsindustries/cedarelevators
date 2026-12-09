import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth/require-admin'
import { getAllEmailTemplatePreviews } from '@/lib/email/templates'

export async function GET() {
  const auth = await requireAdmin('super_admin')
  if (!auth.authorized) {
    return NextResponse.json(
      { error: auth.error || 'Forbidden' },
      {
        status: auth.status || 403,
        headers: { 'Cache-Control': 'private, no-store' },
      }
    )
  }

  const previews = getAllEmailTemplatePreviews()
  return NextResponse.json(
    { previews },
    { headers: { 'Cache-Control': 'private, no-store' } }
  )
}
