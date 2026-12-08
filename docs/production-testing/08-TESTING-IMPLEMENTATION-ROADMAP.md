# 08 — Four-Stage Testing Implementation Roadmap

This roadmap sequences remediation and test automation across the remaining 3 stages of the Cedar Elevators Production Testing Programme, ensuring **P0 security/functional blockers are eliminated first** and every test runs safely against an isolated Staging environment.

---

## Programme Overview

| Stage | Focus | Exit Gate |
|---|---|---|
| **Stage 1 (COMPLETE)** | Read-Only Production Readiness Audit & Test Planning | All 8 audit & planning deliverables in `docs/production-testing/`. |
| **Stage 2 (NEXT)** | P0/P1 Remediation, Test Harness Setup, Unit + API + DB RLS Integration Tests | 0 P0 issues; Staging environment live; `tsc`, `eslint`, `node:test`, Vitest unit/API/RLS suites all **100% PASS**. |
| **Stage 3** | Full Playwright E2E Suite (6 Critical Workflows + Responsive + Security E2E) | All 6 workflows + RBAC denial + mobile/desktop viewports automated & passing on Staging. |
| **Stage 4** | Staging UAT, Manual QA Sign-Off (PDF, Email, Mobile/PWA), Perf/A11y & Go-Live Checklist | Zero P0/P1 open; Production read-only smoke tests PASS; Go-Live sign-off. |

---

## Stage 2: P0/P1 Remediation & Core Test Foundation

### Phase 2A — P0 Security & Storage Remediation (Must Complete First)
1. **Lock Down Unauthenticated Admin APIs (`ISS-001`):** Add `requireAdmin()` + `requirePermission()` to `products/import/*`, `filter-attributes/[id]`, `reports/generate`, `analytics/*`; remove `update-collections-location`.
2. **Lock Down Unauthenticated Service-Role Server Actions (`ISS-002`):** Add `requireAdmin()` / `requirePermission()` to `banner-slides.ts`, `applications.ts`, `collections.ts`, `elevator-types.ts`, `subcategories.ts`, `policies-cms.ts`, `warranty-cms.ts`, `why-choose-cms.ts`, `admin-cms.ts`.
3. **Fix Storage Buckets (`ISS-003`, `ISS-004`):** Allow `image/jpeg`, `image/png`, `image/webp` alongside `application/pdf` in `quote-documents`; set `business-documents` to `public: false`.
4. **Harden Supabase RLS & Migrations (`ISS-005`, `ISS-006`, `ISS-013`):** Enable RLS with proper policies on `categories`, `product_applications`, `reference_configs`, `subcategories`; add explicit policies on `quote_invoices*`, `invoice_counters`, `admin_users`; reconcile migration history.
5. **Provision `GUEST_QUOTE_SECRET` & Migrate Legacy Clerk Admin APIs (`ISS-007`, `ISS-008`):** Set dedicated HMAC secret in Vercel; migrate active admin routes off `@clerk/nextjs`.

### Phase 2B — Staging Environment & Quality Gate Restoration
6. **Provision Isolated Staging (`ISS-012`):** Create Staging Supabase project + Vercel Preview env vars + `scripts/test/seed-staging.ts` & `cleanup-staging.ts`.
7. **Fix CI Baseline (`ISS-009`, `ISS-010`, `ISS-011`):**
   - Install `vitest`, `@vitest/coverage-v8`, `vite-tsconfig-paths`, `@testing-library/react`, `jsdom`, `@playwright/test`.
   - Fix `src/components/admin/settings/dock.tsx` (3 `react-hooks/refs` ESLint errors).
   - Update `tests/settings-redesign.test.mjs:61` to assert `/api/media/upload`.
   - Migrate `admin-three-layer-auth.test.ts` and `filter-utils.test.ts` to Vitest so `pnpm exec tsc --noEmit`, `pnpm run lint`, `node --test`, and `pnpm test` all pass with exit code `0`.

### Phase 2C — Automated Unit, API & Database RLS Suites
8. **Unit Tests (Vitest):** `quote-pricing.ts` (paise rounding/GST), `quote-state-machine.ts`, `admin-three-layer-auth.ts`, `filter-utils.ts`, SKU normalization & derivation (`JC-001` / `JC-014-01`), GSTIN validation.
9. **API & Security Integration Tests (Vitest):**
   - Auth matrix across all `/api/admin/**` routes (`401` unauth, `403` low-priv, `200` authorized).
   - `POST /api/quotes` (idempotency, honeypot, rate-limit `429`, validation `400`).
   - `POST/DELETE /api/media/quote-attachment` (PDF + JPG/PNG/WebP upload, MIME rejection, cross-session `403`).
   - `GET /api/cron/quotes/expiry` (`CRON_SECRET` enforcement).
10. **Supabase RLS & RPC Tests (Vitest against Staging DB):**
    - Verify `anon` cannot mutate `reference_configs` or read PII tables (`quotes`, `customers`, `quote_invoices*`, `admin_*`).
    - Verify `create_quote_atomic`, `resolve_or_create_customer`, `record_quote_invoice_payment`, and `complete_quote_invoice_deal` (including insufficient-stock rollback & idempotency).

---

## Stage 3: Playwright E2E, RBAC & Responsive Automation

1. **Configure Playwright (`playwright.config.ts`):** Projects for Desktop Chrome (`1440×900`), Mobile Chrome (`390×844`), and Mobile Safari (`390×844`) with pre-authenticated storage states (`super_admin`, `quote_viewer`, `guest`).
2. **Automate All 6 Critical Business Workflows** (from `04-CRITICAL-WORKFLOW-TEST-PLAN.md`):
   - `e2e/01-guest-quotation.spec.ts` (PLP search `jc 001` -> PDP -> Quote List -> GSTIN + Visiting Card JPG upload -> `/quotes/success`).
   - `e2e/02-admin-quote-issue-and-customer-access.spec.ts` (Price -> GST -> Issue PDF -> `/quotes/view/[token]` + PDF download -> `/quotes/track` OTP history).
   - `e2e/03-customers-directory.spec.ts` (Auto-dedup, issued-only total value, CLP/CDP scope boundaries).
   - `e2e/04-invoice-and-payments.spec.ts` (Generate `CED-INV-*` -> Invoice PDF -> Partial payment -> Overpayment block -> Final payment).
   - `e2e/05-deal-fulfilment-stock.spec.ts` (Stock preview -> Insufficient stock block -> Adjust stock -> Atomic deduction -> Replay idempotency).
   - `e2e/06-team-rbac-and-invites.spec.ts` (Custom role -> Invite -> `/admin/invite/[token]` onboarding -> Restricted action `403` denial).
3. **Storefront & Admin Smoke E2E:**
   - Homepage Hero & Elevator Type banners (single + carousel + fallback + CTA Type A/B).
   - Product creation with auto/manual `JC-XXX` SKU, copy-to-clipboard icon, and Cloudinary image upload/delete.
   - Canonical redirects (`/catalog/*`, `/categories/*`, dormant `/cart`/`/checkout` -> `/products`).

---

## Stage 4: Pre-Launch Verification, Manual QA & Production Go-Live

1. **Manual QA Sign-Off (on Staging):**
   - Visual inspection of Quotation & Invoice PDFs (1-item & 20-item multi-page).
   - Real inbox verification of all 5 Resend transactional emails (SPF/DKIM/DMARC, layout on Gmail/Outlook/iOS Mail).
   - Physical iOS & Android testing of responsive layouts, visiting card camera upload, and PWA `/~offline` fallback.
2. **Performance & Accessibility Audit:**
   - Run `@axe-core/playwright` on `/`, `/products`, `/products/[handle]`, `/quotes/new`, `/admin/quotes`.
   - Lighthouse CI baseline on Staging (target LCP < 2.5s, CLS < 0.1).
3. **CI/CD Gate Activation:**
   - Add GitHub Actions workflow running `tsc --noEmit` -> `eslint` -> `node --test` -> `vitest` -> `pnpm build` -> Playwright Staging E2E on every PR to `main`.
4. **Production Deployment & Read-Only Smoke Verification:**
   - Apply verified Stage 2 migrations & Storage/RLS fixes to Production Supabase.
   - Set `GUEST_QUOTE_SECRET`, `ADMIN_NOTIFICATION_EMAIL`, `NEXT_PUBLIC_WHATSAPP_NUMBER` in Vercel Production.
   - Deploy and run **read-only** Production smoke suite (public routes `200`, `cedarelevators.in/admin` `308` -> `admin.cedarelevators.in`, all `/api/admin/*` return `401` when unauthenticated, zero 5xx in Vercel logs).
