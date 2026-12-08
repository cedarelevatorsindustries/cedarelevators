# 01 — Stage 2 Security Remediation Report

**Programme Stage:** Stage 2 — P0/P1 Security Remediation, Staging Preparation & Automated Testing Foundation  
**Date:** 2026-12-08  
**Production Safety Status:** Zero changes applied to Production database, Production Storage buckets, Vercel Production environment variables, or Production deployment.

---

## 1. Remediated Vulnerabilities Summary

| Issue ID | Severity | Vulnerability | Status | Regression Evidence |
|---|---|---|---|---|
| **ISS-001 / SEC-01** | **P0** | Unauthenticated Admin API routes (incl. service-role bulk product import, filter attributes, analytics, reports, mutating GET `update-collections-location`, bare `getUser()` on `/api/admin/orders*`) | `LOCALLY VERIFIED` | `tests/security/admin-api-auth-matrix.test.ts` (76 tests: `401` unauth, `403` missing permission, authorized pass, `410` retired route) |
| **ISS-002 / SEC-02** | **P0** | Unauthenticated service-role Server Actions across 10 modules (`banner-slides`, `applications`, `collections`, `elevator-types`, `subcategories`, `policies-cms`, `warranty-cms`, `why-choose-cms`, `admin-cms`, `sku-generator`) + silent `createAdminClient()` fallback in `ensureSupabase()` | `LOCALLY VERIFIED` | `tests/security/server-actions-auth.test.ts` (56 tests proving auth denial occurs BEFORE `createAdminClient()` is invoked) |
| **ISS-003 / SEC-03** | **P0** | `quote-documents` Storage bucket restricts MIME to `application/pdf` only, breaking visiting-card JPG/PNG/WebP uploads | `IMPLEMENTED` / `PRODUCTION ACTION REQUIRED` | Additive migration `supabase/migrations/20261209_stage2_storage_bucket_hardening.sql` + `tests/integration/guest-quotes-and-attachments.test.ts` + `tests/staging/rls-and-rpc.staging.test.ts` |
| **ISS-004 / SEC-03** | **P1** | `business-documents` Storage bucket configured `public: true` | `IMPLEMENTED` / `PRODUCTION ACTION REQUIRED` | Additive migration `supabase/migrations/20261209_stage2_storage_bucket_hardening.sql` sets `public = false` & strips anon SELECT policies |
| **ISS-005 / ISS-006 / SEC-04** | **P1** | 4 tables with RLS disabled (`categories`, `subcategories`, `product_applications`, `reference_configs`); 5 service-role-only tables undocumented (`quote_invoices*`, `invoice_counters`, `admin_users`) | `IMPLEMENTED` / `PRODUCTION ACTION REQUIRED` | Additive migration `supabase/migrations/20261209_stage2_rls_hardening.sql` + Staging RLS suite `tests/staging/rls-and-rpc.staging.test.ts` |
| **ISS-007 / SEC-05** | **P1** | 7 Admin API routes relying on legacy `@clerk/nextjs` auth (`business-verifications/[id]`, `elevator-types/[id]*`, `export/products`, `import/products`, `inventory/{low-stock,stats}`) | `LOCALLY VERIFIED` | Migrated to Supabase `requirePermission()` + `Cache-Control: private, no-store`; verified in `admin-api-auth-matrix.test.ts` |
| **ISS-008 / SEC-06** | **P1** | Missing `GUEST_QUOTE_SECRET` falling back to `SUPABASE_SERVICE_ROLE_KEY` (cryptographic key reuse) | `LOCALLY VERIFIED` / `PRODUCTION ACTION REQUIRED` | `src/lib/auth/guest-quote-secret.ts` (fail-closed in production, >=32 chars, never reuses service role key) + `tests/unit/business-logic.test.ts` |
| **Cron Fail-Open Hardening** | **P1** | `GET /api/cron/quotes/expiry` skipped auth check if `CRON_SECRET` env var was unset | `LOCALLY VERIFIED` | Hardened to fail-closed (`!cronSecret || authHeader !== ...` -> `401`); verified in `admin-api-auth-matrix.test.ts` |

---

## 2. Files Changed for Security Remediation

### Admin API Routes (17 files)
- `src/app/api/admin/products/import/execute/route.ts` (`products.create`)
- `src/app/api/admin/products/import/preview/route.ts` (`products.create`)
- `src/app/api/admin/products/import/template/route.ts` (`products.view`)
- `src/app/api/admin/filter-attributes/route.ts` (`products.view` / `products.edit`)
- `src/app/api/admin/filter-attributes/[id]/route.ts` (`products.edit` / `products.delete`)
- `src/app/api/admin/reports/generate/route.ts` (`dashboard.analytics`)
- `src/app/api/admin/analytics/sales/route.ts` (`dashboard.analytics`)
- `src/app/api/admin/analytics/products/route.ts` (`dashboard.analytics`)
- `src/app/api/admin/analytics/customers/route.ts` (`dashboard.analytics`)
- `src/app/api/admin/templates/[type]/route.ts` (`products.view`)
- `src/app/api/admin/update-collections-location/route.ts` (retired -> `410 Gone`, 0 callers)
- `src/app/api/admin/business-verifications/[id]/route.ts` (`customers.view` / `quotes.review`, migrated off Clerk)
- `src/app/api/admin/elevator-types/[id]/route.ts` (`products.view` / `catalogue.elevator_types`, migrated off Clerk)
- `src/app/api/admin/elevator-types/[id]/products/route.ts` (`products.view`, migrated off Clerk)
- `src/app/api/admin/export/products/route.ts` (`products.view`, migrated off Clerk)
- `src/app/api/admin/import/products/route.ts` (`products.create`, migrated off Clerk)
- `src/app/api/admin/inventory/low-stock/route.ts` (`products.view`, migrated off Clerk)
- `src/app/api/admin/inventory/stats/route.ts` (`products.view`, migrated off Clerk)
- `src/app/api/admin/orders/route.ts` (`dashboard.analytics`, upgraded from bare `getUser()`)
- `src/app/api/admin/orders/stats/route.ts` (`dashboard.analytics`, upgraded from bare `getUser()`)
- `src/app/api/cron/quotes/expiry/route.ts` (fail-closed `CRON_SECRET` enforcement)

### Privileged Server Actions (10 files)
- `src/lib/actions/banner-slides.ts` (`cms.homepage`)
- `src/lib/actions/applications.ts` (`catalogue.applications` + removed silent `createAdminClient()` read fallback)
- `src/lib/actions/collections.ts` (`catalogue.collections` + removed silent `createAdminClient()` read fallback)
- `src/lib/actions/elevator-types.ts` (`catalogue.elevator_types`)
- `src/lib/actions/subcategories.ts` (`catalogue.categories`)
- `src/lib/actions/policies-cms.ts` (`cms.policies`)
- `src/lib/actions/warranty-cms.ts` (`cms.about_why_choose`)
- `src/lib/actions/why-choose-cms.ts` (`cms.about_why_choose`)
- `src/lib/actions/admin-cms.ts` (`cms.website`)
- `src/lib/actions/sku-generator.ts` (`products.create` or `products.edit`)

### Secret Management & SQL Migrations (5 files)
- `src/lib/auth/guest-quote-secret.ts` (new fail-closed secret resolver)
- `src/lib/auth/guest-quote-auth.ts` (uses `getGuestQuoteSecret()`)
- `src/lib/media/upload-session.ts` (uses `getGuestQuoteSecret()`)
- `supabase/migrations/20261209_stage2_storage_bucket_hardening.sql` (new additive migration)
- `supabase/migrations/20261209_stage2_rls_hardening.sql` (new additive migration)
