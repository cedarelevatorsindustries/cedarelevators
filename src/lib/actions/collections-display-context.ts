'use server'

import { unstable_cache } from 'next/cache'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import { getGlobalShowPricesCached } from '@/lib/data/store-config'
import { redactHiddenProductPrices } from '@/lib/utils/price-visibility'
import { Collection, CollectionWithProducts } from '@/lib/types/collections'

export type DisplayContext = 'homepage' | 'categories' | 'business_hub'

const COLLECTION_COLUMNS =
    'id, title, slug, description, is_active, collection_type, is_business_only, display_order, show_in_guest, status, created_at, updated_at'

const _getCachedCollectionsByDisplayContext = unstable_cache(
    async (
        context: DisplayContext,
        forGuest: boolean,
        categoryId?: string
    ): Promise<{ success: boolean; collections: Collection[]; error?: string }> => {
        try {
            const supabase = createServerSupabaseClient()

            if (!supabase) {
                return { success: false, collections: [], error: 'Failed to create Supabase client' }
            }

            let query = supabase
                .from('collections')
                .select(COLLECTION_COLUMNS)
                .eq('is_active', true)
                .order('display_order', { ascending: true })

            if (forGuest) {
                query = query.eq('show_in_guest', true)
            }

            if (context === 'homepage') {
                query = query.eq('collection_type', 'general')
            } else if (context === 'categories') {
                if (categoryId) {
                    query = query.eq('category_id', categoryId)
                } else {
                    query = query.eq('collection_type', 'category_specific')
                }
            } else if (context === 'business_hub') {
                query = query.eq('collection_type', 'business_specific')
            }

            const { data, error } = await query

            if (error) {
                console.error(`Error fetching collections for ${context}:`, error)
                return { success: false, collections: [], error: error.message }
            }

            return { success: true, collections: (data || []) as Collection[] }
        } catch (error: any) {
            console.error('Error in getCollectionsByDisplayContext:', error)
            return { success: false, collections: [], error: error.message || 'Unknown error' }
        }
    },
    ['collections-by-display-context'],
    {
        revalidate: 3600,
        tags: ['collections'],
    }
)

export async function getCollectionsByDisplayContext(
    context: DisplayContext,
    forGuest: boolean = false,
    categoryId?: string
): Promise<{ success: boolean; collections: Collection[]; error?: string }> {
    return _getCachedCollectionsByDisplayContext(context, forGuest, categoryId)
}

const _getCachedCollectionsWithProductsByDisplayContext = unstable_cache(
    async (
        context: DisplayContext,
        limit?: number,
        forGuest: boolean = false,
        categoryId?: string
    ): Promise<{ success: boolean; collections: CollectionWithProducts[]; error?: string }> => {
        try {
            const supabase = createServerSupabaseClient()

            if (!supabase) {
                return { success: false, collections: [], error: 'Failed to create Supabase client' }
            }

            const { success, collections, error } = await _getCachedCollectionsByDisplayContext(context, forGuest, categoryId)

            if (!success || !collections) {
                return { success: false, collections: [], error }
            }

            const limitedCollections = limit ? collections.slice(0, limit) : collections
            if (limitedCollections.length === 0) {
                return { success: true, collections: [] }
            }

            const collectionIds = limitedCollections.map((c) => c.id)

            // Batch-fetch all product links for all collections in a single query (eliminates N+1 loop)
            const [{ data: allCollectionProducts, error: productsError }, globalShowPrices] = await Promise.all([
                supabase
                    .from('product_collections')
                    .select(`
                        id,
                        product_id,
                        collection_id,
                        position,
                        created_at,
                        product:products (
                            id,
                            name,
                            slug,
                            thumbnail_url,
                            images,
                            price,
                            compare_at_price,
                            stock_quantity,
                            status,
                            product_variants (
                                id,
                                price,
                                compare_at_price,
                                inventory_quantity,
                                status
                            )
                        )
                    `)
                    .in('collection_id', collectionIds)
                    .order('position', { ascending: true }),
                getGlobalShowPricesCached(),
            ])

            if (productsError) {
                console.error('Error fetching batched products for collections:', productsError)
            }

            const groupedByCollection = new Map<string, any[]>()
            for (const cp of allCollectionProducts || []) {
                const list = groupedByCollection.get(cp.collection_id) || []
                if (list.length >= 20) continue

                const rawProduct: any = Array.isArray(cp.product) ? cp.product[0] : cp.product
                const parsedImages = typeof rawProduct?.images === 'string'
                    ? JSON.parse(rawProduct.images)
                    : rawProduct?.images

                const activeVariants = (rawProduct?.product_variants || []).filter(
                    (v: any) => v.status !== 'inactive' && v.status !== 'archived'
                )

                const mappedProduct = rawProduct
                    ? redactHiddenProductPrices(
                        {
                            ...rawProduct,
                            thumbnail:
                                rawProduct.thumbnail_url ||
                                (Array.isArray(parsedImages) && parsedImages.length > 0 ? parsedImages[0].url : null),
                            handle: rawProduct.slug || rawProduct.handle || '',
                            title: rawProduct.name || rawProduct.title || '',
                            images: parsedImages,
                            price: rawProduct.price || null,
                            compare_at_price: rawProduct.compare_at_price || null,
                            product_variants: activeVariants,
                            variants: activeVariants,
                        },
                        globalShowPrices
                    )
                    : null

                list.push({
                    id: cp.id,
                    product_id: cp.product_id,
                    collection_id: cp.collection_id,
                    position: cp.position,
                    created_at: cp.created_at,
                    product: mappedProduct,
                })
                groupedByCollection.set(cp.collection_id, list)
            }

            const collectionsWithProducts = limitedCollections.map((collection) => {
                const products = groupedByCollection.get(collection.id) || []
                return {
                    ...collection,
                    product_count: products.length,
                    products,
                } as unknown as CollectionWithProducts
            })

            return { success: true, collections: collectionsWithProducts }
        } catch (error: any) {
            console.error('Error in getCollectionsWithProductsByDisplayContext:', error)
            return { success: false, collections: [], error: error.message || 'Unknown error' }
        }
    },
    ['collections-with-products-by-display-context'],
    {
        revalidate: 3600,
        tags: ['collections', 'products', 'store-settings'],
    }
)

/**
 * Get collections with products by display context
 */
export async function getCollectionsWithProductsByDisplayContext(
    context: DisplayContext,
    limit?: number,
    forGuest: boolean = false,
    categoryId?: string
): Promise<{ success: boolean; collections: CollectionWithProducts[]; error?: string }> {
    return _getCachedCollectionsWithProductsByDisplayContext(context, limit, forGuest, categoryId)
}

