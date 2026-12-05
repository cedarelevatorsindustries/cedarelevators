"use server"

import { createAdminClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { cloudinary } from "@/lib/cloudinary/config"
import { requireAdmin, requirePermission } from "@/lib/auth/require-admin"
import { generateSKUForProductId } from "@/lib/actions/sku-generator"
import { invalidateCache } from "@/lib/cache/redis"
import { CACHE_KEYS } from "@/lib/utils/cache-keys"

function extractCloudinaryPublicId(url?: string | null): string | null {
  if (!url || typeof url !== "string" || !url.includes("res.cloudinary.com")) {
    return null
  }
  try {
    const match = url.match(/\/upload\/(?:v\d+\/)?(.+?)(?:\.[^.?]+)?(?:\?.*)?$/)
    return match?.[1] || null
  } catch {
    return null
  }
}

async function cleanupReplacedVariantImage(
  supabase: ReturnType<typeof createAdminClient>,
  productId: string,
  variantId: string,
  oldUrl?: string | null,
  newUrl?: string | null
) {
  if (!oldUrl || oldUrl === newUrl) return
  const publicId = extractCloudinaryPublicId(oldUrl)
  if (!publicId) return

  try {
    const [{ data: product }, { data: siblings }] = await Promise.all([
      supabase
        .from("products")
        .select("thumbnail_url, images")
        .eq("id", productId)
        .maybeSingle(),
      supabase
        .from("product_variants")
        .select("id")
        .eq("image_url", oldUrl)
        .neq("id", variantId)
        .limit(1),
    ])

    if (siblings && siblings.length > 0) return
    if (product?.thumbnail_url === oldUrl) return
    if (Array.isArray(product?.images) && product.images.some((img: any) => img?.url === oldUrl)) {
      return
    }

    await cloudinary.uploader.destroy(publicId)
  } catch (err) {
    console.warn("Non-fatal Cloudinary cleanup warning:", err)
  }
}

async function uploadVariantImage(base64Data: string, sku: string): Promise<string> {
  try {
    const result = await cloudinary.uploader.upload(base64Data, {
      folder: "products/variants",
      public_id: `variant_${sku}_${Date.now()}`,
      resource_type: "auto",
      transformation: [{ quality: "auto:good" }, { fetch_format: "auto" }],
    })
    return result.secure_url
  } catch (error) {
    console.error("Failed to upload variant image:", error)
    throw new Error("Failed to upload variant image")
  }
}

function buildOptionsPayload(variantData: any): Record<string, any> | null {
  const options: Record<string, any> =
    variantData.options && typeof variantData.options === "object"
      ? { ...variantData.options }
      : {}

  if (variantData.option1_name && variantData.option1_value) {
    options[variantData.option1_name] = variantData.option1_value
  }
  if (variantData.option2_name && variantData.option2_value) {
    options[variantData.option2_name] = variantData.option2_value
  }
  if (variantData.option3_name && variantData.option3_value) {
    options[variantData.option3_name] = variantData.option3_value
  }

  if (typeof variantData.description === "string") {
    const trimmed = variantData.description.trim()
    if (trimmed) {
      options.description = trimmed
    } else {
      delete options.description
    }
  }

  return Object.keys(options).length > 0 ? options : null
}

/**
 * Create a new product variant
 */
export async function createVariant(productId: string, variantData: any) {
  try {
    await requirePermission("products.edit")
    const supabase = createAdminClient()

    const name = typeof variantData.name === "string" ? variantData.name.trim() : ""
    if (!name) {
      return { success: false, error: "Variant name is required." }
    }

    const price = Number(variantData.price ?? 0)
    if (!Number.isFinite(price) || price < 0) {
      return { success: false, error: "Reference price must be a valid non-negative number." }
    }

    let compareAtPrice: number | null = null
    if (
      variantData.compare_at_price !== undefined &&
      variantData.compare_at_price !== null &&
      String(variantData.compare_at_price).trim() !== ""
    ) {
      const parsedCompare = Number(variantData.compare_at_price)
      if (!Number.isFinite(parsedCompare) || parsedCompare < 0) {
        return { success: false, error: "Compare price must be a valid non-negative number." }
      }
      compareAtPrice = parsedCompare
    }

    const initialStock =
      variantData.inventory_quantity !== undefined && variantData.inventory_quantity !== null
        ? Number(variantData.inventory_quantity)
        : 0
    if (!Number.isInteger(initialStock) || initialStock < 0) {
      return { success: false, error: "Initial stock must be a non-negative whole number." }
    }

    // Auto-generate SKU server-side from parent product category
    const finalSku = await generateSKUForProductId(productId)

    // Handle Image Upload
    let imageUrl = variantData.image_url || null
    if (variantData.image_file) {
      imageUrl = await uploadVariantImage(variantData.image_file, finalSku)
    }

    const options = buildOptionsPayload(variantData)

    const { data: variant, error } = await supabase
      .from("product_variants")
      .insert([
        {
          product_id: productId,
          name,
          sku: finalSku,
          price,
          compare_at_price: compareAtPrice,
          cost_per_item: variantData.cost_per_item ? parseFloat(variantData.cost_per_item) : null,
          inventory_quantity: initialStock,
          status: variantData.status === "inactive" ? "inactive" : "active",
          image_url: imageUrl,
          options,
        },
      ])
      .select()
      .single()

    if (error) {
      console.error("Error creating variant:", error)
      return { success: false, error: error.message || "Failed to create variant" }
    }

    await invalidateCache(CACHE_KEYS.PRODUCTS.DETAIL(productId))
    revalidatePath(`/admin/products/${productId}`)
    revalidatePath(`/admin/products/${productId}/edit`)
    return { success: true, data: variant }
  } catch (error: any) {
    console.error("Error in createVariant:", error)
    return { success: false, error: error.message || "Failed to create variant" }
  }
}

/**
 * Update an existing product variant (preserves existing inventory_quantity unless explicitly provided)
 */
export async function updateVariant(variantId: string, productId: string, variantData: any) {
  try {
    await requirePermission("products.edit")
    const supabase = createAdminClient()

    const name = typeof variantData.name === "string" ? variantData.name.trim() : ""
    if (!name) {
      return { success: false, error: "Variant name is required." }
    }

    const price = Number(variantData.price ?? 0)
    if (!Number.isFinite(price) || price < 0) {
      return { success: false, error: "Reference price must be a valid non-negative number." }
    }

    let compareAtPrice: number | null = null
    if (
      variantData.compare_at_price !== undefined &&
      variantData.compare_at_price !== null &&
      String(variantData.compare_at_price).trim() !== ""
    ) {
      const parsedCompare = Number(variantData.compare_at_price)
      if (!Number.isFinite(parsedCompare) || parsedCompare < 0) {
        return { success: false, error: "Compare price must be a valid non-negative number." }
      }
      compareAtPrice = parsedCompare
    }

    // Verify variant exists and belongs to product (preserve existing SKU)
    const { data: existingVariant, error: fetchErr } = await supabase
      .from("product_variants")
      .select("id, product_id, sku, options, image_url")
      .eq("id", variantId)
      .eq("product_id", productId)
      .maybeSingle()

    if (fetchErr || !existingVariant) {
      return { success: false, error: "Variant not found or was deleted." }
    }

    // Handle Image Upload
    let imageUrl = variantData.image_url !== undefined ? variantData.image_url : existingVariant.image_url
    if (variantData.image_file) {
      imageUrl = await uploadVariantImage(variantData.image_file, existingVariant.sku || variantId)
    }

    const options = buildOptionsPayload({
      ...variantData,
      options: existingVariant.options,
    })

    const updatePayload: Record<string, any> = {
      name,
      price,
      compare_at_price: compareAtPrice,
      status: variantData.status === "inactive" ? "inactive" : "active",
      image_url: imageUrl,
      options,
      updated_at: new Date().toISOString(),
    }

    if (variantData.cost_per_item !== undefined) {
      updatePayload.cost_per_item = variantData.cost_per_item
        ? parseFloat(variantData.cost_per_item)
        : null
    }

    // Preserve existing inventory_quantity unless explicitly passed
    if (
      variantData.inventory_quantity !== undefined &&
      variantData.inventory_quantity !== null
    ) {
      const qty = Number(variantData.inventory_quantity)
      if (!Number.isInteger(qty) || qty < 0) {
        return { success: false, error: "Stock must be a non-negative whole number." }
      }
      updatePayload.inventory_quantity = qty
    }

    await supabase
      .from("product_variants")
      .update(updatePayload)
      .eq("id", variantId)
      .eq("product_id", productId)

    const { data: variant, error } = await supabase
      .from("product_variants")
      .select()
      .eq("id", variantId)
      .eq("product_id", productId)
      .single()

    if (error) {
      console.error("Error updating variant:", error)
      return { success: false, error: error.message || "Failed to update variant" }
    }

    if (existingVariant.image_url && existingVariant.image_url !== imageUrl) {
      await cleanupReplacedVariantImage(
        supabase,
        productId,
        variantId,
        existingVariant.image_url,
        imageUrl
      )
    }

    await invalidateCache(CACHE_KEYS.PRODUCTS.DETAIL(productId))
    revalidatePath(`/admin/products/${productId}`)
    revalidatePath(`/admin/products/${productId}/edit`)
    return { success: true, data: variant }
  } catch (error: any) {
    console.error("Error in updateVariant:", error)
    return { success: false, error: error.message || "Failed to update variant" }
  }
}

/**
 * Delete a product variant, or deactivate it if referenced by historical quotation items.
 */
export async function deleteVariant(variantId: string, productId: string) {
  try {
    await requirePermission("products.delete")
    const supabase = createAdminClient()

    const { data: quoteRefs } = await supabase
      .from("quote_items")
      .select("id")
      .eq("variant_id", variantId)
      .limit(1)

    if (quoteRefs && quoteRefs.length > 0) {
      const { data: archivedVariant, error: archiveErr } = await supabase
        .from("product_variants")
        .update({
          status: "inactive",
          updated_at: new Date().toISOString(),
        })
        .eq("id", variantId)
        .eq("product_id", productId)
        .select()
        .single()

      if (archiveErr) {
        return { success: false, error: archiveErr.message || "Failed to deactivate variant" }
      }

      await invalidateCache(CACHE_KEYS.PRODUCTS.DETAIL(productId))
      revalidatePath(`/admin/products/${productId}`)
      revalidatePath(`/admin/products/${productId}/edit`)
      return {
        success: true,
        archived: true,
        data: archivedVariant,
        message: "Variant is referenced by historical quotations and was deactivated instead of deleted.",
      }
    }

    const { error } = await supabase
      .from("product_variants")
      .delete()
      .eq("id", variantId)
      .eq("product_id", productId)

    if (error) {
      console.error("Error deleting variant:", error)
      return { success: false, error: error.message || "Failed to delete variant" }
    }

    await invalidateCache(CACHE_KEYS.PRODUCTS.DETAIL(productId))
    revalidatePath(`/admin/products/${productId}`)
    revalidatePath(`/admin/products/${productId}/edit`)
    return { success: true, archived: false }
  } catch (error: any) {
    console.error("Error in deleteVariant:", error)
    return { success: false, error: error.message || "Failed to delete variant" }
  }
}

/**
 * Toggle variant status (active/draft)
 */
export async function toggleVariantStatus(
  variantId: string,
  productId: string,
  newStatus: "active" | "draft" | "inactive"
) {
  try {
    await requirePermission("products.edit")
    const supabase = createAdminClient()

    const { data: variant, error } = await supabase
      .from("product_variants")
      .update({
        status: newStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", variantId)
      .eq("product_id", productId)
      .select()
      .single()

    if (error) {
      console.error("Error toggling variant status:", error)
      return { success: false, error: error.message || "Failed to toggle variant status" }
    }

    await invalidateCache(CACHE_KEYS.PRODUCTS.DETAIL(productId))
    revalidatePath(`/admin/products/${productId}`)
    revalidatePath(`/admin/products/${productId}/edit`)
    return { success: true, data: variant }
  } catch (error: any) {
    console.error("Error in toggleVariantStatus:", error)
    return { success: false, error: error.message || "Failed to toggle variant status" }
  }
}

/**
 * Dedicated server action for variant stock Set / Adjust operations.
 * Enforces `products.edit` permission, checks product-level `track_inventory`,
 * uses optimistic concurrency to avoid lost updates, and records an audit entry.
 */
export async function adjustVariantInventory(
  variantId: string,
  productId: string,
  input: {
    mode: "set" | "adjust"
    value: number
    reason?: string
  }
) {
  try {
    await requirePermission("products.edit")
    const adminCheck = await requireAdmin()
    const supabase = createAdminClient()

    const val = Number(input.value)
    if (!Number.isInteger(val)) {
      return { success: false, error: "Stock value must be a whole number." }
    }
    if (input.mode === "set" && val < 0) {
      return { success: false, error: "Stock quantity cannot be negative." }
    }

    const [{ data: product }, { data: variant, error: varErr }] = await Promise.all([
      supabase
        .from("products")
        .select("id, track_inventory")
        .eq("id", productId)
        .maybeSingle(),
      supabase
        .from("product_variants")
        .select("id, product_id, inventory_quantity, updated_at")
        .eq("id", variantId)
        .eq("product_id", productId)
        .maybeSingle(),
    ])

    if (!product) {
      return { success: false, error: "Parent product not found." }
    }
    if (product.track_inventory === false) {
      return {
        success: false,
        error: "Inventory tracking is disabled on this product.",
      }
    }
    if (varErr || !variant) {
      return { success: false, error: "Variant not found." }
    }

    const currentQty = Number(variant.inventory_quantity ?? 0)
    const nextQty = input.mode === "set" ? val : currentQty + val

    if (nextQty < 0) {
      return {
        success: false,
        error: `Resulting stock (${nextQty}) cannot be negative.`,
      }
    }

    // Optimistic concurrency guard: only update if inventory_quantity hasn't changed concurrently
    const { data: updatedRows, error: updateErr } = await supabase
      .from("product_variants")
      .update({
        inventory_quantity: nextQty,
        updated_at: new Date().toISOString(),
      })
      .eq("id", variantId)
      .eq("product_id", productId)
      .eq("inventory_quantity", currentQty)
      .select()

    if (updateErr) {
      return { success: false, error: updateErr.message || "Failed to update variant stock." }
    }
    if (!updatedRows || updatedRows.length === 0) {
      return {
        success: false,
        error: "Variant stock was modified by another session. Please reopen and try again.",
      }
    }

    const delta = nextQty - currentQty
    const reasonText = typeof input.reason === "string" ? input.reason.trim() : ""

    // Best-effort audit log into existing inventory_adjustments table
    try {
      await supabase.from("inventory_adjustments").insert({
        product_id: productId,
        adjustment_type: input.mode === "set" ? "set" : delta >= 0 ? "add" : "reduce",
        quantity_before: currentQty,
        quantity_after: nextQty,
        quantity_changed: delta,
        reason: reasonText || (input.mode === "set" ? "Variant stock set" : "Variant stock adjustment"),
        notes: `Variant ${variantId}`,
        adjusted_by_name:
          (adminCheck.authorized && adminCheck.adminUser?.email) || "Admin",
      })
    } catch {
      // Non-fatal if audit table schema differs
    }

    await invalidateCache(CACHE_KEYS.PRODUCTS.DETAIL(productId))
    revalidatePath(`/admin/products/${productId}`)
    revalidatePath(`/admin/products/${productId}/edit`)

    return {
      success: true,
      data: updatedRows[0],
      previousQuantity: currentQty,
      newQuantity: nextQty,
    }
  } catch (error: any) {
    console.error("Error in adjustVariantInventory:", error)
    return { success: false, error: error.message || "Failed to adjust variant inventory" }
  }
}
