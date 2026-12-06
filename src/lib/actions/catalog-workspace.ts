'use server'

import { createAdminClient } from '@/lib/supabase/server'
import { requireAdmin } from '@/lib/auth/require-admin'

export interface CatalogWorkspaceCounts {
  categories: number
  subcategories: number
  applications: number
  elevatorTypes: number
  collections: number
}

export async function getCatalogWorkspaceCounts(): Promise<{
  counts: CatalogWorkspaceCounts
  success: boolean
  error?: string
}> {
  try {
    const authCheck = await requireAdmin('staff')
    if (!authCheck.authorized) {
      return {
        counts: {
          categories: 0,
          subcategories: 0,
          applications: 0,
          elevatorTypes: 0,
          collections: 0,
        },
        success: false,
        error: authCheck.error,
      }
    }

    const supabase = createAdminClient()

    const [categoriesRes, subcategoriesRes, applicationsRes, elevatorTypesRes, collectionsRes] =
      await Promise.all([
        supabase.from('categories').select('*', { count: 'exact', head: true }),
        supabase.from('subcategories').select('*', { count: 'exact', head: true }),
        supabase.from('applications').select('*', { count: 'exact', head: true }),
        supabase.from('elevator_types').select('*', { count: 'exact', head: true }),
        supabase.from('collections').select('*', { count: 'exact', head: true }),
      ])

    return {
      counts: {
        categories: categoriesRes.count || 0,
        subcategories: subcategoriesRes.count || 0,
        applications: applicationsRes.count || 0,
        elevatorTypes: elevatorTypesRes.count || 0,
        collections: collectionsRes.count || 0,
      },
      success: true,
    }
  } catch (error) {
    console.error('Error fetching catalog workspace counts:', error)
    return {
      counts: {
        categories: 0,
        subcategories: 0,
        applications: 0,
        elevatorTypes: 0,
        collections: 0,
      },
      success: false,
      error: 'Failed to load catalog counts',
    }
  }
}
