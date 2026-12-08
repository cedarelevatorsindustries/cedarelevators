/**
 * API route for managing filter attributes (Admin)
 * GET /api/admin/filter-attributes - List all attributes
 */

import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { requirePermission } from '@/lib/auth/rbac-server'

export const dynamic = 'force-dynamic'

const ADMIN_NO_STORE = { 'Cache-Control': 'private, no-store' }

export async function GET() {
  try {
    const authCheck = await requirePermission('products.view')
    if (!authCheck.authorized) {
      return NextResponse.json(
        { success: false, error: authCheck.error },
        { status: authCheck.status, headers: ADMIN_NO_STORE }
      )
    }

    const supabase = createAdminClient()

    const { data: attributes, error } = await supabase
      .from('product_attributes')
      .select('*')
      .order('filter_priority', { ascending: true })

    if (error) {
      throw new Error(`Failed to fetch attributes: ${error.message}`)
    }

    return NextResponse.json({
      success: true,
      data: attributes || [],
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Attributes API error:', error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch attributes',
        timestamp: new Date().toISOString()
      },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  try {
    const authCheck = await requirePermission('products.edit')
    if (!authCheck.authorized) {
      return NextResponse.json(
        { success: false, error: authCheck.error },
        { status: authCheck.status, headers: ADMIN_NO_STORE }
      )
    }

    const supabase = createAdminClient()
    const body = await request.json()

    // Validate required fields
    if (!body.attribute_key || !body.display_name || !body.attribute_type) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
      )
    }

    const { data: attribute, error } = await supabase
      .from('product_attributes')
      .insert([
        {
          attribute_key: body.attribute_key,
          attribute_type: body.attribute_type,
          display_name: body.display_name,
          unit: body.unit || null,
          is_filterable: body.is_filterable !== undefined ? body.is_filterable : true,
          filter_priority: body.filter_priority || 0,
          options: body.options || null,
          min_value: body.min_value || null,
          max_value: body.max_value || null
        }
      ])
      .select()
      .single()

    if (error) {
      throw new Error(`Failed to create attribute: ${error.message}`)
    }

    return NextResponse.json({
      success: true,
      data: attribute,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Create attribute error:', error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create attribute',
        timestamp: new Date().toISOString()
      },
      { status: 500 }
    )
  }
}

