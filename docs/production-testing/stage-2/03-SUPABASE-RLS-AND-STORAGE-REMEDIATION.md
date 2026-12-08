# 03 — Supabase RLS & Storage Remediation

**Migration Files Created (Additive & Reversible — NOT Applied to Production):**
1. `supabase/migrations/20261209_stage2_storage_bucket_hardening.sql`
2. `supabase/migrations/20261209_stage2_rls_hardening.sql`

**Verification Status:** `IMPLEMENTED` / `PRODUCTION ACTION REQUIRED` (Staging verification is `BLOCKED` until the isolated Staging Supabase project is provisioned by the project owner).

---

## 1. Table-by-Table Access Model (ISS-005 & ISS-006)

| Table | Intended Callers | Required Access Level | Service-Role Intentional? | Authenticated Non-Admin Allowed? | RLS Policies Applied in Migration |
|---|---|---|---|---|---|
| `public.categories` | Storefront PLP/Nav (read), Admin Catalog actions (write) | Public `SELECT`; Admin/Service-role write | Yes (writes) | `SELECT` only | `ENABLE RLS`; `Public read access for categories` (`SELECT` to `anon, authenticated`); `Service role manage categories` (`ALL` to `service_role`) |
| `public.subcategories` | Storefront PLP/Nav (read), Admin Catalog actions (write) | Public `SELECT`; Admin/Service-role write | Yes (writes) | `SELECT` only | `ENABLE RLS`; `Public read access for subcategories` (`SELECT` to `anon, authenticated`); `Service role manage subcategories` (`ALL` to `service_role`) |
| `public.product_applications` | Storefront PLP filters (read), Admin Product mutations (write) | Public `SELECT`; Admin/Service-role write | Yes (writes) | `SELECT` only | `ENABLE RLS`; `Public read access for product_applications` (`SELECT` to `anon, authenticated`); `Service role manage product_applications` (`ALL` to `service_role`) |
| `public.reference_configs` | Server-side SKU/QT/CUS/ENQ counter RPCs (`generate_next_sku`, etc.) | **Zero public/authenticated access** | **Yes (exclusively)** | **No** | `ENABLE RLS`; **0 anon/authenticated policies**; `REVOKE ALL ON TABLE public.reference_configs FROM anon, authenticated` |
| `public.quote_invoices` | Admin invoice actions (`quote-invoice.ts`) & PDF route | Server-side service-role only | **Yes (exclusively)** | **No** | RLS already enabled with 0 policies (intentional — documented & `REVOKE ALL FROM anon`) |
| `public.quote_invoice_items` | Admin invoice actions (`quote-invoice.ts`) | Server-side service-role only | **Yes (exclusively)** | **No** | RLS already enabled with 0 policies (intentional — documented & `REVOKE ALL FROM anon`) |
| `public.quote_invoice_payments` | `record_quote_invoice_payment` RPC & admin actions | Server-side service-role only | **Yes (exclusively)** | **No** | RLS already enabled with 0 policies (intentional — documented & `REVOKE ALL FROM anon`) |
| `public.invoice_counters` | `increment_invoice_counter` RPC | Server-side service-role only | **Yes (exclusively)** | **No** | RLS already enabled with 0 policies (intentional — documented & `REVOKE ALL FROM anon`) |
| `public.admin_users` | Legacy/internal admin lookup via service role | Server-side service-role only | **Yes (exclusively)** | **No** | RLS already enabled with 0 policies (intentional — documented & `REVOKE ALL FROM anon`) |

---

## 2. Storage Bucket Hardening (ISS-003 & ISS-004)

| Bucket | Previous Live State | Remediated State (Migration) | Consumer Impact Analysis |
|---|---|---|---|
| `quote-documents` | `public: false`, `allowed_mime_types: ["application/pdf"]`, `10 MB` | `public: false`, `allowed_mime_types: ["application/pdf", "image/jpeg", "image/jpg", "image/png", "image/webp"]`, `10 MB` | Unblocks B2B visiting-card image uploads on `/quotes/new`; preserves private storage & signed-session proxy download (`/api/media/quote-attachment/download`). |
| `business-documents` | `public: true`, `5 MB` | `public: false`, `5 MB` + drop any `anon`/`public` `SELECT` policies on `storage.objects` | Verified only referenced in dormant `/profile` routes (redirected to `/products` in `src/proxy.ts`); authorized server-side reads continue via service-role signed URLs. |
| `business-verification-documents` | `public: false`, `5 MB` | Explicitly enforced `public: false` + drop any `anon`/`public` `SELECT` policies | Preserves private verification storage. |

---

## 3. Outstanding Manual Operator Actions

1. Provision the isolated **Staging** Supabase project and apply both migrations (`20261209_stage2_storage_bucket_hardening.sql` and `20261209_stage2_rls_hardening.sql`).
2. Run `pnpm run test:staging` against Staging to achieve `STAGING VERIFIED` status for RLS, Storage buckets, and RPCs.
3. After Staging sign-off, apply both migrations to Production during a planned maintenance window.
