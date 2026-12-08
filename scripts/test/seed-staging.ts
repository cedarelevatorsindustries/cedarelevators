/**
 * Deterministic Staging Test Seed Script
 *
 * Usage (Staging ONLY):
 *   CEDAR_ALLOW_STAGING_SEED=true \
 *   APPROVED_STAGING_SUPABASE_REF=<staging-ref> \
 *   STAGING_SUPABASE_URL=https://<staging-ref>.supabase.co \
 *   STAGING_SUPABASE_ANON_KEY=... \
 *   STAGING_SUPABASE_SERVICE_ROLE_KEY=... \
 *   pnpm exec tsx scripts/test/seed-staging.ts
 *
 * Safety: Refuses to run if target resembles Production. Only creates
 * deterministic records prefixed with `TEST-` / `@test.cedarelevators.local`.
 */

import { createClient } from '@supabase/supabase-js'
import {
  assertStagingEnvironment,
  STAGING_EMAIL_DOMAIN,
  STAGING_TEST_PREFIX,
} from './staging-guard'

const SEED_PRODUCTS = [
  {
    name: `${STAGING_TEST_PREFIX}Pencil Reed Switch NC`,
    slug: 'test-pencil-reed-switch-nc',
    sku: 'JC-901',
    short_description: 'Deterministic staging fixture for single-variant quotation tests.',
    price: 220,
    stock_quantity: 50,
    status: 'active',
  },
  {
    name: `${STAGING_TEST_PREFIX}Door Sensor Curtain`,
    slug: 'test-door-sensor-curtain',
    sku: 'JC-902',
    short_description: 'Deterministic staging fixture for multi-item quotation tests.',
    price: 3300,
    stock_quantity: 25,
    status: 'active',
  },
  {
    name: `${STAGING_TEST_PREFIX}Elevator Contactor Multi-Voltage`,
    slug: 'test-elevator-contactor',
    sku: 'JC-903',
    short_description: 'Deterministic staging fixture for stock deduction & insufficient-stock tests.',
    price: 1800,
    stock_quantity: 12,
    status: 'active',
  },
]

async function seedStaging() {
  const config = assertStagingEnvironment()
  const supabase = createClient(config.supabaseUrl, config.supabaseServiceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  console.log(`[seed-staging] Connected to approved Staging project: ${config.projectRef}`)

  for (const product of SEED_PRODUCTS) {
    const { data: upserted, error } = await supabase
      .from('products')
      .upsert(product, { onConflict: 'slug' })
      .select('id, sku, slug')
      .single()

    if (error) {
      throw new Error(`Failed seeding product ${product.slug}: ${error.message}`)
    }

    // Seed deterministic variants for JC-903 (stock 10 and stock 2 for Workflow 5)
    if (product.sku === 'JC-903' && upserted) {
      const variants = [
        {
          product_id: upserted.id,
          name: `${STAGING_TEST_PREFIX}24V Coil`,
          variant_title: `${STAGING_TEST_PREFIX}24V Coil`,
          sku: 'JC-903-24V',
          price: 1800,
        },
        {
          product_id: upserted.id,
          name: `${STAGING_TEST_PREFIX}230V Coil`,
          variant_title: `${STAGING_TEST_PREFIX}230V Coil`,
          sku: 'JC-903-230V',
          price: 1950,
        },
      ]

      for (const variant of variants) {
        const { error: vErr } = await supabase
          .from('product_variants')
          .upsert(variant, { onConflict: 'sku' })
        if (vErr) {
          throw new Error(`Failed seeding variant ${variant.sku}: ${vErr.message}`)
        }
      }
    }
  }

  console.log(
    `[seed-staging] Seeded ${SEED_PRODUCTS.length} deterministic TEST- products (domain: ${STAGING_EMAIL_DOMAIN}).`
  )
}

seedStaging().catch((err) => {
  console.error('[seed-staging] Aborted:', err.message)
  process.exit(1)
})
