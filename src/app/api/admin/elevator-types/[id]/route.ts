import { NextRequest, NextResponse } from 'next/server'
import { requirePermission } from '@/lib/auth/rbac-server'
import {
  getElevatorTypeById,
  updateElevatorType,
  deleteElevatorType,
} from '@/lib/actions/elevator-types'

const ADMIN_NO_STORE = { 'Cache-Control': 'private, no-store' }

/**
 * GET /api/admin/elevator-types/[id] - Get single elevator type by ID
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

    const result = await getElevatorTypeById(id)

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 404 })
    }

    return NextResponse.json({
      success: true,
      elevatorType: result.elevatorType,
    })
  } catch (error: any) {
    console.error('Error fetching elevator type:', error)
    return NextResponse.json(
      { error: error.message || 'Failed to fetch elevator type' },
      { status: 500 }
    )
  }
}

/**
 * PATCH /api/admin/elevator-types/[id] - Update elevator type
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authCheck = await requirePermission('catalogue.elevator_types')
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

    const updates = await request.json()

    const result = await updateElevatorType(id, updates)

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 })
    }

    return NextResponse.json({
      success: true,
      elevatorType: result.elevatorType,
    })
  } catch (error: any) {
    console.error('Error updating elevator type:', error)
    return NextResponse.json(
      { error: error.message || 'Failed to update elevator type' },
      { status: 500 }
    )
  }
}

/**
 * DELETE /api/admin/elevator-types/[id] - Delete elevator type
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authCheck = await requirePermission('catalogue.elevator_types')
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

    const result = await deleteElevatorType(id)

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 })
    }

    return NextResponse.json({
      success: true,
      message: 'Elevator type deleted successfully',
    })
  } catch (error: any) {
    console.error('Error deleting elevator type:', error)
    return NextResponse.json(
      { error: error.message || 'Failed to delete elevator type' },
      { status: 500 }
    )
  }
}
