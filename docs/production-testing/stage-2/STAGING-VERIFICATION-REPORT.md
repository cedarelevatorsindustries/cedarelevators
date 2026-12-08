# Cedar Elevators — Stage 2.6 Staging Verification Report

**Verification Date:** 2026-12-08  
**Target Environment:** Isolated Staging Supabase (`mtvulfnznwocubnnoicv` — `cedar-elevators-staging`)  
**Production Safety Confirmation:** Production (`hbkdbrxzqaraarivudej`) was accessed **read-only** for schema metadata comparison only. Zero Production rows were copied, zero Production DDL/RLS/Storage/env changes were made, and zero deployments were triggered.

---

## 1. Migration Execution Results (Staging Only)

| Order | Migration File | Staging Result | Status |
|---|---|---|---|
| 1 | `2026120901_stage2_6_staging_schema_parity.sql` | Exit `0` (OK) | `VERIFIED` |
| 2 | `2026120902_stage2_storage_bucket_hardening.sql` | Exit `0` (OK) | `VERIFIED` |
| 3 | `2026120903_stage2_rls_hardening.sql` | Exit `0` (OK) | `VERIFIED` |
| — | `NOTIFY pgrst, 'reload schema'` | Exit `0` (OK) | `VERIFIED` |

---

## 2. Live Staging Integration Test Results (`pnpm run test:staging`)

Executed `tests/staging/rls-and-rpc.staging.test.ts` directly against live Staging (`https://mtvulfnznwocubnnoicv.supabase.co`) with automatic `afterAll` cleanup of all `TEST-` / `@test.cedarelevators.local` rows:

| Suite | Test Case | Result | Status |
|---|---|---|---|
| **D7. RLS & Storage** | Blocks `anon` from reading or modifying `reference_configs` | **PASS** | `VERIFIED` |
| **D7. RLS & Storage** | Blocks `anon` from inserting into `categories`, `subcategories`, `product_applications` | **PASS** | `VERIFIED` |
| **D7. RLS & Storage** | Blocks `anon` from reading `quotes`, `customers`, `quote_invoices`, `quote_invoice_payments`, `admin_profiles` | **PASS** | `VERIFIED` |
| **D7. RLS & Storage** | Verifies `quote-documents` is private & allows `application/pdf`, `image/jpeg`, `image/png`, `image/webp`; `business-documents` is private | **PASS** | `VERIFIED` |
| **D7b. Critical RPCs** | `resolve_or_create_customer` creates customer (`CED-CUS-*`) & deduplicates case/whitespace-normalized email | **PASS** | `VERIFIED` |
| **D7b. Critical RPCs** | `create_quote_atomic` creates quote (`CED-QT-YYMMDD-*`) + links customer atomically & returns identical quote ID on idempotency replay | **PASS** | `VERIFIED` |
| **D7b. Critical RPCs** | `increment_invoice_counter` increments daily invoice sequence monotonically & atomically | **PASS** | `VERIFIED` |
| **D7b. Critical RPCs** | `derive_variant_sku` derives canonical `JC-901-24V` format | **PASS** | `VERIFIED` |

**Totals:** **8 / 8 PASSED** (0 failed, 0 skipped, duration `2.30s`).

---

## 3. Stage 3 Readiness Verdict & Remaining Manual Operator Actions

> **STAGING VERDICT: `VERIFIED` — Staging database (`mtvulfnznwocubnnoicv`) now has full Phase 1 schema, RLS, Storage, sequence, and critical RPC parity and is READY FOR STAGE 3 (Playwright E2E Automation).**

### Remaining Manual Operator Actions (Outside Staging Scope)
1. **Upstash Staging Redis (`MANUAL ACTION REQUIRED`):** Provision a dedicated Staging Upstash Redis instance and add `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` to Vercel Preview if distributed rate-limit load testing is required.
2. **Production Rollout (`MANUAL ACTION REQUIRED` — High Priority):**
   - Set dedicated 32+ char `GUEST_QUOTE_SECRET` in Vercel Production **before** deploying Stage 2 code.
   - Review and apply the 3 ordered, Staging-verified migrations (`2026120901`, `2026120902`, `2026120903`) to Production — note that `2026120901` also fixes **2 confirmed P0 Production RPC bugs** (`resolve_or_create_customer` ambiguous `customer_reference` + missing `generate_daily_reference`/`daily_reference_counters` called by `create_quote_atomic`).
