# CEDAR ELEVATORS — PHASE 1 DATABASE REMEDIATION REPORT

**Project:** Cedar Elevators (`hbkdbrxzqaraarivudej`)  
**Source of Truth:** [CEDAR_ELEVATORS_PHASE1_FINAL_DATABASE_HEALTH_REPORT.md](file:///d:/web%20development/cedarelevators/CEDAR_ELEVATORS_PHASE1_FINAL_DATABASE_HEALTH_REPORT.md)  
**Date:** 2026-12-06  

---

## 1. Summary of Changes & Migrations Applied

| Issue | Remediation | Migration / File | Live Status |
|---|---|---|---|
| **Critical: `admin_users` RLS disabled & exposed to `anon`** | Applied RLS enablement + `REVOKE ALL FROM anon, PUBLIC`; preserved legacy row (`1` row) and `admin_profiles` (`1` row) | [20261206_secure_legacy_admin_users.sql](file:///d:/web%20development/cedarelevators/supabase/migrations/20261206_secure_legacy_admin_users.sql) | **APPLIED & VERIFIED** |
| **Quotation product search (`thumbnail` vs `thumbnail_url`)** | Verified `searchCatalogueProductsForQuote` selects `thumbnail_url` and maps `thumbnail: p.thumbnail_url \|\| null` | [quote-queries.ts](file:///d:/web%20development/cedarelevators/src/lib/actions/admin-quotes/quote-queries.ts#L464-L497) | **VERIFIED** |
| **`increment_quote_counter` RPC open to `PUBLIC` / `anon` / `authenticated`** | Revoked `EXECUTE` from `PUBLIC`, `anon`, `authenticated`; granted `EXECUTE` strictly to `service_role` (retaining `postgres` owner) | [20261206_phase1_security_remediation.sql](file:///d:/web%20development/cedarelevators/supabase/migrations/20261206_phase1_security_remediation.sql) | **APPLIED & VERIFIED** |
| **Six confidential tables with RLS disabled** (`users`, `carts`, `cart_items`, `checkout_sessions`, `customer_meta`, `order_audit_log`) | Verified all browser queries use server actions/API routes (`service_role`); enabled RLS, revoked `anon`/`PUBLIC` grants, and added `service_role` policies (preserving existing `authenticated_*` policies on `carts` & `cart_items`) | [20261206_phase1_security_remediation.sql](file:///d:/web%20development/cedarelevators/supabase/migrations/20261206_phase1_security_remediation.sql) | **APPLIED & VERIFIED** |

*(Public catalogue tables `products`, `product_variants`, `categories`, `subcategories`, and `product_applications` were left accessible for storefront queries.)*

---

## 2. Live Verification Results

### Database & RLS (`pg_class` & `information_schema.routine_privileges`)
- `rls_enabled = true` verified on: `admin_users`, `admin_profiles`, `users`, `carts`, `cart_items`, `checkout_sessions`, `customer_meta`, `order_audit_log`, `products`.
- `admin_users` legacy row count: `1` (preserved); `admin_profiles` active row count: `1` (intact).
- RPC `EXECUTE` grants on `increment_quote_counter`, `increment_invoice_counter`, `record_quote_invoice_payment`, and `complete_quote_invoice_deal`: strictly `postgres` and `service_role`.

### Live Anonymous REST & RPC Probes (`NEXT_PUBLIC_SUPABASE_ANON_KEY`)
| Target | HTTP Status | Result |
|---|---:|---|
| `GET /rest/v1/admin_users` | `401` (`42501`) | Blocked (`permission denied`) |
| `GET /rest/v1/admin_profiles` | `200` | `[]` (0 rows exposed) |
| `GET /rest/v1/users` | `401` (`42501`) | Blocked (`permission denied`) |
| `GET /rest/v1/carts` | `401` (`42501`) | Blocked (`permission denied`) |
| `GET /rest/v1/cart_items` | `401` (`42501`) | Blocked (`permission denied`) |
| `GET /rest/v1/checkout_sessions` | `401` (`42501`) | Blocked (`permission denied`) |
| `GET /rest/v1/customer_meta` | `401` (`42501`) | Blocked (`permission denied`) |
| `GET /rest/v1/order_audit_log` | `401` (`42501`) | Blocked (`permission denied`) |
| `POST /rest/v1/rpc/increment_quote_counter` | `401` (`42501`) | Blocked (`permission denied`) |
| `GET /rest/v1/products` | `200` | Public catalogue accessible |

---

## 3. Application Build & Test Results

- `pnpm exec tsc --noEmit`: **PASS** (exit code `0`)
- `node tests/quote-module.test.mjs`: **PASS** (7/7 tests passed)
- `pnpm run build` (`next build --webpack`): **PASS** (exit code `0`, 158 routes compiled)
