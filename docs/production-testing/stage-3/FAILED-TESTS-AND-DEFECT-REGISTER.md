# 06 — Failed Tests & Defect Register (Stage 3)

Every failure observed during Stage 3 is classified transparently below with root cause, affected artifacts, and remediation owner.

---

## 1. Application Defects (`FAIL`)

| Defect ID | Severity | Area | Affected Route(s) | Exact Failure & Evidence | Recommended Fix (Stage 4) |
|---|---|---|---|---|---|
| **DEF-301** | **P2 (Accessibility Critical)** | Shared Storefront Layout | `/`, `/products`, `/quotes/new`, `/contact` | `axe-core` `critical: aria-allowed-attr (1)` on all 4 storefront routes. | Inspect shared storefront header/footer/wrapper element and remove invalid ARIA attribute or set matching semantic role. |
| **DEF-302** | **P2 (Accessibility Critical)** | Contact Page | `/contact` | `axe-core` `critical: button-name (1)` — icon-only button missing accessible label. | Add explicit `aria-label` to the icon button on `/contact`. |
| **DEF-303** | **P2 (Accessibility Serious)** | Storefront Typography / Contrast | `/`, `/products`, `/quotes/new`, `/contact`, `/admin` | `axe-core` `serious: color-contrast` (24 on `/`, 50 on `/products`, 7 on `/quotes/new`, 5 on `/contact`, 2 on `/admin`) + `link-in-text-block (1)`. | Darken muted text/badge shades to meet 4.5:1 WCAG AA ratio and underline inline prose links. |
| **DEF-304** | **P0 (Production Only — Fixed in Staging)** | Database RPCs | Production `resolve_or_create_customer` & `create_quote_atomic` | Discovered in Stage 2.6: Production has ambiguous `customer_reference` (`42702`) and missing `generate_daily_reference` / `daily_reference_counters` (`42883`). | Apply Staging-verified migration `2026120901_stage2_6_staging_schema_parity.sql` to Production during Stage 4 rollout. |

---

## 2. Test Infrastructure & Staging Build Configuration Defects (`FAIL`)

| Defect ID | Type | Affected Test(s) | Exact Root Cause | Recommended Fix |
|---|---|---|---|---|
| **INF-301** | **Staging Build-Env Mismatch** | `e2e/02-guest-quotation-flow.spec.ts` (Tests 6 & 7) | Local `.next` build had `.env`'s Production `NEXT_PUBLIC_SUPABASE_URL` inlined at build time while `playwright.config.ts` injected Staging's `SUPABASE_SERVICE_ROLE_KEY`, causing Supabase `Invalid API key` (confirming Production isolation held). | Run Playwright against the deployed **Vercel Preview** URL (`PLAYWRIGHT_BASE_URL=https://<preview>.vercel.app`), which compiles natively with Staging Preview env vars. |
| **INF-302** | **Mobile Test Selector** | `e2e/01-storefront-and-responsive.spec.ts` (Test 16, `mobile-chrome`) | `locator('header').first()` matched the desktop `<header>` hidden at `390×844` instead of the visible mobile header. | Update selector to `page.locator('header:visible').first()` (or visible nav landmark) in Stage 4. |
| **INF-303** | **Staging Seed Runner ESM Import** | `scripts/test/seed-staging.ts` | `tsx` is not installed and Node 22 `--experimental-strip-types` requires explicit `.ts` extension on relative imports (`./staging-guard.ts`). | Add `tsx` as devDependency or use `.mjs` wrapper for `seed-staging` / `cleanup-staging`. |

---

## 3. Missing / Unimplemented Functionality (`NOT IMPLEMENTED`)

| Item | Status | Notes |
|---|---|---|
| **Admin Testimonials CMS** | `NOT IMPLEMENTED` | Only static `TestimonialsSection` component exists; no `testimonials` table or `/admin/testimonials` route. |
| **Upstash Staging Redis** | `BLOCKED` / `MANUAL VERIFICATION REQUIRED` | Dedicated Staging Upstash Redis not yet provisioned; Preview relies on circuit-breaker fallback. |
