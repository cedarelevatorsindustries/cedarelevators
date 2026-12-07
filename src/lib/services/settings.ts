'use server'

import { cache } from 'react'
import { revalidatePath, revalidateTag } from 'next/cache'
import { createServerSupabase } from '@/lib/supabase/server'
import { requireAdmin } from '@/lib/auth/require-admin'
import {
    StoreSettings,
    UpdateStoreSettingsData,
    PaymentSettings,
    UpdatePaymentSettingsData,
    TaxSettings,
    UpdateTaxSettingsData,
    ShippingSettings,
    UpdateShippingSettingsData,
    SystemSettings,
    UpdateSystemSettingsData
} from '@/lib/types/settings'
import { logger } from '@/lib/services/logger'

/**
 * Settings Service - Server Actions
 * Individual async functions for managing all admin settings modules
 */

// Internal fetch function (not cached)
async function _fetchStoreSettings(): Promise<{
    success: boolean
    data?: StoreSettings
    error?: string
}> {
    try {
        const supabase = await createServerSupabase()

        const { data, error } = await supabase
            .from('store_settings')
            .select('*')
            .single()

        if (error) {
            logger.error('Error fetching store settings', {
                message: error.message,
                code: error.code,
                details: error.details,
                hint: error.hint
            })
            return { success: false, error: error.message }
        }

        return { success: true, data: data as StoreSettings }
    } catch (error: any) {
        logger.error('Exception in getStoreSettings', error)
        return { success: false, error: error.message || 'Failed to fetch settings' }
    }
}

/**
 * Get store settings (CACHED per-request)
 * Multiple calls in same request return cached result
 */
export const getStoreSettings = cache(_fetchStoreSettings)

export interface PublicStorefrontSettings {
    store_name: string
    support_email: string | null
    support_phone: string | null
    secondary_phone?: string | null
    whatsapp_number: string | null
    address_line1: string | null
    address_line2: string | null
    city: string | null
    state: string | null
    postal_code: string | null
    country: string | null
    social_media: Record<string, string> | null
    show_product_prices: boolean
    hidden_price_message: string
    about_cedar: string | null
}

/**
 * Public-safe storefront settings (omits internal admin/email notification fields).
 */
export const getPublicStorefrontSettings = cache(async (): Promise<PublicStorefrontSettings | null> => {
    const res = await getStoreSettings()
    if (!res.success || !res.data) return null
    const d = res.data
    return {
        store_name: d.store_name,
        support_email: d.support_email,
        support_phone: d.support_phone,
        secondary_phone: d.secondary_phone ?? null,
        whatsapp_number: d.whatsapp_number,
        address_line1: d.address_line1,
        address_line2: d.address_line2,
        city: d.city,
        state: d.state,
        postal_code: d.postal_code,
        country: d.country,
        social_media: d.social_media,
        show_product_prices: d.show_product_prices ?? true,
        hidden_price_message:
            d.hidden_price_message?.trim() ||
            'Pricing available on request. Submit a quotation enquiry to receive a customized price.',
        about_cedar: d.about_cedar,
    }
})

/**
 * Update store settings
 */
export async function updateStoreSettings(
    id: string,
    updates: UpdateStoreSettingsData
): Promise<{
    success: boolean
    data?: StoreSettings
    error?: string
}> {
    try {
        const authCheck = await requireAdmin('staff')
        if (!authCheck.authorized) {
            return { success: false, error: authCheck.error || 'Unauthorized' }
        }

        const supabase = await createServerSupabase()

        logger.info('Updating store settings', { id, updates })

        const { data, error } = await supabase
            .from('store_settings')
            .update({
                ...updates,
                updated_at: new Date().toISOString(),
            })
            .eq('id', id)
            .select()
            .single()

        if (error) {
            logger.error('Error updating store settings', {
                message: error.message,
                code: error.code,
                details: error.details,
                hint: error.hint
            })
            return { success: false, error: error.message }
        }

        revalidateTag('store-settings', 'max')
        revalidatePath('/', 'layout')
        logger.info('Store settings updated successfully')
        return { success: true, data: data as StoreSettings }
    } catch (error: any) {
        logger.error('Exception in updateStoreSettings', error)
        return { success: false, error: error.message || 'Failed to update settings' }
    }
}

/**
 * Returns non-sensitive Resend configuration status for authenticated admins.
 */
export async function getEmailServiceStatusAction(): Promise<{
    configured: boolean
}> {
    const authCheck = await requireAdmin('staff')
    if (!authCheck.authorized) {
        return { configured: false }
    }
    return { configured: Boolean(process.env.RESEND_API_KEY) }
}

/**
 * Initialize store settings (create default settings if none exist)
 */
export async function initializeStoreSettings(): Promise<{
    success: boolean
    data?: StoreSettings
    error?: string
}> {
    try {
        const supabase = await createServerSupabase()

        // Check if settings already exist
        const { data: existing } = await supabase
            .from('store_settings')
            .select('*')
            .single()

        if (existing) {
            return { success: true, data: existing as StoreSettings }
        }

        // Create default settings
        const { data, error } = await supabase
            .from('store_settings')
            .insert({
                store_name: 'Cedar Elevators',
                invoice_prefix: 'CE',
                currency: 'INR',
                timezone: 'Asia/Kolkata',
            })
            .select()
            .single()

        if (error) {
            console.error('Error initializing store settings:', error)
            return { success: false, error: error.message }
        }

        return { success: true, data: data as StoreSettings }
    } catch (error: any) {
        console.error('Error in initializeStoreSettings:', error)
        return { success: false, error: error.message || 'Failed to initialize settings' }
    }
}
// PAYMENT SETTINGS
// =====================================================

/**
 * Get payment settings
 */
export async function getPaymentSettings(): Promise<{
    success: boolean
    data?: PaymentSettings
    error?: string
}> {
    try {
        const supabase = await createServerSupabase()

        const { data, error } = await supabase
            .from('payment_settings')
            .select('*')
            .single()

        if (error) {
            console.error('Error fetching payment settings:', error)
            return { success: false, error: error.message }
        }

        return { success: true, data: data as PaymentSettings }
    } catch (error: any) {
        console.error('Error in getPaymentSettings:', error)
        return { success: false, error: error.message || 'Failed to fetch payment settings' }
    }
}

/**
 * Update payment settings
 */
export async function updatePaymentSettings(
    id: string,
    updates: UpdatePaymentSettingsData
): Promise<{
    success: boolean
    data?: PaymentSettings
    error?: string
}> {
    try {
        const supabase = await createServerSupabase()

        const { data, error } = await supabase
            .from('payment_settings')
            .update({
                ...updates,
                updated_at: new Date().toISOString(),
            })
            .eq('id', id)
            .select()
            .single()

        if (error) {
            console.error('Error updating payment settings:', error)
            return { success: false, error: error.message }
        }

        return { success: true, data: data as PaymentSettings }
    } catch (error: any) {
        console.error('Error in updatePaymentSettings:', error)
        return { success: false, error: error.message || 'Failed to update payment settings' }
    }
}

// =====================================================
// TAX SETTINGS
// =====================================================

/**
 * Get tax settings
 */
export async function getTaxSettings(): Promise<{
    success: boolean
    data?: TaxSettings
    error?: string
}> {
    try {
        const supabase = await createServerSupabase()

        const { data, error } = await supabase
            .from('tax_settings')
            .select('*')
            .single()

        if (error) {
            console.error('Error fetching tax settings:', error)
            return { success: false, error: error.message }
        }

        return { success: true, data: data as TaxSettings }
    } catch (error: any) {
        console.error('Error in getTaxSettings:', error)
        return { success: false, error: error.message || 'Failed to fetch tax settings' }
    }
}

/**
 * Update tax settings
 */
export async function updateTaxSettings(
    id: string,
    updates: UpdateTaxSettingsData
): Promise<{
    success: boolean
    data?: TaxSettings
    error?: string
}> {
    try {
        const supabase = await createServerSupabase()

        const { data, error } = await supabase
            .from('tax_settings')
            .update({
                ...updates,
                updated_at: new Date().toISOString(),
            })
            .eq('id', id)
            .select()
            .single()

        if (error) {
            console.error('Error updating tax settings:', error)
            return { success: false, error: error.message }
        }

        return { success: true, data: data as TaxSettings }
    } catch (error: any) {
        console.error('Error in updateTaxSettings:', error)
        return { success: false, error: error.message || 'Failed to update tax settings' }
    }
}

// =====================================================
// SHIPPING SETTINGS
// =====================================================

/**
 * Get shipping settings
 */
export async function getShippingSettings(): Promise<{
    success: boolean
    data?: ShippingSettings
    error?: string
}> {
    try {
        const supabase = await createServerSupabase()

        const { data, error } = await supabase
            .from('shipping_settings')
            .select('*')
            .single()

        if (error) {
            console.error('Error fetching shipping settings:', error)
            return { success: false, error: error.message }
        }

        return { success: true, data: data as ShippingSettings }
    } catch (error: any) {
        console.error('Error in getShippingSettings:', error)
        return { success: false, error: error.message || 'Failed to fetch shipping settings' }
    }
}

/**
 * Update shipping settings
 */
export async function updateShippingSettings(
    id: string,
    updates: UpdateShippingSettingsData
): Promise<{
    success: boolean
    data?: ShippingSettings
    error?: string
}> {
    try {
        const supabase = await createServerSupabase()

        const { data, error } = await supabase
            .from('shipping_settings')
            .update({
                ...updates,
                updated_at: new Date().toISOString(),
            })
            .eq('id', id)
            .select()
            .single()

        if (error) {
            console.error('Error updating shipping settings:', error)
            return { success: false, error: error.message }
        }

        return { success: true, data: data as ShippingSettings }
    } catch (error: any) {
        console.error('Error in updateShippingSettings:', error)
        return { success: false, error: error.message || 'Failed to update shipping settings' }
    }
}

// =====================================================
// SYSTEM SETTINGS
// =====================================================

/**
 * Get system settings
 */
export async function getSystemSettings(): Promise<{
    success: boolean
    data?: SystemSettings
    error?: string
}> {
    try {
        const supabase = await createServerSupabase()

        const { data, error } = await supabase
            .from('system_settings')
            .select('*')
            .single()

        if (error) {
            console.error('Error fetching system settings:', error)
            return { success: false, error: error.message }
        }

        return { success: true, data: data as SystemSettings }
    } catch (error: any) {
        console.error('Error in getSystemSettings:', error)
        return { success: false, error: error.message || 'Failed to fetch system settings' }
    }
}

/**
 * Update system settings
 */
export async function updateSystemSettings(
    id: string,
    updates: UpdateSystemSettingsData
): Promise<{
    success: boolean
    data?: SystemSettings
    error?: string
}> {
    try {
        const supabase = await createServerSupabase()

        const { data, error } = await supabase
            .from('system_settings')
            .update({
                ...updates,
                updated_at: new Date().toISOString(),
            })
            .eq('id', id)
            .select()
            .single()

        if (error) {
            console.error('Error updating system settings:', error)
            return { success: false, error: error.message }
        }

        return { success: true, data: data as SystemSettings }
    } catch (error: any) {
        console.error('Error in updateSystemSettings:', error)
        return { success: false, error: error.message || 'Failed to update system settings' }
    }
}

// Note: Individual async functions are exported above
// Import them directly instead of using a service object
// e.g., import { getStoreSettings, updateStoreSettings } from '@/lib/services/settings'



