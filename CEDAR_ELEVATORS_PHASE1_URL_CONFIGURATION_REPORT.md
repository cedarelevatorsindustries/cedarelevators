# Cedar Elevators — Phase 1 URL Configuration Report

**Date:** 2026-12-04  
**Scope:** Validation and documentation of Phase 1 centralized URL configuration

---

## 1. Changes Implemented

### Centralized URL Helper (`src/lib/config/urls.ts`)
Created `src/lib/config/urls.ts` as the single source of truth for URL resolution across local development, Vercel preview deployments, and production:
- `getSiteUrl()`: Resolves the public site base URL without a trailing slash in priority order:
  1. `NEXT_PUBLIC_SITE_URL`
  2. `NEXT_PUBLIC_APP_URL` (legacy alias)
  3. `NEXT_PUBLIC_BASE_URL` (legacy alias)
  4. `VERCEL_URL` (when `VERCEL_ENV === 'preview'` or `NODE_ENV !== 'production'`)
  5. Environment default (`https://cedarelevators.in` in production, `http://localhost:3000` locally)
- `getAbsoluteUrl(path)` and `getCanonicalUrl(path)`: Builds absolute URLs and strips query strings / hash fragments for canonical metadata.
- `getAdminBaseUrl()` and `getAdminAuthOrigin()`: Resolves admin URLs (`NEXT_PUBLIC_ADMIN_URL` override, `ADMIN_DOMAIN` in non-dev/non-preview production, or `${getSiteUrl()}/admin` / `getSiteUrl()` in local and preview environments).
- Domain-specific link builders: `getQuoteViewUrl(token)`, `getQuotePdfUrl(token)`, `getQuoteTrackUrl()`, `getAdminInviteUrl(token)`, and `getAdminQuoteUrl(quoteId)`.

### Authentication, Proxy, Email & Quote Links
- **`src/lib/actions/admin-auth.ts`**: Updated `adminRecoveryAction` and `adminRequestPasswordRecoveryAction` to use `getAdminAuthOrigin()` instead of inline `ADMIN_DOMAIN` / `NEXT_PUBLIC_APP_URL` / `localhost:3000` logic. No Clerk dependencies added.
- **`src/lib/admin-auth-server.ts`**: Updated `buildAdminInviteLink` to delegate to `getAdminInviteUrl(token)`. No Clerk dependencies added.
- **`src/lib/auth/guest-quote-auth.ts`**: Updated `getAppBaseUrl()` to delegate to `getSiteUrl()`. No Clerk dependencies added.
- **`src/proxy.ts`**: Added `isPreviewDeployment` (`process.env.VERCEL_ENV === 'preview' || hostWithoutPort.endsWith('.vercel.app')`) so `/admin` routes on Vercel preview deployments are not redirected to `admin.cedarelevators.in`. Existing `clerkMiddleware` wrapper was preserved untouched.
- **`src/lib/services/email.ts`**: Replaced direct `NEXT_PUBLIC_BASE_URL` template interpolations with `getAbsoluteUrl(...)` for dashboard, products, quote tracking, contact, and new quote links.
- **`src/lib/services/quote-notifications.ts` & `src/lib/services/quote-service.ts`**: Replaced inline `NEXT_PUBLIC_ADMIN_URL` / `${baseUrl}/admin` fallback with `getAdminBaseUrl()`.

### SEO, Canonical Metadata, Sitemap & Robots
- **`src/app/layout.tsx`**: Uses `getSiteUrl()` for `metadataBase` and removed the hardcoded root `alternates.canonical` so child routes define their own canonicals.
- **`src/app/(main)/page.tsx`**, **`src/app/(main)/contact/page.tsx`**, **`src/app/(main)/[slug]/page.tsx`**, **`src/app/(main)/products/[handle]/page.tsx`**: Added route-specific `alternates.canonical` using `getCanonicalUrl(...)` (and `openGraph.url` on product pages).
- **`src/lib/seo/metadata.ts`**: Uses `getSiteUrl()` and `getCanonicalUrl('/products')` in `generateCategoryMetadata`.
- **`src/lib/seo/structured-data.ts`**: Uses `getSiteUrl()` and updated organization logo path (`/logo/cedarelevators.png`), Chennai address, and support phone (`+91 8220202757`).
- **`src/app/sitemap.ts`**: Uses `getSiteUrl()`, lists canonical public static pages (`/`, `/products`, `/categories`, `/quotes/new`, `/about`, `/contact`, `/why-choose`, `/warranty`, `/privacy`, `/terms`, `/return-policy`, `/shipping-policy`), and active product detail pages (`/products/${encodeURIComponent(product.slug)}`), excluding legacy `/categories/[slug]` routes.
- **`src/app/robots.ts`**: Uses `getSiteUrl()` for `sitemap: ${siteUrl}/sitemap.xml` and disallows `/admin/*`, `/api/*`, `/dashboard/*`, `/checkout/*`, `/cart`, `/profile/*`, `/quotes/view/*`, `/quotes/track/*`, `/sign-in`, `/sign-up`, `/sso-callback`, `/verify-otp`, `/forgot-password`, `/reset-password`, `/*.json$`, and `/private/*`.
- **`src/app/admin/layout.tsx`**: Added `robots: { index: false, follow: false, googleBot: { index: false, follow: false } }` to prevent indexing of all `/admin/*` routes.

### Storefront Contact & Search Link Cleanup
- Updated WhatsApp links to `+91 8220202757` (`https://wa.me/918220202757`) in `src/app/(main)/checkout/failure/page.tsx`, `src/components/common/help-section.tsx`, `src/components/ui/floating-actions/floating-action-card.tsx`, `src/modules/profile/components/guest-profile-mobile.tsx`, and `src/modules/profile/components/mobile/support-section.tsx`.
- Updated mobile hero search redirect from `/catalog?search=...` to `/products?search=...` in `src/modules/home/components/mobile/sections/hero-guest.tsx`.

---

## 2. Files Modified / Created

### Phase 1 URL Configuration Files
- **Created:** `src/lib/config/urls.ts`
- **Created:** `src/app/admin/layout.tsx`
- **Created (prior audit):** `CEDAR_ELEVATORS_EXISTING_URL_ARCHITECTURE_AUDIT.md`
- **Modified:**
  - `src/app/(main)/[slug]/page.tsx`
  - `src/app/(main)/checkout/failure/page.tsx`
  - `src/app/(main)/contact/page.tsx`
  - `src/app/(main)/page.tsx`
  - `src/app/(main)/products/[handle]/page.tsx`
  - `src/app/layout.tsx`
  - `src/app/robots.ts`
  - `src/app/sitemap.ts`
  - `src/components/common/help-section.tsx`
  - `src/components/ui/floating-actions/floating-action-card.tsx`
  - `src/lib/actions/admin-auth.ts`
  - `src/lib/admin-auth-server.ts`
  - `src/lib/auth/guest-quote-auth.ts`
  - `src/lib/seo/metadata.ts`
  - `src/lib/seo/structured-data.ts`
  - `src/lib/services/email.ts`
  - `src/lib/services/quote-notifications.ts`
  - `src/lib/services/quote-service.ts`
  - `src/modules/home/components/mobile/sections/hero-guest.tsx`
  - `src/modules/profile/components/guest-profile-mobile.tsx`
  - `src/modules/profile/components/mobile/support-section.tsx`
  - `src/proxy.ts`

### Unrelated Pre-Existing Working Tree Changes (Not Part of Phase 1 URL Scope)
The following uncommitted files were already present in the workspace from concurrent/prior feature work and were left untouched:
- `src/app/admin/(dashboard)/products/page.tsx`
- `src/app/api/admin/quotes/[id]/pdf/route.ts`
- `src/hooks/queries/useProducts.ts`
- `src/lib/actions/admin-quotes/quote-status.ts`
- `src/lib/actions/products/queries.ts`
- `src/lib/services/quote-pdf.ts`
- `src/lib/types/products.ts`
- `src/modules/admin/products/product-action-menu.tsx` (untracked)
- `src/modules/admin/products/searchable-filter-select.tsx` (untracked)

---

## 3. Environment Variables Retained or Migrated

All URL environment variable reads in `src/` are now consolidated in `src/lib/config/urls.ts` (and `ADMIN_DOMAIN` / `VERCEL_ENV` in `src/proxy.ts`):

| Variable | Status | Usage |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | **Primary** | Primary public site origin used by `getSiteUrl()` |
| `NEXT_PUBLIC_APP_URL` | **Retained (legacy alias)** | Fallback in `getSiteUrl()` when `NEXT_PUBLIC_SITE_URL` is unset |
| `NEXT_PUBLIC_BASE_URL` | **Retained (legacy alias)** | Fallback in `getSiteUrl()`; direct usages in `email.ts` and `guest-quote-auth.ts` migrated to `getAbsoluteUrl()` / `getSiteUrl()` |
| `NEXT_PUBLIC_ADMIN_URL` | **Retained (override)** | Explicit admin base URL override in `getAdminBaseUrl()`; inline usage in quote services migrated |
| `ADMIN_DOMAIN` | **Retained** | Used in `getAdminBaseUrl()`, `getAdminAuthOrigin()` (production only), and `src/proxy.ts` subdomain routing |
| `VERCEL_URL` | **New (preview fallback)** | Used by `getSiteUrl()` on Vercel preview/non-production deployments when explicit site URL vars are unset |
| `VERCEL_ENV` | **New (preview detection)** | Used by `src/lib/config/urls.ts` and `src/proxy.ts` to identify `preview` deployments |

---

## 4. Validation Results

| Check | Command | Result | Notes |
|---|---|---|---|
| TypeScript check | `pnpm exec tsc --noEmit` | **Passed** (exit 0) | Clean typecheck across all files |
| Production build | `pnpm run build` | **Passed** (exit 0) | Compiled and generated 155 static/dynamic routes (`○ /robots.txt`, `ƒ /sitemap.xml`) |
| Quote module tests | `node tests/quote-module.test.mjs` | **Passed** (7/7 tests) | All 7 subtests passed |
| Existing URL helper script | `tests/` directory check | **N/A** | No standalone URL test script exists in `tests/` |
| URL helper runtime verification | Node + TypeScript transpile check of `src/lib/config/urls.ts` | **Passed** | Verified local (`http://localhost:3000`), preview (`https://cedar-git-feature.vercel.app`), production (`https://cedarelevators.in`), `getCanonicalUrl` query/hash stripping, `getAdminBaseUrl`, `getAdminAuthOrigin`, `getQuoteViewUrl`, `getQuotePdfUrl`, `getQuoteTrackUrl`, `getAdminInviteUrl`, and `getAdminQuoteUrl` |
| Built `robots.txt` output | Inspected `.next/server/app/robots.txt.body` | **Verified** | Includes all private/auth/quote/admin `Disallow` rules and `Sitemap: https://cedarelevators.in/sitemap.xml` |

---

## 5. Remaining Deployment Settings Requiring Manual Configuration

1. **Vercel Environment Variables:**
   - Production: Set `NEXT_PUBLIC_SITE_URL=https://cedarelevators.in` and `ADMIN_DOMAIN=admin.cedarelevators.in` (and optionally `NEXT_PUBLIC_ADMIN_URL=https://admin.cedarelevators.in`).
   - Preview: Ensure `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_ADMIN_URL` are unset (or scoped to Production only) so preview deployments fall back to `VERCEL_URL` and `/admin`.
2. **DNS & Vercel Domains:**
   - Ensure `cedarelevators.in` and `admin.cedarelevators.in` are attached to the Vercel project and SSL certificates are active.
3. **Supabase Auth Redirect URLs:**
   - Add `https://admin.cedarelevators.in/api/admin/auth/callback` (production), `https://*.vercel.app/api/admin/auth/callback` (preview), and `http://localhost:3000/api/admin/auth/callback` (local) to Supabase Auth Redirect URLs.
4. **Resend Email Domain:**
   - Verify `updates.cedarelevators.in` DNS records (SPF/DKIM/DMARC) remain active in Resend for transactional quote and admin invite emails.

---

## 6. Unresolved Issues / Observations

- **Offline Sandbox Build:** During `pnpm run build` in the offline sandbox, Supabase fetches (`hbkdbrxzqaraarivudej.supabase.co`) logged expected `ENOTFOUND` errors; `sitemap.xml` is dynamic (`ƒ`) and will query active products at request time in deployed environments.
- **Pre-existing `clerkMiddleware` in `src/proxy.ts`:** `src/proxy.ts` already wrapped requests in `clerkMiddleware` prior to Phase 1; Phase 1 did not add any Clerk dependencies, and Clerk removal/cleanup remains outside Phase 1 scope.
- **Unrelated Uncommitted Changes:** The 9 non-URL files listed in Section 2 remain uncommitted in the working tree and should be reviewed/committed separately from Phase 1 URL changes.
