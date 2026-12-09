'use server'

import { createServerSupabaseClient } from '@/lib/supabase/server'
import { buildSkuSearchPatterns } from '@/lib/utils/sku'
import {
    extractVariantAttributes,
    getParentSkuMatchScore,
    type MatchedVariantSummary,
} from '@/lib/utils/variant-search'

export interface SearchResult {
    id: string
    name: string
    slug: string
    sku: string | null
    category: string | null
    price: number | null
    compare_at_price: number | null
    thumbnail_url: string | null
    short_description: string | null
    tags: string[] | null
    rank: number
}

export interface SearchResponse {
    products: SearchResult[]
    total: number
    hasMore: boolean
    query: string
}

export interface SearchSuggestion {
    id: string
    name: string
    slug: string
    sku: string | null
    category: string | null
    price: number | null
    thumbnail_url: string | null
    matchedVariants?: MatchedVariantSummary[]
}

/**
 * Search products using PostgreSQL full-text search
 */
export async function searchProducts(
    query: string,
    options: {
        limit?: number
        offset?: number
        category?: string
        minPrice?: number
        maxPrice?: number
    } = {}
): Promise<SearchResponse> {
    const supabase = createServerSupabaseClient()

    if (!supabase) {
        console.error('Search error: Supabase client not available')
        return {
            products: [],
            total: 0,
            hasMore: false,
            query
        }
    }

    const {
        limit = 24,
        offset = 0,
        category,
        minPrice,
        maxPrice
    } = options

    const { data, error } = await supabase.rpc('search_products', {
        search_query: query || '',
        result_limit: limit,
        result_offset: offset,
        category_filter: category || null,
        min_price: minPrice || null,
        max_price: maxPrice || null
    })

    if (error) {
        console.error('Search error:', error)
        return {
            products: [],
            total: 0,
            hasMore: false,
            query
        }
    }

    const products = (data || []) as SearchResult[]
    const total = products.length > 0 ? (products[0] as any).total_count : 0

    return {
        products,
        total: Number(total),
        hasMore: offset + products.length < Number(total),
        query
    }
}

/**
 * Get search suggestions for autocomplete
 */
export async function getSearchSuggestions(
    query: string,
    limit: number = 8
): Promise<SearchSuggestion[]> {
    const cleanQuery = query.trim()
    if (!cleanQuery || cleanQuery.length < 2) {
        return []
    }

    const supabase = createServerSupabaseClient()

    if (!supabase) {
        console.error('Suggestions error: Supabase client not available')
        return []
    }

    const skuPatterns = buildSkuSearchPatterns(cleanQuery)
    const parentSkuOr = skuPatterns.map((p) => `sku.ilike.%${p}%`).join(',')

    const [parentRpcRes, variantRpcRes, parentSkuRes] = await Promise.all([
        supabase.rpc('get_search_suggestions', {
            search_query: cleanQuery,
            result_limit: Math.max(limit * 2, 12)
        }),
        supabase.rpc('search_variant_matches', {
            search_query: cleanQuery,
            result_limit: Math.max(limit * 4, 24)
        }),
        parentSkuOr
            ? supabase
                .from('products')
                .select('id, name, slug, sku, category, price, thumbnail_url')
                .eq('status', 'active')
                .or(parentSkuOr)
                .limit(limit)
            : Promise.resolve({ data: [], error: null })
    ])

    if (parentRpcRes.error) {
        console.error('Suggestions error:', parentRpcRes.error)
    }

    // Group matched variants by parent product ID
    const variantsByProduct = new Map<string, MatchedVariantSummary[]>()
    const variantProductScore = new Map<string, number>()

    const addVariantMatch = (
        productId: string,
        match: MatchedVariantSummary
    ) => {
        const list = variantsByProduct.get(productId) || []
        if (!list.some((existing) => existing.id === match.id)) {
            list.push(match)
            list.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
            variantsByProduct.set(productId, list)
        }
        const prev = variantProductScore.get(productId) || 0
        if (match.score > prev) variantProductScore.set(productId, match.score)
    }

    if (!variantRpcRes.error && Array.isArray(variantRpcRes.data)) {
        for (const row of variantRpcRes.data as any[]) {
            const matchType =
                row.match_rank >= 400
                    ? 'exact_sku'
                    : row.match_rank >= 300
                        ? 'partial_sku'
                        : row.match_rank >= 200
                            ? 'name'
                            : 'attribute'
            addVariantMatch(row.product_id, {
                id: row.variant_id,
                name: row.variant_name || row.variant_sku || 'Variant',
                sku: row.variant_sku || null,
                attributes: extractVariantAttributes(row.variant_options),
                matchType,
                score: Number(row.match_rank) || 100
            })
        }
    } else if (variantRpcRes.error) {
        // Fallback PostgREST query if search_variant_matches RPC is unavailable
        const variantOr = [
            `name.ilike.%${cleanQuery}%`,
            `variant_title.ilike.%${cleanQuery}%`,
            ...skuPatterns.map((p) => `sku.ilike.%${p}%`)
        ].join(',')
        const { data: fallbackVariants } = await supabase
            .from('product_variants')
            .select('id, product_id, name, variant_title, sku, options, status, products!inner(status)')
            .eq('products.status', 'active')
            .or(variantOr)
            .limit(24)

        for (const v of (fallbackVariants || []) as any[]) {
            if (v.status && v.status !== 'active') continue
            const lowerSku = (v.sku || '').trim().toLowerCase()
            const isExact = lowerSku === cleanQuery.toLowerCase()
            const isPartialSku = !isExact && lowerSku.includes(cleanQuery.toLowerCase())
            addVariantMatch(v.product_id, {
                id: v.id,
                name: (v.variant_title || v.name || v.sku || 'Variant').trim(),
                sku: v.sku || null,
                attributes: extractVariantAttributes(v.options),
                matchType: isExact ? 'exact_sku' : isPartialSku ? 'partial_sku' : 'name',
                score: isExact ? 400 : isPartialSku ? 300 : 200
            })
        }
    }

    const parentRows = new Map<string, SearchSuggestion>()
    for (const row of (parentSkuRes.data || []) as SearchSuggestion[]) {
        parentRows.set(row.id, row)
    }
    for (const row of (parentRpcRes.data || []) as SearchSuggestion[]) {
        if (!parentRows.has(row.id)) {
            parentRows.set(row.id, row)
        }
    }

    // Fetch parent metadata for products matched solely via variants
    const missingParentIds = Array.from(variantsByProduct.keys()).filter((id) => !parentRows.has(id))
    if (missingParentIds.length > 0) {
        const { data: extraParents } = await supabase
            .from('products')
            .select('id, name, slug, sku, category, price, thumbnail_url')
            .in('id', missingParentIds)
            .eq('status', 'active')

        for (const p of (extraParents || []) as SearchSuggestion[]) {
            parentRows.set(p.id, p)
        }
    }

    const combined: Array<{ item: SearchSuggestion; score: number }> = []
    for (const product of parentRows.values()) {
        const matchedVariants = variantsByProduct.get(product.id) || []
        const parentScore = getParentSkuMatchScore(product.sku, cleanQuery)
        const variantScore = variantProductScore.get(product.id) || 0
        const baseTextScore = 150
        const totalScore = Math.max(parentScore, variantScore, baseTextScore)

        combined.push({
            item: matchedVariants.length > 0 ? { ...product, matchedVariants } : product,
            score: totalScore
        })
    }

    combined.sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name))
    return combined.slice(0, limit).map((entry) => entry.item)
}

/**
 * Get popular search terms (static for now, can be dynamic later)
 */
export async function getPopularSearchTerms(): Promise<string[]> {
    return [
        'Control Panel',
        'Door Operator',
        'ARD System',
        'Safety Sensor',
        'Guide Rails',
        'Limit Switch'
    ]
}
