# Cedar Elevators — Complete Existing URL Architecture Audit

**Audit Date:** 2026-12-04  
**Scope:** Read-only repository-wide audit of routing, URL generation, domain/environment configuration, SEO/indexing, redirects/rewrites, and URL-facing security boundaries.  
**Framework:** Next.js 16.1.1 (App Router) · TypeScript · Supabase PostgreSQL · Clerk · Vercel  

---

## 1. Executive Summary

Cedar Elevators uses a single Next.js 16.1.1 App Router codebase (`src/app/`) serving both the public storefront and the administrative dashboard (`src/proxy.ts` routes `admin.cedarelevators.in` / `admin.localhost` to `/admin/*` via Next.js rewrites). Across the repository, there are **119 page routes** (`page.tsx`), **79 API route handlers** (`route.ts`), and **44 dynamic routes** (`[*]` segments), alongside 4 special App Router metadata/system endpoints (`robots.ts`, `sitemap.ts`, `manifest.ts`, and `/search/page.tsx`).

While the canonical product URL (`/products/[handle]`), catalog filtering (`/products`), and quotation view/PDF architecture (`/quotes/view/[token]`, `/api/admin/quotes/[id]/pdf`) are functional, the audit identified several **verified** structural, SEO, and security inconsistencies:

1. **Fragmented URL/Domain Environment Variables:** Five different domain variables (`NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_BASE_URL`, `NEXT_PUBLIC_ADMIN_URL`, `ADMIN_DOMAIN`) are used inconsistently. Notably, `NEXT_PUBLIC_BASE_URL` is referenced by `src/lib/services/email.ts` (lines 255, 329, 483, 564, 635) but is absent from `.env`, causing email links to degrade to relative paths or `http://localhost:3000`.
2. **Root Layout Canonical Override (`src/app/layout.tsx:24-26`):** The root layout hardcodes `alternates: { canonical: SITE_URL }`, which causes any child route that does not explicitly define `alternates.canonical` (including `/products/[handle]`) to emit the homepage as its canonical URL.
3. **Sitemap Points to Redirecting Category URLs (`src/app/sitemap.ts:70`):** `sitemap.ts` emits `/categories/{slug}`, which is immediately 301/308-redirected by both `next.config.ts:83-85` and `src/proxy.ts:168-170, 189-191` to `/products?category={handle}`.
4. **Incomplete `/api/admin/*` Authorization:** `src/proxy.ts:6-9` defines `isAdminRoute` for `/admin(.*)` and `/api/admin(.*)` but never enforces it. Several `/api/admin/*` handlers (e.g., `src/app/api/admin/activity-log/route.ts`, `src/app/api/admin/reports/generate/route.ts`) contain no authentication or role check, while `src/app/api/admin/export/products/route.ts:18` has an unresolved `// TODO: Check if user is admin`.
5. **Broken Structured Data & Missing OG Asset:** `src/lib/seo/structured-data.ts` outputs `Mumbai, Maharashtra` (lines 24-25), a placeholder phone `+91-XXXXXXXXXX` (line 29), a non-existent `/logo/logo.png` (line 19), and `/products/${sku}` instead of product slug (line 103). `src/app/layout.tsx:36` references `/og-image.png`, which is not present in `public/`.
6. **Hardcoded Placeholder WhatsApp Links & Missing `/sign-out` Route:** Several mobile/checkout/support components link to `https://wa.me/919876543210` or `https://wa.me/911234567890`, and `src/lib/actions/auth.ts:12` redirects to `/sign-out`, which has no `page.tsx`.

---

## 2. Repository and Routing Architecture Overview

- **Router Type:** Next.js App Router exclusively under `src/app/`. Legacy `app/`, `src/pages/`, and `pages/` directories do not exist (verified `False` via filesystem check).
- **Proxy / Middleware:** Implemented in `src/proxy.ts` (Next.js 16 proxy convention wrapping `clerkMiddleware` from `@clerk/nextjs/server`). No root `proxy.ts` exists.
- **Route Groups:**
  - `src/app/(main)/` — Public storefront, product/category pages, quotation request/tracking/view pages, and dormant Phase 2 e-commerce/profile routes.
  - `src/app/(auth)/` — Storefront Clerk/custom authentication pages (`/sign-in/[[...sign-in]]`, `/sign-up`, `/sso-callback`, `/verify-otp`, `/forgot-password`, `/reset-password`, dormant `/choose-type`, `/individual-signup`, `/business-signup`).
  - `src/app/admin/(auth)/` — Admin authentication & onboarding (`/admin/login`, `/admin/logout`, `/admin/invite/[token]`, `/admin/pending`, `/admin/recover`, `/admin/reset-password`, `/admin/setup`).
  - `src/app/admin/(dashboard)/` — Protected admin workspace (`/admin`, `/admin/quotes`, `/admin/products`, `/admin/settings`, etc.).
- **Deployment Config:** `vercel.json` configures `pnpm run build` (`next build --webpack`), static asset caching headers (`/_next/static/*`, `*.jpg`, `*.png`, `*.webp`, `*.svg`), and no Vercel-level `redirects` or `rewrites` (all redirects/rewrites live in `next.config.ts` and `src/proxy.ts`).

---

## 3. Complete Route Inventory

### Summary Counts (Verified via Repository Scan)
| Category | Count |
|---|---:|
| Total `page.tsx` routes | 119 |
| Total `api/**/route.ts` handlers | 79 |
| Dynamic `page.tsx` routes (`[*]`) | 32 |
| Dynamic `api/**/route.ts` handlers (`[*]`) | 12 |
| Special Next.js metadata/system files (`robots.ts`, `sitemap.ts`, `manifest.ts`) | 3 |

### 3.1 Public Storefront & Product/Category Pages (`src/app/(main)/`, `src/app/search/`)

| Route Pattern | Route Type | Dynamic Params | Auth | Purpose | Source File |
|---|---|---|---|---|---|
| `/` | Public storefront | None | Public | Storefront homepage | `src/app/(main)/page.tsx` |
| `/products` | Public product/category | Query filters (`category`, `application`, `type`, `collection`, `q`, `search`, etc.) | Public | Canonical product catalogue & faceted filter page | `src/app/(main)/products/page.tsx` |
| `/products/[handle]` | Public product detail | `handle` (slug), query (`from`, `category`, `application`, `search`) | Public | Product detail page (desktop/mobile UA branch) | `src/app/(main)/products/[handle]/page.tsx` |
| `/categories` | Public product/category | None | Public | Category listing page | `src/app/(main)/categories/page.tsx` |
| `/categories/[handle]` | Redirect page | `handle` | Public | Redirects to `/products?category={handle}` (also redirected in `next.config.ts` & `src/proxy.ts`) | `src/app/(main)/categories/[handle]/page.tsx` |
| `/catalog` | Redirect/legacy page | Query params | Public | Redirected 301 in `src/proxy.ts:162-166` to `/products` | `src/app/(main)/catalog/page.tsx` |
| `/catalog/categories/[handle]` | Redirect page | `handle` | Public | Redirected 301 in `src/proxy.ts:168-171` & page `redirect()` to `/products?category={handle}` | `src/app/(main)/catalog/categories/[handle]/page.tsx` |
| `/catalog/applications/[handle]` | Redirect/legacy page | `handle` | Public | Redirected 301 in `src/proxy.ts:173-176` to `/products?application={handle}` | `src/app/(main)/catalog/applications/[handle]/page.tsx` |
| `/catalog/types/[handle]` | Redirect/legacy page | `handle` | Public | Redirected 301 in `src/proxy.ts:178-181` to `/products?type={handle}` | `src/app/(main)/catalog/types/[handle]/page.tsx` |
| `/catalog/collections/[handle]` | Redirect/legacy page | `handle` | Public | Redirected 301 in `src/proxy.ts:183-186` to `/products?collection={handle}` | `src/app/(main)/catalog/collections/[handle]/page.tsx` |
| `/search` | Utility redirect page | Query (`q`) | Public | Redirects to `/products?q={q}` | `src/app/search/page.tsx` |
| `/about` | Public storefront | None | Public | About page | `src/app/(main)/about/page.tsx` |
| `/contact` | Public storefront | None | Public | Contact page with WhatsApp & email links | `src/app/(main)/contact/page.tsx` |
| `/why-choose` | Public storefront | None | Public | Why Choose Cedar page | `src/app/(main)/why-choose/page.tsx` |
| `/warranty` | Public storefront | None | Public | Warranty policy page | `src/app/(main)/warranty/page.tsx` |
| `/privacy` | Public storefront | None | Public | Privacy policy page | `src/app/(main)/privacy/page.tsx` |
| `/terms` | Public storefront | None | Public | Terms & conditions page | `src/app/(main)/terms/page.tsx` |
| `/return-policy` | Public storefront | None | Public | Return policy page | `src/app/(main)/return-policy/page.tsx` |
| `/shipping-policy` | Public storefront | None | Public | Shipping policy page | `src/app/(main)/shipping-policy/page.tsx` |
| `/policies` | Public storefront | None | Public | Policies index page | `src/app/(main)/policies/page.tsx` |
| `/policies/[slug]` | Public storefront | `slug` | Public | Dynamic CMS policy page | `src/app/(main)/policies/[slug]/page.tsx` |
| `/[slug]` | Public CMS catch-all | `slug` | Public | Whitelisted CMS paths (`/about`, `/why-choose`, `/warranty`, `/privacy`, `/terms`, `/return-policy`, `/shipping-policy`); returns `notFound()` otherwise | `src/app/(main)/[slug]/page.tsx` |

### 3.2 Customer-Facing Quotation & Dormant Commerce/Profile Pages

| Route Pattern | Route Type | Dynamic Params | Auth | Purpose | Source File |
|---|---|---|---|---|---|
| `/quotes` | Customer-facing | None | Public | Quotes landing / entry | `src/app/(main)/quotes/page.tsx` |
| `/quotes/new` | Customer-facing | Query (`product`, `products`, etc.) | Public | Create new quotation request (resolves product UUIDs & handles) | `src/app/(main)/quotes/new/page.tsx` |
| `/quotes/success` | Customer-facing | Query | Public | Quote submission confirmation | `src/app/(main)/quotes/success/page.tsx` |
| `/quotes/[id]` | Redirect page | `id` | Public | Redirects immediately to `/quotes/track` | `src/app/(main)/quotes/[id]/page.tsx` |
| `/quotes/track` | Customer-facing | None | Public / Email OTP | Track quotations hub | `src/app/(main)/quotes/track/page.tsx` |
| `/quotes/track/verify` | Customer-facing | Query | Public | OTP verification for guest quote tracking | `src/app/(main)/quotes/track/verify/page.tsx` |
| `/quotes/track/[id]` | Customer-facing | `id` (UUID) | Verified Guest Session | View tracked quotation & PDF download link | `src/app/(main)/quotes/track/[id]/page.tsx` |
| `/quotes/view/[token]` | Customer-facing | `token` (signed access token) | Token-based | Direct customer quotation view & PDF download | `src/app/(main)/quotes/view/[token]/page.tsx` |
| `/cart`, `/checkout`, `/checkout/failure`, `/order-confirmation`, `/order-confirmation/[id]`, `/track`, `/wishlist` | Dormant Phase 2 | `id` on confirmation | Redirected in `src/proxy.ts:157-159` | Redirected to `/products` (except `/wishlist` which is not in `isDormantCommerceRoute`) | `src/app/(main)/cart/page.tsx`, etc. |
| `/profile`, `/profile/account`, `/profile/addresses`, `/profile/business/verification`, `/profile/orders`, `/profile/orders/[id]`, `/profile/quotes`, `/profile/security`, `/profile/verification`, `/profile/wishlist` | Dormant Phase 2 | `id` on orders | Redirected in `src/proxy.ts:157-159` | Redirected to `/products` by `isDormantCommerceRoute` (`/profile(.*)`) | `src/app/(main)/profile/**/page.tsx` |

### 3.3 Authentication Pages (`src/app/(auth)/` and `src/app/admin/(auth)/`)

| Route Pattern | Route Type | Dynamic Params | Auth | Purpose | Source File |
|---|---|---|---|---|---|
| `/sign-in/[[...sign-in]]` | Auth page | Catch-all `sign-in` | Public | Clerk sign-in page | `src/app/(auth)/sign-in/[[...sign-in]]/page.tsx` |
| `/sign-up` | Auth page | None | Public | Sign-up page | `src/app/(auth)/sign-up/page.tsx` |
| `/sso-callback` | Auth callback | Query | Public | Clerk SSO callback handler | `src/app/(auth)/sso-callback/page.tsx` |
| `/verify-otp` | Auth page | Query (`email`, `mode`) | Public | OTP verification | `src/app/(auth)/verify-otp/page.tsx` |
| `/forgot-password` | Auth page | None | Public | Password recovery request | `src/app/(auth)/forgot-password/page.tsx` |
| `/reset-password` | Auth page | Query (`email`, `mode`) | Public | Password reset | `src/app/(auth)/reset-password/page.tsx` |
| `/choose-type`, `/individual-signup`, `/business-signup` | Dormant Auth | None | Redirected in `src/proxy.ts:157-159` | Redirected to `/products` by `isDormantCommerceRoute` | `src/app/(auth)/*/page.tsx` |
| `/admin/login` | Admin Auth | None | Redirected in `src/proxy.ts` | Redirected to `/` (subdomain) or `/admin` (localhost) | `src/app/admin/(auth)/login/page.tsx` |
| `/admin/logout` | Admin Auth | None | Public/Admin | Admin sign-out handler | `src/app/admin/(auth)/logout/page.tsx` |
| `/admin/invite/[token]` | Admin Auth | `token` | Invite token | Admin team invite acceptance | `src/app/admin/(auth)/invite/[token]/page.tsx` |
| `/admin/pending`, `/admin/recover`, `/admin/reset-password`, `/admin/setup` | Admin Auth | None | Public / Token / Setup Key | Admin onboarding, recovery, and initial setup | `src/app/admin/(auth)/*/page.tsx` |

### 3.4 Admin Dashboard Pages (`src/app/admin/(dashboard)/`)

All `/admin/(dashboard)/*` pages share `src/app/admin/(dashboard)/layout.tsx` (`"use client"`), which validates session state via `checkAdminSessionAction()` and redirects dormant Phase 2 routes (`/admin/orders`, `/admin/inventory`, `/admin/customers`, `/admin/coupons`, `/admin/business-verification`) to `/admin`.

- **Core Admin Routes:** `/admin` (`page.tsx`), `/admin/analytics`, `/admin/activity-log`, `/admin/bulk-operations`, `/admin/reports`.
- **Quotation Workspace:** `/admin/quotes`, `/admin/quotes/[id]`.
- **Catalogue Management:** `/admin/products`, `/admin/products/create`, `/admin/products/import`, `/admin/products/[id]`, `/admin/products/[id]/edit`, `/admin/products/[id]/variants`, `/admin/products/[id]/variants/create-edit`, `/admin/products/[id]/variants/[variantId]`; `/admin/categories`, `/admin/categories/create`, `/admin/categories/[slug]`, `/admin/categories/[slug]/edit`; `/admin/applications`, `/admin/applications/create`, `/admin/applications/[id]`, `/admin/applications/[id]/edit`; `/admin/collections`, `/admin/collections/create`, `/admin/collections/[id]`, `/admin/collections/[id]/edit`; `/admin/elevator-types`, `/admin/elevator-types/create`, `/admin/elevator-types/[id]`; `/admin/banners`, `/admin/banners/create`, `/admin/banners/[id]/edit`.
- **Settings (15 pages):** `/admin/settings` plus `cms/policies`, `cms/warranty`, `cms/why-choose`, `email`, `general`, `payments`, `policies`, `profile`, `promotion`, `shipping`, `store`, `system`, `tax`, `users`, `website`.
- **Dormant Phase 2 Admin Pages (still present on disk):** `/admin/orders`, `/admin/orders/[id]`, `/admin/inventory`, `/admin/customers`, `/admin/customers/[id]`, `/admin/business-verification`, `/admin/business-verification/[id]`.

---

## 4. Public Storefront URL Audit

- Canonical browsing converges on `/products` with query-string filters (`category`, `application`, `type`, `collection`, `q`, `search`).
- Legacy entry points (`/catalog`, `/catalog/categories/[handle]`, `/catalog/applications/[handle]`, `/catalog/types/[handle]`, `/catalog/collections/[handle]`, `/categories/[handle]`, `/store`, `/search`) are consolidated via 301 redirects in `src/proxy.ts:161-197` and `next/navigation` `redirect()`.
- **Observed Inconsistency:** `src/modules/home/components/mobile/sections/hero-guest.tsx:94` still navigates to `` `/catalog?search=${encodeURIComponent(inputValue)}` `` instead of `/products`, causing an unnecessary 301 hop on mobile hero searches.
- **Unlisted Storefront Route:** `/wishlist` (`src/app/(main)/wishlist/page.tsx`) is not included in `isDormantCommerceRoute` (`src/proxy.ts:12-21`), unlike `/profile/wishlist` which is redirected.

---

## 5. Admin Dashboard URL Audit

- **Dual Routing Model (`src/proxy.ts:84-152`):**
  - On `admin.cedarelevators.in`, `admin.localhost`, or `ADMIN_DOMAIN`: requests to `/` rewrite to `/admin`, and requests not starting with `/admin` (excluding `/api/*`, `/videos/*`, `/logo/*`, `/images/*`, `/_next/*`, `/favicon.ico`) rewrite to `/admin{pathname}`.
  - On main domain in production (`!isLocalhost`): `/admin*` redirects with HTTP `308` to `https://${configuredAdminDomain}/...` (`src/proxy.ts:133-142`).
  - On `localhost:3000`: `/admin` and `/admin/*` are served directly (`src/proxy.ts:149-151`), and `/admin/login` redirects to `/admin`.
- **Admin Invite URL Construction:** `src/modules/admin/settings/admin-users-settings.tsx:424` and `src/modules/admin/settings/inline-invite-panel.tsx:93` build invite URLs using `${window.location.origin}/admin/invite/${token}`. If an admin generates an invite on `localhost:3000`, the link points to `localhost`; if generated on `admin.cedarelevators.in`, it includes `/admin/invite/...` which passes through `src/proxy.ts:123` cleanly.

---

## 6. API Endpoint Inventory (79 Route Handlers)

### 6.1 PDF Endpoints (3)
| Endpoint | Methods | Params | Auth / Authorization | Source File |
|---|---|---|---|---|
| `/api/admin/quotes/[id]/pdf` | `GET` | `id` (UUID), `?preview=1`, `?revision=N` | `requireAdmin('staff')` | `src/app/api/admin/quotes/[id]/pdf/route.ts` |
| `/api/quotes/track/[id]/pdf` | `GET` | `id` (UUID) | Verified Guest OTP Session (`getVerifiedGuestSession`) + email match | `src/app/api/quotes/track/[id]/pdf/route.ts` |
| `/api/quotes/view/[token]/pdf` | `GET` | `token` (HMAC/DB token) | Rate-limited (`30/300s`) + `verifyQuoteAccessToken(token)` | `src/app/api/quotes/view/[token]/pdf/route.ts` |

*(Plus legacy order invoice PDF: `/api/orders/[id]/invoice` (`GET`) in `src/app/api/orders/[id]/invoice/route.ts`.)*

### 6.2 Quotation & Tracking APIs (5)
- `POST /api/quotes` (`src/app/api/quotes/route.ts`)
- `POST /api/quotes/track/request-code` (`src/app/api/quotes/track/request-code/route.ts`)
- `POST /api/quotes/track/verify` (`src/app/api/quotes/track/verify/route.ts`)
- `GET /api/quotes/track/history` (`src/app/api/quotes/track/history/route.ts`)
- `POST /api/quotes/track/logout` (`src/app/api/quotes/track/logout/route.ts`)

### 6.3 Admin APIs (32 Handlers)
- **Protected via `requireAdmin` / `verifyAdmin`:** `analytics` (`GET`), `business-verifications` (`GET`), `categories` (`GET,POST,PATCH,DELETE`), `customers` (`GET`), `elevator-types` (`GET,POST`), `inventory` (`GET,PATCH`), `products` (`GET,POST,PATCH,DELETE`), `quotes/[id]/pdf` (`GET`), `stats` (`GET`).
- **Missing or Incomplete Admin Guard (Verified):**
  - `GET /api/admin/activity-log` (`src/app/api/admin/activity-log/route.ts:9-40`) — No auth check.
  - `POST /api/admin/reports/generate` (`src/app/api/admin/reports/generate/route.ts:10-40`) — No auth check.
  - `GET /api/admin/export/products` (`src/app/api/admin/export/products/route.ts:13-18`) — Checks Clerk `userId` only, with `// TODO: Check if user is admin`.
  - `GET /api/admin/orders` (`src/app/api/admin/orders/route.ts:12-17`) — Checks Supabase `auth.getUser()` only, without admin role verification.
  - Additional `/api/admin/*` handlers without `requireAdmin` in initial scan: `analytics/{customers,products,sales}`, `business-verifications/[id]`, `current-role`, `elevator-types/[id]`, `elevator-types/[id]/products`, `filter-attributes`, `filter-attributes/[id]`, `import/products`, `inventory/{low-stock,stats}`, `orders/stats`, `products/import/{execute,preview,template}`, `templates/[type]`, `update-collections-location` (and `auth/callback`).

### 6.4 Public Storefront, Auth, Upload, Payment, Cron & Webhook APIs (39 Handlers)
- **Storefront Catalog & Search:** `/api/search`, `/api/search/suggestions`, `/api/store/products`, `/api/store/search`, `/api/store/search/suggestions`, `/api/store/filters/{attributes,facets,options,price-range}` (all `GET`).
- **Auth & Profile:** `/api/auth/{create-business,set-account-type,switch-profile,update-role}` (`POST`), `/api/auth/{profile,user-profile,user-type}` (`GET`), `/api/profile` (`GET,POST`), `/api/account/delete` (`POST,DELETE`).
- **Addresses, Wishlist, Verification, Uploads, Orders, Payments:** `/api/addresses` (`GET,POST`), `/api/addresses/default` (`GET`), `/api/addresses/[id]` (`PATCH,DELETE`), `/api/addresses/[id]/set-default` (`PATCH`), `/api/wishlist` (`GET`), `/api/wishlist/items` (`POST`), `/api/wishlist/items/[id]` (`PATCH,DELETE`), `/api/wishlist/clear` (`DELETE`), `/api/wishlist/merge` (`POST`), `/api/business-verification` (`GET,POST`), `/api/business-verification/documents` (`POST,DELETE`), `/api/verification-documents` (`GET,POST`), `/api/upload` (`POST,PUT`), `/api/upload/cloudinary` (`POST`), `/api/upload-cloudinary` (`POST`), `/api/orders` (`GET,POST`), `/api/orders/[id]/invoice` (`GET`), `/api/payments/create-order` (`POST`), `/api/payments/verify` (`POST`), `/api/webhooks/razorpay` (`POST`), `/api/analytics/web-vitals` (`POST`).
- **Cron:** `GET /api/cron/quotes/expiry` (`src/app/api/cron/quotes/expiry/route.ts:14-20`).

---

## 7. Product and Category URL Implementation

- **Products (`/products/[handle]`):**
  - Uses `slug` column in Supabase `products` table, mapped to `handle` in TypeScript (`src/lib/data/products.ts:454-470`: `.eq('slug', handle)`).
  - UUIDs are **not** accepted on `/products/[handle]`; non-matching handles trigger `notFound()` (`src/app/(main)/products/[handle]/page.tsx:61-63`).
  - Slug uniqueness is checked in `src/lib/actions/products/mutations.ts:18-25` on product creation.
  - **Slug Changes & Redirects:** No slug-history table or 301 redirect exists when a product slug changes (partially verified via absence of redirect logic in `products/[handle]/page.tsx` and `src/lib/data/products.ts:443-463`). Changing a slug breaks old URLs with 404.
  - **Public UUID Exposure:** Product UUIDs are passed in query strings to `/quotes/new?product=<uuid>` or `/quotes/new?products=...` (`src/app/(main)/quotes/new/page.tsx:98`), though `/quotes/new` resolves both handles and UUIDs.
- **Categories:**
  - Canonical category browsing uses query parameters: `/products?category={slug}` (`src/proxy.ts:168-192`).
  - Legacy paths `/categories/[handle]` and `/catalog/categories/[handle]` permanently redirect to `/products?category={handle}`.

---

## 8. Quotation and PDF URL Workflow

- **Admin Listing & Detail:** `/admin/quotes` -> `/admin/quotes/[id]` (UUID).
- **Admin Preview & Revision Download (`src/app/admin/(dashboard)/quotes/[id]/page.tsx:390-403`):**
  - Draft Preview opens `/api/admin/quotes/${quote.id}/pdf?preview=1` in a new tab (`Content-Disposition: inline; filename="{quoteNumber}-DRAFT-PREVIEW.pdf"`).
  - Issued Revision Download opens `/api/admin/quotes/${quote.id}/pdf` or `?revision=N` (`Content-Disposition: inline; filename="{quoteNumber}-Rev{N}.pdf"`).
  - Preview generates on-demand via `generateQuotationPdfBuffer()`; non-preview streams the immutable PDF stored in private Supabase Storage (`quote-documents/{quoteId}/rev-{N}.pdf`), falling back to on-demand generation only for legacy quotes.
  - Protected by `requireAdmin('staff')` (`src/app/api/admin/quotes/[id]/pdf/route.ts:22`).
- **Customer View & Download:**
  - Email notifications link to `${baseUrl}/quotes/view/${rawToken}` and `${baseUrl}/quotes/view/${rawToken}/pdf` (and `pdfUrl` in `src/lib/actions/admin-quotes/quote-status.ts:515`), using `getAppBaseUrl()` (`src/lib/auth/guest-quote-auth.ts:19-24`).
  - `/api/quotes/view/[token]/pdf` and `/api/quotes/track/[id]/pdf` return `Content-Disposition: attachment; filename="..."` with `Cache-Control: private, no-store` and only serve issued (or expired-with-revision) quotes.
- **Legacy Redirect:** `/quotes/[id]` (`src/app/(main)/quotes/[id]/page.tsx`) redirects all requests to `/quotes/track`, yet `src/lib/services/email.ts:483` still generates `${NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/quotes/${quoteData.quoteId}`.

---

## 9. Domain and Environment Configuration

| Variable | Usage | Files Referencing It | Required Environments | Current `.env` Status |
|---|---|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | `metadataBase`, canonicals, `robots.ts`, `sitemap.ts`, JSON-LD, `getAppBaseUrl()` | `src/app/layout.tsx:11`, `robots.ts:8`, `sitemap.ts:9`, `seo/metadata.ts:9`, `seo/structured-data.ts:9`, `guest-quote-auth.ts:21` | All | Configured |
| `NEXT_PUBLIC_APP_URL` | Admin auth origin fallback, `getAppBaseUrl()` | `src/lib/actions/admin-auth.ts:248,628`, `guest-quote-auth.ts:22` | All | Configured |
| `NEXT_PUBLIC_BASE_URL` | Email template links, admin URL fallback, `getAppBaseUrl()` | `src/lib/services/email.ts:255,329,483,564,635`, `admin-auth-server.ts:537`, `guest-quote-auth.ts:23` | All | **Missing** |
| `NEXT_PUBLIC_ADMIN_URL` | Admin URL in quote notifications & server auth | `quote-notifications.ts:277`, `quote-service.ts:280`, `admin-auth-server.ts:536` | All | Configured |
| `ADMIN_DOMAIN` | Admin subdomain detection & redirect target | `src/proxy.ts:79`, `src/lib/actions/admin-auth.ts:245,625` | Staging, Prod | Configured |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | Navbar/floating WhatsApp number | `src/modules/layout/components/layout-wrapper/index.tsx:47` | All | **Missing** |
| `CRON_SECRET` | Bearer auth for `/api/cron/quotes/expiry` & `/api/account/delete` | `api/cron/quotes/expiry/route.ts:18`, `api/account/delete/route.ts:107` | Prod / Preview | Configured |
| `GUEST_QUOTE_SECRET` | HMAC secret for guest quote tokens (falls back to `SUPABASE_SERVICE_ROLE_KEY`) | `src/lib/auth/guest-quote-auth.ts:13` | All | **Missing** |

- **Environment Distinction:** Local development is detected via `hostWithoutPort === 'localhost' || hostWithoutPort === '127.0.0.1'` (`src/proxy.ts:82`) and `process.env.NODE_ENV === 'development'` (`src/lib/admin-auth-server.ts:534`). No `VERCEL_ENV` or `VERCEL_URL` checks exist in `src/`, meaning Vercel preview deployments are treated identically to production in `src/proxy.ts:133` and will redirect `/admin` to `https://${configuredAdminDomain}`.

---

## 10. SEO and Indexing Audit

| Feature | Status | Observed Implementation & Issues |
|---|---|---|
| `metadataBase` | Implemented | `src/app/layout.tsx:23` uses `new URL(SITE_URL)`. |
| Root Canonical | **Misconfigured** | `src/app/layout.tsx:24-26` sets `alternates: { canonical: SITE_URL }` globally; pages without explicit `alternates.canonical` (including `/products/[handle]`) inherit `/` as canonical. |
| Product Metadata | Partially Implemented | `src/app/(main)/products/[handle]/page.tsx:26-47` sets `title`, `description`, `openGraph`, but omits `alternates.canonical` and `twitter`. |
| `robots.txt` | Implemented (with gap) | `src/app/robots.ts` disallows `/admin/*`, `/api/*`, `/dashboard/*`, `/checkout/*`, `/cart`, `/sign-in`, `/sign-up`, `/*.json$`, `/private/*`. Does **not** disallow `/quotes/view/*`, `/quotes/track/*`, `/profile/*`, or subdomain-rewritten admin paths (`admin.cedarelevators.in/products`, etc.). |
| Admin `noindex` | **Missing** | `src/app/admin/(dashboard)/layout.tsx` is a `'use client'` component and cannot export `metadata` with `robots: { index: false, follow: false }`. |
| `sitemap.ts` | **Misconfigured** | `src/app/sitemap.ts:68-74` outputs `/categories/{slug}`, which 301-redirects to `/products?category={slug}`. Also omits CMS/policy pages (`/why-choose`, `/warranty`, `/terms`, etc.). |
| JSON-LD Structured Data | **Inaccurate** | `src/lib/seo/structured-data.ts`: wrong city (`Mumbai, Maharashtra`), placeholder phone (`+91-XXXXXXXXXX`), missing `/logo/logo.png`, and product offer URL `/products/${sku}` instead of slug. |
| OG Image | **Missing Asset** | `src/app/layout.tsx:36,47` and `src/lib/seo/metadata.ts:30` reference `/og-image.png`, which does not exist in `public/`. |
| Filtered Catalog Canonical/Noindex | Implemented in helper | `src/lib/seo/catalog-seo.ts` + `src/components/seo/CatalogSEO.tsx` implement canonical/noindex rules for `/products` query filters. |

---

## 11. Redirect and Rewrite Audit

- **`next.config.ts:80-88`:** `permanent: true` (308) redirect `/categories/:handle` -> `/catalog/categories/:handle`.
- **`src/proxy.ts:93-125`:** Admin subdomain rewrites (`/ -> /admin`, `/{path} -> /admin/{path}`).
- **`src/proxy.ts:132-147`:** Non-localhost `/admin*` -> 308 redirect to `https://${configuredAdminDomain}/...`; localhost `/admin/login` -> `/admin`.
- **`src/proxy.ts:157-197`:** Dormant commerce/auth routes -> `/products` (302); `/catalog`, `/catalog/{categories,applications,types,collections}/*`, `/categories/*`, `/store` -> `/products` or `/products?...` (301).
- **Double-Hop / Redundant Redirects:**
  - `/categories/{handle}` is configured in `next.config.ts` to redirect to `/catalog/categories/{handle}`, while `src/proxy.ts:189-191` intercepts `/categories/{handle}` first and redirects directly to `/products?category={handle}` (301), and `src/app/(main)/categories/[handle]/page.tsx` also has a `redirect()`.
  - `/search` (`src/app/search/page.tsx`) redirects to `/products?q=...`.

---

## 12. URL Consistency Findings

1. **Five competing base-URL env vars** (`NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_BASE_URL`, `NEXT_PUBLIC_ADMIN_URL`, `ADMIN_DOMAIN`).
2. **Legacy `/quotes/{id}` link in `src/lib/services/email.ts:483`** points to a page that immediately redirects to `/quotes/track`.
3. **Broken `/sign-out` redirect** in `src/lib/actions/auth.ts:12` (`window.location.href = '/sign-out'`), which has no route file.
4. **Placeholder WhatsApp URLs** (`919876543210`, `911234567890`) alongside live number `918220202757`.
5. **Duplicate upload endpoints:** `/api/upload`, `/api/upload/cloudinary`, and `/api/upload-cloudinary`.
6. **Trailing slash handling:** Relies on Next.js default (`trailingSlash` is not set in `next.config.ts`), though `src/proxy.ts` explicitly checks both `/path` and `/path/` on several legacy paths.

---

## 13. URL-Related Security Findings

1. **Unprotected `/api/admin/*` Handlers (Verified):** `src/proxy.ts` defines `isAdminRoute` but does not enforce auth. `GET /api/admin/activity-log` and `POST /api/admin/reports/generate` have no auth checks; `GET /api/admin/export/products` checks only Clerk `userId` (`// TODO: Check if user is admin`); `GET /api/admin/orders` checks only Supabase user session without verifying admin role.
2. **Optional `CRON_SECRET` (`src/app/api/cron/quotes/expiry/route.ts:18`):** `if (process.env.CRON_SECRET && ...)` skips authorization entirely if `CRON_SECRET` is unset.
3. **Tokenized & UUID Quotation URLs:**
   - `/api/admin/quotes/[id]/pdf` is properly guarded by `requireAdmin('staff')`.
   - `/api/quotes/track/[id]/pdf` verifies OTP session email ownership before serving.
   - `/quotes/view/[token]` and `/api/quotes/view/[token]/pdf` use signed/hashed access tokens (`verifyQuoteAccessToken`) and IP rate limiting, not raw UUIDs.
4. **Admin Subdomain `robots.txt` Exposure:** Because `admin.cedarelevators.in/products` rewrites to `/admin/products` internally, `robots.ts`'s `disallow: ['/admin/*']` does not match the external subdomain path `/products`, and no `noindex` header/meta is emitted on admin routes.

---

## 14. Hardcoded URL Inventory

| Reference | Location |
|---|---|
| `https://cedarelevators.in` (fallback) | `src/app/layout.tsx:11`, `src/app/robots.ts:8`, `src/app/sitemap.ts:9`, `src/lib/seo/metadata.ts:9`, `src/lib/seo/structured-data.ts:9` |
| `admin.cedarelevators.in` (fallback) | `src/proxy.ts:79,87`, `src/lib/admin-auth-server.ts:541` |
| `http://localhost:3000` (fallback) | `src/lib/actions/admin-auth.ts:244,624`, `src/lib/auth/guest-quote-auth.ts:24`, `src/lib/services/email.ts:483`, `src/lib/admin-auth-server.ts:540` |
| `https://wa.me/918220202757` | `src/app/(main)/contact/page.tsx:35`, `src/modules/layout/components/mobile/sidebar/index.tsx:83`, `src/modules/products/components/product/price-action-card.tsx:129`, `src/modules/products/templates/mobile-pdp-page.tsx:647` |
| `https://wa.me/919876543210` (placeholder) | `src/app/(main)/checkout/failure/page.tsx:112`, `src/components/ui/floating-actions/floating-action-card.tsx:14,163` |
| `https://wa.me/911234567890` (placeholder) | `src/components/common/help-section.tsx:43`, `src/modules/profile/components/mobile/support-section.tsx:27`, `src/modules/profile/components/guest-profile-mobile.tsx:66` |
| `https://www.facebook.com/cedarelevators`, `linkedin.com/company/cedarelevators`, `twitter.com/cedarelevators` | `src/lib/seo/structured-data.ts:34-36` |

---

## 15. Missing or Incomplete Implementations

- Missing `/og-image.png` and `/logo/logo.png` in `public/` (referenced by `layout.tsx`, `metadata.ts`, `structured-data.ts`).
- Missing `/sign-out` page route (referenced by `src/lib/actions/auth.ts:12`).
- Missing `NEXT_PUBLIC_BASE_URL`, `NEXT_PUBLIC_WHATSAPP_NUMBER`, and `GUEST_QUOTE_SECRET` in `.env`.
- Missing `alternates.canonical` on `/products/[handle]` and CMS pages.
- Missing `noindex` metadata/headers on `/admin/*` and `admin.cedarelevators.in`.
- Missing product slug-change redirect/history mechanism.
- Incomplete admin authorization across legacy `/api/admin/*` routes.

---

## 16. Verified Issues and Potential Risks

| ID | Issue | Status | Severity | Evidence |
|---|---|---|---|---|
| 1 | Unauthenticated / under-guarded `/api/admin/*` endpoints | **Verified** | High | `src/proxy.ts:6-9`, `api/admin/activity-log/route.ts:9`, `api/admin/reports/generate/route.ts:10`, `api/admin/export/products/route.ts:18`, `api/admin/orders/route.ts:12-17` |
| 2 | Missing `NEXT_PUBLIC_BASE_URL` breaks email links in `email.ts` | **Verified** | High | `src/lib/services/email.ts:255,329,483,564,635` vs `.env` keys |
| 3 | Root layout canonical forces homepage canonical onto child pages | **Verified** | High (SEO) | `src/app/layout.tsx:24-26` |
| 4 | Sitemap emits 301-redirecting `/categories/{slug}` URLs | **Verified** | Medium (SEO) | `src/app/sitemap.ts:70` vs `src/proxy.ts:189-191` |
| 5 | Broken/inaccurate JSON-LD & missing `/og-image.png`, `/logo/logo.png` | **Verified** | Medium (SEO) | `src/lib/seo/structured-data.ts:19-31,103`, `src/app/layout.tsx:36` |
| 6 | Admin pages lack `noindex` & subdomain routes bypass `/admin/*` disallow | **Verified** | Medium (SEO/Privacy) | `src/app/admin/(dashboard)/layout.tsx:1`, `src/app/robots.ts:17`, `src/proxy.ts:117-119` |
| 7 | Placeholder WhatsApp numbers (`919876543210`, `911234567890`) in UI | **Verified** | Medium | `checkout/failure/page.tsx:112`, `help-section.tsx:43`, `floating-action-card.tsx:14` |
| 8 | `/sign-out` target route does not exist | **Verified** | Medium | `src/lib/actions/auth.ts:12` |
| 9 | Legacy `/quotes/{id}` email link & `/catalog?search=` mobile search hop | **Verified** | Low | `src/lib/services/email.ts:483`, `hero-guest.tsx:94` |
| 10 | Vercel preview deployments redirect `/admin` to production `ADMIN_DOMAIN` | **Partially Verified** | Medium | `src/proxy.ts:82,133-142` (no `VERCEL_ENV` check; live Vercel env vars uninspected) |
| 11 | Product slug changes yield 404 (no slug history redirects) | **Partially Verified** | Low | `src/lib/data/products.ts:454-463` (no DB schema/trigger check run against live Supabase) |

---

## 17. Files and Configurations Involved

- Routing & Config: `src/proxy.ts`, `next.config.ts`, `vercel.json`, `.env`
- Root Metadata & SEO: `src/app/layout.tsx`, `src/app/robots.ts`, `src/app/sitemap.ts`, `src/app/manifest.ts`, `src/lib/seo/metadata.ts`, `src/lib/seo/structured-data.ts`, `src/lib/seo/catalog-seo.ts`, `src/components/seo/CatalogSEO.tsx`
- Product/Category/Search: `src/app/(main)/products/page.tsx`, `src/app/(main)/products/[handle]/page.tsx`, `src/app/(main)/categories/[handle]/page.tsx`, `src/app/(main)/catalog/**/page.tsx`, `src/app/search/page.tsx`, `src/lib/data/products.ts`, `src/lib/actions/products/mutations.ts`
- Quotation & PDF: `src/app/(main)/quotes/**/page.tsx`, `src/app/admin/(dashboard)/quotes/[id]/page.tsx`, `src/app/api/admin/quotes/[id]/pdf/route.ts`, `src/app/api/quotes/track/[id]/pdf/route.ts`, `src/app/api/quotes/view/[token]/pdf/route.ts`, `src/lib/services/quote-pdf.ts`, `src/lib/auth/guest-quote-auth.ts`, `src/lib/services/email.ts`
- Admin Auth & APIs: `src/app/admin/(dashboard)/layout.tsx`, `src/lib/admin-auth-server.ts`, `src/lib/actions/admin-auth.ts`, `src/app/api/admin/**/route.ts`, `src/app/api/cron/quotes/expiry/route.ts`

---

## 18. Questions Requiring External Confirmation

1. **Vercel Domain & Env Configuration (Unknown):** Which domains (`cedarelevators.in`, `www.cedarelevators.in`, `admin.cedarelevators.in`) and environment variables (`NEXT_PUBLIC_BASE_URL`, `NEXT_PUBLIC_SITE_URL`, `ADMIN_DOMAIN`, `CRON_SECRET`) are actually configured in Vercel Production vs Preview?
2. **Clerk Allowed Redirect Origins (Unknown):** Are `admin.cedarelevators.in`, `cedarelevators.in`, and Vercel preview URLs all registered in Clerk's dashboard?
3. **Resend / Email Usage (Unknown):** Are the legacy templates in `src/lib/services/email.ts` still triggered in production, or superseded by `quote-notifications.ts`?
4. **Live Database Slugs (Unknown):** Do all active rows in Supabase `products` and `categories` have unique, URL-safe `slug` values?

---

## 19. Final Audit Status and Limitations

- **Status:** Complete (Read-Only). No application source files, routes, configurations, or database records were modified.
- **Limitations:** Inspection was performed statically against the local repository and `.env` key names; live Vercel dashboard settings, Clerk dashboard settings, and live Supabase table rows were not queried.

---

## Final Summary

- **Total discovered page routes (`page.tsx`):** 119
- **Total API route handlers (`route.ts`):** 79
- **Total dynamic routes (`[*]`):** 44 (32 pages + 12 API routes)
- **Total hardcoded URL/domain references (distinct patterns):** 7 groups (see Section 14)
- **Total identified issues:** 11
  - **Verified issues:** 9
  - **Partially verified issues:** 2
  - **Unknowns (external confirmation required):** 4
- **Is the current architecture internally consistent?** **No** — canonical URLs, sitemap category URLs, domain env variable names, and `/api/admin/*` authorization guards are inconsistent across layers.
- **Does the existing implementation need optimization?** **Yes** — targeted fixes (not a rewrite) are needed for security guards, SEO canonicals/sitemap/JSON-LD, and environment variable consolidation.
- **Highest-priority areas requiring further investigation:**
  1. Auditing and securing all unguarded `/api/admin/*` route handlers and `CRON_SECRET` enforcement.
  2. Standardizing base-URL resolution (`NEXT_PUBLIC_BASE_URL` vs `NEXT_PUBLIC_SITE_URL` vs `NEXT_PUBLIC_APP_URL`) and verifying Vercel env configuration.
  3. Fixing root `alternates.canonical`, `sitemap.ts` category URLs, `robots.ts` / admin `noindex`, and `structured-data.ts`.
