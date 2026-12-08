/**
 * Deterministic Staging Test Cleanup Script
 *
 * Deletes ONLY records created by automated tests (`TEST-` prefix or
 * `@test.cedarelevators.local` emails). Never touches real records.
 */

import { createClient } from '@supabase/supabase-js'
import {
  assertStagingEnvironment,
  STAGING_EMAIL_DOMAIN,
  STAGING_TEST_PREFIX,
} from './staging-guard'

async function cleanupStaging() {
  const config = assertStagingEnvironment()
  const supabase = createClient(config.supabaseUrl, config.supabaseServiceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  console.log(`[cleanup-staging] Cleaning approved Staging project: ${config.projectRef}`)

  // 1. Delete test quotes & cascading child rows (items, revisions, invoices, payments)
  const { error: quoteErr } = await supabase
    .from('quotes')
    .delete()
    .ilike('requester_email', `%${STAGING_EMAIL_DOMAIN}`)
  if (quoteErr) console.warn('[cleanup-staging] quotes warning:', quoteErr.message)

  // 2. Delete test customers
  const { error: custErr } = await supabase
    .from('customers')
    .delete()
    .ilike('email', `%${STAGING_EMAIL_DOMAIN}`)
  if (custErr) console.warn('[cleanup-staging] customers warning:', custErr.message)

  // 3. Delete test admin invites
  const { error: invErr } = await supabase
    .from('admin_invites')
    .delete()
    .ilike('email', `%${STAGING_EMAIL_DOMAIN}`)
  if (invErr) console.warn('[cleanup-staging] admin_invites warning:', invErr.message)

  // 4. Delete test variants & products prefixed with TEST-
  const { error: varErr } = await supabase
    .from('product_variants')
    .delete()
    .ilike('name', `${STAGING_TEST_PREFIX}%`)
  if (varErr) console.warn('[cleanup-staging] product_variants warning:', varErr.message)

  const { error: prodErr } = await supabase
    .from('products')
    .delete()
    .ilike('name', `${STAGING_TEST_PREFIX}%`)
  if (prodErr) console.warn('[cleanup-staging] products warning:', prodErr.message)

  console.log('[cleanup-staging] Cleanup completed safely.')
}

cleanupStaging().catch((err) => {
  console.error('[cleanup-staging] Aborted:', err.message)
  process.exit(1)
})
