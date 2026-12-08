# 01 — Production Readiness Audit

**Application:** Cedar Elevators (B2B Elevator Components Catalogue & Quotation Platform)  
**Audit Date:** 2026-12-08  
**Audit Scope:** Full-stack read-only audit of repository, Next.js 16 app routes, APIs, Server Actions, live Supabase PostgreSQL schema/RLS/Storage/migrations, Vercel Production deployment & environment metadata, and static quality checks.  
**Audit Rules Observed:** Zero source code edits, zero package changes, zero env modifications, zero database writes, zero emails/quotes/invoices/payments triggered, zero secrets or PII printed.

---

## 1. Executive Production Safety Verdict

> **VERDICT: NOT SAFE FOR UNRESTRICTED PRODUCTION TRAFFIC (`NO-GO` UNTIL P0 BLOCKERS ARE REMEDIATED)**

While the core B2B storefront, quotation request flow, admin quotation/invoice workflow, customers directory, banner module, and JC-001 SKU system are substantively built and deployed on Vercel (`cedarelevators-4dte5t95e-muthu-lingams-projects.vercel.app`), the audit **confirmed multiple P0 security and functional blockers** that must be resolved before production go-live:

1. **P0 — Unauthenticated Admin API Routes with Service-Role / Database Write Access** (`FAIL`): `POST /api/admin/products/import/execute` uses `createAdminClient()` (bypasses RLS) with **zero authentication or RBAC checks**; `PUT/DELETE /api/admin/filter-attributes/[id]`, `POST /api/admin/reports/generate`, `GET /api/admin/analytics/{sales,products,customers}`, and mutating `GET /api/admin/update-collections-location` also lack authentication, and `src/proxy.ts` passes all `/api/*` requests directly through.
2. **P0 — Unauthenticated Server Actions Using Service-Role Client** (`FAIL`): Multiple `'use server'` mutation modules (e.g., `src/lib/actions/banner-slides.ts`, `src/lib/actions/applications.ts`, `collections.ts`, `elevator-types.ts`, `subcategories.ts`, `policies-cms.ts`, `warranty-cms.ts`, `why-choose-cms.ts`) call `createAdminClient()` without `requireAdmin()` or `requirePermission()`.
3. **P0 — `quote-documents` Storage Bucket MIME Mismatch Breaks Guest Visiting-Card / Verification Image Uploads** (`FAIL`): Live Supabase Storage bucket `quote-documents` restricts `allowed_mime_types` to `["application/pdf"]` only, while `/quotes/new` and `src/lib/media/media-config.ts` (`quote-attachment`) accept and instruct users to upload `JPG / PNG / WebP` visiting cards alongside PDFs.
4. **P1 — Public `business-documents` Storage Bucket & Disabled RLS on Live Tables** (`FAIL`): `business-documents` bucket is configured `public: true`; 4 live tables (`categories`, `product_applications`, `reference_configs`, `subcategories`) have `rls_enabled: false`; 5 tables (`quote_invoices`, `quote_invoice_items`, `quote_invoice_payments`, `invoice_counters`, `admin_users`) have RLS enabled with **0 policies**.
5. **P1 — Missing Automated Test Infrastructure & Failing Quality Gates** (`FAIL`): `pnpm test` (`jest`) and `pnpm run test:e2e` (`playwright test`) reference uninstalled packages; `pnpm exec tsc --noEmit` fails with 40+ errors in `src/lib/auth/__tests__/admin-three-layer-auth.test.ts`; `pnpm run lint` fails with 3 errors + 2,375 warnings; `node --test tests/*.test.mjs` has 1 failing assertion (`tests/settings-redesign.test.mjs:61`).

---

## 2. Verified Technology Stack Matrix

| Technology | Expected | Verified Status | Evidence / Notes |
|---|---|---|---|
| **Next.js 16** | App Router + Proxy | **PASS** | `next: 16.0.10` in `package.json`; `src/proxy.ts` active for subdomain & route canonicalization. |
| **React 19** | React 19 + React Compiler rules | **PASS (with warnings)** | `react: 19.2.1`, `react-dom: 19.2.1`. 3 React 19 `react-hooks/refs` ESLint errors in `dock.tsx`; several hook rules downgraded to `warn` in `eslint.config.mjs`. |
| **TypeScript** | Strict type safety | **FAIL** | `typescript: 5.9.3`. App code compiles cleanly, but `pnpm exec tsc --noEmit` exits `1` due to missing `@types/jest` in `src/lib/auth/__tests__/admin-three-layer-auth.test.ts`. |
| **Tailwind CSS** | Tailwind v4 | **PASS** | `tailwindcss: 4.1.18`, `@tailwindcss/postcss: 4.1.18`. |
| **PNPM** | Package manager | **PASS** | `pnpm-lock.yaml` present; scripts invoke `pnpm`. |
| **Supabase PostgreSQL** | Live DB + RPCs | **PASS (with drift)** | Project `hbkdbrxzqaraarivudej` reachable; 88 tables, 77 functions. Live counts: 78 products (`JC-001`–`JC-078`), 96 variants, 3 categories, 4 collections, 1 banner, 0 quotes, 0 customers, 1 admin profile. Migration tracking drifted (9 newer local SQL files untracked in `schema_migrations`). |
| **Supabase Auth** | Admin authentication | **PASS (needs E2E)** | 3-layer admin auth (`src/lib/auth/admin-three-layer-auth.ts`) + session refresh in `src/proxy.ts`. Legacy `@clerk/nextjs` still referenced in 55 files (dormant commerce/auth routes). |
| **Supabase Storage** | Private quote/invoice/verification docs | **FAIL** | 9 buckets exist. `quote-documents` rejects images (`["application/pdf"]` only); `business-documents` is `public: true`. |
| **Supabase RLS** | Row-Level Security | **FAIL** | 4 tables have RLS disabled (`categories`, `product_applications`, `reference_configs`, `subcategories`); 5 tables have RLS enabled with 0 policies (`quote_invoices*`, `invoice_counters`, `admin_users`). |
| **Cloudinary** | Product/catalog/banner media | **PASS** | Configured in `.env` & Vercel Production (5 env vars); 31 files use Cloudinary upload/sign/delete helpers. |
| **Vercel** | Production hosting + Cron | **PASS (with gaps)** | `vercel ls` confirms Ready production deployment (`cedarelevators-4dte5t95e...`); 19 Production env vars set. No separate Preview/Staging env vars configured. `vercel.json` schedules `/api/cron/quotes/expiry` daily at `02:00 UTC`. |
| **Resend** | Transactional emails & OTP | **PASS (not live-tested)** | `RESEND_API_KEY` & `RESEND_FROM_EMAIL` set in Vercel Production; verified domain fallback `updates.cedarelevators.in`. Live delivery `NOT VERIFIED` (no real emails sent in Task 1). |
| **Upstash Redis** | Distributed rate limiting & cache | **PASS** | `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` set in Vercel Production; circuit-breaker fallback verified by contract test. |
| **PDF Generation** | Quote & Invoice PDFs | **PASS (bloat noted)** | `jspdf` actively used in 4 server files (`quote-pdf.ts`, `quote-invoice-pdf.ts`, `orders/[id]/invoice`, `reports/generator.ts`). `@react-pdf/renderer` is installed in `package.json` with **0 usages**. |
| **Custom RBAC** | Permissions & custom roles | **PASS (partial enforcement)** | 10 permission groups in `src/lib/auth/permissions.ts`; `admin_roles`, `admin_permissions`, `admin_role_permissions`, `admin_profile_roles` live. Enforced in Quotes, Customers, Products mutations, Settings, Team & Access — **NOT enforced** on legacy admin APIs & catalog/banner/CMS server actions. |
| **PWA** | Service worker & manifests | **NEEDS MANUAL REVIEW** | `public/sw.js`, `public/workbox-25aebabe.js`, `/~offline`, and `/admin/manifest.webmanifest` exist. Offline fallback & installability not browser-verified in Task 1. |

---

## 3. Non-Destructive Check Results (Baseline)

| Check Command | Status | Exact Output Summary |
|---|---|---|
| `node --test tests/*.test.mjs` | **FAIL** | **43 tests: 42 pass, 1 fail.** Failure: `tests/settings-redesign.test.mjs:61` (`assert.ok(content.includes('/api/upload'))` returned `false` — website settings switched to `/api/media/upload` or Cloudinary helper without updating the test). |
| `pnpm exec tsc --noEmit` | **FAIL** | **Exit code 1.** 40+ `TS2582`/`TS2304` errors (`Cannot find name 'describe'/'it'/'expect'`) exclusively in `src/lib/auth/__tests__/admin-three-layer-auth.test.ts`. Zero errors in non-test application source files. |
| `pnpm run lint` | **FAIL** | **Exit code 1. 2,378 problems (3 errors, 2,375 warnings).** All 3 errors are `react-hooks/refs` (`Cannot access refs during render`) in `src/components/admin/settings/dock.tsx` (lines 215, 593, 594). |
| `pnpm test` (`jest`) | **NOT RUNNABLE (`FAIL`)** | `jest` is declared in `package.json` scripts but **not installed** in `dependencies` or `devDependencies`. |
| `pnpm run test:e2e` (`playwright`) | **NOT RUNNABLE (`FAIL`)** | `playwright` / `@playwright/test` is declared in `package.json` scripts but **not installed**. |

---

## 4. Environment Variable & Configuration Audit

Audited all **34** `process.env.*` references across `src/` against `.env`, `.env.local`, and `vercel env ls production` (boolean presence only; zero values read or printed):

- **Present in Vercel Production (19 vars):** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_SETUP_KEY`, `ADMIN_DOMAIN`, `NEXT_PUBLIC_ADMIN_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SITE_URL`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_URL`, `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `CRON_SECRET`.
- **Missing in Vercel Production (and local `.env`) — Confirmed Risks:**
  - `GUEST_QUOTE_SECRET` (**P1**): Missing; `guest-quote-auth.ts` and `upload-session.ts` silently fall back to `SUPABASE_SERVICE_ROLE_KEY` as HMAC pepper (cryptographic key reuse).
  - `ADMIN_NOTIFICATION_EMAIL` (**P2**): Missing; falls back to `store_settings.email` (must verify `store_settings.email` is populated in live DB).
  - `ADMIN_OTP_FROM` / `ADMIN_OTP_REPLY_TO` (**P2**): Missing; falls back to `RESEND_FROM_EMAIL`.
  - `NEXT_PUBLIC_WHATSAPP_NUMBER` (**P2**): Missing; affects floating WhatsApp CTA on storefront.
  - `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` / `NEXT_PUBLIC_FACEBOOK_APP_ID` (**P3**): Optional SEO tags.
- **Local-only Legacy Vars Present in `.env`:** `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (dormant Phase 1 commerce remnants; not set in Vercel Production).
- **Environment Isolation Gap:** Zero Vercel `Preview` environment variables configured — staging/preview deployments cannot run safely without a dedicated staging Supabase project and env set.

---

## 5. Confirmed Production Errors vs Suspected Risks

### Confirmed Root Causes (100% Evidence-Backed)
1. **Unauthenticated Admin APIs (`P0`)**: `POST /api/admin/products/import/execute`, `PUT/DELETE /api/admin/filter-attributes/[id]`, `POST /api/admin/reports/generate`, `GET /api/admin/analytics/{sales,products,customers}`, `GET /api/admin/update-collections-location` have no auth checks in handler or proxy.
2. **Unauthenticated Service-Role Server Actions (`P0`)**: `banner-slides.ts`, `applications.ts` (`ensureSupabase()` fallback), `collections.ts`, `elevator-types.ts`, `subcategories.ts`, `policies-cms.ts`, `warranty-cms.ts`, `why-choose-cms.ts`, `admin-cms.ts` execute with `createAdminClient()` without `requireAdmin()`.
3. **Guest Quote Verification Image Upload Failure (`P0`)**: Live `quote-documents` bucket only allows `application/pdf`, contradicting UI and `media-config.ts` (`image/jpeg`, `image/png`, `image/webp`).
4. **Public Business Documents Bucket (`P1`)**: Live `business-documents` bucket has `public: true`.
5. **Disabled RLS / Zero-Policy Tables (`P1`)**: 4 tables without RLS (`categories`, `product_applications`, `reference_configs`, `subcategories`); 5 tables with RLS enabled and 0 policies (`quote_invoices`, `quote_invoice_items`, `quote_invoice_payments`, `invoice_counters`, `admin_users`).
6. **Failing CI Checks (`P1`)**: `tsc --noEmit` fails (missing `@types/jest`), `eslint` fails (3 errors in `dock.tsx`), `node --test` fails (1 stale assertion in `settings-redesign.test.mjs`).
7. **2-Hop Redirect Chain (`P2`)**: `next.config.ts` redirects `/categories/:handle` -> `/catalog/categories/:handle`, then `src/proxy.ts` redirects `/catalog/categories/:handle` -> `/products?category=:handle`.
8. **Migration Drift (`P2`)**: 9 local SQL migrations (`20261205_*`–`20261208_*`) untracked in `supabase_migrations.schema_migrations`.
9. **Unused / Legacy Dependency Bloat (`P2`)**: `@clerk/nextjs` (55 legacy files), `razorpay` (12 legacy files), `pusher`/`pusher-js` (0 usages), `react-beautiful-dnd` (0 usages, React 19 incompatible), `@react-pdf/renderer` (0 usages), `lucid` (typo package alongside `lucide-react`).
10. **PostgreSQL Collation Version Warning (`P3`)**: `supabase_logs.json` records `database "postgres" has a collation version mismatch` warnings on Postgres instance.

### Suspected / Unverified Risks (`NOT VERIFIED` / `NEEDS MANUAL REVIEW`)
1. **Admin Activity Log Table Dependency (`SUSPECTED P2`)**: `/admin/activity-log` queries `/api/admin/activity-log`, while live DB has `quote_audit_log`, `order_audit_log`, `verification_audit_log` but no `admin_activity_logs` table — verify whether `/api/admin/activity-log` queries a missing table or aggregates `quote_audit_log`.
2. **Resend Live Email Deliverability (`NOT VERIFIED`)**: Verified sender domain (`updates.cedarelevators.in`), SPF/DKIM/DMARC, and inbox delivery for quote confirmation, quote issuance PDF, OTP, and team invites were not live-tested in Task 1.
3. **End-to-End Browser & Responsive Visuals (`NOT VERIFIED`)**: Storefront & admin mobile/tablet/desktop layouts, PWA offline cache, and PDF visual rendering require live Playwright + manual visual verification in Stages 2–4.
4. **Concurrent Stock Deduction & Invoice Number Races (`NOT VERIFIED`)**: RPCs `complete_quote_invoice_deal`, `record_quote_invoice_payment`, and `increment_invoice_counter` exist in live DB, but concurrent race behavior has not been load-tested yet.
