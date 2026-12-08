# 02 — End-to-End Test Coverage Report (Stage 3)

**Execution Environment:** Local Next.js server (`127.0.0.1:3100`) + Playwright Chromium (`desktop-chrome 1440×900`, `mobile-chrome 390×844`)  
**Playwright Totals:** **19 executed** — **12 PASSED**, **7 FAILED**, **0 SKIPPED** (`1.1m`)

---

## 1. Executed Playwright E2E Specs

| Spec File | Project | Test Case | Status | Notes / Root Cause |
|---|---|---|---|---|
| `e2e/01-storefront-and-responsive.spec.ts` | `desktop-chrome` | Homepage renders cleanly, zero runtime errors, zero horizontal overflow, perf timing captured | `PASS` | `TTFB 24ms`, `DCL 908ms`, `Load 1221ms` |
| `e2e/01-storefront-and-responsive.spec.ts` | `desktop-chrome` | `/products` catalogue loads & supports normalized search (`jc 901`) | `PASS` | HTTP `200` |
| `e2e/01-storefront-and-responsive.spec.ts` | `desktop-chrome` | Canonical redirects (`/catalog`, `/store`, `/cart`, `/checkout` -> `/products`) | `PASS` | All 4 redirected cleanly |
| `e2e/01-storefront-and-responsive.spec.ts` | `desktop-chrome` | `/contact` page renders cleanly | `PASS` | HTTP `200` |
| `e2e/01-storefront-and-responsive.spec.ts` | `mobile-chrome` | Homepage renders cleanly on `390×844` | `FAIL` | **Test selector defect:** `locator('header').first()` matched hidden desktop `<header>` instead of visible mobile header. |
| `e2e/01-storefront-and-responsive.spec.ts` | `mobile-chrome` | `/products` loads & searches on mobile | `PASS` | HTTP `200` |
| `e2e/01-storefront-and-responsive.spec.ts` | `mobile-chrome` | Canonical redirects on mobile | `PASS` | All 4 redirected |
| `e2e/01-storefront-and-responsive.spec.ts` | `mobile-chrome` | `/contact` renders on mobile | `PASS` | HTTP `200` |
| `e2e/02-guest-quotation-flow.spec.ts` | `desktop-chrome` | `/quotes/new` renders form & verification UI | `PASS` | HTTP `200` |
| `e2e/02-guest-quotation-flow.spec.ts` | `desktop-chrome` | `POST /api/quotes` submission & idempotency replay | `FAIL` | **Staging build-env mismatch:** `.next` had `.env` URL baked in while Staging key was injected (`Invalid API key`). Underlying `create_quote_atomic` RPC is `PASS` in `test:staging`. |
| `e2e/02-guest-quotation-flow.spec.ts` | `desktop-chrome` | Visiting-card JPG upload to `quote-documents` & cross-session `403` | `FAIL` | Same `.next` build-env `Invalid API key` mismatch; Storage bucket MIME & cross-session `403` verified in `test:staging` + `tests/integration/`. |
| `e2e/02-guest-quotation-flow.spec.ts` | `desktop-chrome` | `/quotes/track` loads & invalid `/quotes/view/invalid-token` leaks no quote data | `PASS` | Safe rejection verified |
| `e2e/03-admin-auth-and-security-e2e.spec.ts` | `desktop-chrome` | `/admin` renders login gate when unauthenticated | `PASS` | Dashboard data hidden |
| `e2e/03-admin-auth-and-security-e2e.spec.ts` | `desktop-chrome` | All 19 remediated Admin APIs return `401` + `no-store`, retired returns `410`, cron returns `401` | `PASS` | Live HTTP verification |
| `e2e/04-accessibility-axe.spec.ts` | `desktop-chrome` | WCAG 2.0/2.1 AA scan on `/`, `/products`, `/quotes/new`, `/contact` | `FAIL` | **Real application accessibility defects** (`critical: aria-allowed-attr`, `button-name` on `/contact`). |
| `e2e/04-accessibility-axe.spec.ts` | `desktop-chrome` | WCAG 2.0/2.1 AA scan on `/admin` | `PASS` | 0 critical violations |

---

## 2. Authenticated Admin E2E Workflows Status (Honest Disclosure)

| Workflow Area | Status | Reason |
|---|---|---|
| **Admin 3-Layer Login (Password + Resend Email OTP + Optional TOTP)** | `MANUAL VERIFICATION REQUIRED` | Resend Email OTP requires reading a real inbox; security controls were NOT disabled to fake automation. Core OTP cryptography verified via Vitest (`9/9 PASS`). |
| **Admin Dashboard, Products/Variants CRUD, Taxonomy, Banners, Settings, Team Invites** | `NOT TESTED` (Browser E2E) / `PASS` (Unit + RBAC Security Matrix) | Requires authenticated Staging preview session after Email OTP sign-in. |
| **Admin Quote Pricing, PDF Issuance, Invoice Generation, Payment Recording & Stock Fulfilment** | `NOT TESTED` (Browser E2E) / `PASS` (Unit Math + Live Staging RPCs) | Financial math, state machine, and Staging RPCs (`create_quote_atomic`, `resolve_or_create_customer`, `increment_invoice_counter`) passed; visual PDF & interactive UI require Staging Preview UAT. |
| **Admin Testimonials CMS** | `NOT IMPLEMENTED` | Confirmed in Stage 1: static `TestimonialsSection` only, no DB table or admin route. |
