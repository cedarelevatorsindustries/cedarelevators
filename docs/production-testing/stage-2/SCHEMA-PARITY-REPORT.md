# Cedar Elevators — Production vs Staging Schema Parity Report (Stage 2.6)

**Date:** 2026-12-08  
**Production Reference (Read-Only Introspection):** `hbkdbrxzqaraarivudej` (UNMODIFIED, ZERO DATA COPIED)  
**Staging Reference (Target):** `mtvulfnznwocubnnoicv` (`cedar-elevators-staging`)

---

## 1. Executive Parity Summary

| Metric | Production (Read-Only) | Staging Before Stage 2.6 | Staging After Stage 2.6 | Status |
|---|---|---|---|---|
| **Public Tables** | 91 | 63 | **88** *(all active Phase 1 tables present)* | `VERIFIED` |
| **Active Phase 1 Tables Missing** | — | 24 | **0** | `FIXED` |
| **Active Phase 1 Columns Missing** | — | 14 tables | **0** | `FIXED` |
| **Active Phase 1 RPCs Missing** | — | 11 | **0** | `FIXED` |
| **PostgreSQL Sequences** | 3 | 0 | **3** (`customer_reference_seq`, `order_number_seq`, `quote_number_seq`) | `FIXED` |
| **Private Storage Buckets Hardened** | 1 (`business-verification-documents` only) | 3 (`quote-documents` PDF+img, `business-documents` private, `business-verification-documents` private) | **3** | `INTENTIONAL DIFFERENCE` (Stage 2 hardening applied to Staging first) |
| **RLS Enabled on All Key Tables** | 4 tables disabled (`categories`, `subcategories`, `product_applications`, `reference_configs`) | 13/13 key tables `rls=true` | **100% of active tables `rls=true`** | `INTENTIONAL DIFFERENCE` (Stage 2 hardening applied to Staging first) |

---

## 2. Classification of All Schema Differences

### A. Required by Current Application Code — ALL `FIXED` on Staging (`2026120901_stage2_6_staging_schema_parity.sql`)

| Category | Objects Restored on Staging | Application Callers Verified | Status |
|---|---|---|---|
| **RBAC & Admin Invites (5 tables)** | `admin_invites`, `admin_roles`, `admin_permissions`, `admin_role_permissions`, `admin_profile_roles` | `src/lib/admin-auth-server.ts`, `src/lib/actions/admin-rbac.ts`, `src/lib/auth/rbac-server.ts` | `FIXED` & `VERIFIED` |
| **Catalogue Taxonomy & Junctions (6 tables)** | `applications`, `application_categories`, `category_subcategories`, `product_categories`, `product_subcategories`, `product_types` | `src/lib/actions/applications.ts`, `catalog-editor.ts`, `products/import/execute/route.ts` | `FIXED` & `VERIFIED` |
| **Customers & Inventory (2 tables)** | `customers`, `inventory_items` | `src/lib/actions/admin-customers.ts`, `/api/admin/inventory/*` | `FIXED` & `VERIFIED` |
| **Quotation Lifecycle & Guest Auth (5 tables)** | `quote_admin_responses`, `quote_email_verifications`, `quote_guest_sessions`, `quote_notifications`, `quote_revisions` | `src/lib/auth/guest-quote-auth.ts`, `admin-quotes/*`, `/quotes/track/*` | `FIXED` & `VERIFIED` |
| **CMS & Documents (6 tables)** | `policies`, `warranty_hero`, `warranty_period`, `warranty_coverage`, `warranty_claim_steps`, `documents` | `policies-cms.ts`, `warranty-cms.ts`, `documents.ts` | `FIXED` & `VERIFIED` |
| **Counters & Legacy RPC Dependency (2 tables + 3 sequences)** | `daily_reference_counters`, `users` (referenced by `resolve_or_create_customer`), `customer_reference_seq`, `order_number_seq`, `quote_number_seq` | `resolve_or_create_customer`, `create_quote_atomic` | `FIXED` & `VERIFIED` |
| **Missing Columns (14 existing tables)** | `admin_profiles`, `categories`, `collections`, `elevator_types`, `product_applications`, `product_variants`, `products`, `quote_attachments`, `quote_audit_log`, `quote_invoice_items`, `quote_invoices`, `quote_items`, `quotes`, `store_settings`, `invoice_counters` | Storefront PLP/PDP, Quote Service, Invoice & Payment Service, Admin Settings | `FIXED` & `VERIFIED` |
| **Critical RPCs (14 functions)** | `create_quote_atomic`, `resolve_or_create_customer`, `generate_daily_reference`, `increment_invoice_counter`, `increment_quote_counter`, `record_quote_invoice_payment`, `complete_quote_invoice_deal`, `inventory_adjust`, `move_subcategory`, `get_search_suggestions`, `search_products_with_tags`, `derive_variant_sku`, `generate_quote_number`, `generate_order_number` | `quote-service.ts`, `quote-invoice.ts`, `inventory.ts`, `search.ts`, `sku-generator.ts` | `FIXED` & `VERIFIED` |
| **Constraints & Unique Indexes** | `quotes_status_check` (includes `'submitted'`), nullable `quotes.user_type` & `quotes.quote_number`, unique indexes for `ON CONFLICT` on `customers(email)`, `invoice_counters(date)`, `quote_counters(date, user_type)`, `category_subcategories(category_id, subcategory_id)` | `create_quote_atomic`, `resolve_or_create_customer`, `increment_invoice_counter` | `FIXED` & `VERIFIED` |

### B. Legacy Dormant Commerce / Clerk Objects (Still Referenced Only in Redirected/Dormant Routes) — `NOT REQUIRED` for Phase 1

| Category | Objects Remaining Absent on Staging | Why Not Required | Status |
|---|---|---|---|
| **Dormant Clerk / Profile / B2B Verification Tables (6 tables)** | `business_members`, `business_verification_documents`, `business_verifications`, `businesses`, `profiles`, `user_addresses` | `/profile`, `/choose-type`, `/business-signup`, `/individual-signup` are redirected to `/products` in `src/proxy.ts`. | `NOT REQUIRED` |
| **Dormant Commerce Columns (4 tables)** | Legacy columns on `carts`, `orders`, `user_profiles`, `wishlist_items` | `/cart`, `/checkout`, `/order-confirmation`, `/track` are redirected to `/products` in `src/proxy.ts`. | `NOT REQUIRED` |
| **Dormant Commerce RPCs (2 functions)** | `create_order_from_quote`, `update_business_verification_status` | Only called by dormant checkout / legacy Clerk verification modules. | `NOT REQUIRED` |

### C. Critical Production Bugs Discovered During Staging RPC Verification (`MANUAL ACTION REQUIRED` for Production)

Live execution of `pnpm run test:staging` against Staging caught **2 silent P0 Production RPC defects** that had never been triggered in Production (because Production currently has `0` quotes and `0` customers):

1. **Ambiguous Column Reference in `resolve_or_create_customer` (`ERROR 42702`):** `UPDATE users SET customer_reference = COALESCE(customer_reference, v_ref)` collided with the function's PL/pgSQL OUT parameter `customer_reference`. **Fixed** in `2026120901_stage2_6_staging_schema_parity.sql` (`COALESCE(users.customer_reference, v_ref)`) and **`VERIFIED`** on Staging.
2. **Missing `generate_daily_reference` & `daily_reference_counters` (`ERROR 42883`):** Production's `create_quote_atomic` calls `generate_daily_reference('QT')` / `generate_daily_reference('ENQ')`, which was defined in untracked `20261205_automatic_reference_numbers.sql` and never applied to Production. **Fixed** in `2026120901_stage2_6_staging_schema_parity.sql` (with RLS enabled on `daily_reference_counters`) and **`VERIFIED`** on Staging.
