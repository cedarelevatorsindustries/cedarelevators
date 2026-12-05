"use server"

import { createAdminClient, createServerSupabaseClient } from "@/lib/supabase/server"
import { isValidSkuFormat } from "@/lib/utils/reference-numbers"

function deriveCategoryCodeLocal(title?: string | null, slug?: string | null): string {
  const source = `${title || ""} ${slug || ""}`.toLowerCase()
  if (/door/.test(source)) return "DR"
  if (/traction|motor|machine/.test(source)) return "TR"
  if (/control/.test(source)) return "CT"
  if (/cabin|car/.test(source)) return "CB"
  if (/safety|governor|buffer/.test(source)) return "SF"
  if (/sensor|reed/.test(source)) return "SN"
  if (/indicator|display/.test(source)) return "IN"
  if (/cable|wire|harness/.test(source)) return "CL"
  if (/rail|guide/.test(source)) return "GR"
  if (/brake/.test(source)) return "BK"
  if (/rope|belt/.test(source)) return "RP"
  if (/relay|contactor/.test(source)) return "RL"
  if (/button|cop|lop|panel/.test(source)) return "BT"
  if (/drive|inverter|vfd/.test(source)) return "DV"
  if (/hydraulic/.test(source)) return "HY"
  if (/landing/.test(source)) return "LD"
  if (/electronic|pcb|board/.test(source)) return "EL"
  if (/mechanical|hardware|bolt|fastener/.test(source)) return "MC"

  const cleaned = source.toUpperCase().replace(/[^A-Z0-9\s]+/g, " ").trim()
  const words = cleaned.split(/\s+/).filter(Boolean)
  let code = ""
  if (words.length >= 2) {
    code = words.slice(0, 3).map((w) => w[0]).join("")
  } else {
    code = cleaned.replace(/[^A-Z0-9]/g, "").slice(0, 3)
  }
  return code.length >= 2 ? code.slice(0, 4) : "GN"
}

async function resolveCategoryCodeFromDb(categoryId?: string | null): Promise<string | null> {
  if (!categoryId) return null
  try {
    const supabase = createAdminClient()
    let cat: { code?: string | null; title?: string | null; slug?: string | null } | null = null

    const primary = await supabase
      .from("categories")
      .select("code, title, slug")
      .eq("id", categoryId)
      .maybeSingle()

    if (primary.error) {
      const fallback = await supabase
        .from("categories")
        .select("title, slug")
        .eq("id", categoryId)
        .maybeSingle()
      cat = fallback.data
    } else {
      cat = primary.data
    }

    if (!cat) return null
    if (cat.code && cat.code.trim()) {
      return cat.code.trim().toUpperCase()
    }

    // Ask DB function to derive code if available; otherwise derive locally
    const { data: derived, error: rpcError } = await supabase.rpc("derive_category_code", {
      p_title: cat.title || "",
      p_slug: cat.slug || null,
    })
    if (!rpcError && derived) {
      return String(derived)
    }

    return deriveCategoryCodeLocal(cat.title, cat.slug)
  } catch {
    return null
  }
}

async function generateSkuFallback(categoryCode: string): Promise<string> {
  const supabase = createAdminClient()
  const normalizedCode = (categoryCode || "GN")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 4)
  const code = normalizedCode.length >= 2 ? normalizedCode : "GN"
  const prefix = `CED-${code}-`

  const [{ data: prodSkus }, { data: varSkus }] = await Promise.all([
    supabase.from("products").select("sku").ilike("sku", `${prefix}%`),
    supabase.from("product_variants").select("sku").ilike("sku", `${prefix}%`),
  ])

  let maxNum = 0
  const allSkus = [...(prodSkus || []), ...(varSkus || [])]
  for (const row of allSkus) {
    const sku = String(row?.sku || "")
    const match = sku.match(new RegExp(`^CED-${code}-(\\d+)$`, "i"))
    if (match) {
      const num = parseInt(match[1], 10)
      if (Number.isFinite(num) && num > maxNum) {
        maxNum = num
      }
    }
  }

  let nextNum = maxNum + 1
  for (let attempt = 0; attempt < 25; attempt++) {
    const candidate = `${prefix}${String(nextNum).padStart(3, "0")}`
    const [{ data: existingProd }, { data: existingVar }] = await Promise.all([
      supabase.from("products").select("id").eq("sku", candidate).maybeSingle(),
      supabase.from("product_variants").select("id").eq("sku", candidate).maybeSingle(),
    ])
    if (!existingProd && !existingVar) {
      return candidate
    }
    nextNum++
  }

  return `${prefix}${Date.now().toString().slice(-4)}`
}

/**
 * Generate a unique sequential SKU in format configured in DB (default: CED-[CAT]-[NUMBER])
 * Uses atomic database counter RPC `generate_next_sku`.
 */
export async function generateSKU(categoryId?: string | null): Promise<string> {
  const supabase = createAdminClient()
  const catCode = (await resolveCategoryCodeFromDb(categoryId)) || "GN"

  const { data, error } = await supabase.rpc("generate_next_sku", {
    p_category_code: catCode,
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
    return generateSkuFallback(catCode)
  }

  console.error("[SKUGenerator] RPC error:", error)
  throw new Error(`Failed to generate unique SKU: ${errMsg || "null result"}`)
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
