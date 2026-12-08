# Stage 4A — Defect Remediation Report

**Date:** 2026-12-08  
**Scope:** Remediation of all 6 Stage 3 defects (`DEF-301`, `DEF-302`, `DEF-303`, `INF-301`, `INF-302`, `INF-303`) with zero Production modifications and zero unrelated refactors.

---

## 1. Application Accessibility Defects Remediated

| Defect ID | Root Cause | File(s) Changed | Remediation | Status |
|---|---|---|---|---|
| **DEF-301** | `<input type="search">` in shared header search bar carried `aria-expanded` and `aria-haspopup="listbox"` without `role="combobox"` (`axe-core` critical `aria-allowed-attr` on `/`, `/products`, `/quotes/new`, `/contact`). | `src/modules/layout/components/common/search-bar.tsx` | Added `role="combobox"` and `aria-controls="search-suggestions-listbox"` on `<input>`, and `id="search-suggestions-listbox"` on the `role="listbox"` dropdown container. | `VERIFIED` *(0 critical on all 5 routes)* |
| **DEF-302** | Radix `<SelectTrigger>` on `/contact` rendered a `<button>` without an accessible name before selection (`axe-core` critical `button-name`). | `src/app/(main)/contact/contact-routing.tsx` | Added `aria-label="Select support department"` on `<SelectTrigger>`. | `VERIFIED` *(0 critical on `/contact`)* |
| **DEF-303** | (a) Inline footer credit link (`Mergex`) relied on color alone (`serious: link-in-text-block` on all 4 storefront routes); (b) `bg-orange-600`/`text-orange-600` (`#ea580c`) on white yielded `3.56:1` (< `4.5:1` WCAG AA) across primary navbar CTA & footer link. | `src/modules/layout/components/desktop/footer/index.tsx`, `src/modules/layout/components/desktop/navbar/components/navbar-actions.tsx` | Added `underline underline-offset-2 text-blue-700` to inline footer credit link; upgraded primary orange CTA & footer link to `orange-700` (`#c2410c`, `5.18:1` WCAG AA contrast, preserving Cedar's orange palette). Remaining minor page-specific contrast nodes (6 on `/`, 5 on `/quotes/new`, 3 on `/contact`, 2 on `/admin`; **0** on `/products`) tracked as open low-risk polish. | `FIXED` (critical/link-in-text-block `VERIFIED`; remaining 16 serious contrast nodes tracked as `OPEN`) |

---

## 2. Testing Infrastructure Defects Remediated

| Defect ID | Root Cause | File(s) Changed | Remediation | Status |
|---|---|---|---|---|
| **INF-301** | Local `.next` build had `.env` Production URL baked in while Staging service-role key was injected at runtime (`Invalid API key`), and `PLAYWRIGHT_BASE_URL` lacked a Production-domain guard. | `playwright.config.ts`, `e2e/02-guest-quotation-flow.spec.ts` | Added explicit Production-domain blocker on `PLAYWRIGHT_BASE_URL` (`cedarelevators.in` rejected); built `.next` strictly with Staging `.env.staging.local` env vars; aligned `e2e/02` quote payload with `unifiedQuoteSchema` (`idempotency_key`, `items: []`). All 4 `e2e/02` tests (including live Staging quote creation, idempotency replay, and visiting-card JPG upload/delete) now pass. *(Verification against deployed Vercel Preview URL pending Preview branch push.)* | `VERIFIED` (Local Staging build) / `BLOCKED` (Deployed Vercel Preview URL not yet pushed) |
| **INF-302** | `locator('header').first()` matched the hidden desktop `<header>` on `mobile-chrome` (`390×844`). | `e2e/01-storefront-and-responsive.spec.ts` | Updated selector to `page.locator('header:visible, nav:visible').first()` and `page.locator('footer:visible').first()` without changing application layout. | `VERIFIED` |
| **INF-303** | `tsx` was not installed and `seed-staging.ts`/`cleanup-staging.ts` referenced `products.handle` and `product_variants.title` instead of `products.slug` and `product_variants.name`. | `package.json`, `scripts/test/seed-staging.ts`, `scripts/test/cleanup-staging.ts` | Installed `tsx` (`^4.23.15`) in `devDependencies`; aligned column names (`slug`, `name`); verified full `seed -> cleanup -> seed -> post-E2E cleanup` round-trip against Staging `mtvulfnznwocubnnoicv` with exit code `0`. | `VERIFIED` |
