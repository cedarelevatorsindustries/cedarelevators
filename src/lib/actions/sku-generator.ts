"use server"

import { createAdminClient, createServerSupabaseClient } from "@/lib/supabase/server"
import { requireAdmin } from "@/lib/auth/require-admin"
import { resolveAdminAccess } from "@/lib/auth/rbac-server"
import { isValidSkuFormat } from "@/lib/utils/reference-numbers"
import { deriveVariantSkuLocal, normalizeManualSku } from "@/lib/utils/sku"

async function assertProductWritePermission(): Promise<void> {
  const authCheck = await requireAdmin("staff")
  if (!authCheck.authorized) {
    throw new Error(authCheck.error)
  }
  const access = await resolveAdminAccess(authCheck.adminUser)
  if (
    !access.isSuperAdmin &&
    !access.permissions.includes("products.create") &&
    !access.permissions.includes("products.edit")
  ) {
    throw new Error("Forbidden: Missing required permission (products.create or products.edit)")
  }
}

async function generateSkuFallback(): Promise<string> {
  const supabase = createAdminClient()

  let prefix = "JC"
  let separator = "-"
  let padding = 3

  try {
    const { data: cfg } = await supabase
      .from("reference_configs")
      .select("prefix, separator, padding")
      .eq("ref_key", "SKU")
      .maybeSingle()
    if (cfg) {
      prefix = (cfg.prefix || "JC").trim()
      separator = cfg.separator ?? "-"
      padding = Math.max(2, Number(cfg.padding) || 3)
    }
  } catch {
    // Use defaults
  }

  const likePrefix = `${prefix}${separator}`
  const [{ data: prodSkus }, { data: varSkus }] = await Promise.all([
    supabase.from("products").select("sku").ilike("sku", `${likePrefix}%`),
    supabase.from("product_variants").select("sku").ilike("sku", `${likePrefix}%`),
  ])

  let maxNum = 0
  const regex = new RegExp(`^${prefix}${separator === "-" ? "-" : separator}(\\d+)$`, "i")
  for (const row of [...(prodSkus || []), ...(varSkus || [])]) {
    const match = String(row?.sku || "").match(regex)
    if (match) {
      const num = parseInt(match[1], 10)
      if (Number.isFinite(num) && num > maxNum) maxNum = num
    }
  }

  let nextNum = maxNum + 1
  for (let attempt = 0; attempt < 50; attempt++) {
    const numStr =
      String(nextNum).length >= padding
        ? String(nextNum)
        : String(nextNum).padStart(padding, "0")
    const candidate = `${prefix}${separator}${numStr}`
    const exists = await checkSKUExists(candidate)
    if (!exists) return candidate
    nextNum++
  }

  return `${prefix}${separator}${Date.now().toString().slice(-4)}`
}

/**
 * Generate a unique sequential SKU using DB-configured format (default: JC-001, JC-002, ...).
 * Auto-expands naturally at JC-1000+. Concurrency-safe via `generate_next_sku` RPC.
 */
export async function generateSKU(_categoryId?: string | null): Promise<string> {
  await assertProductWritePermission()
  const supabase = createAdminClient()

  const { data, error } = await supabase.rpc("generate_next_sku", {
    p_category_code: null,
  })

  if (!error && data) {
    return String(data)
  }

  const errMsg = error?.message || ""
  const isMissingRpc =
    error?.code === "PGRST202" ||
    /could not find the function|schema cache|does not exist/i.test(errMsg)

  if (isMissingRpc) {
    console.warn("[SKUGenerator] generate_next_sku RPC unavailable, using fallback:", errMsg)
    return generateSkuFallback()
  }

  console.error("[SKUGenerator] RPC error:", error)
  throw new Error(`Failed to generate unique SKU: ${errMsg || "null result"}`)
}

/**
 * Derive a unique option-based variant SKU from the parent product SKU (e.g. JC-001-NC, JC-014-24V).
 */
export async function generateVariantSKU(
  parentSku: string,
  variantLabel?: string | null,
  fallbackIndex = 1
): Promise<string> {
  await assertProductWritePermission()
  const supabase = createAdminClient()

  const { data, error } = await supabase.rpc("derive_variant_sku", {
    p_parent_sku: parentSku,
    p_variant_label: variantLabel || null,
    p_fallback_index: fallbackIndex,
  })

  if (!error && data) {
    return String(data)
  }

  // Local fallback with uniqueness loop
  const base = deriveVariantSkuLocal(parentSku, variantLabel, fallbackIndex)
  let candidate = base
  let suffix = 2
  while (await checkSKUExists(candidate)) {
    candidate = `${base}-${suffix}`
    suffix++
  }
  return candidate
}

/**
 * Generate a unique variant SKU for a product ID (resolves parent product SKU first).
 */
export async function generateSKUForProductId(
  productId: string,
  variantLabel?: string | null,
  fallbackIndex = 1
): Promise<string> {
  await assertProductWritePermission()
  const supabase = createAdminClient()

  const { data: prod } = await supabase
    .from("products")
    .select("sku")
    .eq("id", productId)
    .maybeSingle()

  if (prod?.sku && prod.sku.trim()) {
    return generateVariantSKU(prod.sku, variantLabel, fallbackIndex)
  }

  return generateSKU()
}

/**
 * Generate multiple unique SKUs at once
 */
export async function generateSKUs(count: number, _categoryId?: string | null): Promise<string[]> {
  await assertProductWritePermission()
  const skus: string[] = []
  for (let i = 0; i < count; i++) {
    skus.push(await generateSKU())
  }
  return skus
}

/**
 * Validate SKU format
 */
export async function isValidSKU(sku: string): Promise<boolean> {
  return Boolean(normalizeManualSku(sku)) || isValidSkuFormat(sku)
}

/**
 * Check if SKU already exists in products or product_variants (case-insensitive).
 * Optionally excludes a specific productId or variantId (for edit flows).
 */
export async function checkSKUExists(
  sku: string,
  excludeProductId?: string | null,
  excludeVariantId?: string | null
): Promise<boolean> {
  await assertProductWritePermission()
  const normalized = normalizeManualSku(sku)
  if (!normalized) return false

  const supabase = createAdminClient() || createServerSupabaseClient()
  if (!supabase) {
    throw new Error("Failed to create Supabase client")
  }

  let prodQuery = supabase.from("products").select("id").ilike("sku", normalized)
  if (excludeProductId) {
    prodQuery = prodQuery.neq("id", excludeProductId)
  }
  const { data: product } = await prodQuery.limit(1).maybeSingle()
  if (product) return true

  let varQuery = supabase.from("product_variants").select("id").ilike("sku", normalized)
  if (excludeVariantId) {
    varQuery = varQuery.neq("id", excludeVariantId)
  }
  const { data: variant } = await varQuery.limit(1).maybeSingle()
  return Boolean(variant)
}
