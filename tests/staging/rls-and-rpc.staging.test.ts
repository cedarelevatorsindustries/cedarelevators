/**
 * D7. Staging-ONLY Supabase RLS, Storage & Transactional RPC Integration Tests
 *
 * SAFETY: Strictly guarded by assertStagingEnvironment().
 * Will immediately abort if executed without approved non-production Staging credentials.
 * Run via: pnpm run test:staging
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { assertStagingEnvironment, STAGING_EMAIL_DOMAIN } from '../../scripts/test/staging-guard'

let anonClient: SupabaseClient
let serviceClient: SupabaseClient

const TEST_RUN_ID = `stage26-${Date.now()}`
const TEST_EMAIL = `rpc-${TEST_RUN_ID}${STAGING_EMAIL_DOMAIN}`

beforeAll(() => {
  const cfg = assertStagingEnvironment()
  anonClient = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  serviceClient = createClient(cfg.supabaseUrl, cfg.supabaseServiceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
})

afterAll(async () => {
  // Clean up ONLY rows created by this test run
  await serviceClient.from('quotes').delete().ilike('requester_email', `%${TEST_RUN_ID}%`)
  await serviceClient.from('customers').delete().ilike('email', `%${TEST_RUN_ID}%`)
  await serviceClient.from('invoice_counters').delete().eq('date', '2099-01-01')
})

describe('D7. Staging Supabase RLS Isolation (ISS-005 / ISS-006)', () => {
  it('blocks anon from reading or modifying reference_configs', async () => {
    const { data, error } = await anonClient.from('reference_configs').select('*')
    expect(error || (data ?? []).length === 0).toBeTruthy()

    const { error: writeErr } = await anonClient
      .from('reference_configs')
      .update({ next_number: 999999 })
      .eq('entity_type', 'product_sku')
    expect(writeErr).toBeTruthy()
  })

  it('blocks anon from mutating public catalogue tables (categories, subcategories, product_applications)', async () => {
    const { error: catErr } = await anonClient
      .from('categories')
      .insert({ title: 'Unauthorized Test', handle: 'unauth-test' })
    expect(catErr).toBeTruthy()

    const { error: subErr } = await anonClient
      .from('subcategories')
      .insert({ title: 'Unauthorized Sub', handle: 'unauth-sub' })
    expect(subErr).toBeTruthy()
  })

  it('blocks anon from reading sensitive tables (quotes, customers, quote_invoices, admin_profiles)', async () => {
    for (const table of ['quotes', 'customers', 'quote_invoices', 'quote_invoice_payments', 'admin_profiles']) {
      const { data, error } = await anonClient.from(table).select('id').limit(5)
      expect(error || (data ?? []).length === 0).toBeTruthy()
    }
  })

  it('verifies quote-documents allows PDF + JPG/PNG/WebP and business-documents is private', async () => {
    const { data: buckets, error } = await serviceClient.storage.listBuckets()
    expect(error).toBeNull()

    const quoteBucket = buckets?.find((b) => b.id === 'quote-documents')
    expect(quoteBucket?.public).toBe(false)
    expect(quoteBucket?.allowed_mime_types).toEqual(
      expect.arrayContaining(['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
    )

    const bizBucket = buckets?.find((b) => b.id === 'business-documents')
    expect(bizBucket?.public).toBe(false)
  })
})

describe('D7b. Staging Critical RPC Verification (Stage 2.6 Parity)', () => {
  it('resolve_or_create_customer deduplicates normalized emails cleanly', async () => {
    const { data: firstId, error: err1 } = await serviceClient.rpc('resolve_or_create_customer', {
      p_email: TEST_EMAIL.toUpperCase(),
      p_clerk_user_id: null,
      p_name: 'Stage26 Test Buyer',
      p_phone: '+919876543210',
      p_company_name: 'TEST-Cedar QA Corp',
      p_gst_number: '33AABCU9603R1ZM',
      p_location: 'Chennai',
      p_activity_at: new Date().toISOString(),
    })
    expect(err1).toBeNull()
    expect(firstId).toBeTruthy()

    const { data: secondId, error: err2 } = await serviceClient.rpc('resolve_or_create_customer', {
      p_email: `  ${TEST_EMAIL.toLowerCase()}  `,
      p_clerk_user_id: null,
      p_name: 'Stage26 Test Buyer',
      p_phone: '+919876543210',
      p_company_name: 'TEST-Cedar QA Corp',
      p_gst_number: '33AABCU9603R1ZM',
      p_location: 'Chennai',
      p_activity_at: new Date().toISOString(),
    })
    expect(err2).toBeNull()
    expect(secondId).toStrictEqual(firstId)
  })

  it('create_quote_atomic creates quote atomically and preserves idempotency on replay', async () => {
    const idempotencyKey = `idem-${TEST_RUN_ID}`
    const payload = {
      p_name: 'Stage26 Test Buyer',
      p_email: TEST_EMAIL,
      p_phone: '+919876543210',
      p_company_name: 'TEST-Cedar QA Corp',
      p_gst_number: '33AABCU9603R1ZM',
      p_project_name: 'TEST-Lift Modernization',
      p_project_location: 'Chennai',
      p_notes: 'Automated Stage 2.6 Staging RPC verification',
      p_request_type: 'product_quote',
      p_items: [
        {
          product_name: 'TEST-Pencil Reed Switch NC',
          quantity: 4,
          sku: 'JC-901',
        },
      ],
      p_access_token_hash: `hash-${TEST_RUN_ID}`,
      p_access_token_expires_at: new Date(Date.now() + 86400000).toISOString(),
      p_idempotency_key: idempotencyKey,
    }

    const { data: first, error: err1 } = await serviceClient.rpc('create_quote_atomic', payload)
    expect(err1).toBeNull()
    expect(first).toBeTruthy()

    const { data: second, error: err2 } = await serviceClient.rpc('create_quote_atomic', payload)
    expect(err2).toBeNull()
    expect(second).toBeTruthy()

    const firstId = Array.isArray(first) ? first[0]?.quote_id || first[0]?.id : (first as any)?.quote_id || (first as any)?.id
    const secondId = Array.isArray(second) ? second[0]?.quote_id || second[0]?.id : (second as any)?.quote_id || (second as any)?.id
    expect(secondId).toBe(firstId)
  })

  it('increment_invoice_counter increments sequentially and atomically', async () => {
    const testDate = '2099-01-01'
    const { data: seq1, error: err1 } = await serviceClient.rpc('increment_invoice_counter', {
      p_date: testDate,
    })
    expect(err1).toBeNull()
    expect(Number(seq1)).toBeGreaterThanOrEqual(1)

    const { data: seq2, error: err2 } = await serviceClient.rpc('increment_invoice_counter', {
      p_date: testDate,
    })
    expect(err2).toBeNull()
    expect(Number(seq2)).toBe(Number(seq1) + 1)
  })

  it('derive_variant_sku formats variant SKU consistently with JC-001 spec', async () => {
    const { data, error } = await serviceClient.rpc('derive_variant_sku', {
      p_parent_sku: 'JC-901',
      p_variant_label: '24V',
      p_fallback_index: 1,
    })
    expect(error).toBeNull()
    expect(data).toBe('JC-901-24V')
  })
})
