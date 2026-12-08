'use server'

import { createServerSupabaseClient } from '@/lib/supabase/server'
import { buildSkuSearchPatterns } from '@/lib/utils/sku'

const PUBLIC_PRODUCT_SEARCH_COLUMNS =
    'id, name, slug, sku, category, price, compare_at_price, thumbnail_url, short_description, description, status, images, tags, stock_quantity, created_at, updated_at'

export interface StoreSearchFilters {
    query: string
    category_id?: string
    application_id?: string
    elevator_type_id?: string
    min_price?: number
    max_price?: number
    page?: number
    limit?: number
}

export interface StoreSearchResult {
    success: boolean
    products?: any[]
    total?: number
    page?: number
    limit?: number
    totalPages?: number
    error?: string
}

/**
 * Store full-text search with weighted ranking and exact SKU boost
 * 
 * Search strategy:
 * 1. Check for exact SKU match first (highest priority)
 * 2. Perform full-text search with ts_rank ordering
 * 3. Apply filters AFTER search (category, application, elevator type)
 * 4. Apply role-based visibility rules
 */
export async function storeSearch(filters: StoreSearchFilters): Promise<StoreSearchResult> {
    try {
        const supabase = createServerSupabaseClient()
        if (!supabase) {
            return { success: false, error: 'Database unavailable' }
        }

        const page = Math.max(1, filters.page || 1)
        const limit = Math.min(100, Math.max(1, filters.limit || 24))
        const searchQuery = filters.query?.trim()

        if (!searchQuery) {
            return { success: false, error: 'Search query is required' }
        }

        // =====================================================
        // STEP 1: Smart Normalized SKU Match Boost (Highest Priority)
        // Matches JC 001, jc-001, jc001, 001, JC-001-NC, etc.
        // =====================================================
        const skuPatterns = buildSkuSearchPatterns(searchQuery)
        const exactSkuOr = skuPatterns.map((p) => `sku.ilike.${p}`).join(',')

        const { data: exactSkuMatch } = await supabase
            .from('products')
            .select(PUBLIC_PRODUCT_SEARCH_COLUMNS)
            .eq('status', 'active')
            .eq('is_categorized', true)
            .or(exactSkuOr)
            .limit(1)
            .maybeSingle()

        if (exactSkuMatch) {
            return {
                success: true,
                products: [exactSkuMatch],
                total: 1,
                page: 1,
                limit: 1,
                totalPages: 1
            }
        }

        // Also check variant SKU matches (e.g. JC-001-NC)
        const { data: variantSkuMatch } = await supabase
            .from('product_variants')
            .select('product_id')
            .or(exactSkuOr)
            .limit(1)
            .maybeSingle()

        if (variantSkuMatch?.product_id) {
            const { data: parentProduct } = await supabase
                .from('products')
                .select(PUBLIC_PRODUCT_SEARCH_COLUMNS)
                .eq('id', variantSkuMatch.product_id)
                .eq('status', 'active')
                .eq('is_categorized', true)
                .maybeSingle()

            if (parentProduct) {
                return {
                    success: true,
                    products: [parentProduct],
                    total: 1,
                    page: 1,
                    limit: 1,
                    totalPages: 1
                }
            }
        }

        // =====================================================
        // STEP 2: Full-Text Search with Ranking
        // =====================================================
        const offset = (page - 1) * limit
        let categoryFilter: string | null = filters.category_id || null

        // search_products expects category slug/name text if present; resolve UUID category_id to title/slug when needed
        if (categoryFilter && /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(categoryFilter)) {
            const { data: catRow } = await supabase
                .from('categories')
                .select('title')
                .eq('id', categoryFilter)
                .maybeSingle()
            categoryFilter = catRow?.title || null
        }

        const { data: searchResults, error: searchError } = await supabase
            .rpc('search_products', {
                search_query: searchQuery,
                result_limit: limit,
                result_offset: offset,
                category_filter: categoryFilter,
                min_price: filters.min_price ?? null,
                max_price: filters.max_price ?? null
            })

        if (searchError) {
            console.error('Store search error:', searchError)
            return { success: false, error: searchError.message }
        }

        let products = searchResults || []

        // Apply optional relation filters without breaking the working RPC signature
        if (products.length > 0 && filters.application_id) {
            const { data: appLinks } = await supabase
                .from('product_applications')
                .select('product_id')
                .eq('application_id', filters.application_id)
                .in('product_id', products.map((p: any) => p.id))
            const allowedIds = new Set((appLinks || []).map((l: any) => l.product_id))
            products = products.filter((p: any) => allowedIds.has(p.id))
        }

        if (products.length > 0 && filters.elevator_type_id) {
            const { data: typeLinks } = await supabase
                .from('product_elevator_types')
                .select('product_id')
                .eq('elevator_type_id', filters.elevator_type_id)
                .in('product_id', products.map((p: any) => p.id))
            const allowedIds = new Set((typeLinks || []).map((l: any) => l.product_id))
            products = products.filter((p: any) => allowedIds.has(p.id))
        }

        const rawTotal = products.length > 0 && (products[0] as any).total_count !== undefined
            ? Number((products[0] as any).total_count)
            : products.length
        const total = (filters.application_id || filters.elevator_type_id) ? products.length : rawTotal

        return {
            success: true,
            products,
            total,
            page,
            limit,
            totalPages: Math.max(1, Math.ceil(total / limit))
        }
    } catch (error: any) {
        console.error('Store search error:', error)
        return { success: false, error: error.message }
    }
}

/**
 * Search suggestions for autocomplete (fast, prefix-based)
 */
export async function searchSuggestions(query: string) {
    try {
        if (!query || query.length < 2) {
            return { success: true, suggestions: { products: [], categories: [] } }
        }

        const supabase = createServerSupabaseClient()
        if (!supabase) {
            return { success: false, error: 'Database unavailable' }
        }

        const [{ data: products }, { data: categories }] = await Promise.all([
            supabase.rpc('get_search_suggestions', {
                search_query: query,
                result_limit: 5
            }),
            supabase
                .from('categories')
                .select('id, title, slug, handle')
                .ilike('title', `%${query}%`)
                .eq('is_active', true)
                .limit(3)
        ])

        return {
            success: true,
            suggestions: {
                products: products || [],
                categories: (categories || []).map((c: any) => ({
                    id: c.id,
                    name: c.title,
                    slug: c.slug || c.handle
                }))
            }
        }
    } catch (error: any) {
        console.error('Search suggestions error:', error)
        return { success: false, error: error.message }
    }
}

/**
 * Get search filters metadata (categories, applications, elevator types)
 * Used to populate filter dropdowns on search results page
 */
export async function getSearchFilters() {
    try {
        const supabase = createServerSupabaseClient()
        if (!supabase) {
            return { success: false, error: 'Database unavailable' }
        }

        const [categories, applications, elevatorTypes] = await Promise.all([
            supabase
                .from('categories')
                .select('id, title, slug, handle')
                .eq('is_active', true)
                .order('categories_card_position', { ascending: true, nullsFirst: false })
                .order('title'),

            supabase
                .from('applications')
                .select('id, title, handle')
                .eq('is_active', true)
                .order('product_card_position', { ascending: true, nullsFirst: false })
                .order('title'),

            supabase
                .from('elevator_types')
                .select('id, title, slug')
                .eq('status', 'active')
                .order('card_position', { ascending: true, nullsFirst: false })
                .order('title')
        ])

        return {
            success: true,
            filters: {
                categories: (categories.data || []).map((c: any) => ({ id: c.id, name: c.title, slug: c.slug || c.handle })),
                applications: (applications.data || []).map((a: any) => ({ id: a.id, name: a.title, slug: a.handle })),
                elevatorTypes: (elevatorTypes.data || []).map((t: any) => ({ id: t.id, name: t.title, slug: t.slug }))
            }
        }
    } catch (error: any) {
        console.error('Get search filters error:', error)
        return { success: false, error: error.message }
    }
}

