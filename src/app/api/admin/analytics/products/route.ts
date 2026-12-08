/**
 * Products Analytics API Route
 * Returns product performance metrics
 */

import { NextRequest, NextResponse } from 'next/server'
import { requirePermission } from '@/lib/auth/rbac-server'
import { calculateProductMetrics } from '@/lib/analytics/calculations'

const ADMIN_NO_STORE = { 'Cache-Control': 'private, no-store' }

export async function GET(_request: NextRequest) {
  try {
    const authCheck = await requirePermission('dashboard.analytics')
    if (!authCheck.authorized) {
      return NextResponse.json(
        { error: authCheck.error },
        { status: authCheck.status, headers: ADMIN_NO_STORE }
      )
    }

    const metrics = await calculateProductMetrics()

    return NextResponse.json({
      success: true,
      data: metrics,
    })
  } catch (error: any) {
    console.error('Product analytics error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch product analytics', details: error.message },
      { status: 500 }
    )
  }
}

