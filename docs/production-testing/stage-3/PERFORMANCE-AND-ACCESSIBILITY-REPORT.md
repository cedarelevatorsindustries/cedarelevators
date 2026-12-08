# 05 — Performance & Accessibility Report (Stage 3)

**Date:** 2026-12-08  
**Tools Executed:** `@axe-core/playwright` (`WCAG 2.0 A/AA`, `WCAG 2.1 AA`) + Playwright `PerformanceNavigationTiming`

---

## 1. Accessibility Audit Results (`e2e/04-accessibility-axe.spec.ts`)

| Route | Total Violations | Critical | Serious | Moderate | Minor | Specific Axe Rules Triggered | Status |
|---|---|---|---|---|---|---|---|
| `/` | 3 | **1** | 2 | 0 | 0 | `critical: aria-allowed-attr (1)`, `serious: color-contrast (24)`, `serious: link-in-text-block (1)` | `FAIL` |
| `/products` | 3 | **1** | 2 | 0 | 0 | `critical: aria-allowed-attr (1)`, `serious: color-contrast (50)`, `serious: link-in-text-block (1)` | `FAIL` |
| `/quotes/new` | 3 | **1** | 2 | 0 | 0 | `critical: aria-allowed-attr (1)`, `serious: color-contrast (7)`, `serious: link-in-text-block (1)` | `FAIL` |
| `/contact` | 4 | **2** | 2 | 0 | 0 | `critical: aria-allowed-attr (1)`, `critical: button-name (1)`, `serious: color-contrast (5)`, `serious: link-in-text-block (1)` | `FAIL` |
| `/admin` | 1 | **0** | 1 | 0 | 0 | `serious: color-contrast (2)` | `PASS` *(0 critical)* |

### Actionable Root Causes (For Stage 4 Fix)
1. **Global Storefront Layout (`aria-allowed-attr` — Critical, appears on all 4 storefront routes):** A shared header/footer/layout element carries an ARIA attribute not permitted on its HTML role. Fixing this single shared element clears the critical blocker on `/`, `/products`, `/quotes/new`, and `/contact` simultaneously.
2. **`/contact` Icon Button (`button-name` — Critical):** One icon-only button on `/contact` lacks an `aria-label` or accessible text.
3. **Color Contrast (`color-contrast` — Serious):** Orange/muted-gray text on light/warm backgrounds across storefront cards and buttons (up to 50 nodes on `/products`) falls below the 4.5:1 WCAG AA contrast ratio.
4. **Link in Text Block (`link-in-text-block` — Serious):** One inline link in shared storefront layout relies on color alone without underline/border distinction.

---

## 2. Performance Baseline (Local Staging Server — Desktop Chrome `1440×900`)

| Route | TTFB | DOMContentLoaded | Load | Horizontal Overflow (`1440×900`) | Status |
|---|---|---|---|---|---|
| `/` | `24 ms` | `908 ms` | `1,221 ms` | `<= 4px` (none) | `PASS` |

- **Lighthouse CI (`NOT TESTED` / Stage 4):** Full Core Web Vitals (LCP, INP, CLS, bundle size) should be measured via Lighthouse against the deployed **Vercel Preview** URL in Stage 4 (local `127.0.0.1` loopback TTFB does not reflect real CDN/edge latency).
