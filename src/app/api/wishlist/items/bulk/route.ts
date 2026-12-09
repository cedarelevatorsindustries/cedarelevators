import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabase } from '@/lib/supabase/server'
import { cookies } from 'next/headers'

export interface BulkQuoteListInputItem {
  product_id: string
  variant_id?: string | null
  quantity: number
  notes?: string | null
}

/**
 * POST /api/wishlist/items/bulk
 *
 * Adds multiple active catalogue products to the customer's or guest's Quote List,
 * validating product status server-side and merging duplicate (product_id, variant_id)
 * entries by summing their quantities.
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabase()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    const body = await request.json()
    const rawItems: BulkQuoteListInputItem[] = Array.isArray(body?.items) ? body.items : []

    if (rawItems.length === 0) {
      return NextResponse.json(
        { success: false, error: 'At least one product must be selected.' },
        { status: 400 }
      )
    }

    // Deduplicate incoming batch by product_id + variant_id while preserving order
    const normalizedMap = new Map<string, { product_id: string; variant_id?: string; quantity: number; notes?: string }>()
    for (const entry of rawItems) {
      if (!entry || typeof entry.product_id !== 'string' || !entry.product_id.trim()) continue
      const pid = entry.product_id.trim()
      const vid = typeof entry.variant_id === 'string' && entry.variant_id.trim() ? entry.variant_id.trim() : undefined
      const qty = Math.max(1, Math.min(10000, Math.floor(Number(entry.quantity) || 1)))
      const key = `${pid}::${vid || ''}`
      const existing = normalizedMap.get(key)
      if (existing) {
        existing.quantity = Math.min(10000, existing.quantity + qty)
      } else {
        normalizedMap.set(key, {
          product_id: pid,
          variant_id: vid,
          quantity: qty,
          notes: typeof entry.notes === 'string' ? entry.notes.trim().slice(0, 500) : undefined,
        })
      }
    }

    if (normalizedMap.size === 0) {
      return NextResponse.json(
        { success: false, error: 'No valid products supplied.' },
        { status: 400 }
      )
    }

    const productIds = Array.from(new Set(Array.from(normalizedMap.values()).map((i) => i.product_id)))

    // Validate all products server-side in a single batched query (active products only)
    const { data: activeProducts, error: productsError } = await supabase
      .from('products')
      .select('id, name, slug, sku, thumbnail_url, price, status, product_variants(id, name, variant_title, price)')
      .in('id', productIds)
      .eq('status', 'active')

    if (productsError) throw productsError

    const productById = new Map((activeProducts || []).map((p: any) => [p.id, p]))
    const validEntries = Array.from(normalizedMap.values()).filter((entry) => productById.has(entry.product_id))

    if (validEntries.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Selected products are currently unavailable or inactive.' },
        { status: 400 }
      )
    }

    // Resolve or create default wishlist for authenticated user or guest session
    const cookieStore = await cookies()
    let sessionId = cookieStore.get('guest_session_id')?.value

    if (!user && !sessionId) {
      sessionId = `guest_${Date.now()}_${Math.random().toString(36).substring(7)}`
      cookieStore.set('guest_session_id', sessionId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 365,
      })
    }

    let wishlist: any = null
    if (user) {
      const { data } = await supabase
        .from('wishlists')
        .select('id')
        .eq('user_id', user.id)
        .eq('is_default', true)
        .maybeSingle()
      wishlist = data
      if (!wishlist) {
        const { data: created, error: createErr } = await supabase
          .from('wishlists')
          .insert({ user_id: user.id, name: 'My Wishlist', is_default: true })
          .select('id')
          .single()
        if (createErr) throw createErr
        wishlist = created
      }
    } else {
      const { data } = await supabase
        .from('wishlists')
        .select('id')
        .eq('session_id', sessionId)
        .eq('is_default', true)
        .maybeSingle()
      wishlist = data
      if (!wishlist) {
        const { data: created, error: createErr } = await supabase
          .from('wishlists')
          .insert({ session_id: sessionId, name: 'My Wishlist', is_default: true })
          .select('id')
          .single()
        if (createErr) throw createErr
        wishlist = created
      }
    }

    // Fetch existing items to merge duplicate products by summing quantities
    const { data: existingRows, error: existingErr } = await supabase
      .from('wishlist_items')
      .select('id, product_id, variant_id, quantity')
      .eq('wishlist_id', wishlist.id)

    if (existingErr) throw existingErr

    const existingByVariant = new Map<string, { id: string; quantity: number }>()
    const existingByProduct = new Map<string, { id: string; quantity: number }>()
    for (const row of existingRows || []) {
      existingByVariant.set(`${row.product_id}::${row.variant_id || ''}`, {
        id: row.id,
        quantity: Number(row.quantity) || 1,
      })
      if (!existingByProduct.has(row.product_id)) {
        existingByProduct.set(row.product_id, {
          id: row.id,
          quantity: Number(row.quantity) || 1,
        })
      }
    }

    const toInsert: any[] = []
    let updatedCount = 0

    for (const entry of validEntries) {
      const prod = productById.get(entry.product_id)!
      const variants = Array.isArray(prod.product_variants) ? prod.product_variants : []
      const matchedVariant = entry.variant_id
        ? variants.find((v: any) => v.id === entry.variant_id)
        : variants[0]
      const effectiveVariantId = matchedVariant?.id || entry.variant_id || prod.id

      const existingMatch =
        existingByVariant.get(`${prod.id}::${effectiveVariantId}`) ||
        existingByProduct.get(prod.id)

      if (existingMatch) {
        const nextQty = Math.min(10000, existingMatch.quantity + entry.quantity)
        const { error: updErr } = await supabase
          .from('wishlist_items')
          .update({ quantity: nextQty })
          .eq('id', existingMatch.id)
        if (updErr) throw updErr
        existingMatch.quantity = nextQty
        updatedCount++
      } else {
        toInsert.push({
          wishlist_id: wishlist.id,
          product_id: prod.id,
          variant_id: effectiveVariantId,
          quantity: entry.quantity,
          notes: entry.notes || null,
          product_title: prod.name,
          product_thumbnail: prod.thumbnail_url || null,
          product_handle: prod.slug || '',
          variant_title: matchedVariant?.variant_title || matchedVariant?.name || '',
          price: Number(matchedVariant?.price ?? prod.price ?? 0),
        })
      }
    }

    if (toInsert.length > 0) {
      const { error: insErr } = await supabase.from('wishlist_items').insert(toInsert)
      if (insErr) throw insErr
    }

    const { count } = await supabase
      .from('wishlist_items')
      .select('*', { count: 'exact', head: true })
      .eq('wishlist_id', wishlist.id)

    return NextResponse.json({
      success: true,
      addedCount: toInsert.length,
      updatedCount,
      skippedInactive: normalizedMap.size - validEntries.length,
      count: count || 0,
    })
  } catch (error) {
    console.error('[Bulk Quote List] Error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to add items to Quote List' },
      { status: 500 }
    )
  }
}
