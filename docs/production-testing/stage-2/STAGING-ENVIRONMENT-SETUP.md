# Cedar Elevators — Staging Environment Setup (Stage 2.5)

**Provisioning Date:** 2026-12-08  
**Isolation Verdict:** **`VERIFIED` — Staging is completely isolated from Production Supabase (`hbkdbrxzqaraarivudej`), uses distinct Preview-only Vercel secrets, isolated `cedar-staging/` Cloudinary folders, and Resend's test sink (`delivered@resend.dev`).**

---

## 1. Provisioned & Reused Infrastructure Inventory

| Service | Resource Identifier | Scope | Status |
|---|---|---|---|
| **Supabase (Staging)** | `cedar-elevators-staging` (Ref: `mtvulfnznwocubnnoicv`, Org: `tlseaaghsfadqygtszlg`, Region: `ap-south-1`, `ACTIVE_HEALTHY`) | Staging / Preview ONLY | `CREATED` & `VERIFIED` |
| **Supabase (Production)** | `cedar elevators industries ecommerce` (Ref: `hbkdbrxzqaraarivudej`) | Production ONLY | `VERIFIED` (UNTOUCHED) |
| **Vercel Project** | `muthu-lingams-projects/cedarelevators` (CLI user: `cedarelevatorsindustries-4691`) | Preview env vars configured (20 vars); Production untouched | `REUSED` & `VERIFIED` |
| **Cloudinary** | Cloud `dfjmqeigc` — isolated folders `cedar-staging`, `cedar-staging/products`, `cedar-staging/banners`, `cedar-staging/catalog` | Staging folder prefix `cedar-staging` | `CREATED` & `VERIFIED` |
| **Resend** | Existing Resend key in Preview + `ADMIN_NOTIFICATION_EMAIL=delivered@resend.dev` | Test-only recipients only (zero real customer emails) | `REUSED` (`MANUAL ACTION REQUIRED` if a separate Resend API key is preferred) |
| **Upstash Redis** | Not pointed to Production Redis in Preview (intentional isolation; rate-limiter uses circuit-breaker fallback) | Staging rate-limit isolation | `MANUAL ACTION REQUIRED` (provision dedicated Upstash Staging Redis DB if distributed rate-limit testing is required) |

---

## 2. Vercel Preview Environment Variables Configured (Names Only — Zero Secret Values)

Verified via `vercel env ls preview` (`20` Preview-scoped variables; **0** Production variables modified):

1. `NEXT_PUBLIC_SUPABASE_URL` *(points to `https://mtvulfnznwocubnnoicv.supabase.co`)*
2. `NEXT_PUBLIC_SUPABASE_ANON_KEY` *(Staging anon key)*
3. `SUPABASE_SERVICE_ROLE_KEY` *(Staging service_role key)*
4. `GUEST_QUOTE_SECRET` *(Fresh 64-char random hex secret, separate from Production)*
5. `CRON_SECRET` *(Fresh 48-char random hex secret, separate from Production)*
6. `ADMIN_SETUP_KEY` *(Fresh 32-char random hex secret, separate from Production)*
7. `CLOUDINARY_FOLDER_PREFIX` *(`cedar-staging`)*
8. `CLOUDINARY_CLOUD_NAME`
9. `CLOUDINARY_API_KEY`
10. `CLOUDINARY_API_SECRET`
11. `CLOUDINARY_URL`
12. `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`
13. `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET`
14. `RESEND_API_KEY`
15. `RESEND_FROM_EMAIL`
16. `ADMIN_NOTIFICATION_EMAIL` *(`delivered@resend.dev`)*
17. `NEXT_PUBLIC_APP_URL`
18. `NEXT_PUBLIC_SITE_URL`
19. `NEXT_PUBLIC_ADMIN_URL`
20. `ADMIN_DOMAIN`

---

## 3. Staging Database Migrations & Live Verification Results

Applied ONLY to Staging project `mtvulfnznwocubnnoicv`:
- Baseline Storage buckets created (`9` buckets).
- Core schema + `000_create_quotes_schema.sql`, `002_add_quote_audit_log.sql`, `20261207_homepage_banners_redesign.sql`, `20261208_jc_sku_system.sql`, `20261208_admin_three_layer_auth.sql` applied.
- **Stage 2 Hardening Migrations Applied & Verified:**
  - `supabase/migrations/20261209_stage2_storage_bucket_hardening.sql` -> **`VERIFIED`**
  - `supabase/migrations/20261209_stage2_rls_hardening.sql` -> **`VERIFIED`**
- **Live Staging Integration Test Suite (`pnpm run test:staging`):**
  - `tests/staging/rls-and-rpc.staging.test.ts` -> **4 / 4 PASSED** against live `mtvulfnznwocubnnoicv`:
    - `anon` blocked from reading or modifying `reference_configs`
    - `anon` blocked from inserting into `categories`, `subcategories`, `product_applications`
    - `anon` blocked from reading `quotes`, `customers`, `quote_invoices`, `quote_invoice_payments`, `admin_profiles`
    - `quote-documents` confirmed `public: false` with `["application/pdf","image/jpeg","image/jpg","image/png","image/webp"]`
    - `business-documents` confirmed `public: false`

> **Migration Drift Note (Confirmed from Task 1):** Replaying all 73 historical files from `supabase/migrations/` onto a brand-new database confirmed `23` legacy ordering/drift warnings (e.g., `000_create_quotes_schema.sql` referencing `update_updated_at_column()` before `002`, and `20261207_customers_module.sql` expecting `quotes.requester_email` from an untracked production alteration). Reconciling full schema parity for `customers` and `create_quote_atomic` RPC on Staging should be done via a clean schema-only DDL sync before running Stage 3 Playwright E2E workflows.

---

## 4. Safety Guards & Local Staging Test Usage

- Gitignored `.env.staging.local` stores local Staging runner credentials (`CEDAR_ALLOW_STAGING_SEED=true`, `APPROVED_STAGING_SUPABASE_REF=mtvulfnznwocubnnoicv`, and Staging URL/keys).
- [staging-guard.ts](file:///d:/web%20development/cedarelevators/scripts/test/staging-guard.ts) refuses execution if target contains `hbkdbrxzqaraarivudej`, `cedarelevators.in`, or `admin.cedarelevators.in`, or if `NODE_ENV=production` / `VERCEL_ENV=production`.
- `.env.example` added at repository root documenting all required variables with zero real secrets.

```powershell
# Load gitignored .env.staging.local and run Staging RLS/Storage suite
Get-Content .env.staging.local | ForEach-Object {
  if ($_ -match '^([A-Z0-9_]+)=(.*)$') {
    [System.Environment]::SetEnvironmentVariable($matches[1], $matches[2], 'Process')
  }
}
pnpm run test:staging
```

---

## 5. Remaining Manual Actions

1. **Upstash Staging Redis (`MANUAL ACTION REQUIRED`):** Provision a dedicated Staging Upstash Redis instance and add `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` to Vercel **Preview** (kept out of Preview intentionally so Staging never shares Production Redis).
2. **Staging Schema Parity for E2E RPCs (`MANUAL ACTION REQUIRED` / Stage 3 Prep):** Sync remaining untracked Production DDL (schema-only, zero rows: `customers`, `quotes.requester_email`, `create_quote_atomic`, `resolve_or_create_customer`, `record_quote_invoice_payment`, `complete_quote_invoice_deal`) to Staging `mtvulfnznwocubnnoicv` before running Stage 3 Playwright E2E tests.
3. **Production Operator Rollout (Separate from Staging):** When ready for Production deploy, set `GUEST_QUOTE_SECRET` (32+ chars) in Vercel Production first, then apply the 2 verified Stage 2 SQL migrations to Production.
