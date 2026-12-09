# Stage 4B — Vercel Preview Deployment & Environment Verification

**Date:** 2026-12-08  
**Vercel Project:** `muthu-lingams-projects/cedarelevators`  
**Deployed Preview URL:** `https://cedarelevators-c13xmgcqz-muthu-lingams-projects.vercel.app` (`id: dpl_A9bW2VSJ5aMhZHinh35RBakS8U8w`, `target: preview`, `status: Ready`)  
**Production Safety Confirmation:** Zero Production environment variables, Production deployments, Production database schemas, or Production Storage buckets were modified.

---

## 1. Environment Isolation & Security Hygiene Verification

| Control | Verification | Status |
|---|---|---|
| **Deployment Target** | `vercel inspect` confirms `target: preview` (NOT `production`). | `Verified PASS` |
| **Supabase Isolation** | Preview `NEXT_PUBLIC_SUPABASE_URL` points exclusively to Staging `mtvulfnznwocubnnoicv` (never Production `hbkdbrxzqaraarivudej`). | `Verified PASS` |
| **Cloudinary Isolation** | Preview `CLOUDINARY_FOLDER_PREFIX=cedar-staging` with verified Staging folders (`cedar-staging/{products,banners,catalog}`). | `Verified PASS` |
| **Email Isolation** | Preview `ADMIN_NOTIFICATION_EMAIL=delivered@resend.dev` (test sink only). | `Verified PASS` |
| **Preview App Secret Rotation** | Rotated Preview-only `GUEST_QUOTE_SECRET`, `CRON_SECRET`, and `ADMIN_SETUP_KEY` via `vercel env add ... preview --force` (values never printed). | `Verified PASS` |
| **Artifact Sanitization** | Deleted old `test-results/` and `playwright-report/` directories; added `/test-results` and `/playwright-report` to `.gitignore`. | `Verified PASS` |
| **Staging Supabase Key Rotation** | Provider-dashboard rotation of Staging Supabase `service_role` / `anon` keys (if desired after Stage 4A local logs). | `Manual verification required` |
| **Vercel Deployment Protection (SSO Wall)** | Unauthenticated automated Playwright/Lighthouse requests to `cedarelevators-c13xmgcqz-muthu-lingams-projects.vercel.app` redirected to `https://vercel.com/login` (Vercel Authentication SSO wall). We did **not** bypass this access control. | `Blocked` *(Requires operator to configure `VERCEL_AUTOMATION_BYPASS_SECRET` or disable Preview SSO for staging)* |
