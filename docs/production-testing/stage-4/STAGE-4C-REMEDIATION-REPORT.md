# Stage 4C — Remediation Report

**Date:** 2026-12-09  
**Scope:** Closure of Stage 4B release blockers on Cedar Elevators without modifying Production database, Storage, environment variables, or Production deployments.

---

## 1. Accessibility Remediation (`image-alt` & `color-contrast`)

1. **Homepage `image-alt` violations (7 nodes) — FIXED & PREVIEW VERIFIED**
   - **File:** `src/components/home/shop-by-elevator-type.tsx`
   - **Root Cause:** Elevator type records in Staging/DB expose `name` while `t.title` was `undefined`, causing `<img alt={type.title} />` on 7 `<a>` cards to omit the `alt` attribute.
   - **Fix:** Added `resolvedTitle = t.title || (t as any).name || t.slug || "Elevator Type"` and ensured `alt={type.title || ""}` on the image element.
   - **Verification:** `axe-core` scan on `/` in Playwright Preview run (`task-1488`) returned `total=0 critical=0 serious=0 moderate=0 minor=0`.

2. **Homepage Services Carousel `color-contrast` violations (5 nodes) — FIXED & PREVIEW VERIFIED**
   - **File:** `src/components/home/services-carousel.tsx`
   - **Root Cause:** After applying `20261208_create_services_and_service_quotes.sql` to Staging, the newly rendered Services Carousel failed `color-contrast` on `.type-eyebrow.text-orange-600` (`#f54900` on `#ffffff`, 3.59:1) and 4 service card CTA labels (`text-[#E85A24]` on `#ffffff`, 3.54:1).
   - **Fix:** Updated eyebrow to `text-orange-700` and card CTA text to `text-[#C2410C]` (Tailwind `orange-700`, >= 4.5:1 on white), preserving Cedar's burnt-orange palette.
   - **Verification:** `axe-core` scan across all 5 audited routes (`/`, `/products`, `/quotes/new`, `/contact`, `/admin`) on Vercel Preview (`dpl_Dec8ijxG2r2CtSsrbouUexa7GgAK`) returned **0 critical, 0 serious, 0 moderate, 0 minor** violations.

---

## 2. Build & TypeScript Fix

- **File:** `src/app/(main)/services/[slug]/page.tsx`
- **Root Cause:** Called `getOptimizedImageUrl(service.image_url, 'hero')`, whereas `MediaDeliveryPreset` only permits `'thumbnail' | 'card' | 'gallery' | 'detail' | 'banner' | 'original'`.
- **Fix:** Changed `'hero'` to `'detail'`.
- **Verification:** `pnpm run typecheck` exited `0`; Vercel Preview build (`dpl_Dec8ijxG2r2CtSsrbouUexa7GgAK`) compiled and reached `READY`.

---

## 3. Staging Schema & RPC Parity Fix (Staging Only: `mtvulfnznwocubnnoicv`)

1. **Applied `supabase/migrations/20261208_create_services_and_service_quotes.sql` to Staging ONLY (`mtvulfnznwocubnnoicv`)**
   - Created `public.services` (4 seeded services) and added service-enquiry columns and `create_quote_atomic` 18-parameter signature.
2. **Fixed Staging `public.users.customer_reference` & overloaded RPC**
   - Added `ALTER TABLE public.users ADD COLUMN IF NOT EXISTS customer_reference TEXT;` + unique index on Staging `mtvulfnznwocubnnoicv`, and dropped the legacy 13-arg `create_quote_atomic` overload on Staging so only the 18-arg function exists.
3. **Fixed `quotes_priority_check` & `quote_audit_log` mismatches in `20261208_create_services_and_service_quotes.sql`**
   - Changed `priority` insert from `'normal'` to `'medium'` (matching `quotes_priority_check`: `'low' | 'medium' | 'high'`).
   - Changed `quote_audit_log` insert columns/values from `(action, actor_name)` / `'submitted'` to `(action_type, admin_name)` / `'created'` (matching `quote_audit_log_action_type_check`).
   - **Verification:** `POST /api/quotes` + idempotency replay in `e2e/02-guest-quotation-flow.spec.ts` **PASSED** against the live Vercel Preview URL.

---

## 4. Preview Automation Bypass

- **Configuration:** Configured Preview-only `VERCEL_AUTOMATION_BYPASS_SECRET` via Vercel `PATCH /v1/projects/{id}/protection-bypass` without disabling `ssoProtection`.
- **Playwright:** Updated `playwright.config.ts` to attach `x-vercel-protection-bypass` and `x-vercel-set-bypass-cookie: true` headers when `PLAYWRIGHT_BASE_URL` is set.
- **Security:** Bypass secret is stored only in gitignored `.env.staging.local` and never printed in logs or reports.
