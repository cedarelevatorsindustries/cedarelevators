# 07 — Remaining Issues & Stage 3 Readiness

**Stage 2 Overall Verdict:** **CODE & LOCAL QUALITY GATES COMPLETE (`LOCALLY VERIFIED`) — FULL STAGE 2 COMPLETION IS `BLOCKED` ONLY ON STAGING INFRASTRUCTURE PROVISIONING & OPERATOR PRODUCTION CONFIG.**

---

## 1. Status of All Stage 2 Items

| Workstream | Status | Notes |
|---|---|---|
| Admin API RBAC Hardening (`ISS-001`, `ISS-007`) | `LOCALLY VERIFIED` | 17 Admin API files secured + 1 retired (`410`); 76 regression tests passing. |
| Privileged Server Actions Hardening (`ISS-002`) | `LOCALLY VERIFIED` | 10 Server Action modules secured; 56 regression tests passing. |
| Dedicated `GUEST_QUOTE_SECRET` Fail-Closed (`ISS-008`) | `LOCALLY VERIFIED` / `PRODUCTION ACTION REQUIRED` | Code fail-closed in production; operator must set 32+ char `GUEST_QUOTE_SECRET` in Vercel Production BEFORE deploying this code! |
| Storage Bucket Hardening (`ISS-003`, `ISS-004`) | `IMPLEMENTED` / `PRODUCTION ACTION REQUIRED` | Additive SQL migration ready; must be applied & verified in Staging first. |
| Supabase RLS Hardening (`ISS-005`, `ISS-006`) | `IMPLEMENTED` / `PRODUCTION ACTION REQUIRED` | Additive SQL migration ready; must be applied & verified in Staging first. |
| Quality Gates (`tsc`, `eslint`, `node:test`, `vitest`) | `LOCALLY VERIFIED` | `tsc` = 0 errors, `eslint` = 0 errors, `node:test` = 43/43, `vitest` = 186/186. |
| Isolated Staging Environment (`ISS-012`) | `BLOCKED` | Seed/cleanup scripts & safety guards implemented; requires owner to provision Staging Supabase project & Vercel Preview env vars. |

---

## 2. Mandatory Manual Operator Actions (Before Production Deploy)

> **CRITICAL DEPLOYMENT ORDER WARNING:** Because `src/lib/auth/guest-quote-secret.ts` now **fails closed in production**, the operator **MUST** configure `GUEST_QUOTE_SECRET` (minimum 32 random characters) in Vercel Production Environment Variables **BEFORE** deploying the Stage 2 code to Production, otherwise guest quote OTP / attachment upload signing will intentionally throw an error in Production.

1. **Provision Isolated Staging Supabase Project** and configure Vercel **Preview** environment variables (see `04-STAGING-ENVIRONMENT-SETUP.md`).
2. **Apply Stage 2 Migrations to Staging:**
   - `supabase/migrations/20261209_stage2_storage_bucket_hardening.sql`
   - `supabase/migrations/20261209_stage2_rls_hardening.sql`
3. **Run Staging Verification:**
   - `pnpm exec tsx scripts/test/seed-staging.ts`
   - `pnpm run test:staging` (verifies RLS + `quote-documents` MIME + `business-documents` privacy against live Staging DB)
   - `pnpm exec tsx scripts/test/cleanup-staging.ts`
4. **Configure Missing Production Env Vars (Operator Only):**
   - `GUEST_QUOTE_SECRET` (required, 32+ chars)
   - `ADMIN_NOTIFICATION_EMAIL` (recommended)
   - `NEXT_PUBLIC_WHATSAPP_NUMBER` (recommended)
5. **Apply Both Verified Migrations to Production** after Staging sign-off.

---

## 3. Stage 3 Prerequisites (Playwright E2E Suite)

Cedar Elevators is **ready to begin Stage 3** as soon as the isolated Staging Supabase project and Vercel Preview environment are live:
1. Install `@playwright/test` and browser binaries.
2. Add `playwright.config.ts` targeting the Staging URL (never Production) with Desktop (`1440×900`) and Mobile (`390×844`) projects.
3. Implement Playwright E2E specs for all 6 critical business workflows defined in `docs/production-testing/04-CRITICAL-WORKFLOW-TEST-PLAN.md`.
4. Address remaining P2 hygiene items (`ISS-013` migration tracking reconciliation, `ISS-014` 2-hop `/categories/:handle` redirect, `ISS-016` `/admin/activity-log` verification, `ISS-017` unused package pruning).
