# Stage 4C — Lighthouse Final Report (Deployed Vercel Preview)

**Tool:** `lighthouse@12` (headless Chromium, mobile preset, authenticated via temporary `--extra-headers` JSON file deleted immediately after each run)  
**Targets:** Deployed Vercel Preview URLs (authenticated via Preview-only bypass header).

---

## Collected Metrics

| Route | Preview Build | Performance | Accessibility | Best Practices | SEO | FCP | LCP | INP / Max FID | CLS | TBT |
|---|---|---|---|---|---|---|---|---|---|---|
| `/` | `dpl_Dec8ijxG2r2CtSsrbouUexa7GgAK` (`task-1494`) | `N/A` (`NO_LCP`) | **95** | **93** | **69** | `6.8 s` | `N/A` (`NO_LCP`) | `70 ms` | `0` | `N/A` |
| `/products` | `dpl_GXXBL8X1cRRi5j591yAUUo7osmwd` (`task-1341`) | **65** | **95** | **96** | **66** | `2.4 s` | `5.4 s` | `190 ms` | `0` | `350 ms` |
| `/products/test-pencil-reed-switch-nc` | `dpl_GXXBL8X1cRRi5j591yAUUo7osmwd` (`task-1341`) | **85** | **98** | **96** | **58** | `2.0 s` | `3.4 s` | `160 ms` | `0` | `200 ms` |
| `/quotes/new` | `dpl_GXXBL8X1cRRi5j591yAUUo7osmwd` (`task-1341`) | **76** | **98** | **96** | **66** | `2.5 s` | `4.0 s` | `140 ms` | `0` | `210 ms` |
| `/contact` | `dpl_GXXBL8X1cRRi5j591yAUUo7osmwd` (`task-1341`) | **61** | **96** | **96** | **69** | `3.0 s` | `4.4 s` | `350 ms` | `0` | `540 ms` |

---

## Key Observations

- **CLS:** `0` across all 5 routes (no layout shift).
- **Accessibility:** `95–98` across all 5 routes, paired with `0` WCAG 2.1 AA violations in `axe-core`.
- **Homepage `NO_LCP`:** Lighthouse's simulated mobile trace on `/` threw `LanternError: NO_LCP` (no LCP candidate recorded before trace completion), while Playwright recorded live desktop `domContentLoadedMs: 6296` and mobile `domContentLoadedMs: 3948`.
- **SEO (`58–69`):** Reflects Preview `X-Robots-Tag: noindex` header injected by Vercel for non-production Preview deployments (expected and desirable for Preview).
- **Mobile LCP (`3.4 s – 5.4 s`) on `/products`, `/quotes/new`, `/contact`:** Moderate JS hydration / image delivery latency under simulated slow 4G throttling; non-blocking for Phase 1 functional correctness, tracked for post-launch optimization.
