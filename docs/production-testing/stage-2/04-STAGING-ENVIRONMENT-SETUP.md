# 04 — Staging Environment Setup Guide

**Current Status:** `IMPLEMENTED` (scripts & fail-closed guards ready) / `BLOCKED` (isolated Staging Supabase project & Vercel Preview environment variables require manual provisioning by the project owner).

---

## 1. Required Staging Infrastructure

| Service | Requirement | Isolation Rule |
|---|---|---|
| **Supabase (Staging)** | Dedicated new Supabase project (e.g., `cedarelevators-staging`) | MUST have a distinct project ref — NEVER `hbkdbrxzqaraarivudej`. |
| **Vercel Preview** | Configure Preview environment variables on `muthu-lingams-projects/cedarelevators` | Scope strictly to **Preview** (never overwrite Production). |
| **Cloudinary** | Use separate folder prefix `cedar-staging/` or dedicated staging cloud | Prevents test uploads/deletes from affecting production media. |
| **Resend** | Use Resend test addresses (`delivered@resend.dev`) or staging inbox | Prevents real customer emails during automated runs. |
| **Upstash Redis** | Dedicated Staging Redis database | Isolates rate-limit buckets from live customer traffic. |

---

## 2. Required Environment Variables (Names Only — Zero Secret Values)

### A. Vercel Preview (Staging App Runtime)
- `NEXT_PUBLIC_SUPABASE_URL` *(Staging Supabase URL)*
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` *(Staging anon key)*
- `SUPABASE_SERVICE_ROLE_KEY` *(Staging service role key)*
- `GUEST_QUOTE_SECRET` *(Dedicated 32+ char random hex/base64 string — separate from Production!)*
- `CRON_SECRET` *(Dedicated Staging cron secret)*
- `ADMIN_SETUP_KEY` *(Dedicated Staging setup key)*
- `ADMIN_DOMAIN` *(Preview domain)*
- `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_ADMIN_URL`
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_URL`, `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET`
- `RESEND_API_KEY`, `RESEND_FROM_EMAIL`
- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`

### B. Local / CI Staging Test Runner (`seed-staging.ts`, `cleanup-staging.ts`, `pnpm run test:staging`)
- `CEDAR_ALLOW_STAGING_SEED` *(must be literally `"true"`)*
- `APPROVED_STAGING_SUPABASE_REF` *(explicitly whitelisted Staging project ref)*
- `STAGING_SUPABASE_URL`
- `STAGING_SUPABASE_ANON_KEY`
- `STAGING_SUPABASE_SERVICE_ROLE_KEY`

---

## 3. Fail-Closed Safety Guards (`scripts/test/staging-guard.ts`)

Every staging script and staging integration test invokes `assertStagingEnvironment()`, which immediately aborts if:
1. `CEDAR_ALLOW_STAGING_SEED !== 'true'`
2. `NODE_ENV === 'production'` or `VERCEL_ENV === 'production'`
3. Target URL contains `hbkdbrxzqaraarivudej`, `cedarelevators.in`, or `admin.cedarelevators.in`
4. `APPROVED_STAGING_SUPABASE_REF` is missing, equals Production ref, or does not match `STAGING_SUPABASE_URL`

---

## 4. Staging Seed, Test & Cleanup Commands

```powershell
# 1. Seed deterministic TEST- fixtures (JC-901..JC-903, stock 10 & 2)
pnpm exec tsx scripts/test/seed-staging.ts

# 2. Run Staging RLS & Storage integration tests
pnpm run test:staging

# 3. Clean ONLY TEST- / @test.cedarelevators.local records
pnpm exec tsx scripts/test/cleanup-staging.ts
```
