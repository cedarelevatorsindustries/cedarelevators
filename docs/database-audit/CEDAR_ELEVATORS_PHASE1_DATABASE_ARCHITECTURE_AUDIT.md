# CEDAR ELEVATORS — PHASE 1: DATABASE ARCHITECTURE, HEALTH & DATA QUALITY AUDIT (TASK 1)

**Audit Type:** Strictly Read-Only Live Schema, Data Quality, RLS, Migration Drift & Code Cross-Reference Audit  
**Database:** Supabase PostgreSQL (`hbkdbrxzqaraarivudej`, `public` schema via PostgREST OpenAPI + REST API)  
**Scope:** Phase 1 Product Catalogue, Guest Quotations, Enquiries, Admin Portal & Website CMS

---

## 1. Executive Summary

A read-only audit of the live Cedar Elevators Supabase database and Next.js 16 codebase inspected **86 live `public` tables/views**, **985 columns**, **1,216 total records**, and **44 live RPC endpoints**, cross-referenced against **63 local SQL migration files** (`supabase/migrations/`) and all `src/` `.from()` / `.rpc()` calls.

### Key Findings
1. **Critical Security Finding (`admin_users`):** The legacy Clerk-era `admin_users` table returns **HTTP 200 with 1 row** (`email`, `clerk_user_id`, `role`, `full_name`) to the **anonymous** `anon` key. Active Phase 1 admin auth uses `admin_profiles` (0 rows exposed to `anon`).
2. **Zero Parent-Child Orphans in Quotations:** All **13** `quote_items` and **6** `quote_revisions` link cleanly to the **11** `quotes` (`0` orphans).
3. **Product Image Data Quality:** **5** `products` (`juction-with-inspection-box`, `limit-switch-nc`, `inspection-box`, `door-closer`, `display-cable`) have temporary browser `blob:` URLs in `thumbnail_url`; **37** products have null/empty `thumbnail_url`.
4. **Significant Schema & Migration Drift:** **29** live tables/views in `public` have no `CREATE TABLE` in local `supabase/migrations/` (created directly via Supabase SQL Editor), while **13** tables defined in local migrations do not exist in live `public` OpenAPI.

---

## 2. Live Database Overview

| Metric | Verified Count |
|---|---:|
| Live `public` tables & views | **86** |
| Total columns across `public` | **985** |
| Total records across all tables | **1,216** |
| Live `public` RPC endpoints | **44** |
| Local SQL migration files (`supabase/migrations/`) | **63** |

*Note on Inspection Scope:* Live table/column/PK/FK/RPC/row-count/anon-RLS data was verified directly against the live Supabase PostgREST OpenAPI & REST endpoints. Internal PostgreSQL catalog views (`pg_indexes`, `pg_trigger`, `pg_policies` definitions) are not exposed over PostgREST without direct `psql` credentials, so index/trigger/policy counts in the CSVs reflect `supabase/migrations/` definitions plus live `anon` REST probing.

---

## 3. Current Schema Architecture & Table Classification

| Classification | Count | Summary |
|---|---:|---|
| `ACTIVE_PHASE_1` | **46** | Catalogue (`products`, `product_variants`, `categories`, `subcategories`, `applications`, `elevator_types`, `collections`, `banners`, `banner_slides` + junctions), Quotations (`quotes`, `quote_items`, `quote_revisions`, `quote_attachments`, `quote_audit_log`, `quote_baskets`, `quote_counters`, `quote_email_verifications`, `quote_guest_sessions`, `quote_notifications`, `quote_admin_responses`), Admin & CMS (`admin_profiles`, `admin_roles`, `admin_permissions`, `admin_role_permissions`, `admin_profile_roles`, `admin_invites`, `admin_notifications`, `admin_settings`, `store_settings`, `system_settings`, `pricing_settings`, `policies`, `warranty_*`, `why_choose_*`) |
| `PHASE_2` | **34** | Deferred commerce & B2B (`carts`, `cart_items`, `cart_items_detailed`, `cart_locks`, `orders`, `order_items`, `order_audit_log`, `order_status_history`, `checkout_*`, `payment_*`, `tax_settings`, `shipping_settings`, `pickup_locations`, `businesses`, `business_*`, `verification_*`, `inventory_*`, `low_stock_products`, `out_of_stock_products`, `user_profiles`, `user_addresses`, `user_favourites`, `wishlist*`, `recently_viewed`, `product_reviews`, `customer_*`, `user_notes`) |
| `LEGACY` | **5** | `admin_users` (Clerk-era, 1 row exposed to `anon`), `users`, `profiles`, `documents`, `product_types` |
| `SUPPORTING` | **1** | `audit_logs` |

Full table-by-table matrix: [database-table-usage-matrix.csv](file:///d:/web%20development/cedarelevators/database-table-usage-matrix.csv)  
Full 985-column schema: [database-schema-inventory.csv](file:///d:/web%20development/cedarelevators/database-schema-inventory.csv)

---

## 4. Data Quality Findings

| Severity | Table | Affected | Finding & Remediation |
|---|---|---:|---|
| **CRITICAL** | `admin_users` | 1 row | Readable by `anon` key (`email`, `clerk_user_id`, `role`). Restrict RLS or retire after confirming `admin_profiles` is sole active admin table. |
| **MEDIUM** | `products` | 5 rows | `thumbnail_url` contains temporary `blob:https://admin.cedarelevator.com/...` strings. Re-upload via Admin Product Editor. |
| **LOW** | `products` | 37 rows | Null/empty `thumbnail_url` (draft/unimaged items). Review in Admin → Products. |
| **INFO** | `quote_items`, `quote_revisions` | 0 orphans | All 13 `quote_items` and 6 `quote_revisions` reference valid `quotes`. |

Full report: [database-data-quality-report.csv](file:///d:/web%20development/cedarelevators/database-data-quality-report.csv)

---

## 5. Relationships, Indexes & Database Objects

- **Primary & Foreign Keys:** Catalogued in [database-relationships-inventory.csv](file:///d:/web%20development/cedarelevators/database-relationships-inventory.csv). Core catalogue uses clean junction tables (`product_categories`, `product_subcategories`, `product_applications`, `product_elevator_types`, `product_collections`) and `product_variants.product_id -> products.id`.
- **Indexes:** Migration-defined indexes catalogued in [database-index-inventory.csv](file:///d:/web%20development/cedarelevators/database-index-inventory.csv).
- **Functions, Triggers, Views & Enums:** All **44** live RPC endpoints plus migration triggers/views/enums are catalogued in [database-objects-inventory.csv](file:///d:/web%20development/cedarelevators/database-objects-inventory.csv).

---

## 6. RLS & Security Audit

- **Critical Exposure:** `admin_users` allows anonymous `SELECT` (1 row exposed).
- **Protected Tables:** `quotes`, `quote_items`, `quote_revisions`, `quote_attachments`, `admin_profiles`, `orders`, `businesses` all return `0` rows to `anon` (RLS active).
- **Public Read Tables:** `banners` (1), `store_settings` (1), `shipping_settings` (1), `tax_settings` (1), `pickup_locations` (1), `product_reviews` (1), `warranty_*`, `why_choose_*`.

Full table-by-table RLS probe: [database-rls-security-audit.csv](file:///d:/web%20development/cedarelevators/database-rls-security-audit.csv)

---

## 7. Migration History & Schema Drift

- **Local migrations:** `63` SQL files in `supabase/migrations/`.
- **29 live tables/views not created in local migrations:** `admin_invites`, `application_categories`, `applications`, `business_members`, `business_verification_documents`, `business_verifications`, `businesses`, `cart_items_detailed`, `category_subcategories`, `checkout_analytics`, `checkout_sessions`, `documents`, `inventory_items`, `low_stock_products`, `order_audit_log`, `out_of_stock_products`, `policies`, `quote_admin_responses`, `quote_email_verifications`, `quote_guest_sessions`, `quote_notifications`, `quote_revisions`, `subcategories`, `user_addresses`, `users`, `warranty_claim_steps`, `warranty_coverage`, `warranty_hero`, `warranty_period`.
- **13 migration tables absent from live `public`:** `quote_messages`, `quote_templates`, `business_profiles`, `admin_activity_logs`, `product_attributes`, `filter_cache`, `checkout_audit_log`, `cms_policies`, `cms_pages`, `reference_configs`, `sku_category_counters`, `customers`, `daily_reference_counters`.
- **Recommendation:** In Task 2, capture a clean baseline schema dump from the linked production project (`supabase db pull` / `pg_dump --schema-only`) rather than running `db reset` or `db push`.

---

## 8. Cleanup Priorities & Safe Recommendations

1. **CRITICAL (`admin_users`):** Immediately lock down RLS (revoke anon `SELECT`) or drop legacy `admin_users` after verifying no active Phase 1 code depends on it (`admin_profiles` is the active table).
2. **MEDIUM (`products` `blob:` URLs):** Re-upload thumbnails for the 5 affected products via Admin → Products.
3. **NEEDS_REVIEW (Schema Drift & Legacy Tables):** Baseline `supabase/migrations/` against live production and review `LEGACY` (`users`, `profiles`, `documents`, `product_types`) before any removal.
4. **MUST_PRESERVE (`PHASE_2`):** Keep all 34 Phase 2 tables intact.

Full prioritized action list: [database-cleanup-recommendations.csv](file:///d:/web%20development/cedarelevators/database-cleanup-recommendations.csv)
