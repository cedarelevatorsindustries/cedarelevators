# 05 — Application Security & Abuse Test Plan

This security test plan covers authentication, RBAC authorization, Supabase RLS, storage security, API hardening, input validation, file upload safety, secrets hygiene, and rate-limiting resilience for Cedar Elevators. All active exploitation / negative security tests MUST run against **Staging** only.

---

## 1. Confirmed Security Vulnerabilities Requiring Immediate Fix + Regression Tests

| ID | Vulnerability | Affected Surface | Severity | Required Regression Test |
|---|---|---|---|---|
| **SEC-01** | **Unauthenticated Service-Role Admin APIs** | `POST /api/admin/products/import/execute`, `POST /api/admin/products/import/preview`, `GET /api/admin/products/import/template`, `PUT/DELETE /api/admin/filter-attributes/[id]`, `POST /api/admin/reports/generate`, `GET /api/admin/analytics/{sales,products,customers}`, `GET /api/admin/update-collections-location` | **P0** | Automated API security suite asserting **every** `/api/admin/**` route returns `401` when unauthenticated and `403` when authenticated without the required permission. |
| **SEC-02** | **Unauthenticated Service-Role Server Actions** | `src/lib/actions/banner-slides.ts`, `applications.ts` (`ensureSupabase()` fallback), `collections.ts`, `elevator-types.ts`, `subcategories.ts`, `policies-cms.ts`, `warranty-cms.ts`, `why-choose-cms.ts`, `admin-cms.ts`, `sku-generator.ts` | **P0** | Unit/integration tests invoking each mutation server action without an admin session and asserting immediate `401`/`403` denial before any DB call. |
| **SEC-03** | **Public `business-documents` Storage Bucket** | Live Supabase Storage bucket `business-documents` (`public: true`) | **P1** | Automated storage audit asserting `business-documents`, `business-verification-documents`, and `quote-documents` all have `public: false` and reject unauthenticated direct object URL fetches (`400`/`403`/`404`). |
| **SEC-04** | **Disabled RLS & Zero-Policy Tables** | Disabled RLS: `categories`, `product_applications`, `reference_configs`, `subcategories`. Enabled RLS with 0 policies: `quote_invoices`, `quote_invoice_items`, `quote_invoice_payments`, `invoice_counters`, `admin_users`. | **P1** | Automated Supabase RLS policy matrix test using `anon` key and `authenticated` non-admin JWT asserting `anon` cannot `INSERT`/`UPDATE`/`DELETE` `reference_configs` or catalog tables and cannot `SELECT` any `quotes`, `customers`, `quote_invoices*`, or `admin_*` tables. |
| **SEC-05** | **Legacy Clerk Auth Boundary on Admin APIs** | `/api/admin/business-verifications/[id]`, `/api/admin/elevator-types/[id]*`, `/api/admin/export/products`, `/api/admin/import/products`, `/api/admin/inventory/{low-stock,stats}` | **P1** | Migrate to Supabase `requireAdmin()` / `requirePermission()` or remove dormant endpoints; verify no `/api/admin/*` route depends on `@clerk/nextjs`. |
| **SEC-06** | **Cryptographic Key Reuse (`GUEST_QUOTE_SECRET` Missing)** | `src/lib/auth/guest-quote-auth.ts`, `src/lib/media/upload-session.ts` fall back to `SUPABASE_SERVICE_ROLE_KEY` | **P1** | Provision dedicated 256-bit `GUEST_QUOTE_SECRET` in Vercel Production & Staging; fail-closed in production if unset; test cookie tampering detection. |

---

## 2. Security Test Categories & Concrete Test Cases

### A. Authentication & Session Security
1. **Admin 3-Layer Auth:**
   - Wrong password increments failure counter and blocks login.
   - Expired or reused Email OTP is rejected; >5 wrong OTP attempts lock challenge.
   - Trusted device cookie is `HttpOnly`, `Secure` (in prod), `SameSite=Lax`, and rejected if tampered or revoked.
   - Main domain (`cedarelevators.in/admin*`) permanently redirects (`308`) to `admin.cedarelevators.in` and never renders admin HTML on the storefront origin.
   - `Cache-Control: private, no-store` is present on all `/api/admin/*` responses (verified in `src/proxy.ts`).
2. **Guest Quote Token & OTP Tracking:**
   - Bearer token on `/quotes/view/[token]` is compared via SHA-256 hash (`access_token_hash`), never stored raw in DB.
   - Expired (`> 90 days`) or revoked (`access_token_revoked_at IS NOT NULL`) tokens return `401`/`404`.
   - `cedar_guest_quote_session` cookie cannot be forged or replayed for a different email address.

### B. Authorization, RBAC & IDOR Prevention
1. **Route-Level & Action-Level Matrix:** Test every admin API route and mutation server action with 3 identities:
   - Unauthenticated (`anon`) -> must return `401`.
   - Authenticated low-privilege custom role (`Quote Viewer`) -> must return `403` for all write actions and non-granted modules (`customers.view`, `products.create`, `quotes.issue`, `settings.*`, `users.*`).
   - Authenticated `super_admin` -> must succeed (`200`/`201`).
2. **IDOR / Cross-Customer Isolation:**
   - Guest A with valid `cedar_guest_quote_session` cookie requests `/api/quotes/track/[quoteB_id]/pdf` -> must return `403`/`404`.
   - Guest A calls `DELETE /api/media/quote-attachment` with Guest B's `storagePath` -> must return `403` (verified prefix `attachments/${sessionId}/`).
   - Guest A requests `/api/media/quote-attachment/download?path=...` for another quote's visiting card -> must return `401`/`403`.
3. **Privilege Escalation Guards:**
   - Delegated admin attempting to invite a `super_admin` -> rejected.
   - Admin attempting to edit own role or deactivate self -> rejected.
   - Sole `super_admin` attempting self-demotion/deletion -> rejected.

### C. File Upload & Storage Security
1. **Quote Attachments (`quote-documents` bucket):**
   - Accept valid PDF, JPG, PNG, WebP `<= 10 MB`.
   - Reject files `> 10 MB`, spoofed extensions (e.g., `.html` or `.svg` renamed to `.jpg` — verify magic bytes / Content-Type enforcement), and path traversal filenames (`../../etc/passwd`).
   - Verify uploaded files are stored privately and served only via authenticated/authorized download proxy with `Content-Disposition: attachment` or safe headers.
2. **Cloudinary Admin Uploads (`/api/media/upload`, `/api/media/delete`, `/api/media/cloudinary/sign`):**
   - Reject unauthenticated callers (`401`).
   - Reject unsupported media categories (`400`).
   - Verify Cloudinary deletion removes the remote asset AND DB reference without allowing arbitrary `public_id` deletion outside Cedar's folder namespace.

### D. Input Validation, Injection & Abuse Resistance
1. **SQL / PostgREST Injection:** Test search inputs (`/products?q=...`, `/admin/customers?search=...`, `applications.ts` `.or()` filters) with PostgREST metacharacters (`,`, `.`, `(`, `)`, `%`, `'`, `"; DROP TABLE`). Verify query parameterization and special character escaping.
2. **XSS (Stored & Reflected):** Inject `<script>alert(1)</script>`, `javascript:alert(1)` into quote notes, company name, product description, banner CTA URLs, and CMS content. Verify React escaping and strict `http://`/`https://`/`/` URL validation on banner CTAs.
3. **Cron & Webhook Authentication:**
   - `GET /api/cron/quotes/expiry` without valid `Authorization: Bearer $CRON_SECRET` -> must return `401`.
   - Legacy `/api/webhooks/razorpay` without valid HMAC signature -> must return `401` (or disable/410 if Phase 1 commerce is permanently dormant).
4. **Rate Limiting & Anti-Spam:**
   - Burst `POST /api/quotes` (>10/10m IP, >8/10m email) -> `429` + `Retry-After`.
   - Burst `POST /api/media/quote-attachment` (>15/10m IP) -> `429`.
   - Simulate Redis timeout/unavailability -> verify circuit-breaker fallback prevents request hang (`quote-module.test.mjs` + integration test).

### E. Secrets & Client Bundle Hygiene
- Automated CI check verifying no `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `CLOUDINARY_API_SECRET`, `ADMIN_SETUP_KEY`, `CRON_SECRET`, or `GUEST_QUOTE_SECRET` string or `process.env.*` reference appears in `.next/static/` client bundles or error responses.
- Verify `/admin/settings/email` never returns or renders `RESEND_API_KEY` (already covered by contract test).
