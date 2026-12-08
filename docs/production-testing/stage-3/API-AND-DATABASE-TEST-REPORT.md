# 03 — API, Component & Database Integration Test Report (Stage 3)

**Date:** 2026-12-08  
**Combined Automated Non-Browser Totals:** **239 / 239 PASSED** (`0` failed, `0` skipped)

---

## 1. Suite Execution Breakdown

| Suite | Command | Environment | Total | Passed | Failed | Status |
|---|---|---|---|---|---|---|
| **Vitest Unit, Component & Security** | `pnpm test` | Local (`vitest` + `happy-dom`) | 188 | 188 | 0 | `PASS` |
| **Node Structural Contracts** | `pnpm run test:contracts` | Local (`node:test`) | 43 | 43 | 0 | `PASS` |
| **Staging Live Supabase RLS & RPCs** | `pnpm run test:staging` | **Live Staging (`mtvulfnznwocubnnoicv`)** | 8 | 8 | 0 | `PASS` |
| **TypeScript Typecheck** | `pnpm run typecheck` | Local | — | 0 errors | 0 | `PASS` |
| **ESLint (`src/`)** | `pnpm run lint` | Local | 2,375 warnings | 0 errors | 0 | `PASS` |

---

## 2. Detailed Module Coverage

- **Unit & Business Logic (`tests/unit/business-logic.test.ts` — 18/18 `PASS`):** Integer-paise line/total pricing & GST, quote state machine transitions & terminal locks, `JC-001` / `JC-014-24V` SKU normalization/derivation/search patterns, Indian GSTIN regex, RBAC role hierarchy & system-protected permissions, fail-closed `GUEST_QUOTE_SECRET`, upload-session HMAC signing/tamper detection, and `staging-guard.ts` Production refusal.
- **Admin 3-Layer Auth Core (`src/lib/auth/__tests__/admin-three-layer-auth.test.ts` — 9/9 `PASS`):** 6-digit OTP generation, salted constant-time OTP hashing, session token hashing, email masking, security settings validation.
- **Catalogue Filter Utilities (`src/lib/catalog/__tests__/filter-utils.test.ts` — 14/14 `PASS`):** Stock filtering, variant option extraction, URL search param parsing/building.
- **React Component Testing (`tests/components/copyable-sku.test.tsx` — 2/2 `PASS`):** `CopyableSku` renders SKU, copies exact code to clipboard on click, and renders fallback when SKU is absent.
- **Guest Quote & Attachment API (`tests/integration/guest-quotes-and-attachments.test.ts` — 13/13 `PASS`):** `POST /api/quotes` (201, invalid JSON 400, honeypot 200 without DB write, idempotent replay 200, IP rate-limit 429 + `Retry-After`) and `POST/DELETE /api/media/quote-attachment` (PDF, JPG, PNG, WebP uploads, `HttpOnly` signed session cookie, >10MB 400, disallowed MIME 400, cross-session DELETE 403, own-session DELETE 200).
- **Live Staging Supabase RLS, Storage & RPCs (`tests/staging/rls-and-rpc.staging.test.ts` — 8/8 `PASS`):**
  - `anon` blocked from reading/updating `reference_configs`.
  - `anon` blocked from inserting into `categories`, `subcategories`, `product_applications`.
  - `anon` blocked from reading `quotes`, `customers`, `quote_invoices`, `quote_invoice_payments`, `admin_profiles`.
  - `quote-documents` confirmed private with `application/pdf`, `image/jpeg`, `image/png`, `image/webp`; `business-documents` confirmed private.
  - `resolve_or_create_customer` deduplicates normalized emails (`CED-CUS-*`).
  - `create_quote_atomic` creates quote (`CED-QT-YYMMDD-*`) atomically & preserves idempotency on replay.
  - `increment_invoice_counter` increments sequentially and atomically.
  - `derive_variant_sku` outputs canonical `JC-901-24V`.
