# 02 — Route, API, and Module Inventory

**Total Discovered Page Routes:** **123** (`src/app/**/page.tsx`)  
**Total Discovered API Routes:** **83** (`src/app/api/**/route.ts`)  
**Total Server Action Files (`"use server"`):** **68**  
**Total Live Supabase Tables:** **88** | **Live RPC/Trigger Functions:** **77** | **Storage Buckets:** **9**

---

## 1. Customer-Facing Storefront Routes (`(main)`, `(auth)`, `search`, `~offline`)

### Active Phase 1 Storefront Routes (46 in `(main)` + `search` + `~offline` — some dormant/redirected)

| Area | Route(s) | Implementation Status | Notes |
|---|---|---|---|
| **Homepage** | `/` | **IMPLEMENTED** | Hero banner (single/carousel or default fallback), Shop by Application, Shop by Elevator Type (+ promotional banner), Collections, Trust badges, Testimonials component. |
| **Product Catalogue & PLP** | `/products`, `/search` | **IMPLEMENTED** | Canonical PLP with search (incl. JC-001 SKU normalization), category/application/elevator-type/collection filters, sort, pagination, copyable SKU. |
| **Product Detail (PDP)** | `/products/[handle]` | **IMPLEMENTED** | Image gallery, variant selector, specs, copyable SKU, Add to Quote List / Request Quote CTA. Has `loading.tsx` & `not-found.tsx`. |
| **Legacy Catalogue Redirects** | `/catalog`, `/catalog/categories/[handle]`, `/catalog/applications/[handle]`, `/catalog/types/[handle]`, `/catalog/collections/[handle]`, `/categories/[handle]`, `/store` | **IMPLEMENTED (2-hop bug on `/categories/:handle`)** | Canonicalized via `src/proxy.ts` (301) to `/products?...`. `/categories/:handle` suffers 2-hop redirect via `next.config.ts`. |
| **Quote List & Guest Quote Request** | `/quotes/new`, `/quotes/success`, `/quotes/request` | **IMPLEMENTED (P0 bucket bug)** | Quote basket, GSTIN or visiting-card/document business verification (`quote-documents` bucket currently rejects images!), honeypot + Redis rate limiting, atomic `create_quote_atomic` RPC, Lottie success page. |
| **Customer Quotation Access & Tracking** | `/quotes/view/[token]`, `/quotes/track`, `/quotes/track/verify`, `/quotes/track/history` | **IMPLEMENTED** | Tokenized bearer quote view + PDF download; email OTP verification for quote history (`cedar_guest_quote_session` cookie). |
| **Contact & General Enquiries** | `/contact` | **IMPLEMENTED** | `src/app/(main)/contact/page.tsx` + `contact-routing.tsx` routing to quote/general enquiry channels. |
| **Content / Policy / Info Pages** | `/about`, `/why-choose-us`, `/warranty`, `/policies/[slug]`, `/privacy-policy`, `/terms`, `/faq`, etc. | **IMPLEMENTED (partial CMS)** | Policies, Warranty, Why Choose Us backed by CMS tables (`policies`, `warranty_*`, `why_choose_*`). |
| **Testimonials** | Embedded in Homepage (`TestimonialsSection`) | **PARTIAL / STATIC** | UI carousel exists (`src/components/shared/sections/testimonials-section.tsx`), but **no `testimonials` DB table and no `/admin/testimonials` CRUD module**. |
| **PWA Offline Fallback** | `/~offline` | **IMPLEMENTED (`NEEDS MANUAL REVIEW`)** | Service worker `public/sw.js` + `workbox-25aebabe.js` present. |
| **Dormant E-Commerce Routes** | `/cart`, `/checkout/*`, `/profile/*`, `/track/*`, `/order-confirmation/*`, `/wishlist`, `(auth)/*` (9 Clerk auth pages) | **DORMANT / REDIRECTED** | `src/proxy.ts` redirects `/cart`, `/checkout`, `/profile`, `/track`, `/order-confirmation`, `/choose-type`, `/individual-signup`, `/business-signup` to `/products`. Legacy Clerk pages & `/wishlist` still present in codebase. |

---

## 2. Admin Application Routes (`admin/(auth)`: 7 | `admin/(dashboard)`: 59)

**Production Domain Routing:** On `cedarelevators.in`, `/admin*` permanently redirects (`308`) to `https://admin.cedarelevators.in/*`. On `admin.cedarelevators.in`, `/` rewrites to `/admin` and `/*` rewrites to `/admin/*`.

| Admin Module | Routes | Implementation Status | RBAC / Auth Status |
|---|---|---|---|
| **Admin Auth & Onboarding** | `/admin`, `/admin/login`, `/admin/invite/[token]`, `/admin/forgot-password`, `/admin/reset-password`, `/admin/setup`, `/admin/verify` | **IMPLEMENTED** | 3-layer admin auth (Password + Email OTP + Trusted Device). `/admin/login` redirects to `/admin`. |
| **Dashboard & Analytics** | `/admin` (dashboard), `/admin/analytics` | **IMPLEMENTED (API auth gap)** | Dashboard metric & chart cards tested via `.mjs` contracts; legacy `/api/admin/analytics/*` APIs are **unauthenticated (`P0`)**. |
| **Products & Variants** | `/admin/products`, `/admin/products/new`, `/admin/products/[id]`, `/admin/products/[id]/edit`, `/admin/variants`, `/admin/products/import` | **IMPLEMENTED (import API `P0`)** | JC-001 auto/manual SKU + copy icon + Cloudinary dual delete. `POST /api/admin/products/import/execute` is **unauthenticated (`P0`)**. |
| **Inventory Management** | `/admin/inventory` | **IMPLEMENTED** | Stock adjustments (`inventory_adjustments`), variant stock sync (`inventory_items`), atomic deduction on deal completion. Legacy `/api/admin/inventory/{low-stock,stats}` use Clerk auth check instead of Supabase Admin auth. |
| **Catalog Taxonomy** | `/admin/categories/*`, `/admin/subcategories/*`, `/admin/applications/*`, `/admin/elevator-types/*`, `/admin/collections/*` | **IMPLEMENTED (Action auth gap)** | Unified `CatalogEditorWorkspace` across all 8 create/edit routes. Several backing Server Actions (`applications.ts`, `collections.ts`, `elevator-types.ts`, `subcategories.ts`) use `createAdminClient()` without `requireAdmin()` (`P0`). |
| **Quotations** | `/admin/quotes`, `/admin/quotes/[id]` | **IMPLEMENTED** | Full lifecycle: review, line-item pricing (integer paise math), GST/discount, PDF generation, email issuance, status transitions, audit log. |
| **Invoices, Payments & Deal Fulfilment** | Embedded in `/admin/quotes/[id]` + `/api/admin/quotes/[id]/invoice/pdf` | **IMPLEMENTED (RLS 0-policy warning)** | Preview, generate `CED-INV-YYMMDD-XXXX`, PDF upload to private bucket, record partial/full payments (`record_quote_invoice_payment`), stock check preview, atomic deal completion & stock deduction (`complete_quote_invoice_deal`). |
| **Customers Directory (CLP & CDP)** | `/admin/customers`, `/admin/customers/[id]` | **IMPLEMENTED** | Minimal quotation-derived CLP & CDP, strictly scoped (no manual CRUD/CRM). Enforces `customers.view`. |
| **Homepage Banners** | `/admin/banners`, `/admin/banners/new`, `/admin/banners/[id]/edit` | **IMPLEMENTED (slide action auth gap)** | 2 placements (`homepage-hero`, `shop-by-elevator-type`), single image or multi-slide carousel, CTA modes. `banner-slides.ts` mutations lack `requireAdmin()` (`P0`). |
| **Testimonials** | *(none)* | **NOT IMPLEMENTED** | No admin route and no database table. |
| **Settings & CMS** | `/admin/settings`, `/admin/settings/general`, `/admin/settings/website`, `/admin/settings/email`, `/admin/settings/security`, `/admin/settings/account`, `/admin/settings/users`, `/admin/settings/cms/*` | **IMPLEMENTED (ESLint + test fail)** | Redesigned 5-item bottom dock (`dock.tsx` has 3 ESLint errors). `tests/settings-redesign.test.mjs` has 1 failing assertion. CMS actions (`policies-cms.ts`, `warranty-cms.ts`, `why-choose-cms.ts`) lack `requireAdmin()`. |
| **Team, Roles & Permissions** | `/admin/settings/users` | **IMPLEMENTED** | Super Admin + delegated invites, custom roles & granular permissions, last-super-admin & self-modification guards. |
| **Admin Activity Log** | `/admin/activity-log` | **NEEDS MANUAL REVIEW** | UI calls `/api/admin/activity-log`; verify backing table vs `quote_audit_log`. |
| **Legacy / Dormant Admin Pages** | `/admin/orders/*`, `/admin/business-verification/*`, `/admin/bulk-operations`, `/admin/reports`, `/admin/filter-attributes` | **DORMANT / LEGACY (Security Risk)** | Several backing APIs remain live and **unauthenticated** (`reports/generate`, `filter-attributes/[id]`, `update-collections-location`) or use legacy Clerk auth (`business-verifications/[id]`, `elevator-types/[id]`). |

---

## 3. API Routes Inventory & Security Posture (83 Routes)

| Category | Count | Key Endpoints | Auth / Security Posture |
|---|---|---|---|
| **Public Storefront & Quotes** | 14 | `POST /api/quotes`, `GET/POST /api/quotes/track/*`, `GET /api/quotes/view/[token]/pdf`, `POST/DELETE /api/media/quote-attachment`, `GET /api/media/quote-attachment/download` | Rate-limited via Upstash Redis + honeypot + signed session cookie / bearer token hash. **Gap:** `GUEST_QUOTE_SECRET` missing (falls back to service role key). |
| **Protected Admin Core APIs** | 34 | `/api/admin/auth/*`, `/api/admin/quotes/[id]/*`, `/api/admin/products/*`, `/api/admin/banners/*`, `/api/media/upload`, `/api/media/delete`, `/api/media/cloudinary/*`, `/api/admin/activity-log` | Guarded via `requireAdmin()` / `requirePermission()`. |
| **UNAUTHENTICATED Admin APIs (`P0`)** | 8 | `POST /api/admin/products/import/execute`, `POST /api/admin/products/import/preview`, `GET /api/admin/products/import/template`, `PUT/DELETE /api/admin/filter-attributes/[id]`, `POST /api/admin/reports/generate`, `GET /api/admin/analytics/{sales,products,customers}`, `GET /api/admin/update-collections-location` | **CONFIRMED `FAIL` (`P0`/`P1`)** — Zero auth checks; `import/execute` uses `createAdminClient()` (service role); `update-collections-location` mutates DB on `GET`. |
| **Legacy Clerk-Guarded Admin APIs (`P1`)** | 7 | `/api/admin/business-verifications/[id]`, `/api/admin/elevator-types/[id]`, `/api/admin/elevator-types/[id]/products`, `/api/admin/export/products`, `/api/admin/import/products`, `/api/admin/inventory/low-stock`, `/api/admin/inventory/stats` | **CONFIRMED `FAIL` (`P1`)** — Rely on legacy `@clerk/nextjs` auth while admin portal uses Supabase Auth; broken for real admins or inconsistent auth boundary. |
| **Cron & Scheduled Jobs** | 1 | `GET /api/cron/quotes/expiry` | Protected via `CRON_SECRET` (`vercel.json` runs daily `02:00 UTC`). |
| **Legacy Commerce / Webhooks / Misc** | 19 | `/api/webhooks/razorpay`, `/api/orders/*`, `/api/cart/*`, `/api/checkout/*`, `/api/wishlist`, `/api/addresses/*`, `/api/account/delete`, `/api/business-verification/*` | Dormant Phase 1 commerce surface; should be disabled or explicitly guarded against unintended execution. |

---

## 4. Existing Automated Test Suite Inventory (11 Files)

| File | Framework | Type | Current Result |
|---|---|---|---|
| `tests/admin-notifications.test.mjs` | `node:test` | Unit / Contract | **PASS** (3/3) |
| `tests/catalog-editor.test.mjs` | `node:test` | Static Source Contract | **PASS** (4/4) |
| `tests/customers-module.test.mjs` | `node:test` | Static Source Contract | **PASS** (4/4) |
| `tests/dashboard-chart-cards.test.mjs` | `node:test` | Unit / Contract | **PASS** (5/5) |
| `tests/dashboard-metric-cards.test.mjs` | `node:test` | Unit / Contract | **PASS** (6/6) |
| `tests/mobile-catalogue-nav.test.mjs` | `node:test` | Static Source Contract | **PASS** (3/3) |
| `tests/quote-module.test.mjs` | `node:test` | Unit / Static Contract | **PASS** (7/7) |
| `tests/settings-redesign.test.mjs` | `node:test` | Static Source Contract | **FAIL** (5/6 — line 61 expects `/api/upload`) |
| `tests/team-access.test.mjs` | `node:test` | Static Source Contract | **PASS** (5/5) |
| `src/lib/auth/__tests__/admin-three-layer-auth.test.ts` | Jest (uninstalled) | Unit | **FAIL / NOT RUNNABLE** (40+ TS errors) |
| `src/lib/catalog/__tests__/filter-utils.test.ts` | Jest (uninstalled) | Unit | **NOT RUNNABLE** (`jest` missing) |
| *(Browser E2E / API Integration / Security / DB RLS)* | Playwright / Vitest | E2E / Integration / Security | **NOT IMPLEMENTED (0 tests)** |
