# CEDAR ELEVATORS — PHASE 1 FINAL DATABASE HEALTH REPORT

**Project:** Cedar Elevators (`hbkdbrxzqaraarivudej`)  
**Inspection Mode:** Read-Only Verification (No DB mutations, no schema changes, no code changes)  
**Date:** 2026-12-06  

---

## Executive Summary & Overall Assessment

**Overall Database Health:** **CRITICAL (1 Security Remediation Pending)** — Data integrity, product/variant catalogue health, quotation/invoice schema, private PDF storage, and application build/tests are **HEALTHY**, but legacy `admin_users` RLS remediation (`20261206_secure_legacy_admin_users.sql`) has **not** yet been applied to the live database, leaving `admin_users` anonymously readable via PostgREST.

| Area | Status | Summary |
|---|---|---|
| 1. Database Integrity | **HEALTHY** | 0 unvalidated constraints, 0 orphan records, 0 duplicate slugs/SKUs/numbers, 0 negative stock |
| 2. Security & RLS | **CRITICAL** | `admin_users` has `rls_enabled = false` and returns rows to `anon` (`HTTP 200`); `quotes` / `quote_invoices` / `orders` return `[]` to `anon` |
| 3. Product & Variant Data | **HEALTHY** | 78 active products, 96 variants, 0 `blob:` URLs, 0 missing SKUs; 37 active products intentionally lack thumbnails |
| 4. Quotation & Invoice Data | **HEALTHY** | Clean empty state (0 demo quotes/invoices/payments), private `quote-documents` bucket (`public: false`) |
| 5. Migration Baseline | **NEEDS_MANUAL_REVIEW** | 171 remote `schema_migrations` entries vs local `supabase/migrations/` drift documented in reconciliation report |
| 6. Database Objects | **HEALTHY** | 348 indexes (0 invalid), 73 functions, 43 non-internal triggers, 4 views, 6 enums |
| 7. Application Integration | **PASS** (1 **WARNING**) | `tsc --noEmit`, `quote-module.test.mjs` (7/7), and `pnpm run build` pass; `searchCatalogueProductsForQuote` selects `thumbnail` instead of `thumbnail_url` |

---

## Detailed Findings

### [CRITICAL] Legacy `admin_users` Table Exposed to Anonymous REST Reads
- **Affected Objects:** `public.admin_users`
- **Evidence:**
  - `pg_class` inspection: `rls_enabled = false`, `rls_forced = false`.
  - Live anonymous REST probe (`GET /rest/v1/admin_users?select=*&limit=1` with `NEXT_PUBLIC_SUPABASE_ANON_KEY`): returned `HTTP 200` with `id`, `clerk_user_id`, and `email` fields.
- **Root Cause:** [20261206_secure_legacy_admin_users.sql](file:///d:/web%20development/cedarelevators/supabase/migrations/20261206_secure_legacy_admin_users.sql) exists locally but was not applied to the remote database.
- **Recommended Action:** Apply [20261206_secure_legacy_admin_users.sql](file:///d:/web%20development/cedarelevators/supabase/migrations/20261206_secure_legacy_admin_users.sql) via Supabase Management API or SQL Editor, then re-probe `GET /rest/v1/admin_users` with `anon` key to confirm `401`/`403` or `[]`.

### [WARNING] Tables with RLS Disabled (`rls_enabled = false`)
- **Affected Objects:** `admin_users` (critical above), `users`, `carts`, `cart_items`, `checkout_sessions`, `customer_meta`, `order_audit_log`, `categories`, `product_applications`, `subcategories`.
- **Evidence:** `pg_class.relrowsecurity = false` for these 10 tables; all other public tables (including `admin_profiles`, `quotes`, `quote_items`, `quote_revisions`, `quote_attachments`, `quote_notifications`, `quote_audit_log`, `quote_invoices`, `quote_invoice_items`, `quote_invoice_payments`, `orders`, `products`, `product_variants`) have `rls_enabled = true`.
- **Recommended Action:** Review `users`, `carts`, `cart_items`, `checkout_sessions`, `customer_meta`, and `order_audit_log` to enable RLS and restrict `anon` access as appropriate (public catalogue tables `categories`, `subcategories`, `product_applications` are intentionally readable).

### [WARNING] `increment_quote_counter` RPC Grants `EXECUTE` to `PUBLIC` / `anon` / `authenticated`
- **Affected Objects:** `public.increment_quote_counter`
- **Evidence:** `information_schema.routine_privileges` shows `EXECUTE` granted to `PUBLIC`, `anon`, `authenticated`, `postgres`, and `service_role`. By contrast, the new Phase 1 invoice RPCs (`increment_invoice_counter`, `record_quote_invoice_payment`, `complete_quote_invoice_deal`) grant `EXECUTE` strictly to `postgres` and `service_role`.
- **Recommended Action:** Revoke `EXECUTE` on `increment_quote_counter` from `PUBLIC`, `anon`, and `authenticated`, and grant only to `service_role`.

### [WARNING] Column Name Mismatch in `searchCatalogueProductsForQuote`
- **Affected Objects:** [quote-queries.ts](file:///d:/web%20development/cedarelevators/src/lib/actions/admin-quotes/quote-queries.ts#L459-L490)
- **Evidence:** Live `products` table uses `thumbnail_url` (confirmed by `ERROR: 42703: column "thumbnail" does not exist` during inspection), whereas `searchCatalogueProductsForQuote` selects `thumbnail` from `products`.
- **Recommended Action:** Update `searchCatalogueProductsForQuote` in [quote-queries.ts](file:///d:/web%20development/cedarelevators/src/lib/actions/admin-quotes/quote-queries.ts) to select `thumbnail_url` and map `thumbnail: p.thumbnail_url || null`.

### [NEEDS_MANUAL_REVIEW] Local vs Remote Migration History Drift
- **Affected Objects:** `supabase_migrations.schema_migrations` (171 remote entries) vs `supabase/migrations/` and [cedar-production-baseline.sql](file:///d:/web%20development/cedarelevators/supabase/schema-snapshots/cedar-production-baseline.sql).
- **Evidence:** Documented in [CEDAR_ELEVATORS_DATABASE_MIGRATION_RECONCILIATION.md](file:///d:/web%20development/cedarelevators/CEDAR_ELEVATORS_DATABASE_MIGRATION_RECONCILIATION.md); `supabase db push --remote` halts on historical mismatch.
- **Recommended Action:** Capture a fresh `pg_dump` schema snapshot into [cedar-production-baseline.sql](file:///d:/web%20development/cedarelevators/supabase/schema-snapshots/cedar-production-baseline.sql) when direct `pg_dump` connectivity is available; do not reset or rewrite remote history.

---

## Verification Evidence Summary

### 1. Database Integrity (`HEALTHY`)
- Unvalidated constraints (`NOT convalidated`): **0**
- Invalid indexes (`NOT indisvalid`): **0**
- Orphan checks (`product_variants`, `quote_items`, `quote_revisions`, `quote_attachments`, `quote_invoices`, `quote_invoice_items`, `quote_invoice_payments`): **0** across all 7 checks
- Duplicate checks (`products.slug`, `products.sku`, `product_variants.sku`, `quotes.quote_number`, `quote_invoices.invoice_number`): **0** across all 5 checks
- Negative stock (`products.stock_quantity < 0`, `product_variants.inventory_quantity < 0`): **0**

### 2. Product & Variant Data (`HEALTHY`)
- `products`: **78** total, **78** active, **0** `blob:` thumbnails, **0** `blob:` gallery URLs, **0** missing SKUs, **37** active products with `NULL` `thumbnail_url` (unchanged from [CEDAR_ELEVATORS_PHASE1_DATABASE_CLEANUP_REPORT.md](file:///d:/web%20development/cedarelevators/CEDAR_ELEVATORS_PHASE1_DATABASE_CLEANUP_REPORT.md)).
- `product_variants`: **96** total, **0** `blob:` `image_url`, **0** missing SKUs.

### 3. Quotation, Invoice & Storage (`HEALTHY`)
- All quotation/invoice/notification tables are in a clean post-cleanup empty state (`0` rows).
- Storage bucket `quote-documents`: `HTTP 200`, `public: false`, `file_size_limit: 10485760`, `allowed_mime_types: ["application/pdf"]`.
- Anonymous REST probes on `quotes`, `quote_items`, `quote_attachments`, `quote_invoices`, `quote_invoice_payments`, and `orders` all returned `[]` (0 rows exposed).

### 4. Application Integration (`PASS`)
- `pnpm exec tsc --noEmit`: **PASS** (exit code `0`)
- `node tests/quote-module.test.mjs`: **PASS** (7/7 tests passed)
- `pnpm run build` (`next build --webpack`): **PASS** (exit code `0`, 158 static/dynamic routes compiled)

---

## Remaining Actions
1. **Immediate (Security):** Apply [20261206_secure_legacy_admin_users.sql](file:///d:/web%20development/cedarelevators/supabase/migrations/20261206_secure_legacy_admin_users.sql) to lock down `public.admin_users`.
2. **Code Fix:** Update `searchCatalogueProductsForQuote` in [quote-queries.ts](file:///d:/web%20development/cedarelevators/src/lib/actions/admin-quotes/quote-queries.ts) to select `thumbnail_url` instead of `thumbnail`.
3. **Hardening:** Revoke `PUBLIC`/`anon`/`authenticated` `EXECUTE` on `increment_quote_counter`, and review RLS on `users`, `carts`, `cart_items`, `checkout_sessions`, `customer_meta`, and `order_audit_log`.
