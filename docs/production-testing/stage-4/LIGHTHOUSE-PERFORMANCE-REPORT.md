# Stage 4B — Lighthouse & Performance Validation Report

**Date:** 2026-12-08

---

## 1. Deployed Vercel Preview Lighthouse Audit Status

| Route | Deployed Preview (`cedarelevators-c13xmgcqz-muthu-lingams-projects.vercel.app`) | Status |
|---|---|---|
| `/` (Homepage) | Redirected to `https://vercel.com/login` (Vercel Deployment Protection SSO gate) | `Blocked` |
| `/products` (PLP) | Redirected to `https://vercel.com/login` | `Blocked` |
| `/products/[handle]` (PDP) | Redirected to `https://vercel.com/login` | `Blocked` |
| `/quotes/new` (Quote Request) | Redirected to `https://vercel.com/login` | `Blocked` |
| `/contact` (Contact) | Redirected to `https://vercel.com/login` | `Blocked` |

> **Honest Disclosure:** Full Lighthouse scores (Performance, Accessibility, Best Practices, SEO, LCP, INP, CLS) against the deployed Vercel Preview URL could not be collected without bypassing Vercel Deployment Protection. Once the project owner provides `VERCEL_AUTOMATION_BYPASS_SECRET` (or temporarily disables Preview SSO for staging), run:
> `npx lighthouse https://cedarelevators-c13xmgcqz-muthu-lingams-projects.vercel.app --extra-headers='{"x-vercel-protection-bypass":"<SECRET>"}' --output=json`

---

## 2. Local Staging Build Navigation Timing Baseline (Playwright Chromium)

| Route & Viewport | TTFB | DOMContentLoaded | Load | Horizontal Overflow | Status |
|---|---|---|---|---|---|
| `/` Desktop (`1440×900`) | `11 ms` | `341 ms` | `458 ms` | `<= 4px` (none) | `Verified PASS` (Local Staging) |
| `/` Mobile (`390×844`) | `4 ms` | `297 ms` | `376 ms` | `<= 4px` (none) | `Verified PASS` (Local Staging) |
