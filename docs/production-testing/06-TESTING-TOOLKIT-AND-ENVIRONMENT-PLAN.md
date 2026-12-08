# 06 — Testing Toolkit & Environment Plan

---

## 1. Current Testing Infrastructure Gap Analysis

| Component | Current State | Gap / Issue |
|---|---|---|
| **Unit / Logic Runner** | `node --test tests/*.test.mjs` (9 static/contract files, 42 pass / 1 fail) | No TypeScript unit test runner installed. `package.json` defines `"test": "jest"`, but `jest` and `@types/jest` are **not installed**, breaking `tsc --noEmit` and leaving 2 `.test.ts` files unrunnable. |
| **E2E Browser Runner** | `"test:e2e": "playwright test"` in `package.json` | `@playwright/test` and browser binaries are **not installed**; no `playwright.config.ts` or `e2e/` directory exists. |
| **API / DB Integration Runner** | None | Zero automated tests hitting real Next.js API routes, Server Actions, or Supabase RLS policies. |
| **Staging Environment** | None (`vercel env ls` shows `Production` only) | Running automated write tests (quotes, invoices, stock deduction, user invites) against live Production Supabase/Resend/Cloudinary is unsafe. |
| **CI/CD Quality Gate** | None verified in repo | No automated PR pipeline blocking merges when `tsc`, `eslint`, unit, security, or E2E tests fail. |

---

## 2. Recommended Testing Toolkit (Tailored to Next.js 16 + React 19 + PNPM)

| Layer | Recommended Tool | Why It Fits Cedar Elevators |
|---|---|---|
| **Unit & Integration Tests (TypeScript)** | **Vitest** (`vitest`, `@vitest/coverage-v8`, `vite-tsconfig-paths`) | Native ESM + TypeScript + `@/` path alias support with zero Jest/Next16/React19 Babel friction; drop-in compatible with `describe`/`it`/`expect` in existing `admin-three-layer-auth.test.ts` and `filter-utils.test.ts` (replacing broken Jest script). |
| **React Component Tests** | **@testing-library/react** + `@testing-library/jest-dom` + `jsdom` | Lightweight verification of Quote Form, Variant Selector, Copyable SKU, and Banner Form states without full browser overhead. |
| **End-to-End Browser & Responsive Tests** | **Playwright** (`@playwright/test`) | First-class multi-browser (Chromium, WebKit/Safari, Mobile Chrome/Safari), trace viewer, network interception, PDF download verification, and multi-session auth states (`storageState` for `super_admin`, custom role, and guest). |
| **API & Security Contract Tests** | **Vitest** + native `fetch` (or Playwright `APIRequestContext`) | Directly tests all 83 API routes for auth (`401`/`403`), rate limits (`429`), validation (`400`), and IDOR isolation. |
| **Database RLS & RPC Tests** | **Vitest** + `@supabase/supabase-js` (3 clients: `anon`, `authenticated`, `service_role`) | Directly verifies RLS policies on all 88 tables and transactional RPCs (`create_quote_atomic`, `record_quote_invoice_payment`, `complete_quote_invoice_deal`) against Staging Supabase. |
| **Existing Contract Suite** | **Node Test Runner** (`node --test tests/*.test.mjs`) | Keep and fix the 1 stale assertion in `tests/settings-redesign.test.mjs`; fast (<300ms) structural guardrail. |
| **Static Quality & Bundle Audit** | `tsc --noEmit`, `eslint src`, `pnpm build` | Must all exit `0` in CI before any deployment. |
| **Email Testing (Staging)** | **Resend Test Mode / Sandbox Inbox** (e.g., `delivered@resend.dev` or Mailpit/Ethereal in staging) | Verifies email payloads, PDF links, and OTP delivery without spamming real customer inboxes. |
| **Accessibility & Perf (Stage 4)** | `@axe-core/playwright` + Lighthouse CI | Automated WCAG checks on storefront & admin + Core Web Vitals baselines. |

---

## 3. Environment & Test Data Isolation Architecture

**Golden Rule:** Automated tests that create quotes, customers, invoices, payments, stock adjustments, or admin invites MUST **NEVER** run against Production Supabase, Production Cloudinary root folders, or real customer emails.

### Required 3-Tier Environment Topology

| Environment | Hosting | Supabase | Cloudinary | Resend | Upstash Redis |
|---|---|---|---|---|---|
| **Local Dev / Unit** | `localhost:3000` | Local Supabase CLI (`supabase start`) or Staging DB | Mocked or `cedar-dev/` folder | Mocked / Console | Mocked / Dev DB |
| **Staging / QA (NEW — REQUIRED)** | Vercel `Preview` (`staging` branch) | **Dedicated Staging Supabase Project** (schema synced from `supabase/migrations/`) | Separate folder prefix `cedar-staging/` (cleaned after test runs) | Resend test addresses (`delivered@resend.dev` / staging catch-all) | Separate Upstash Staging Redis instance |
| **Production** | `cedarelevators.in` & `admin.cedarelevators.in` | Live Project `hbkdbrxzqaraarivudej` | Live Production Cloudinary | Live `updates.cedarelevators.in` | Live Upstash Redis |

### Deterministic Test Fixtures & Cleanup Strategy
- **Seed Script (`scripts/test/seed-staging.ts` — Stage 2):** Seeds deterministic staging records prefixed with `TEST-` / `@test.cedarelevators.local`:
  - 5 products (`JC-901`–`JC-905`), including multi-variant product with known stock (`10` and `2` for Workflow 5).
  - 3 admin accounts: `super_admin`, `sales_manager` (pricing/issuing only), and `quote_viewer` (read-only custom role).
  - 1 active Hero Banner + 1 Shop by Elevator Type Banner.
- **Teardown Script (`scripts/test/cleanup-staging.ts` — Stage 2):** Deletes only `TEST-` / `@test.cedarelevators.local` rows and staging storage objects after each suite, leaving Staging clean and repeatable.
- **Production Read-Only Smoke Tests Only:** On Production, ONLY non-mutating `GET` health/render checks (homepage `200`, `/products` `200`, `/api/admin/*` returns `401` when unauthenticated, `robots.txt`/`sitemap.xml` `200`) are permitted.

---

## 4. Mandatory Manual Testing Requirements (Cannot Be Fully Automated)

Even with 100% automated E2E coverage, the following checks require human QA sign-off before go-live:
1. **PDF Visual Layout Inspection:** Open generated Quotation PDF (`quote-pdf.ts`) and Invoice PDF (`quote-invoice-pdf.ts`) in Adobe/Chrome PDF viewer to verify logo sharpness, Indian Rupee (`₹`) / number alignment, GST table wrapping on 15+ line items, page breaks, and bank details.
2. **Live Resend Email Rendering & Deliverability:** Inspect actual received emails (Quote Confirmation, Quote Issued, Invoice, Admin OTP, Team Invite) across Gmail, Outlook, and Apple Mail (desktop + mobile) and verify SPF/DKIM/DMARC pass (not landing in Spam).
3. **Real Mobile Device & PWA Testing:** Test iOS Safari and Android Chrome on physical devices for touch targets, sticky mobile dock, camera/gallery upload of visiting cards on `/quotes/new`, PWA install prompt, and `/~offline` airplane-mode fallback.
4. **Cloudinary Dual-Delete Verification:** Upload a product image in Admin, confirm it appears in Cloudinary Media Library, delete it in Admin, and visually verify it is removed from both the product page/thumbnail AND Cloudinary storage.
5. **Production Subdomain Routing & SSL:** Verify `https://cedarelevators.in/admin` redirects `308` to `https://admin.cedarelevators.in/`, cookies do not leak across origins, and HTTPS certificates are valid on both apex and `admin.` subdomains.
