'use server'

import { createAdminClient } from '@/lib/supabase/server'
import { requireAdmin } from '@/lib/auth/require-admin'
import { revalidatePath } from 'next/cache'
import { calculateQuoteTotals } from '@/lib/utils/quote-pricing'
import { logQuoteAction } from './quote-audit'

export interface SaveCommercialPricingInput {
  items: Array<{
    id: string
    quantity?: number
    unit_price: number
    discount_percentage: number
    product_name?: string
    unit?: string
    is_manual?: boolean
    product_id?: string | null
    variant_id?: string | null
    product_sku?: string | null
    product_thumbnail?: string | null
    variant_title?: string | null
    variant_sku?: string | null
  }>
  overallDiscountType?: 'fixed' | 'percentage'
  overallDiscountValue?: number
  taxEnabled: boolean
  taxRate: number
  termsAndConditions?: string
  customerMessage?: string
  internalNotes?: string
  customAmountForGeneralEnquiry?: number
}

/**
 * Authoritative server-side commercial pricing calculation & save (Manager+ only).
 * Does NOT transition status to 'quoted' - only saves draft pricing and transitions submitted/pending -> reviewing.
 */
export async function saveQuoteCommercialPricing(
  quoteId: string,
  input: SaveCommercialPricingInput
): Promise<{
  success: boolean
  totals?: ReturnType<typeof calculateQuoteTotals>
  items?: any[]
  error?: string
}> {
  try {
    const authCheck = await requireAdmin('manager')
    if (!authCheck.authorized) {
      return { success: false, error: authCheck.error }
    }

    const supabase = createAdminClient()

    const { data: quote, error: fetchError } = await supabase
      .from('quotes')
      .select('*, items:quote_items(*)')
      .eq('id', quoteId)
      .single()

    if (fetchError || !quote) {
      return { success: false, error: 'Quotation not found' }
    }

    if (['rejected', 'expired', 'converted'].includes(quote.status)) {
      return { success: false, error: `Cannot modify pricing when quote is ${quote.status}` }
    }

    const { data: completedInvoice } = await supabase
      .from('quote_invoices')
      .select('id, invoice_number')
      .eq('quote_id', quoteId)
      .eq('status', 'issued')
      .eq('fulfilment_status', 'completed')
      .maybeSingle()

    if (completedInvoice) {
      return {
        success: false,
        error: `Deal is closed (${completedInvoice.invoice_number}). Quotation is read-only.`,
      }
    }

    const dbItems = quote.items || []
    const inputItems = input.items || []
    const inputMap = new Map(inputItems.map((i) => [i.id, i]))

    if (input.taxEnabled && (!Number.isFinite(Number(input.taxRate)) || Number(input.taxRate) <= 0)) {
      return {
        success: false,
        error: 'GST rate must be greater than 0% when tax is enabled. Verify Admin Tax Settings.',
      }
    }

    // 1. Handle removal of manual or admin-added catalogue line items
    const itemsToDelete = dbItems.filter(
      (dbItem: any) =>
        (dbItem.product_id === null || Boolean(dbItem.specifications?.added_by_admin)) &&
        !inputMap.has(dbItem.id)
    )
    if (itemsToDelete.length > 0) {
      await supabase
        .from('quote_items')
        .delete()
        .in(
          'id',
          itemsToDelete.map((i: any) => i.id)
        )
        .eq('quote_id', quoteId)
    }

    // 2. Insert any newly added manual or catalogue line items
    const dbItemIds = new Set(dbItems.map((d: any) => d.id))
    const newManualInputs = inputItems.filter(
      (i) => (i.is_manual || i.id.startsWith('manual-')) && !dbItemIds.has(i.id)
    )
    const newCatalogInputs = inputItems.filter(
      (i) => !i.is_manual && i.id.startsWith('catalog-') && i.product_id && !dbItemIds.has(i.id)
    )

    const insertedManualItems: any[] = []
    for (const nm of newManualInputs) {
      const desc = (nm.product_name || '').trim()
      if (!desc) continue
      const qty = nm.quantity && nm.quantity >= 1 ? Math.min(10000, Math.floor(nm.quantity)) : 1
      const unitPrice = Math.max(0, Number(nm.unit_price) || 0)
      const discPct = Math.min(100, Math.max(0, Number(nm.discount_percentage) || 0))
      const { data: insertedRow, error: insErr } = await supabase
        .from('quote_items')
        .insert({
          quote_id: quoteId,
          product_id: null,
          product_name: desc,
          quantity: qty,
          unit_price: unitPrice,
          discount_percentage: discPct,
          specifications: { is_manual: true, unit: (nm.unit || 'Unit').trim() || 'Unit' },
          bulk_pricing_requested: false,
        })
        .select('*')
        .single()

      if (!insErr && insertedRow) {
        insertedManualItems.push(insertedRow)
        inputMap.set(insertedRow.id, { ...nm, id: insertedRow.id })
      }
    }

    for (const nc of newCatalogInputs) {
      const desc = (nc.product_name || '').trim()
      if (!desc || !nc.product_id) continue
      const qty = nc.quantity && nc.quantity >= 1 ? Math.min(10000, Math.floor(nc.quantity)) : 1
      const unitPrice = Math.max(0, Number(nc.unit_price) || 0)
      const discPct = Math.min(100, Math.max(0, Number(nc.discount_percentage) || 0))
      const { data: insertedRow, error: insErr } = await supabase
        .from('quote_items')
        .insert({
          quote_id: quoteId,
          product_id: nc.product_id,
          variant_id: nc.variant_id || null,
          product_name: desc,
          product_sku: nc.product_sku || null,
          product_thumbnail: nc.product_thumbnail || null,
          variant_title: nc.variant_title || null,
          variant_sku: nc.variant_sku || null,
          quantity: qty,
          unit_price: unitPrice,
          discount_percentage: discPct,
          specifications: { unit: (nc.unit || 'Unit').trim() || 'Unit', added_by_admin: true },
          bulk_pricing_requested: false,
        })
        .select('*')
        .single()

      if (!insErr && insertedRow) {
        insertedManualItems.push(insertedRow)
        inputMap.set(insertedRow.id, { ...nc, id: insertedRow.id })
      }
    }

    const activeDbItems = [
      ...dbItems.filter(
        (d: any) =>
          (d.product_id !== null && !d.specifications?.added_by_admin) || inputMap.has(d.id)
      ),
      ...insertedManualItems,
    ]

    const qtyChanges: Array<{
      item_id: string
      product_name: string
      previous_quantity: number
      new_quantity: number
    }> = []

    const pricingInputs = activeDbItems.map((dbItem: any) => {
      const edited = inputMap.get(dbItem.id)
      const qty = edited?.quantity && edited.quantity >= 1 ? Math.min(10000, Math.floor(edited.quantity)) : dbItem.quantity
      if (edited && qty !== dbItem.quantity) {
        qtyChanges.push({
          item_id: dbItem.id,
          product_name: dbItem.product_name,
          previous_quantity: dbItem.quantity,
          new_quantity: qty,
        })
      }
      const unitPrice = edited ? Math.max(0, Number(edited.unit_price) || 0) : Math.max(0, Number(dbItem.unit_price) || 0)
      const discPct = edited
        ? Math.min(100, Math.max(0, Number(edited.discount_percentage) || 0))
        : Math.min(100, Math.max(0, Number(dbItem.discount_percentage) || 0))
      return {
        id: dbItem.id,
        quantity: qty,
        unit_price: unitPrice,
        discount_percentage: discPct,
      }
    })

    // General enquiries with 0 product rows can supply a custom consultation/package amount
    const isGeneralNoItems = activeDbItems.length === 0
    const summaryInputs =
      isGeneralNoItems && (input.customAmountForGeneralEnquiry || 0) > 0
        ? [
          {
            quantity: 1,
            unit_price: Number(input.customAmountForGeneralEnquiry),
            discount_percentage: 0,
          },
        ]
        : pricingInputs

    const totals = calculateQuoteTotals({
      items: summaryInputs,
      overallDiscountType: input.overallDiscountType || 'fixed',
      overallDiscountValue: Number(input.overallDiscountValue) || 0,
      taxEnabled: input.taxEnabled,
      taxRate: Number(input.taxRate) || 0,
    })

    // Persist line item calculations
    for (let idx = 0; idx < pricingInputs.length; idx++) {
      const pi = pricingInputs[idx]
      const calc = totals.items[idx]
      const dbItem = activeDbItems[idx]
      const edited = inputMap.get(pi.id)
      if (!calc) continue

      const itemUpdate: Record<string, any> = {
        quantity: calc.quantity,
        unit_price: calc.unit_price,
        discount_percentage: calc.discount_percentage,
        discount_amount: calc.discount_amount,
        total_price: calc.net_amount,
        line_total: calc.net_amount,
      }

      // Allow updating description and unit ONLY for manually added items (product_id === null)
      if (dbItem?.product_id === null && edited) {
        if (edited.product_name?.trim()) {
          itemUpdate.product_name = edited.product_name.trim()
        }
        if (edited.unit !== undefined) {
          itemUpdate.specifications = {
            ...(dbItem.specifications || {}),
            is_manual: true,
            unit: edited.unit.trim() || 'Unit',
          }
        }
      }

      const { error: itemErr } = await supabase
        .from('quote_items')
        .update(itemUpdate)
        .eq('id', pi.id)
        .eq('quote_id', quoteId)

      if (itemErr) {
        return { success: false, error: `Failed to update line item: ${itemErr.message}` }
      }
    }

    const nextStatus =
      quote.status === 'submitted' || quote.status === 'pending' ? 'reviewing' : quote.status

    const now = new Date().toISOString()
    const updatePayload: Record<string, any> = {
      subtotal: totals.subtotal,
      discount_total: totals.discount_total,
      overall_discount_type: input.overallDiscountType || 'fixed',
      overall_discount_value: Math.max(0, Number(input.overallDiscountValue) || 0),
      taxable_amount: totals.taxable_amount,
      tax_enabled: input.taxEnabled,
      tax_rate: totals.tax_rate,
      tax_total: totals.tax_total,
      estimated_total: totals.grand_total,
      terms_and_conditions: input.termsAndConditions?.trim() || null,
      admin_response_message: input.customerMessage?.trim() || null,
      admin_internal_notes: input.internalNotes?.trim() || null,
      admin_response_at: input.customerMessage?.trim() ? now : quote.admin_response_at,
      status: nextStatus,
      reviewing_started_at: quote.reviewing_started_at || now,
      reviewing_by: quote.reviewing_by || authCheck.adminUser.user_id,
      updated_at: now,
    }

    const { error: updateErr } = await supabase
      .from('quotes')
      .update(updatePayload)
      .eq('id', quoteId)

    if (updateErr) {
      return { success: false, error: updateErr.message }
    }

    await logQuoteAction(quoteId, 'pricing_updated', {
      actorType: 'admin',
      oldStatus: quote.status,
      newStatus: nextStatus,
      oldTotal: Number(quote.estimated_total) || 0,
      newTotal: totals.grand_total,
      notes:
        qtyChanges.length > 0
          ? `Admin saved commercial pricing & adjusted ${qtyChanges.length} item quantity(s)`
          : 'Admin saved commercial pricing configuration',
      metadata: {
        subtotal: totals.subtotal,
        discount_total: totals.discount_total,
        tax_rate: totals.tax_rate,
        tax_total: totals.tax_total,
        grand_total: totals.grand_total,
        ...(qtyChanges.length > 0 ? { qty_changes: qtyChanges } : {}),
      },
    })

    if ((input.customerMessage || '').trim() !== (quote.admin_response_message || '').trim()) {
      await logQuoteAction(quoteId, 'message_sent', {
        actorType: 'admin',
        notes: 'Customer response message updated',
      })
    }

    if ((input.internalNotes || '').trim() !== (quote.admin_internal_notes || '').trim()) {
      await logQuoteAction(quoteId, 'internal_note_added', {
        actorType: 'admin',
        notes: 'Private internal admin notes updated',
      })
    }

    revalidatePath('/admin/quotes')
    revalidatePath(`/admin/quotes/${quoteId}`)

    return { success: true, totals }
  } catch (error: any) {
    console.error('Error in saveQuoteCommercialPricing:', error)
    return { success: false, error: error.message || 'Failed to save pricing' }
  }
}

export async function updateQuotePricing(
  quoteId: string,
  pricing: {
    subtotal: number
    discount_total: number
    tax_total: number
    estimated_total: number
  }
): Promise<{ success: boolean; error?: string }> {
  const authCheck = await requireAdmin('manager')
  if (!authCheck.authorized) {
    return { success: false, error: authCheck.error }
  }

  const supabase = createAdminClient()
  const { error } = await supabase
    .from('quotes')
    .update({
      ...pricing,
      updated_at: new Date().toISOString(),
    })
    .eq('id', quoteId)

  if (error) {
    return { success: false, error: error.message }
  }

  revalidatePath('/admin/quotes')
  revalidatePath(`/admin/quotes/${quoteId}`)
  return { success: true }
}

export async function updateQuoteItemPricing(
  itemId: string,
  pricing: {
    unit_price: number
    discount_percentage: number
    total_price: number
  }
): Promise<{ success: boolean; error?: string }> {
  const authCheck = await requireAdmin('manager')
  if (!authCheck.authorized) {
    return { success: false, error: authCheck.error }
  }

  const supabase = createAdminClient()
  const { error } = await supabase
    .from('quote_items')
    .update({
      ...pricing,
      line_total: pricing.total_price,
    })
    .eq('id', itemId)

  if (error) {
    return { success: false, error: error.message }
  }

  revalidatePath('/admin/quotes')
  return { success: true }
}
