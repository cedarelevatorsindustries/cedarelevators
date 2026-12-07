import { cache } from 'react'
import { unstable_cache } from 'next/cache'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import type { StoreSettings } from '@/lib/types/settings'

const PUBLIC_STORE_SETTINGS_COLUMNS =
  'id, store_name, support_email, support_phone, secondary_phone, whatsapp_number, address_line1, address_line2, city, state, postal_code, country, business_hours, social_media, currency, timezone, invoice_prefix, about_cedar, homepage_promotion, show_product_prices, hidden_price_message, website_sections_meta, default_quote_validity_days, quote_terms_and_conditions, created_at, updated_at'

const _getCachedPublicStoreSettings = unstable_cache(
  async (): Promise<StoreSettings | null> => {
    try {
      const supabase = createServerSupabaseClient()
      if (!supabase) return null

      const { data, error } = await supabase
        .from('store_settings')
        .select(PUBLIC_STORE_SETTINGS_COLUMNS)
        .limit(1)
        .maybeSingle()

      if (error || !data) return null

      return {
        ...data,
        show_product_prices: data.show_product_prices ?? true,
        hidden_price_message:
          data.hidden_price_message?.trim() ||
          'Pricing available on request. Submit a quotation enquiry to receive a customized price.',
      } as unknown as StoreSettings
    } catch {
      return null
    }
  },
  ['public-store-settings'],
  {
    revalidate: 300,
    tags: ['store-settings'],
  }
)

/**
 * Cookie-free, request-deduplicated + Next Data Cached public store settings.
 * Safe for static / ISR storefront routes without forcing dynamic SSR.
 */
export const getPublicStoreSettings = cache(async (): Promise<StoreSettings | null> => {
  return _getCachedPublicStoreSettings()
})

/**
 * Cached global storefront price visibility flag (eliminates repeated `store_settings` queries).
 */
export const getGlobalShowPricesCached = cache(async (): Promise<boolean> => {
  const settings = await getPublicStoreSettings()
  return settings?.show_product_prices ?? true
})
