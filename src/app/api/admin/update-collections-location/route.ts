import { NextResponse } from 'next/server'

/**
 * Legacy one-off dev helper endpoint.
 * Verified to have zero callers in the application and disabled (410 Gone)
 * to eliminate an unauthenticated mutating GET surface.
 */
export async function GET() {
  return NextResponse.json(
    { success: false, error: 'This endpoint has been retired.' },
    { status: 410, headers: { 'Cache-Control': 'private, no-store' } }
  )
}
