# 03 — Complete Test Coverage Matrix

This matrix maps every Cedar Elevators functional module, integration, and quality dimension against required test layers, current coverage status, priority, and target implementation stage.

**Legend:** `PASS` | `FAIL` | `NOT VERIFIED` | `NOT IMPLEMENTED` | `NEEDS MANUAL REVIEW`

---

## 1. Customer-Facing Storefront Coverage Matrix

| Module / Feature | Unit | Integration / API | E2E Browser (Playwright) | Security / Abuse | Manual / Visual | Current Status | Priority |
|---|---|---|---|---|---|---|---|
| **Homepage & Hero / Promo Banners** (single + carousel, CTA Type A/B, fallback) | None | None | Planned (Stage 3) | XSS in CTA URLs | Required (Desktop/Mobile) | `NOT VERIFIED` | P1 |
| **Product Catalogue (PLP) & Search** (JC-001 normalization, filters, sort, pagination) | `filter-utils.test.ts` (unrunnable) | Planned (Stage 2) | Planned (Stage 3) | SQL/PostgREST filter injection | Required | `NOT VERIFIED` | P0 |
| **Product Detail (PDP) & Variants** (gallery, variant switch, copyable SKU, quote CTA) | None | None | Planned (Stage 3) | None | Required | `NOT VERIFIED` | P0 |
| **Taxonomy Redirects** (`/catalog/*`, `/categories/*`, `/store`, dormant commerce) | None | Planned (Stage 2) | Planned (Stage 3) | Open redirect check | Required | `FAIL` (2-hop `/categories/:handle`) | P2 |
| **Quote List (Basket)** (add/remove/qty/variant, sessionStorage persistence) | Contract only | None | Planned (Stage 3) | None | Required | `NOT VERIFIED` | P0 |
| **Guest Quotation Submission** (`/quotes/new`, GSTIN / visiting card upload, `POST /api/quotes`) | GSTIN + paise math (`PASS`) | Planned (Stage 2) | Planned (Stage 3) | Rate limit, honeypot, MIME/size validation | Required | `FAIL` (`quote-documents` bucket blocks images) | P0 |
| **Quote Confirmation & Success** (`/quotes/success`, Lottie animation, reference display) | None | None | Planned (Stage 3) | No PII leakage in URL | Required | `NOT VERIFIED` | P1 |
| **Tokenized Quote View & PDF** (`/quotes/view/[token]`, `/api/quotes/view/[token]/pdf`) | None | Planned (Stage 2) | Planned (Stage 3) | Invalid/expired/revoked token; IDOR | Required (PDF visual) | `NOT VERIFIED` | P0 |
| **Quote History OTP Tracking** (`/quotes/track`, `/verify`, `/history`) | None | Planned (Stage 2) | Planned (Stage 3) | OTP brute-force, max 5 attempts, cookie signing | Required | `NOT VERIFIED` | P0 |
| **Contact & General Enquiries** (`/contact`) | None | Planned (Stage 2) | Planned (Stage 3) | Spam/rate limit | Required | `NOT VERIFIED` | P2 |
| **Content / CMS Pages** (`/about`, `/warranty`, `/why-choose-us`, `/policies/*`) | None | None | Planned (Stage 3) | XSS in CMS HTML | Required | `NOT VERIFIED` | P2 |
| **Testimonials** | None | None | None | None | Required | `NOT IMPLEMENTED` (no admin CMS/table) | P3 |
| **Responsive Layouts & PWA** (`sw.js`, `/~offline`, manifest, mobile nav) | Contract (mobile nav) | None | Planned (Stage 3 viewports) | Cache poisoning (no admin caching) | Required (Real mobile device) | `NEEDS MANUAL REVIEW` | P1 |

---

## 2. Admin Application Coverage Matrix

| Module / Feature | Unit | Integration / API | E2E Browser (Playwright) | Security / RBAC | Manual / Visual | Current Status | Priority |
|---|---|---|---|---|---|---|---|
| **Admin 3-Layer Auth** (Password, Email OTP, Trusted Device, subdomain redirect, session refresh) | `admin-three-layer-auth.test.ts` (FAIL/unrunnable) | Planned (Stage 2) | Planned (Stage 3) | Brute force, OTP expiry, CSRF, cookie flags | Required | `FAIL` (unit suite broken) | P0 |
| **Dashboard & Analytics** (metric cards, charts, work queue) | Contract (`PASS`) | Planned (Stage 2) | Planned (Stage 3) | Unauthenticated `/api/admin/analytics/*` (`FAIL`) | Required | `FAIL` (P0 API auth gap) | P0 |
| **Product Management & JC-001 SKU** (create/edit/delete, auto/manual SKU, variant derivation, Cloudinary dual delete) | None | Planned (Stage 2) | Planned (Stage 3) | RBAC `products.*`; unauthenticated `import/execute` (`FAIL`) | Required | `FAIL` (P0 import API) | P0 |
| **Inventory Management** (stock levels, adjustments, low-stock) | None | Planned (Stage 2) | Planned (Stage 3) | Legacy Clerk auth on `/api/admin/inventory/*` (`FAIL`) | Required | `FAIL` (P1 auth mismatch) | P1 |
| **Catalog Taxonomy** (Categories, Subcategories, Applications, Elevator Types, Collections) | Contract (`PASS`) | Planned (Stage 2) | Planned (Stage 3) | Unauthenticated service-role actions (`FAIL`) + RLS disabled (`FAIL`) | Required | `FAIL` (P0 action auth + P1 RLS) | P0 |
| **Quotations Management** (`/admin/quotes`, `/admin/quotes/[id]`, pricing, GST, discount, issue PDF & email) | Paise math (`PASS`) | Planned (Stage 2) | Planned (Stage 3) | RBAC `quotes.*`, state machine enforcement | Required (PDF visual + email) | `NOT VERIFIED` | P0 |
| **Customers Directory (CLP & CDP)** (`/admin/customers`, `/admin/customers/[id]`, auto-resolution, issued-only value) | Contract (`PASS`) | Planned (Stage 2) | Planned (Stage 3) | RBAC `customers.view`, PII protection | Required | `NOT VERIFIED` | P0 |
| **Invoices & Payment Recording** (`CED-INV-*`, invoice PDF, partial/full payments, idempotency) | None | Planned (Stage 2) | Planned (Stage 3) | RLS 0 policies on `quote_invoices*`; overpay/negative validation | Required (Invoice PDF visual) | `FAIL` (P1 RLS 0 policies) | P0 |
| **Deal Fulfilment & Stock Deduction** (stock preview, insufficient stock block, atomic deduction) | None | Planned (Stage 2) | Planned (Stage 3) | Double-fulfilment idempotency, race condition | Required | `NOT VERIFIED` | P0 |
| **Homepage Banners** (Hero + Elevator Type, single/carousel, active toggle) | None | Planned (Stage 2) | Planned (Stage 3) | Unauthenticated `banner-slides.ts` (`FAIL`) | Required | `FAIL` (P0 action auth) | P0 |
| **Settings & CMS** (General, Website, Email, Security, Account, CMS pages) | Contract (`FAIL` 1/6) | Planned (Stage 2) | Planned (Stage 3) | Unauthenticated CMS actions (`FAIL`); `dock.tsx` ESLint errors | Required | `FAIL` | P1 |
| **Team & Access / Custom RBAC** (invites, `/admin/invite/[token]`, custom roles, permission denial, last super admin) | Contract (`PASS`) | Planned (Stage 2) | Planned (Stage 3) | Privilege escalation, super_admin invite block, atomic `used_at` | Required | `NOT VERIFIED` | P0 |
| **Admin Activity Log** (`/admin/activity-log`) | None | Planned (Stage 2) | Planned (Stage 3) | RBAC check, audit tamper resistance | Required | `NEEDS MANUAL REVIEW` | P2 |
| **Cron Expiry Job** (`/api/cron/quotes/expiry`) | None | Planned (Stage 2) | N/A | `CRON_SECRET` header enforcement | N/A | `NOT VERIFIED` | P1 |

---

## 3. Infrastructure, Data & Cross-Cutting Coverage Matrix

| Dimension | Test Scope | Current Status | Priority |
|---|---|---|---|
| **Supabase RLS & Storage Buckets** | Every public/private table policy for `anon`, `authenticated`, `service_role`; bucket visibility & MIME rules | `FAIL` (4 tables no RLS, 5 tables 0 policies, 2 bucket issues) | P0 |
| **Database Migrations Parity** | `supabase_migrations.schema_migrations` vs `supabase/migrations/*.sql` | `FAIL` (9 local files untracked) | P1 |
| **TypeScript & ESLint Gate** | `tsc --noEmit` (0 errors) + `eslint` (0 errors) | `FAIL` (40+ TS errors in test file, 3 ESLint errors, 2,375 warnings) | P1 |
| **Cloudinary Media Lifecycle** | Signed upload, optimization URLs, deletion removes both DB reference & Cloudinary asset | `NOT VERIFIED` (needs staging test) | P1 |
| **Resend Email Delivery** | Quote received, quote issued + PDF link, invoice email, OTP, admin invite | `NOT VERIFIED` (manual/staging inbox check required) | P1 |
| **Upstash Redis & Fallback** | Rate limiting under burst load; graceful circuit-breaker when Redis unreachable | `PASS` (contract) / `NOT VERIFIED` (live load) | P1 |
| **Performance & Core Web Vitals** | LCP/CLS/INP on `/`, `/products`, `/products/[handle]`, `/admin/quotes` | `NOT VERIFIED` | P2 |
