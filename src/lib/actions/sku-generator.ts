"use server"

import { createAdminClient, createServerSupabaseClient } from "@/lib/supabase/server"
import { isValidSkuFormat } from "@/lib/utils/reference-numbers"

async function resolveCategoryCodeFromDb(categoryId?: string | null): Promise<string | null> {
  if (!categoryId) return null
  try {
    const supabase = createAdminClient()
    const { data: cat } = await supabase
      .from("categories")
      .select("code, title, slug")
      .eq("id", categoryId)
      .maybeSingle()

    if (!cat) return null
    if (cat.code && cat.code.trim()) {
      return cat.code.trim().toUpperCase()
    }

    // Ask DB function to derive and persist/return code if categories.code is not yet set
    const { data: derived } = await supabase.rpc("derive_category_code", {
      p_title: cat.title || "",
      p_slug: cat.slug || null,
    })
    return derived ? String(derived) : null
  } catch {
    return null
  }
}

/**
 * Generate a unique sequential SKU in format configured in DB (default: CED-[CAT]-[NUMBER])
 * Uses atomic database counter RPC `generate_next_sku`.
 */
export async function generateSKU(categoryId?: string | null): Promise<string> {
  const supabase = createAdminClient()
  const catCode = await resolveCategoryCodeFromDb(categoryId)

  const { data, error } = await supabase.rpc("generate_next_sku", {
    p_category_code: catCode || "GN",
  })

  if (error || !data) {
    console.error("[SKUGenerator] RPC error:", error)
    throw new Error(`Failed to generate unique SKU: ${error?.message || "null result"}`)
  }

  return String(data)
}

/**
 * Generate a unique SKU for a variant belonging to a product,
 * resolving the product's primary category from the database.
 */
export async function generateSKUForProductId(productId: string): Promise<string> {
  const supabase = createAdminClient()

  let categoryId: string | null = null
  const { data: prod } = await supabase
    .from("products")
    .select("category_id")
    .eq("id", productId)
    .maybeSingle()

  if (prod?.category_id) {
    categoryId = prod.category_id
  } else {
    const { data: catLink } = await supabase
      .from("product_categories")
      .select("category_id")
      .eq("product_id", productId)
      .limit(1)
      .maybeSingle()
    categoryId = catLink?.category_id || null
  }

  return generateSKU(categoryId)
}

/**
 * Generate multiple unique SKUs at once
 */
export async function generateSKUs(count: number, categoryId?: string | null): Promise<string[]> {
  const skus: string[] = []
  for (let i = 0; i < count; i++) {
    skus.push(await generateSKU(categoryId))
  }
  return skus
}

/**
 * Validate SKU format
 */
export async function isValidSKU(sku: string): Promise<boolean> {
  return isValidSkuFormat(sku)
}

/**
 * Check if SKU already exists in database
 */
export async function checkSKUExists(sku: string): Promise<boolean> {
  const supabase = createServerSupabaseClient()
  if (!supabase) {
    throw new Error("Failed to create Supabase client")
  }

  const { data: product } = await supabase
    .from("products")
    .select("id")
    .eq("sku", sku)
    .maybeSingle()

  const { data: variant } = await supabase
    .from("product_variants")
    .select("id")
    .eq("sku", sku)
    .maybeSingle()

  return !!(product || variant)
}
