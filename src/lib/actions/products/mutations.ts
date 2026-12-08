"use server"

import { createServerSupabase, createAdminClient } from "@/lib/supabase/server"
import { revalidatePath, revalidateTag } from "next/cache"
import type { Product, ProductFormData } from "@/lib/types/products"
import { cloudinary } from "@/lib/cloudinary/config"
import { logger } from "@/lib/services/logger"
import type { ActionResult } from "@/lib/types/action-result"
import { createAdminNotification } from "@/lib/actions/admin-notifications"
import { requireAdmin, requirePermission } from "@/lib/auth/require-admin"
import { invalidateCache } from "@/lib/cache/redis"
import { CACHE_KEYS } from "@/lib/utils/cache-keys"
import { checkSKUExists, generateSKU, generateVariantSKU } from "@/lib/actions/sku-generator"
import { normalizeManualSku } from "@/lib/utils/sku"

/**
 * Create new product
 */
export async function createProduct(productData: ProductFormData): Promise<ActionResult<Product>> {
    const supabase = createAdminClient()

    try {
        // Ensure slug is unique
        const { data: existingSlug } = await supabase
            .from('products')
            .select('id')
            .eq('slug', productData.slug)
            .single()

        if (existingSlug) {
            return { success: false, error: 'Product with this URL handle already exists' }
        }

        // Separate junction table IDs, variants, and optional manual SKU override
        const {
            elevator_type_ids,
            collection_ids,
            application_ids,
            category_ids,
            subcategory_ids,
            variants,
            ...rawMainProductData
        } = productData
        const { sku: rawManualSku, ...mainProductData } = rawMainProductData as typeof rawMainProductData & {
            sku?: string
        }

        const manualSku = normalizeManualSku(rawManualSku)
        let generatedProductSku: string
        if (manualSku) {
            const exists = await checkSKUExists(manualSku)
            if (exists) {
                return {
                    success: false,
                    error: `SKU "${manualSku}" is already in use. Leave SKU blank to auto-generate or choose a different code.`,
                }
            }
            generatedProductSku = manualSku
        } else {
            generatedProductSku = await generateSKU()
        }

        // Set is_categorized based on whether product has proper classification
        const is_categorized = !!(
            (application_ids && application_ids.length > 0) &&
            (category_ids && category_ids.length > 0)
        )

        // Process images: upload deferred images to Cloudinary
        let processedImages = mainProductData.images || []

        // Check if we have images with base64 data to upload
        if (processedImages.length > 0) {
            const productSlug = mainProductData.slug

            const uploadPromises = processedImages.map(async (img: any) => {
                // If image has base64 data, upload it
                if (img.base64) {
                    try {
                        const result = await cloudinary.uploader.upload(img.base64, {
                            folder: `products/${productSlug}`,
                            public_id: img.id,
                            resource_type: 'auto',
                            transformation: [
                                { quality: 'auto:good' },
                                { fetch_format: 'auto' }
                            ]
                        })

                        return {
                            id: result.public_id,
                            url: result.secure_url,
                            alt: img.alt,
                            is_primary: img.isPrimary ?? img.is_primary ?? false,
                            sort_order: img.sort_order || 0,
                            public_id: result.public_id
                        }
                    } catch (uploadError) {
                        logger.error('Failed to upload image to Cloudinary', uploadError)
                        throw new Error(`Failed to upload image: ${img.alt}`)
                    }
                }

                // If valid image without base64 (already uploaded or external URL)
                return {
                    ...img,
                    is_primary: img.isPrimary ?? img.is_primary ?? false,
                }
            })

            processedImages = await Promise.all(uploadPromises)
        }

        // Fallback image if no images provided after processing
        if (processedImages.length === 0) {
            processedImages = [{
                id: 'default-image',
                url: '/images/image.png',
                alt: 'Default Product Image',
                is_primary: true,
                sort_order: 0
            }]
        }

        // Prepare product data with server-generated SKU (never store data: base64 in thumbnail_url)
        const resolvedThumbnail =
            processedImages.find(img => img.is_primary)?.url ||
            processedImages[0]?.url ||
            (mainProductData.thumbnail_url && !String(mainProductData.thumbnail_url).startsWith('data:')
                ? mainProductData.thumbnail_url
                : undefined)

        const productToInsert = {
            ...mainProductData,
            sku: generatedProductSku,
            is_categorized,
            thumbnail_url: resolvedThumbnail,
            tags: mainProductData.tags || [],
            technical_specs: mainProductData.technical_specs || {},
            images: processedImages,
        }

        // Insert product (fallback cleanly if show_storefront_price column is not yet migrated)
        let { data: product, error: productError } = await supabase
            .from('products')
            .insert([productToInsert])
            .select()
            .single()

        if (productError && /show_storefront_price/i.test(productError.message || '')) {
            const { show_storefront_price: _omit, ...fallbackInsert } = productToInsert as any
            const retry = await supabase
                .from('products')
                .insert([fallbackInsert])
                .select()
                .single()
            product = retry.data
            productError = retry.error
        }

        if (productError) {
            logger.error('Error creating product', productError)
            return { success: false, error: 'Failed to create product' }
        }

        // Insert elevator type relationships
        if (elevator_type_ids && elevator_type_ids.length > 0) {
            const elevatorTypeRecords = elevator_type_ids.map((typeId) => ({
                product_id: product.id,
                elevator_type_id: typeId,
            }))

            const { error: elevatorTypesError } = await supabase
                .from('product_elevator_types')
                .insert(elevatorTypeRecords)

            if (elevatorTypesError) {
                logger.error('Error creating product-elevator type relationships', elevatorTypesError)
                await supabase.from('products').delete().eq('id', product.id)
                return { success: false, error: 'Failed to assign elevator types' }
            }
        }

        // Insert collection relationships
        if (collection_ids && collection_ids.length > 0) {
            const collectionRecords = collection_ids.map((collectionId, index) => ({
                product_id: product.id,
                collection_id: collectionId,
                position: index,
            }))

            const { error: collectionsError } = await supabase
                .from('product_collections')
                .insert(collectionRecords)

            if (collectionsError) {
                logger.error('Error creating product-collection relationships', collectionsError)
            }
        }

        // Insert application relationships
        if (application_ids && application_ids.length > 0) {
            const applicationRecords = application_ids.map((applicationId: string) => ({
                product_id: product.id,
                application_id: applicationId,
            }))

            const { error: applicationsError } = await supabase
                .from('product_applications')
                .insert(applicationRecords)

            if (applicationsError) {
                logger.error('Error creating product-application relationships', applicationsError)
            }
        }

        // Insert category relationships
        if (category_ids && category_ids.length > 0) {
            const categoryRecords = category_ids.map((categoryId: string) => ({
                product_id: product.id,
                category_id: categoryId,
            }))

            const { error: categoriesError } = await supabase
                .from('product_categories')
                .insert(categoryRecords)

            if (categoriesError) {
                logger.error('Error creating product-category relationships', categoriesError)
            }
        }

        // Insert subcategory relationships
        if (subcategory_ids && subcategory_ids.length > 0) {
            const subcategoryRecords = subcategory_ids.map((subcategoryId: string) => ({
                product_id: product.id,
                subcategory_id: subcategoryId,
            }))

            const { error: subcategoriesError } = await supabase
                .from('product_subcategories')
                .insert(subcategoryRecords)

            if (subcategoriesError) {
                logger.error('Error creating product-subcategory relationships', subcategoriesError)
            }
        }

        // Insert product variants with option-derived SKUs (e.g. JC-001-NC, JC-014-24V)
        const variantsToInsert: any[] = [];

        if (productData.variants && Array.isArray(productData.variants) && productData.variants.length > 0) {
            for (let idx = 0; idx < productData.variants.length; idx++) {
                const variant: any = productData.variants[idx]
                const manualVarSku = normalizeManualSku(variant.sku)
                let resolvedVarSku: string
                if (manualVarSku && !(await checkSKUExists(manualVarSku))) {
                    resolvedVarSku = manualVarSku
                } else {
                    const comboLabel =
                        variant.combinations && typeof variant.combinations === 'object'
                            ? Object.values(variant.combinations).filter(Boolean).join('-')
                            : null
                    resolvedVarSku = await generateVariantSKU(
                        generatedProductSku,
                        comboLabel || variant.name,
                        idx + 1
                    )
                }
                variantsToInsert.push({
                    product_id: product.id,
                    name: variant.name || 'Default',
                    variant_title: variant.name || null,
                    sku: resolvedVarSku,
                    price: parseFloat(variant.price) || product.price || 0,
                    compare_at_price: variant.compareAtPrice || variant.mrp ? parseFloat(variant.compareAtPrice || variant.mrp) : null,
                    cost_per_item: variant.cost ? parseFloat(variant.cost) : null,
                    inventory_quantity: parseInt(variant.quantity || variant.stock) || 0,
                    status: variant.status || (variant.active ? 'active' : 'draft'),
                    image_url: variant.image || null,
                    options: variant.combinations ? variant.combinations : null,
                })
            }
        } else {
            // Create a default variant for simple products so inventory is tracked
            logger.info('No variants provided, creating default variant for simple product');
            const defaultVariantSku = await generateVariantSKU(generatedProductSku, 'Default', 1);
            variantsToInsert.push({
                product_id: product.id,
                name: 'Default',
                variant_title: 'Default',
                sku: defaultVariantSku,
                price: product.price || 0,
                compare_at_price: product.compare_at_price || null,
                cost_per_item: product.cost_per_item || null,
                inventory_quantity: product.stock_quantity || 0,
                status: 'active',
                image_url: product.thumbnail_url || null,
            });
        }

        if (variantsToInsert.length > 0) {
            const { data: createdVariants, error: variantsError } = await supabase
                .from('product_variants')
                .insert(variantsToInsert)
                .select()

            if (variantsError) {
                logger.error('Error creating product variants', variantsError)
            } else if (createdVariants && createdVariants.length > 0) {
                // Verify inventory was created by triggers
                logger.info(`Created ${createdVariants.length} variants for product ${product.id}`)

                // Check if inventory records were created (they should be created automatically by triggers)
                const { data: inventoryCheck } = await supabase
                    .from('inventory_items')
                    .select('id, variant_id, quantity, reserved, available_quantity')
                    .in('variant_id', createdVariants.map(v => v.id))

                if (inventoryCheck && inventoryCheck.length > 0) {
                    logger.info(`Inventory initialized for ${inventoryCheck.length} variants`, inventoryCheck)
                } else {
                    logger.warn(`No inventory records found for variants - triggers may not have fired`)
                }
            }
        }

        createAdminNotification({
            type: 'product_created',
            title: 'Product Created',
            message: `Product "${product.name}" was successfully added to catalog.`,
            entity_type: 'product',
            entity_id: product.id,
            link: `/admin/products/${product.id}`,
            dedupe_key: `product_created_${product.id}`,
        }).catch(() => {})

        revalidateTag('products', 'max')
    revalidateTag('collections', 'max')
    revalidatePath('/admin/products')
        return { success: true, data: product as Product }

    } catch (error: any) {
        logger.error('Unexpected error creating product', error)
        return { success: false, error: error.message || 'An unexpected error occurred' }
    }
}

/**
 * Update existing product
 * Uses admin client to bypass RLS policies
 */
export async function updateProduct(productId: string, productData: any): Promise<ActionResult<Product>> {
    const supabase = createAdminClient()

    try {
        const {
            variants,
            elevator_type_ids,
            collection_ids,
            application_ids,
            category_ids,
            subcategory_ids,
            images,
            sku: rawManualUpdateSku,
            ...productToUpdate
        } = productData

        // Validate optional manual SKU override on edit (preserve existing SKU if blank/omitted)
        const manualUpdateSku = normalizeManualSku(rawManualUpdateSku)
        if (manualUpdateSku) {
            const exists = await checkSKUExists(manualUpdateSku, productId)
            if (exists) {
                return {
                    success: false,
                    error: `SKU "${manualUpdateSku}" is already assigned to another product or variant.`,
                }
            }
            productToUpdate.sku = manualUpdateSku
        }

        // Snapshot previous images/thumbnail so removed Cloudinary assets can be destroyed after save
        let previousMediaUrls: Array<{ url?: string | null; public_id?: string | null }> = []
        if (Array.isArray(images)) {
            const { data: existingMedia } = await supabase
                .from('products')
                .select('images, thumbnail_url')
                .eq('id', productId)
                .maybeSingle()

            if (existingMedia) {
                if (Array.isArray(existingMedia.images)) {
                    for (const img of existingMedia.images as any[]) {
                        previousMediaUrls.push({
                            url: img?.url,
                            public_id: img?.public_id,
                        })
                    }
                }
                if (existingMedia.thumbnail_url) {
                    previousMediaUrls.push({ url: existingMedia.thumbnail_url })
                }
            }
        }

        // Handle image uploads
        const processedImages = await Promise.all(
            (images || []).map(async (img: any, index: number) => {
                if (img.base64) {
                    try {
                        const result = await cloudinary.uploader.upload(img.base64, {
                            folder: `products/${productData.slug}`,
                            resource_type: 'auto',
                            transformation: [
                                { quality: 'auto:good' },
                                { fetch_format: 'auto' }
                            ]
                        })

                        return {
                            id: result.public_id,
                            url: result.secure_url,
                            alt: img.alt,
                            is_primary: img.isPrimary ?? img.is_primary ?? false,
                            sort_order: index,
                            public_id: result.public_id
                        }
                    } catch (uploadError) {
                        logger.error('Failed to upload image to Cloudinary', uploadError)
                        throw new Error(`Failed to upload image: ${img.alt}`)
                    }
                } else {
                    return {
                        id: img.id,
                        url: img.url,
                        alt: img.alt,
                        is_primary: img.isPrimary ?? img.is_primary ?? false,
                        sort_order: index,
                        public_id: img.public_id
                    }
                }
            })
        )

        // Resolve Cloudinary thumbnail URL (clear to null when all images are removed)
        const imagesExplicitlyProvided = Array.isArray(images)
        const resolvedUpdateThumbnail = imagesExplicitlyProvided
            ? processedImages.find(img => img.is_primary)?.url ||
              processedImages[0]?.url ||
              null
            : productToUpdate.thumbnail_url && !String(productToUpdate.thumbnail_url).startsWith('data:')
                ? productToUpdate.thumbnail_url
                : undefined

        const updatePayload: Record<string, any> = {
            ...productToUpdate,
            is_categorized: !!(
                (application_ids && application_ids.length > 0) &&
                (category_ids && category_ids.length > 0)
            ),
            thumbnail_url: resolvedUpdateThumbnail,
            tags: productToUpdate.tags || [],
            technical_specs: productToUpdate.technical_specs || {},
            images: processedImages,
            updated_at: new Date().toISOString()
        }

        // Update main product (fallback cleanly if show_storefront_price column is not yet migrated)
        let { data: updatedProducts, error: productError } = await supabase
            .from('products')
            .update(updatePayload)
            .eq('id', productId)
            .select()

        if (productError && /show_storefront_price/i.test(productError.message || '')) {
            const { show_storefront_price: _omit, ...fallbackUpdate } = updatePayload
            const retry = await supabase
                .from('products')
                .update(fallbackUpdate)
                .eq('id', productId)
                .select()
            updatedProducts = retry.data
            productError = retry.error
        }

        if (productError) {
            logger.error('Error updating product', productError)
            throw productError
        }

        if (!updatedProducts || updatedProducts.length === 0) {
            throw new Error('Product not found or update failed')
        }

        const updatedProduct = updatedProducts[0]

        // Destroy any removed product images from Cloudinary (best-effort, non-blocking)
        if (imagesExplicitlyProvided && previousMediaUrls.length > 0) {
            const extractPublicId = (url?: string | null, publicId?: string | null): string | null => {
                if (publicId && typeof publicId === 'string' && publicId.trim()) {
                    return publicId.trim()
                }
                if (!url || typeof url !== 'string' || !url.includes('res.cloudinary.com')) {
                    return null
                }
                const cleanUrl = url.split('?')[0]
                const match = cleanUrl.match(/\/upload\/(?:[^/]+\/)*?(?:v\d+\/)?(.+?)\.[a-zA-Z0-9]+$/)
                return match?.[1] || null
            }

            const keptIds = new Set<string>()
            for (const img of processedImages) {
                const pid = extractPublicId(img?.url, img?.public_id)
                if (pid) keptIds.add(pid)
            }
            if (typeof resolvedUpdateThumbnail === 'string') {
                const thumbPid = extractPublicId(resolvedUpdateThumbnail)
                if (thumbPid) keptIds.add(thumbPid)
            }

            const toDelete = new Set<string>()
            for (const prev of previousMediaUrls) {
                const pid = extractPublicId(prev.url, prev.public_id)
                if (pid && !keptIds.has(pid)) {
                    toDelete.add(pid)
                }
            }

            if (toDelete.size > 0) {
                await Promise.allSettled(
                    Array.from(toDelete).map((pid) =>
                        cloudinary.uploader.destroy(pid, { invalidate: true })
                    )
                )
            }
        }

        // Update elevator types junction table
        if (elevator_type_ids !== undefined) {
            await supabase
                .from('product_elevator_types')
                .delete()
                .eq('product_id', productId)

            if (elevator_type_ids.length > 0) {
                const typeAssociations = elevator_type_ids.map((typeId: string) => ({
                    product_id: productId,
                    elevator_type_id: typeId
                }))

                const { error: typesError } = await supabase
                    .from('product_elevator_types')
                    .insert(typeAssociations)

                if (typesError) {
                    logger.error('Error updating elevator types', typesError)
                }
            }
        }

        // Update collections junction table
        if (collection_ids !== undefined) {
            await supabase
                .from('product_collections')
                .delete()
                .eq('product_id', productId)

            if (collection_ids.length > 0) {
                const collectionAssociations = collection_ids.map((collectionId: string, index: number) => ({
                    product_id: productId,
                    collection_id: collectionId,
                    position: index
                }))

                const { error: collectionsError } = await supabase
                    .from('product_collections')
                    .insert(collectionAssociations)

                if (collectionsError) {
                    logger.error('Error updating collections', collectionsError)
                }
            }
        }

        // Update applications junction table
        if (application_ids !== undefined) {
            await supabase
                .from('product_applications')
                .delete()
                .eq('product_id', productId)

            if (application_ids.length > 0) {
                const applicationAssociations = application_ids.map((applicationId: string) => ({
                    product_id: productId,
                    application_id: applicationId
                }))

                const { error: applicationsError } = await supabase
                    .from('product_applications')
                    .insert(applicationAssociations)

                if (applicationsError) {
                    logger.error('Error updating applications', applicationsError)
                }
            }
        }

        // Update categories junction table
        if (category_ids !== undefined) {
            await supabase
                .from('product_categories')
                .delete()
                .eq('product_id', productId)

            if (category_ids.length > 0) {
                const categoryAssociations = category_ids.map((categoryId: string) => ({
                    product_id: productId,
                    category_id: categoryId
                }))

                const { error: categoriesError } = await supabase
                    .from('product_categories')
                    .insert(categoryAssociations)

                if (categoriesError) {
                    logger.error('Error updating categories', categoriesError)
                }
            }
        }

        // Update subcategories junction table
        if (subcategory_ids !== undefined) {
            await supabase
                .from('product_subcategories')
                .delete()
                .eq('product_id', productId)

            if (subcategory_ids.length > 0) {
                const subcategoryAssociations = subcategory_ids.map((subcategoryId: string) => ({
                    product_id: productId,
                    subcategory_id: subcategoryId
                }))

                const { error: subcategoriesError } = await supabase
                    .from('product_subcategories')
                    .insert(subcategoryAssociations)

                if (subcategoriesError) {
                    logger.error('Error updating subcategories', subcategoriesError)
                }
            }
        }

        createAdminNotification({
            type: 'product_updated',
            title: 'Product Updated',
            message: `Product "${updatedProduct.name}" catalog details were updated.`,
            entity_type: 'product',
            entity_id: updatedProduct.id,
            link: `/admin/products/${updatedProduct.id}`,
            dedupe_key: `product_updated_${updatedProduct.id}_${new Date().toISOString().slice(0, 13)}`,
        }).catch(() => {})

        await invalidateCache(CACHE_KEYS.PRODUCTS.DETAIL(productId))
        revalidateTag('products', 'max')
    revalidateTag('collections', 'max')
    revalidatePath('/admin/products')
        revalidatePath(`/admin/products/${productId}`)
        revalidatePath(`/admin/products/${productId}/edit`)
        revalidatePath('/products')

        return { success: true, data: updatedProduct }
    } catch (error: any) {
        logger.error('Error in updateProduct', error)
        return { success: false, error: error.message || 'Failed to update product' }
    }
}

/**
 * Delete product
 */
export async function deleteProduct(id: string): Promise<ActionResult> {
    try {
        const supabase = await createServerSupabase()

        const { error } = await supabase
            .from('products')
            .delete()
            .eq('id', id)

        if (error) {
            logger.error('Error deleting product', error)
            throw new Error('Failed to delete product')
        }

        revalidateTag('products', 'max')
    revalidateTag('collections', 'max')
    revalidatePath('/admin/products')
        return { success: true }
    } catch (error: any) {
        logger.error('Error in deleteProduct', error)
        return { success: false, error: error.message }
    }
}

/**
 * Bulk delete products
 */
export async function bulkDeleteProducts(productIds: string[]): Promise<ActionResult> {
    const supabase = await createServerSupabase()

    const { error } = await supabase
        .from('products')
        .delete()
        .in('id', productIds)

    if (error) {
        logger.error('Error bulk deleting products', error)
        return { success: false, error: error.message }
    }

    revalidateTag('products', 'max')
    revalidateTag('collections', 'max')
    revalidatePath('/admin/products')
    return { success: true }
}

/**
 * Bulk update product status
 */
export async function bulkUpdateProductStatus(productIds: string[], status: string): Promise<ActionResult> {
    const supabase = await createServerSupabase()

    const { error } = await supabase
        .from('products')
        .update({ status, updated_at: new Date().toISOString() })
        .in('id', productIds)

    if (error) {
        logger.error('Error bulk updating product status', error)
        return { success: false, error: error.message }
    }

    revalidateTag('products', 'max')
    revalidateTag('collections', 'max')
    revalidatePath('/admin/products')
    return { success: true }
}

/**
 * Update product-level storefront price visibility without touching internal reference prices.
 */
export async function updateProductPriceVisibility(
    productId: string,
    showStorefrontPrice: boolean
): Promise<ActionResult<{ show_storefront_price: boolean }>> {
    try {
        await requirePermission('products.edit')
        const supabase = createAdminClient()

        const { error } = await supabase
            .from('products')
            .update({
                show_storefront_price: showStorefrontPrice,
                updated_at: new Date().toISOString(),
            })
            .eq('id', productId)

        if (error) {
            logger.error('Error updating product storefront price visibility', error)
            return { success: false, error: error.message }
        }

        await invalidateCache(CACHE_KEYS.PRODUCTS.DETAIL(productId))
        revalidateTag('products', 'max')
    revalidateTag('collections', 'max')
    revalidatePath('/admin/products')
        revalidatePath(`/admin/products/${productId}`)
        revalidatePath('/products')

        return { success: true, data: { show_storefront_price: showStorefrontPrice } }
    } catch (error: any) {
        logger.error('Error in updateProductPriceVisibility', error)
        return { success: false, error: error?.message || 'Failed to update price visibility' }
    }
}

/**
 * Update a single product's status (active | draft | archived).
 */
export async function updateProductStatus(
    productId: string,
    status: 'active' | 'draft' | 'archived'
): Promise<ActionResult<{ status: string }>> {
    try {
        await requirePermission('products.edit')
        const supabase = createAdminClient()

        const { error } = await supabase
            .from('products')
            .update({
                status,
                updated_at: new Date().toISOString(),
            })
            .eq('id', productId)

        if (error) {
            logger.error('Error updating product status', error)
            return { success: false, error: error.message }
        }

        await invalidateCache(CACHE_KEYS.PRODUCTS.DETAIL(productId))
        revalidateTag('products', 'max')
    revalidateTag('collections', 'max')
    revalidatePath('/admin/products')
        revalidatePath(`/admin/products/${productId}`)
        revalidatePath('/products')

        return { success: true, data: { status } }
    } catch (error: any) {
        logger.error('Error in updateProductStatus', error)
        return { success: false, error: error?.message || 'Failed to update product status' }
    }
}

/**
 * Update a single variant's active/inactive status.
 */
export async function updateVariantStatus(
    productId: string,
    variantId: string,
    status: 'active' | 'inactive'
): Promise<ActionResult<{ status: string }>> {
    try {
        await requirePermission('products.edit')
        const supabase = createAdminClient()

        const { error } = await supabase
            .from('product_variants')
            .update({
                status,
                updated_at: new Date().toISOString(),
            })
            .eq('id', variantId)
            .eq('product_id', productId)

        if (error) {
            logger.error('Error updating variant status', error)
            return { success: false, error: error.message }
        }

        await invalidateCache(CACHE_KEYS.PRODUCTS.DETAIL(productId))
        revalidatePath(`/admin/products/${productId}`)

        return { success: true, data: { status } }
    } catch (error: any) {
        logger.error('Error in updateVariantStatus', error)
        return { success: false, error: error?.message || 'Failed to update variant status' }
    }
}

/**
 * Manually update product inventory tracking, available quantity, and low-stock threshold.
 * Enforces `products.edit` permission and validates non-negative integer inputs server-side.
 */
export async function saveProductInventorySettings(
    productId: string,
    input: {
        track_inventory: boolean
        stock_quantity: number
        low_stock_threshold: number
        allow_backorders?: boolean
    }
): Promise<
    ActionResult<{
        track_inventory: boolean
        stock_quantity: number
        low_stock_threshold: number
        allow_backorders: boolean
    }>
> {
    try {
        await requirePermission('products.edit')

        const trackInventory = Boolean(input.track_inventory)
        const allowBackorders = Boolean(input.allow_backorders)
        const qty = Number(input.stock_quantity)
        const threshold = Number(input.low_stock_threshold)

        if (!Number.isInteger(qty) || qty < 0) {
            return { success: false, error: 'Stock quantity must be a non-negative whole number' }
        }
        if (!Number.isInteger(threshold) || threshold < 0) {
            return { success: false, error: 'Low-stock threshold must be a non-negative whole number' }
        }

        const supabase = createAdminClient()

        const updatePayload: Record<string, any> = {
            track_inventory: trackInventory,
            allow_backorders: allowBackorders,
            updated_at: new Date().toISOString(),
        }

        if (trackInventory) {
            updatePayload.stock_quantity = qty
            updatePayload.low_stock_threshold = threshold
        }

        const { error } = await supabase
            .from('products')
            .update(updatePayload)
            .eq('id', productId)

        if (error) {
            logger.error('Error updating product inventory', error)
            return { success: false, error: error.message }
        }

        await invalidateCache(CACHE_KEYS.PRODUCTS.DETAIL(productId))
        revalidateTag('products', 'max')
    revalidateTag('collections', 'max')
    revalidatePath('/admin/products')
        revalidatePath(`/admin/products/${productId}`)

        return {
            success: true,
            data: {
                track_inventory: trackInventory,
                stock_quantity: qty,
                low_stock_threshold: threshold,
                allow_backorders: allowBackorders,
            },
        }
    } catch (error: any) {
        logger.error('Error in updateProductInventory', error)
        return { success: false, error: error?.message || 'Failed to update inventory' }
    }
}

/**
 * Update product classifications and tags from the PDP Classification Drawer.
 */
export async function updateProductClassifications(
    productId: string,
    input: {
        category_id: string | null
        subcategory_ids: string[]
        application_ids: string[]
        elevator_type_ids: string[]
        collection_ids: string[]
        tags: string[]
    }
): Promise<ActionResult<any>> {
    try {
        await requirePermission('products.edit')
        const supabase = createAdminClient()

        const categoryId = input.category_id?.trim() || null
        const categoryIds = categoryId ? [categoryId] : []
        const subcategoryIds = Array.from(new Set((input.subcategory_ids || []).filter(Boolean)))
        const applicationIds = Array.from(new Set((input.application_ids || []).filter(Boolean)))
        const elevatorTypeIds = Array.from(new Set((input.elevator_type_ids || []).filter(Boolean)))
        const collectionIds = Array.from(new Set((input.collection_ids || []).filter(Boolean)))
        const tags = Array.from(new Set((input.tags || []).map((t) => t.trim()).filter(Boolean)))

        const { error: prodErr } = await supabase
            .from('products')
            .update({
                category_id: categoryId,
                is_categorized: applicationIds.length > 0 && categoryIds.length > 0,
                tags,
                updated_at: new Date().toISOString(),
            })
            .eq('id', productId)

        if (prodErr) {
            logger.error('Error updating product classifications', prodErr)
            return { success: false, error: prodErr.message }
        }

        const syncJunction = async (table: string, col: string, ids: string[]) => {
            await supabase.from(table).delete().eq('product_id', productId)
            if (ids.length > 0) {
                const { error } = await supabase
                    .from(table)
                    .insert(ids.map((id) => ({ product_id: productId, [col]: id })))
                if (error) {
                    logger.error(`Error syncing ${table}`, error)
                    throw new Error(`Failed to update ${table}`)
                }
            }
        }

        await Promise.all([
            syncJunction('product_categories', 'category_id', categoryIds),
            syncJunction('product_subcategories', 'subcategory_id', subcategoryIds),
            syncJunction('product_applications', 'application_id', applicationIds),
            syncJunction('product_elevator_types', 'elevator_type_id', elevatorTypeIds),
            syncJunction('product_collections', 'collection_id', collectionIds),
        ])

        await invalidateCache(CACHE_KEYS.PRODUCTS.DETAIL(productId))
        revalidateTag('products', 'max')
    revalidateTag('collections', 'max')
    revalidatePath('/admin/products')
        revalidatePath(`/admin/products/${productId}`)
        revalidatePath(`/admin/products/${productId}/edit`)

        return {
            success: true,
            data: {
                category_id: categoryId,
                tags,
            },
        }
    } catch (error: any) {
        logger.error('Error in updateProductClassifications', error)
        return { success: false, error: error?.message || 'Failed to update classifications' }
    }
}

/**
 * Atomic product inventory Set / Adjust action for the PDP Quick Update Stock Drawer.
 */
export async function adjustProductInventory(
    productId: string,
    input: {
        track_inventory: boolean
        mode: 'none' | 'set' | 'adjust'
        value?: number
        low_stock_threshold: number
        allow_backorders: boolean
        reason?: string
    }
): Promise<
    ActionResult<{
        track_inventory: boolean
        stock_quantity: number
        low_stock_threshold: number
        allow_backorders: boolean
    }>
> {
    try {
        await requirePermission('products.edit')
        const adminCheck = await requireAdmin()
        const supabase = createAdminClient()

        const trackInventory = Boolean(input.track_inventory)
        const allowBackorders = Boolean(input.allow_backorders)
        const threshold = Number(input.low_stock_threshold)

        if (!Number.isInteger(threshold) || threshold < 0) {
            return { success: false, error: 'Low-stock threshold must be a non-negative whole number' }
        }

        const { data: product, error: fetchErr } = await supabase
            .from('products')
            .select('id, stock_quantity')
            .eq('id', productId)
            .maybeSingle()

        if (fetchErr || !product) {
            return { success: false, error: 'Product not found' }
        }

        const currentQty = Number(product.stock_quantity ?? 0)
        let nextQty = currentQty

        if (trackInventory && input.mode !== 'none') {
            const val = Number(input.value)
            if (!Number.isInteger(val)) {
                return { success: false, error: 'Stock value must be a whole number' }
            }
            nextQty = input.mode === 'set' ? val : currentQty + val
            if (nextQty < 0) {
                return {
                    success: false,
                    error: `Resulting stock (${nextQty}) cannot be negative`,
                }
            }
        }

        let query = supabase
            .from('products')
            .update({
                track_inventory: trackInventory,
                low_stock_threshold: threshold,
                allow_backorders: allowBackorders,
                ...(trackInventory && input.mode !== 'none' ? { stock_quantity: nextQty } : {}),
                updated_at: new Date().toISOString(),
            })
            .eq('id', productId)

        if (trackInventory && input.mode !== 'none') {
            query = query.eq('stock_quantity', currentQty)
        }

        const { data: updatedRows, error: updateErr } = await query.select('id')

        if (updateErr) {
            logger.error('Error in adjustProductInventory', updateErr)
            return { success: false, error: updateErr.message }
        }
        if (!updatedRows || updatedRows.length === 0) {
            return {
                success: false,
                error: 'Stock was modified concurrently by another session. Please reopen and try again.',
            }
        }

        if (trackInventory && input.mode !== 'none' && nextQty !== currentQty) {
            const delta = nextQty - currentQty
            const reasonText = typeof input.reason === 'string' ? input.reason.trim() : ''
            try {
                await supabase.from('inventory_adjustments').insert({
                    product_id: productId,
                    adjustment_type: input.mode === 'set' ? 'set' : delta >= 0 ? 'add' : 'reduce',
                    quantity_before: currentQty,
                    quantity_after: nextQty,
                    quantity_changed: delta,
                    reason: reasonText || (input.mode === 'set' ? 'Manual stock set' : 'Manual stock adjustment'),
                    notes: 'Updated from Product Detail Page',
                    adjusted_by_name:
                        (adminCheck.authorized && adminCheck.adminUser?.email) || 'Admin',
                })
            } catch {
                // Non-fatal if audit table schema differs
            }
        }

        await invalidateCache(CACHE_KEYS.PRODUCTS.DETAIL(productId))
        revalidateTag('products', 'max')
    revalidateTag('collections', 'max')
    revalidatePath('/admin/products')
        revalidatePath(`/admin/products/${productId}`)

        return {
            success: true,
            data: {
                track_inventory: trackInventory,
                stock_quantity: nextQty,
                low_stock_threshold: threshold,
                allow_backorders: allowBackorders,
            },
        }
    } catch (error: any) {
        logger.error('Error in adjustProductInventory', error)
        return { success: false, error: error?.message || 'Failed to update inventory' }
    }
}


