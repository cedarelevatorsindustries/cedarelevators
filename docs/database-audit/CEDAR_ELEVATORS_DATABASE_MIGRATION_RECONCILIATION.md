# CEDAR ELEVATORS — DATABASE MIGRATION RECONCILIATION

**Database:** `hbkdbrxzqaraarivudej` (`public` schema)  
**Local Migrations:** 63 SQL files in `supabase/migrations/` (plus `20261206_secure_legacy_admin_users.sql`)  
**Live Tables/Views (OpenAPI):** 86

---

## 1. Verified Drift Summary

- **29 live tables/views not created in local `supabase/migrations/`:**
  `admin_invites`, `application_categories`, `applications`, `business_members`, `business_verification_documents`, `business_verifications`, `businesses`, `cart_items_detailed`, `category_subcategories`, `checkout_analytics`, `checkout_sessions`, `documents`, `inventory_items`, `low_stock_products`, `order_audit_log`, `out_of_stock_products`, `policies`, `quote_admin_responses`, `quote_email_verifications`, `quote_guest_sessions`, `quote_notifications`, `quote_revisions`, `subcategories`, `user_addresses`, `users`, `warranty_claim_steps`, `warranty_coverage`, `warranty_hero`, `warranty_period`.
- **13 locally defined migration tables absent from live `public` OpenAPI:**
  `quote_messages`, `quote_templates`, `business_profiles`, `admin_activity_logs`, `product_attributes`, `filter_cache`, `checkout_audit_log`, `cms_policies`, `cms_pages`, `reference_configs`, `sku_category_counters`, `customers`, `daily_reference_counters`.

---

## 2. Baseline Snapshot Status

- **Blocked on Direct PostgreSQL Access:** Neither `DATABASE_URL`/`POSTGRES_URL` nor `supabase` CLI authentication for project `hbkdbrxzqaraarivudej` is present in this environment.
- **Next Step (Manual / Authenticated CLI):**
  ```powershell
  supabase login
  supabase link --project-ref hbkdbrxzqaraarivudej
  supabase db dump --schema public -f supabase/schema-snapshots/cedar-production-baseline.sql
  ```

---

## 3. Safe Future Migration Strategy

1. **Never** run `supabase db reset` or `supabase db push --force` against production.
2. **Never** rewrite or delete the 63 historical migration files.
3. Capture the live baseline via `supabase db dump` into `supabase/schema-snapshots/cedar-production-baseline.sql`.
4. All new schema changes (starting with `supabase/migrations/20261206_secure_legacy_admin_users.sql`) must be additive, versioned migrations applied via `supabase db push` (after linking) or Supabase SQL Editor with corresponding `supabase_migrations.schema_migrations` tracking.
