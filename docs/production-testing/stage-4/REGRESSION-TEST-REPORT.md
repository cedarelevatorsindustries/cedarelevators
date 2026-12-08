# Stage 4A — Full Regression Test Report

**Execution Date:** 2026-12-08  
**Environment Distinction:** All suites ran locally against isolated Staging Supabase (`mtvulfnznwocubnnoicv`) and a Staging-compiled local Next.js build (`127.0.0.1:3100`). **Zero** tests ran against Production (`hbkdbrxzqaraarivudej`), and deployed Vercel Preview URL verification remains pending Preview branch push.

---

## 1. Consolidated Regression Results (**258 / 258 Automated Tests PASSED**)

| Suite | Command | Environment | Total | Passed | Failed | Skipped | Status |
|---|---|---|---|---|---|---|---|
| **TypeScript Typecheck** | `pnpm run typecheck` | Local | — | 0 errors | 0 | 0 | `VERIFIED` (`PASS`) |
| **ESLint (`src/`)** | `pnpm run lint` | Local | 2,375 warnings | 0 errors | 0 | 0 | `VERIFIED` (`PASS`) |
| **Node Structural Contracts** | `pnpm run test:contracts` | Local | 43 | 43 | 0 | 0 | `VERIFIED` (`PASS`) |
| **Vitest Unit, RTL Component & Security** | `pnpm test` | Local (`vitest` + `happy-dom`) | 188 | 188 | 0 | 0 | `VERIFIED` (`PASS`) |
| **Staging Live DB RLS, Storage & RPCs** | `pnpm run test:staging` | **Live Staging (`mtvulfnznwocubnnoicv`)** | 8 | 8 | 0 | 0 | `VERIFIED` (`PASS`) |
| **Playwright E2E + Live Security + Axe-Core** | `pnpm run test:e2e` | Local Staging Build + Chromium (Desktop & Mobile) | 19 | **19** | **0** | 0 | `VERIFIED` (`PASS`) |
| **Staging Seed & Cleanup Round-Trip** | `tsx scripts/test/seed-staging.ts` & `cleanup-staging.ts` | **Live Staging (`mtvulfnznwocubnnoicv`)** | 2 | 2 | 0 | 0 | `VERIFIED` (`PASS`) |

---

## 2. Axe-Core WCAG 2.0/2.1 AA Before vs After Comparison

| Route | Stage 3 Before | Stage 4A After | Delta |
|---|---|---|---|
| `/` | `3` violations (`1 critical`, `24 contrast`, `1 link-in-text-block`) | **`1` (`0 critical`, `6 contrast`, `0 link-in-text-block`)** | **-100% critical, -75% contrast** |
| `/products` | `3` violations (`1 critical`, `50 contrast`, `1 link-in-text-block`) | **`0` (`0 critical`, `0 serious`, `0 moderate`, `0 minor`)** | **100% clean** |
| `/quotes/new` | `3` violations (`1 critical`, `7 contrast`, `1 link-in-text-block`) | **`1` (`0 critical`, `5 contrast`, `0 link-in-text-block`)** | **-100% critical** |
| `/contact` | `4` violations (`2 critical`, `5 contrast`, `1 link-in-text-block`) | **`1` (`0 critical`, `3 contrast`, `0 link-in-text-block`)** | **-100% critical** |
| `/admin` | `1` violation (`0 critical`, `2 contrast`) | **`1` (`0 critical`, `2 contrast`)** | **0 critical** |

---

## 3. Additional Staging Schema Observation Logged During E2E

During the local Staging server run, server logs noted two non-blocking Staging-only PostgREST warnings on `/products` (`PGRST200` missing FK between `products` and `product_categories`, and `PGRST202` missing 6-arg `search_products` overload) plus empty `store_settings` row on Staging. Pages rendered `200 OK` via safe fallbacks; adding the `product_categories` FK and seeding a default Staging `store_settings` row is tracked in the Updated Defect Register for Stage 4B.
