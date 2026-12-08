# Stage 4A — Updated Defect Register

**Status Legend:** `VERIFIED` | `FIXED` | `BLOCKED` | `OPEN`

---

## 1. Stage 3 Defects — Updated Status

| Defect ID | Severity | Description | Stage 3 Status | Stage 4A Status | Notes |
|---|---|---|---|---|---|
| **DEF-301** | P2 (A11y Critical) | Shared search input `aria-allowed-attr` across all 4 storefront routes | `FAIL` | **`VERIFIED`** | Fixed in `search-bar.tsx` (`role="combobox"` + `aria-controls`); 0 critical violations across all 5 audited routes. |
| **DEF-302** | P2 (A11y Critical) | Unlabeled department selector button on `/contact` (`button-name`) | `FAIL` | **`VERIFIED`** | Fixed in `contact-routing.tsx` (`aria-label="Select support department"`). |
| **DEF-303** | P2 (A11y Serious) | WCAG AA contrast & inline `link-in-text-block` | `FAIL` | **`FIXED` (Partial) / `OPEN` (16 minor nodes)** | `link-in-text-block` eliminated on all routes; `/products` is 0/0 violations; primary orange CTA & footer link upgraded to `orange-700` (`5.18:1`). 16 remaining secondary contrast nodes (`6` on `/`, `5` on `/quotes/new`, `3` on `/contact`, `2` on `/admin`) tracked as `OPEN` for optional polish. |
| **DEF-304** | P0 (Production DB) | Production `resolve_or_create_customer` ambiguous column (`42702`) + missing `generate_daily_reference` (`42883`) | `FAIL` (Prod) | **`VERIFIED` (Staging) / `BLOCKED` (Prod Rollout)** | Fixed & verified live on Staging via `2026120901_stage2_6_staging_schema_parity.sql`; awaits operator Production rollout. |
| **INF-301** | P1 (Test Infra) | Playwright `.next` build-env mismatch & Preview URL safety guard | `FAIL` | **`VERIFIED` (Local Staging) / `BLOCKED` (Deployed Preview)** | Production-domain blocker added in `playwright.config.ts`; all 19/19 Playwright tests passed against Staging-built local server. Deployed Vercel Preview run awaits Preview branch push. |
| **INF-302** | P2 (Test Infra) | Mobile header selector matched hidden desktop `<header>` | `FAIL` | **`VERIFIED`** | Updated to `header:visible, nav:visible` in `e2e/01-storefront-and-responsive.spec.ts`; all 4 mobile tests pass. |
| **INF-303** | P2 (Test Infra) | Staging seed/cleanup ESM runner (`tsx`) & schema column alignment | `FAIL` | **`VERIFIED`** | Installed `tsx`; fixed `slug` & `name` columns; verified `seed -> cleanup -> seed -> post-E2E cleanup` exit `0`. |

---

## 2. Newly Observed Staging-Only Items (Stage 4B Candidates)

| ID | Severity | Area | Status | Notes |
|---|---|---|---|---|
| **STG-401** | P2 | Staging `product_categories` FK & `store_settings` seed row | `OPEN` | Staging server logs showed `PGRST200` (missing FK `product_categories.product_id -> products.id`) and empty `store_settings` row on Staging. Add FK to `2026120901` and seed a `TEST-` `store_settings` row in `seed-staging.ts` before Vercel Preview UAT. |
| **OPS-401** | P0 (Pre-Deploy) | Production `GUEST_QUOTE_SECRET` + 3 Stage 2/2.6 migrations | `BLOCKED` (Operator Action) | Operator must set `GUEST_QUOTE_SECRET` (32+ chars) in Vercel Production **before** deploying Stage 2–4 code, then apply `2026120901`, `2026120902`, `2026120903` to Production. |
