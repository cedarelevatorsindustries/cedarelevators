# Cedar Elevators — Migration History & Drift Review Report (Stage 2.6)

**Date:** 2026-12-08  
**Scope:** Root-cause analysis of all 23 historical migration replay warnings observed in Stage 2.5, deterministic ordering of Stage 2/2.6 migrations, and additive parity strategy.

---

## 1. Root Cause of the 23 Historical Replay Warnings

When replaying all 73 files in `supabase/migrations/` onto a clean Staging database in Stage 2.5, `50/73` succeeded and `23` raised warnings. Inspection confirmed 4 root-cause patterns:

| Pattern | Example Files | Root Cause | Classification | Resolution |
|---|---|---|---|---|
| **1. Out-of-order helper dependency** | `000_create_quotes_schema.sql`, `001_simplify_quote_statuses.sql`, `002_add_quote_audit_log.sql`, `006_add_admin_roles.sql`, `20260116_add_quote_*.sql` | `000_create_quotes_schema.sql` calls `update_updated_at_column()` which was only created later in `002_create_ecommerce_schema.sql`, cascading into `relation "quotes" does not exist`. | Required by current application | Resolved cleanly in `2026120901_stage2_6_staging_schema_parity.sql` (`FIXED`) |
| **2. Untracked manual Production DDL** | `20261130_custom_rbac_and_delegated_invites.sql`, `20261205_automatic_reference_numbers.sql`, `20261207_customers_module.sql`, `20260105_junction_tables_for_products.sql`, `20260105_unique_names_for_csv_import.sql` | Base tables (`applications`, `admin_invites`, `users`, `quotes.requester_email`) were created manually in Supabase Studio on Production rather than via tracked SQL files. | Required by current application | All active tables, columns, indexes, sequences, and RPCs consolidated idempotently into `2026120901_stage2_6_staging_schema_parity.sql` (`FIXED`) |
| **3. Legacy extension/operator class drift** | `015_create_filter_infrastructure.sql` | GIN text index required `pg_trgm` extension (`gin_trgm_ops`). | Legacy / Search | `CREATE EXTENSION IF NOT EXISTS pg_trgm` added at top of `2026120901_stage2_6_staging_schema_parity.sql` (`FIXED`) |
| **4. Obsolete/Legacy schema references** | `003_create_rbac_system.sql`, `005_performance_indexes.sql`, `20251230_align_store_settings.sql`, `20260117_create_cms_pages.sql` (`public.admins`, `store_email`, legacy `verification_documents.user_id`) | Superseded by newer `admin_profiles`, `store_settings`, and `cms_pages` migrations. | Obsolete / Superseded | `NOT REQUIRED` (do not modify historical files; superseded tables already match Production) |

---

## 2. Deterministic Ordering of Stage 2 / 2.6 Migrations (`VERIFIED`)

Previously, two Stage 2 migrations shared the ambiguous `20261209_` date prefix. They have been renamed with strict, deterministic sequence prefixes:

1. `supabase/migrations/2026120901_stage2_6_staging_schema_parity.sql`
   - Additive `CREATE TABLE IF NOT EXISTS` (24 active tables + `daily_reference_counters` + `users`), `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` (15 tables), 3 sequences, `ON CONFLICT` unique indexes, `quotes` constraints, public read-only RLS policies for storefront tables, and 14 critical RPCs (including the 2 P0 RPC fixes).
2. `supabase/migrations/2026120902_stage2_storage_bucket_hardening.sql`
   - Updates `quote-documents` MIME types (PDF + JPG/PNG/WebP), sets `business-documents` and `business-verification-documents` to `public = false`, removes any `anon`/`public` SELECT policies on private buckets.
3. `supabase/migrations/2026120903_stage2_rls_hardening.sql`
   - Enables RLS on `categories`, `subcategories`, `product_applications`, `reference_configs`; revokes `anon`/`authenticated` on `reference_configs` and `anon` on service-role-only invoice/admin tables.

All 3 migrations are **additive, idempotent, and safe** to replay sequentially on Staging (verified with `0` errors) and ready for operator review before Production rollout.
