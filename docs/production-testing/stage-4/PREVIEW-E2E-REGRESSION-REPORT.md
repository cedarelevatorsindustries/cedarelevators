# Stage 4B — Preview & Local Staging E2E Regression Report

**Date:** 2026-12-08  
**Staging Database:** `mtvulfnznwocubnnoicv` (cleaned after every run via `scripts/test/cleanup-staging.ts`; Production `hbkdbrxzqaraarivudej` 100% untouched)

---

## 1. Deployed Vercel Preview Run (`PLAYWRIGHT_BASE_URL=https://cedarelevators-c13xmgcqz-muthu-lingams-projects.vercel.app`)

- **Result:** `Blocked` by **Vercel Deployment Protection** (`https://vercel.com/login` SSO gate intercepted all unauthenticated Playwright requests to the Preview URL).
- **Action Required:** Configure `VERCEL_AUTOMATION_BYPASS_SECRET` in Vercel Project Settings -> Deployment Protection (or disable Preview SSO for staging) and pass `x-vercel-protection-bypass` header in Playwright `extraHTTPHeaders` to execute against the live Preview URL.

---

## 2. Local Staging Build Regression Run (`pnpm run test:e2e` against `mtvulfnznwocubnnoicv`)

| Test Area | Total | Passed | Failed | Status |
|---|---|---|---|---|
| **Storefront, Catalogue, Redirects, Responsive (Desktop + Mobile)** | 8 | 8 | 0 | `Verified PASS` |
| **Guest Quotation (`POST /api/quotes` + idempotency), Visiting-Card JPG Upload/Delete, Quote Tracking & Invalid Token** | 4 | 4 | 0 | `Verified PASS` |
| **Live Admin Auth Gate & 19 Remediated Admin APIs (`401`/`410`/`401` Cron)** | 2 | 2 | 0 | `Verified PASS` |
| **Tightened Axe-Core WCAG 2.0/2.1 AA (`critical=0 AND serious=0`)** | 5 | **4** (`/products`, `/quotes/new`, `/contact`, `/admin`) | **1** (`/` `image-alt` — 7 nodes; **0 serious contrast!**) | `Failed` (1 remaining `image-alt` on `/`) |
| **Post-Run Staging Cleanup (`cleanup-staging.ts`)** | 1 | 1 | 0 | `Verified PASS` |

---

## 3. Non-Browser Automated Suites (Unchanged / Green)

- **TypeScript (`pnpm run typecheck`):** `Verified PASS` (0 errors)
- **ESLint (`pnpm run lint`):** `Verified PASS` (0 errors, 2,375 tracked warnings)
- **Node Structural Contracts (`pnpm run test:contracts`):** `Verified PASS` (**43 / 43**)
- **Vitest Unit + RTL Component + Security (`pnpm test`):** `Verified PASS` (**188 / 188**)
- **Live Staging DB RLS, Storage & RPCs (`pnpm run test:staging`):** `Verified PASS` (**8 / 8**)
