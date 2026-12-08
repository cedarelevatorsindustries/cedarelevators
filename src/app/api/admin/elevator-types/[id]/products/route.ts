import { NextRequest, NextResponse } from 'next/server'
import { requirePermission } from '@/lib/auth/rbac-server'
import { getProductsForElevatorType } from '@/lib/actions/elevator-types'

const ADMIN_NO_STORE = { 'Cache-Control': 'private, no-store' }

/**
 * GET /api/admin/elevator-types/[id]/products - Get all products assigned to this elevator type
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authCheck = await requirePermission('products.view')
    if (!authCheck.authorized) {
      return NextResponse.json(
        { error: authCheck.error },
        { status: authCheck.status, headers: ADMIN_NO_STORE }
      )
    }

    const { id } = await params

    if (!id) {
      return NextResponse.json({ error: 'Elevator type ID is required' }, { status: 400 })
    }

    const result = await getProductsForElevatorType(id)

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      products: result.products || [],
      count: result.products?.length || 0,
    })
  } catch (error: any) {
    console.error('Error fetching products by elevator type:', error)
    return NextResponse.json(
      { error: error.message || 'Failed to fetch products' },
      { status: 500 }
    )
  }
}
