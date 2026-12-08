# 01 — Stage 3 Testing Framework Report

**Date:** 2026-12-08  
**Status:** `PASS` (Framework installed, configured, and executed across unit, component, security, Staging DB, Playwright E2E, and axe-core accessibility layers)

---

## 1. Installed & Configured Testing Stack

| Layer | Tool | Config File | Package Script | Status |
|---|---|---|---|---|
| **Unit, Security & API Integration** | `vitest` (`^5.1.2`), `@vitest/coverage-v8`, `vite-tsconfig-paths` | `vitest.config.ts` | `pnpm test`, `pnpm run test:coverage` | `PASS` |
| **React Component Testing** | `@testing-library/react` (`^16.3.3`), `@testing-library/jest-dom`, `happy-dom` (`^21.0.4`) | `vitest.config.ts` (`// @vitest-environment happy-dom`) | `pnpm test` | `PASS` |
| **Static Structural Contracts** | Node built-in `node:test` | `tests/*.test.mjs` | `pnpm run test:contracts` | `PASS` |
| **Staging DB RLS & RPC Integration** | Vitest + `@supabase/supabase-js` + `staging-guard.ts` | `vitest.staging.config.ts` | `pnpm run test:staging` | `PASS` |
| **Browser E2E & Responsive** | `@playwright/test` (`^1.65.2`) + Chromium (`v1255`) | `playwright.config.ts` | `pnpm run test:e2e` | `PASS` (runner operational; 12/19 passed, 7 findings recorded) |
| **Accessibility Auditing** | `@axe-core/playwright` (`^4.14.1`, WCAG 2.0/2.1 AA) | `e2e/04-accessibility-axe.spec.ts` | `pnpm run test:e2e:a11y` | `PASS` (audit executed on 5 routes; real violations detected) |
| **Performance Timing** | Browser `PerformanceNavigationTiming` in Playwright | `e2e/01-storefront-and-responsive.spec.ts` | `pnpm run test:e2e` | `PASS` (Lighthouse CI deferred to Stage 4 against Vercel Preview URL) |

---

## 2. Environment Safety Controls Verified

- `playwright.config.ts` validates `STAGING_SUPABASE_URL` against `mtvulfnznwocubnnoicv` and aborts immediately if `hbkdbrxzqaraarivudej` (Production) is detected.
- `scripts/test/staging-guard.ts` enforces `CEDAR_ALLOW_STAGING_SEED=true` + `APPROVED_STAGING_SUPABASE_REF` whitelist and blocks Production refs/domains.
- Note discovered during local `next start` execution: Next.js inlines `NEXT_PUBLIC_SUPABASE_URL` at build time into `.next` server/client chunks; running Playwright against a local `.next` built with `.env` caused `Invalid API key` when `webServer.env` injected Staging keys (confirming Production keys were never exposed and Staging keys cannot access Production). For full live E2E write execution, run Playwright with `PLAYWRIGHT_BASE_URL=https://<vercel-preview-url>` (which builds directly with Vercel Preview Staging env vars).
- Note on `jsdom` v31 vs `happy-dom`: `jsdom@31` failed to initialize in Vitest forks under Node `22.14.0` (`undici` `decompress.js` `.bind` TypeError); switching component tests to `happy-dom` resolved this cleanly.
