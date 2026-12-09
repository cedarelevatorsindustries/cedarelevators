# Stage 4C — Preview Automation Verification

**Deployment URL:** `https://cedarelevators-1dxltzc2y-muthu-lingams-projects.vercel.app`  
**Deployment ID:** `dpl_Dec8ijxG2r2CtSsrbouUexa7GgAK`  
**Environment:** `preview` (`target: null`, `readyState: READY`)  
**Protection:** `vercel_authentication` (`ssoProtection: all_except_custom_domains`) + Preview-only `VERCEL_AUTOMATION_BYPASS_SECRET`

---

## 1. Environment Isolation Verification

- **Supabase:** Staging project `mtvulfnznwocubnnoicv` ONLY (Production `hbkdbrxzqaraarivudej` untouched).
- **Cloudinary:** Staging folder prefix `cedar-staging/` ONLY.
- **Email Sink:** Resend test sink ONLY; no real customer emails sent.
- **Cleanup:** `scripts/test/cleanup-staging.ts` executed post-run against `mtvulfnznwocubnnoicv` (`Cleanup completed safely.`).

---

## 2. Playwright E2E + Axe-Core Results (`task-1488`, 19 / 19 PASSED)

| # | Project | Spec / Test | Status |
|---|---|---|---|
| 1 | `desktop-chrome` | `e2e/01` — Homepage renders cleanly & navigation timings (`ttfbMs: 1273`, `domContentLoadedMs: 6296`) | **PASS** |
| 2 | `desktop-chrome` | `e2e/01` — Products catalogue loads seeded Staging products & search | **PASS** |
| 3 | `desktop-chrome` | `e2e/01` — Canonical redirects enforce Phase 1 storefront boundaries | **PASS** |
| 4 | `desktop-chrome` | `e2e/01` — Contact page renders cleanly | **PASS** |
| 5 | `desktop-chrome` | `e2e/02` — Guest quote request page renders form & business verification | **PASS** |
| 6 | `desktop-chrome` | `e2e/02` — Guest quote API accepts valid Staging submission & enforces idempotency | **PASS** |
| 7 | `desktop-chrome` | `e2e/02` — Visiting card JPG upload to private `quote-documents` & cross-session delete `403` | **PASS** |
| 8 | `desktop-chrome` | `e2e/02` — Quote tracking page loads & invalid bearer token view safely rejected | **PASS** |
| 9 | `desktop-chrome` | `e2e/03` — `/admin` renders login gate when unauthenticated & hides dashboard data | **PASS** |
| 10 | `desktop-chrome` | `e2e/03` — All previously vulnerable Admin APIs return `401`/`410` when unauthenticated | **PASS** |
| 11 | `desktop-chrome` | `e2e/04` — `axe-core` WCAG 2.1 AA scan on `/` (`0` critical, `0` serious, `0` moderate, `0` minor) | **PASS** |
| 12 | `desktop-chrome` | `e2e/04` — `axe-core` WCAG 2.1 AA scan on `/products` (`0/0/0/0`) | **PASS** |
| 13 | `desktop-chrome` | `e2e/04` — `axe-core` WCAG 2.1 AA scan on `/quotes/new` (`0/0/0/0`) | **PASS** |
| 14 | `desktop-chrome` | `e2e/04` — `axe-core` WCAG 2.1 AA scan on `/contact` (`0/0/0/0`) | **PASS** |
| 15 | `desktop-chrome` | `e2e/04` — `axe-core` WCAG 2.1 AA scan on `/admin` (`0/0/0/0`) | **PASS** |
| 16 | `mobile-chrome` | `e2e/01` — Homepage mobile renders cleanly (`ttfbMs: 1405`, `domContentLoadedMs: 3948`) | **PASS** |
| 17 | `mobile-chrome` | `e2e/01` — Products catalogue mobile search | **PASS** |
| 18 | `mobile-chrome` | `e2e/01` — Canonical redirects mobile | **PASS** |
| 19 | `mobile-chrome` | `e2e/01` — Contact page mobile | **PASS** |

**Summary:** **19 passed, 0 failed, 0 skipped** on deployed Vercel Preview.
