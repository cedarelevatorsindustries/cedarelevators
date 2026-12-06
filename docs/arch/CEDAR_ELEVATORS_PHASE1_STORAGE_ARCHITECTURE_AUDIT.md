# CEDAR ELEVATORS — PHASE 1: STORAGE ARCHITECTURE AUDIT & STORAGE RULES

**Audit Type:** Read-Only Architectural & Live Infrastructure Audit  
**Scope:** Phase 1 Product Catalogue, Guest Quotation Platform, and Supabase Admin Portal  
**Status:** Complete (No source code, database schema, buckets, or live assets modified)

---

## 1. Executive Summary

Cedar Elevators Phase 1 is a Next.js 16 (App Router, TypeScript, Tailwind CSS) B2B/B2C product catalogue and quotation platform deployed on Vercel, backed by Supabase PostgreSQL, Supabase Storage, Cloudinary, Resend, and Upstash Redis.

A full read-only inspection of the codebase, `public/` directory, live Cloudinary account (`dfjmqeigc`), and live Supabase Storage + PostgreSQL tables revealed:

- **Core Split Already Emerged, But Fragmented:** Public catalogue media (products, categories, applications, elevator types, banners) has largely migrated to **Cloudinary**, while generated quotation PDFs (`quote_revisions`) use **private Supabase Storage** (`quote-documents`).
- **Critical Upload Fragmentation & Bugs:**
  - **4 separate upload API routes** and **3 separate Cloudinary helper modules** exist with inconsistent validation, folder naming, and auth checks.
  - `/api/upload` (`src/app/api/upload/route.ts`) still imports `@clerk/nextjs/server` `auth()`, which fails in Phase 1 (Clerk is removed/stubbed), breaking **Admin Website Settings** and **Homepage Promotion Form** image uploads.
  - `getPublicIdFromUrl()` (`src/lib/cloudinary/upload.ts`) strips folder prefixes, causing `deleteFromCloudinary()` calls to fail silently on nested folders.
  - Customer quotation attachments (`src/components/common/file-upload.tsx`) currently upload directly to **public Cloudinary** (`quote_attachments`) via an unsigned preset instead of **private Supabase Storage** (`quote-documents`), while `src/lib/services/file-upload.ts` targets a non-existent `quote-attachments` Supabase bucket.
- **Orphaned & Legacy Storage Footprint:**
  - **Cloudinary (`dfjmqeigc`):** **156 assets** (14.97 MB), of which only **95 unique `public_id`s** are referenced in Phase 1 database tables (**~61 unreferenced/legacy/Phase 2 assets**, including `business-verification/`).
  - **Supabase Storage:** **69 files** (~33.58 MB) across 4 populated buckets (`categories`: 50 files / 23.33 MB; `banners`: 9 files / 6.03 MB; `avatars`: 4 files / 970.3 KB; `quote-documents`: 6 files / 3.25 MB). Only **2 `subcategories` rows** and **1 `admin_profiles` row** still reference public Supabase URLs; the remaining ~59 files in `categories` and `banners` are legacy unreferenced files.
  - **Repository (`public/`):** **63 files** including large duplicate `.png` + `.webp` pairs (e.g., `public/images/auth-pannels/*.png` at ~1 MB each) and unused Phase 2 assets.

---

## 2. Existing Storage Architecture

| Layer | Current Provider(s) | Status | Notes |
|---|---|---|---|
| **Public Storefront Media** | Cloudinary (`res.cloudinary.com`) + legacy Supabase Storage (`subcategories`) | **Existing & Verified** | `next.config.ts` allows `res.cloudinary.com`, `hbkdbrxzqaraarivudej.supabase.co`, and `img.clerk.com`. |
| **Generated Quotation PDFs** | Private Supabase Storage (`quote-documents`) | **Existing & Verified** | Managed by `src/lib/services/quote-pdf.ts` (`<quoteId>/rev-<n>.pdf`), verified immediately after upload, streamed via server-side `.download()`. |
| **Customer Quote Attachments** | Public Cloudinary (`quote_attachments` via unsigned preset) | **Existing & Verified (Misaligned)** | `src/components/common/file-upload.tsx` uploads PDFs/images publicly to Cloudinary; `src/lib/services/file-upload.ts` has an unused Supabase implementation. |
| **Admin Avatars** | Public Supabase Storage (`avatars`) | **Existing & Verified** | `src/lib/actions/admin-auth.ts` uploads to `avatars` bucket; 3 of 4 files are historical leftovers. |
| **Static UI & App Assets** | Repository (`public/`) | **Existing & Verified** | Logos, hero WebP/PNG, empty states, icons, PWA manifests, Lottie/WebM tick animation, and `elevator-machinery-showcase.mp4` (1.37 MB). |
| **Metadata & References** | Supabase PostgreSQL | **Existing & Verified** | Stores URLs, `public_id`s, JSONB image arrays, and `quote_revisions` bucket/path/SHA-256 metadata. |

---

## 3. Full Inventory of Storage Usage Across the Site

### A. Public Storefront
| Feature / Area | Verified Files / Components | Current Storage | Status |
|---|---|---|---|
| Homepage hero & carousel banners | `src/app/(main)/page.tsx`, `src/components/storefront/carousel-banner.tsx`, `src/components/home/homepage-promotion-banner.tsx` | Cloudinary (`banners` table: 4 refs) + `public/images/hero/desktop-hero.webp` | **Existing & Verified** |
| Product listing & detail images | `src/modules/products/*`, `src/modules/catalog/*` | Cloudinary (`products` table: 87 refs across `thumbnail_url` & `images`) | **Existing & Verified** |
| Product variant images | `src/modules/products/*` | Cloudinary (`product_variants` table: 4 refs in `image_url`) | **Existing & Verified** |
| Category & Subcategory images | `src/app/(main)/catalog/categories/[handle]/page.tsx` | `categories`: Cloudinary (6 refs). `subcategories`: Cloudinary (10 refs) + Supabase Storage (2 refs) | **Existing & Verified** |
| Application images | `src/app/(main)/catalog/applications/[handle]/page.tsx` | Cloudinary (`applications` table: 9 refs) | **Existing & Verified** |
| Elevator-type images | `src/app/(main)/catalog/types/[handle]/page.tsx` | Cloudinary (`elevator_types` table: 14 refs) | **Existing & Verified** |
| Collection images | `src/app/(main)/catalog/collections/[handle]/page.tsx` | `collections` table: 0 image URLs currently populated | **Existing & Verified** |
| Brand logos & static graphics | `public/logo/*`, `public/empty-states/*`, `public/icons/*` | Repository (`public/`) | **Existing & Verified** |
| Product / promotional videos | Admin login only (`src/components/admin/admin-login-view.tsx`) uses `public/videos/auth/elevator-machinery-showcase.mp4` | Storefront product/promo videos: **Not implemented** | **Not Implemented** |
| Public brochures / downloads | None found in storefront | **Not implemented** | **Not Implemented** |

### B. Admin Panel
| Admin Feature | Verified Route / Component | Upload Mechanism | Current Destination |
|---|---|---|---|
| Product images | `src/modules/admin/product-editor/cards/media-card.tsx` | Direct browser signed upload via `POST /api/upload/cloudinary/signature` | Cloudinary (`products`) |
| Product variant images | `src/modules/admin/product-detail/variant-form-fields.tsx` | `POST /api/upload/cloudinary` | Cloudinary (`products/variants`) |
| Categories | `src/app/admin/(dashboard)/categories/*` + `src/lib/actions/categories.ts` | Server Action → `uploadToCloudinary()` | Cloudinary (`cedar/categories`) |
| Applications | `src/app/admin/(dashboard)/applications/*` + `src/lib/actions/applications.ts` | Server Action → `uploadToCloudinary()` | Cloudinary (`cedar/applications`) |
| Elevator types | `src/app/admin/(dashboard)/elevator-types/*` + `src/lib/actions/elevator-types.ts` | Server Action → `uploadToCloudinary()` | Cloudinary (`cedar/elevator-types`) |
| Collections | `src/app/admin/(dashboard)/collections/*` + `src/lib/actions/collections.ts` | Server Action → `uploadToCloudinary()` | Cloudinary (`cedar/collections`) |
| Banners & Slides | `src/app/admin/(dashboard)/banners/*` + `banners.ts` / `banner-slides.ts` / `entity-banners.ts` | Server Action → `uploadToCloudinary()` | Cloudinary (`cedar/banners`, `cedar/entity-banners/*`) |
| Website CMS featured images | `src/app/admin/(dashboard)/settings/website/page.tsx` | `POST /api/upload` (**Broken: Clerk `auth()` returns 401**) | Cloudinary (`cedar-elevators/website`) |
| Homepage promotion banner | `src/modules/admin/settings/homepage-promotion-form.tsx` | `POST /api/upload` (**Broken: Clerk `auth()` returns 401**) | Cloudinary (`homepage-promotions`) |
| Admin profile avatar | `src/app/admin/(dashboard)/settings/profile/page.tsx` + `src/lib/actions/admin-auth.ts` | Server Action → `supabase.storage.from('avatars')` | Public Supabase Storage (`avatars`) |
| Media library / asset browser | None | **Not implemented** | **Not Implemented** |

### C. Customer & Quotation Workflows
| Workflow | Verified Files | Current Behavior | Storage Classification |
|---|---|---|---|
| Customer quote attachments | `src/components/common/file-upload.tsx`, `quote_attachments` table | Direct unsigned browser upload to Cloudinary (`cedar_quote_uploads` preset); stores `file_url` in `quote_attachments` (1 row currently). | **Permanent (Currently Public — Should be Private Supabase)** |
| Issued quotation PDFs | `src/lib/services/quote-pdf.ts`, `quote_revisions` table | Generated server-side, uploaded to private Supabase bucket `quote-documents` at `<quoteId>/rev-<n>.pdf`, SHA-256 hashed, verified via `.download()`. | **Permanent Private Archive (Supabase Storage)** |
| Quotation email PDFs | `src/lib/services/quote-pdf.ts`, `src/lib/services/email.ts` | Streams stored PDF buffer from `quote-documents` (or generates fallback for legacy pre-Phase-1 quotes). | **Derived / Streamed from Private Archive** |

### D. Application-Level Assets (`public/`)
- **Total files:** 63 files in `public/`.
- **Keep in Repository (`public/`):**
  - `public/web-app-manifest-192x192.png`, `public/web-app-manifest-512x512.png` (PWA icons)
  - `public/logo/*.webp` (brand logos; `.png` duplicates can be pruned in cleanup if unused)
  - `public/icons/*.webp`, `public/animation/*` (`Tick Animation.json`, `Tick Animation.webm`, `tick.svg`)
  - `public/empty-states/*.webp` (small UI illustrations)
  - `public/images/hero/desktop-hero.webp` (38.9 KB static hero fallback; remove duplicate `desktop hero.png` 645 KB & `desktop hero.webp`)
- **Candidate for Removal / Externalization:**
  - `public/images/auth-pannels/*.png` (~6.8 MB total of unused/duplicate PNGs alongside `.webp` versions for deferred Clerk auth UI)
  - `public/images/banners/footer/*.png` (~1.9 MB PNGs alongside `.webp` versions)
  - `public/image.png`, `public/image copy.png`, `public/images/image.png`, `public/images/image copy.png` (stray/unorganized image copies)
  - `public/videos/auth/elevator-machinery-showcase.mp4` (1.37 MB — used in `admin-login-view.tsx`; can stay or move to Cloudinary if video streaming optimization is desired).

---

## 4. File-Category and Storage-Provider Mapping

| Asset Category | Designated Provider | Bucket / Folder | Access Level | Status |
|---|---|---|---|---|
| Product images & gallery | **Cloudinary** | `cedar/products/<product-slug>/` | Public CDN | **Proposed Standard** |
| Product variant images | **Cloudinary** | `cedar/products/<product-slug>/variants/` | Public CDN | **Proposed Standard** |
| Category & Subcategory images | **Cloudinary** | `cedar/categories/` & `cedar/subcategories/` | Public CDN | **Proposed Standard** |
| Application images | **Cloudinary** | `cedar/applications/` | Public CDN | **Proposed Standard** |
| Elevator-type images | **Cloudinary** | `cedar/elevator-types/` | Public CDN | **Proposed Standard** |
| Collection images | **Cloudinary** | `cedar/collections/` | Public CDN | **Proposed Standard** |
| Hero, Promo & Website CMS banners | **Cloudinary** | `cedar/banners/` & `cedar/website/` | Public CDN | **Proposed Standard** |
| Public product & promo videos | **Cloudinary** | `cedar/videos/` | Public CDN | **Proposed Standard** |
| Issued Quotation PDFs | **Supabase Storage** | `quote-documents` | **Private** | **Existing & Verified** |
| Customer Quote Attachments (PDF/CAD/Img) | **Supabase Storage** | `quote-documents` (e.g. `attachments/<quoteOrDraftId>/`) | **Private** | **Proposed Migration** |
| Admin Profile Avatars | **Supabase Storage** (or Cloudinary) | `avatars` | Public / Signed | **Existing & Verified** |
| Phase 2 Business Verification Docs | **Supabase Storage** | `business-verification-documents` | **Private** | **Existing Bucket (Deferred)** |
| Favicons, PWA icons, UI empty-states, logos | **Repository (`public/`)** | `public/...` | Public Static | **Existing & Verified** |
| Asset URLs, `public_id`, paths, sizes, alt text | **Supabase PostgreSQL** | Respective entity tables | DB-governed | **Existing & Verified** |

---

## 5. Official Cloudinary / Supabase / Repository / PostgreSQL Rules

1. **Publicly displayed product or marketing media → Cloudinary.**
2. **Public product and promotional videos → Cloudinary.**
3. **Confidential customer or quotation documents → Private Supabase Storage (`quote-documents`).**
4. **Generated quotation PDF requiring permanent archiving → Private Supabase Storage (`quote-documents`).**
5. **Temporary quotation PDFs (e.g. legacy fallback) → Stream in-memory without permanent storage when not archived.**
6. **Fixed application icons, PWA manifests, logos, and static UI illustrations → Repository (`public/`).**
7. **File metadata, `public_id`s, storage paths, and relationships → Supabase PostgreSQL (never binary blobs).**
8. **Never store duplicate copies of the same asset in both Cloudinary and Supabase Storage** without a documented reason.
9. **Never store confidential customer or quotation documents in a public Cloudinary folder.**
10. **Never treat a public URL as authorization for private business documents** — always gate via `requireAdmin()` / guest quote token + signed URLs or server-side streaming.

---

## 6. Existing Upload Implementation Inventory

| Entry Point | Source File | Accepted Types & Limits | Backend Route / Action | Destination | Known Issues |
|---|---|---|---|---|---|
| Product Media Tab | `src/modules/admin/product-editor/cards/media-card.tsx` | JPG, PNG, WebP, GIF; ≤10 MB | `POST /api/upload/cloudinary/signature` → direct Cloudinary | Cloudinary (`products`) | Does not clean up orphaned Cloudinary images on product cancel/delete. |
| Variant Image Upload | `src/modules/admin/product-detail/variant-form-fields.tsx` | JPEG, PNG, WebP; ≤10 MB | `POST /api/upload/cloudinary` | Cloudinary (`products/variants`) | Route manually slices URL for `publicId` instead of `result.public_id`. |
| Website CMS & Promo Form | `settings/website/page.tsx`, `homepage-promotion-form.tsx` | JPEG, PNG, WebP (+GIF); ≤5–10 MB | `POST /api/upload` | Cloudinary (`cedar-elevators/website`, `homepage-promotions`) | **Broken in Phase 1:** `/api/upload` checks Clerk `auth()` → always 401. |
| Category / App / Type / Collection / Banner Actions | `src/lib/actions/{categories,applications,elevator-types,collections,banners,banner-slides,entity-banners}.ts` | Handled in form/action | Server Actions → `uploadToCloudinary()` | Cloudinary (`cedar/*`) | `getPublicIdFromUrl()` drops folder prefix, breaking `deleteFromCloudinary()`. |
| Bulk / Alt Cloudinary Route | `src/app/api/upload-cloudinary/route.ts` | No MIME/size validation | `POST /api/upload-cloudinary` (`uploadImage` / `uploadMultipleImages`) | Cloudinary (`cedar-elevators`) | Duplicates `/api/upload/cloudinary`; forces `format: 'webp'`. |
| Quote Enquiry File Upload | `src/components/common/file-upload.tsx` | PDF, JPG, PNG; ≤10 MB; max 2 files | Direct unsigned Cloudinary (`cedar_quote_uploads`) | Cloudinary (`quote_attachments`) | **Privacy risk:** Customer attachments are stored on public Cloudinary URLs. |
| Unused Supabase Upload Service | `src/lib/services/file-upload.ts` | PDF, JPG, PNG, WebP, CSV, DOC/DOCX; ≤5 MB | Server Action (`uploadQuoteAttachment`) | Supabase (`quote-attachments` — bucket does not exist!) | Target bucket name mismatch (`quote-attachments` vs `quote-documents`); calls `getPublicUrl()` on private bucket pattern. |
| Quote PDF Archiver | `src/lib/services/quote-pdf.ts` | Generated PDF Buffer | `uploadQuotePdfToStorage()` | Private Supabase (`quote-documents`) | Cleanest implementation; verifies upload via `.download()`. |

---

## 7. Database Metadata Requirements (Proposed Standard — No Schema Changes in Task 1)

### Cloudinary Assets (PostgreSQL)
Reuse existing columns (`thumbnail_url`, `images` JSONB, `image_url`, `banner_url`, `banner_image`, `thumbnail_image`) and standardize JSONB image objects where applicable:
- `public_id` (exact Cloudinary `public_id` including folder, e.g. `cedar/products/slug/img1`)
- `url` (HTTPS `secure_url`)
- `resource_type` (`image` | `video`)
- `format`, `width`, `height`, `bytes` (optional/when available)
- `alt` (accessibility & SEO alt text)
- `isPrimary` / `sort_order`

### Supabase Storage Assets (PostgreSQL)
Reuse `quote_revisions` (`pdf_bucket`, `pdf_path`, `pdf_size_bytes`, `pdf_sha256`) and `quote_attachments` (`file_name`, `file_url` / storage path, `file_size`, `mime_type`):
- `bucket_name` (e.g. `quote-documents`)
- `storage_path` (e.g. `attachments/<quoteId>/<uuid>-<filename>`)
- `original_filename`, `mime_type`, `file_size`
- `quote_id` / entity foreign key, `created_at`
- `access_level` (`private` | `public`)

---

## 8. Recommended Automated Upload Architecture (For Task 3 — Not Implemented Yet)

1. **Client Step:** Admin/customer selects file → client-side pre-validation (MIME type, max size, max dimensions/count) → requests upload authorization from a **single unified server endpoint** (e.g., `POST /api/media/upload-intent` or category-specific server action).
2. **Server Authorization & Routing:**
   - Enforces `requireAdmin()` (for admin media) or quote session/rate-limit (for customer quote attachments).
   - Maps `assetCategory` → Provider (**Cloudinary** vs **Supabase Storage**) + canonical folder/bucket + deterministic naming (`cedar/<category>/<entity-slug>/<timestamp>-<shortid>`).
3. **Optimization & Upload:**
   - **Cloudinary (Public Images/Videos):** Server generates a **signed upload** (`signature`, `timestamp`, `folder`, `public_id`, `eager`/`transformation` or `f_auto,q_auto` delivery) so large files upload **directly from browser → Cloudinary** without hitting Vercel's 4.5 MB serverless body limit, OR server-side `uploadToCloudinary` for small form submissions.
   - **Supabase Storage (Private Docs):** Server streams/uploads to private bucket `quote-documents` via `createAdminClient()`, verifies existence, and returns only `bucket` + `storage_path` (never a permanent public URL).
4. **Metadata Persistence & Cleanup:**
   - Save `public_id` + `secure_url` (or `bucket` + `storage_path`) in PostgreSQL.
   - On **replace/delete**, delete the old `public_id` (using full `public_id`, not URL splitting) or storage object **only after** the new DB update succeeds; on failed DB save, roll back by deleting the newly uploaded orphan.

---

## 9. Security and Privacy Requirements

- **Replace Clerk in `/api/upload`:** Migrate `/api/upload` callers (`settings/website/page.tsx`, `homepage-promotion-form.tsx`) to `requireAdmin()`-protected Cloudinary endpoints, or retire `/api/upload`.
- **Move Quote Attachments Off Public Cloudinary:** Customer-uploaded RFPs/drawings must go to private Supabase Storage (`quote-documents`), served only to authorized admins (`requireAdmin()`) or verified quote owners via short-lived signed URLs or authenticated API streaming.
- **Keep Secrets Server-Side:** `CLOUDINARY_API_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, and `RESEND_API_KEY` must never be exposed to client components.
- **No Unauthenticated Public Upload Endpoints:** Every upload route must enforce either `requireAdmin()` or strict guest-quote validation (file type, size, rate limit).

---

## 10. Existing Integrations and Environment Configuration

### Environment Variable Names Verified in `.env` & Codebase (Values Omitted)
- **Cloudinary:** `CLOUDINARY_URL`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET`
- **Supabase:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`

### Live Integration & MCP Status
- **Cloudinary (`dfjmqeigc`, Free Plan):** **Accessible via Admin REST API** (156 assets, 14.97 MB). Cloudinary MCP tools (`cloudinary-*`) are listed in `<mcp_servers>` but **not loaded** in this session's toolset; Admin API via Node/HTTP works fully.
- **Supabase (`hbkdbrxzqaraarivudej`):** **Accessible via REST & Storage API** (9 buckets, 73 tables). Supabase MCP tools are listed in `<mcp_servers>` but **not loaded** in this session's toolset; direct REST/Storage API works fully.
- **Vercel (`cedarelevators`):** **Accessible via Vercel CLI** (all 19 Phase 1 production env vars uploaded, 8 secrets marked Sensitive).

---

## 11. Migration Risks and Dependencies

| Risk | Evidence / Impact | Mitigation (Tasks 2 & 3) |
|---|---|---|
| **Broken image references during cleanup** | 95 unique Cloudinary `public_id`s are actively referenced in DB; ~61 are unreferenced. | Cross-check every `public_id` against all DB tables (`products`, `product_variants`, `categories`, `subcategories`, `applications`, `elevator_types`, `banners`, `quote_attachments`) before deleting anything. |
| **Broken `deleteFromCloudinary` on nested folders** | `getPublicIdFromUrl()` in `src/lib/cloudinary/upload.ts` strips folder paths. | Fix `getPublicIdFromUrl()` to parse everything after `/upload/(v\d+/)?` minus extension, and store `public_id` directly in DB. |
| **2 `subcategories` still on Supabase Storage** | `subcategories` has 2 Supabase URLs; `banners` & `categories` buckets hold 59 legacy files (~29.36 MB). | Migrate the 2 active `subcategories` images to Cloudinary first, then archive/delete empty/legacy public buckets. |
| **Public customer quote attachment** | 1 row in `quote_attachments` + 1 raw PDF (`gosnuanveye0meshfqyw.pdf`) in Cloudinary `quote_attachments`. | Migrate to private `quote-documents` bucket before deleting from Cloudinary. |
| **Large duplicate PNGs in `public/`** | `public/images/auth-pannels/*.png` (~6.8 MB) and `banners/footer/*.png` (~1.9 MB) bloat repo/deployments. | Verify references in `src/` before removing unused `.png` duplicates. |

---

## 12. Task 2 Implementation Requirements (Cloudinary & Storage Cleanup)

1. Cross-reference all **156 Cloudinary assets** against live PostgreSQL tables to produce an exact **Keep vs. Delete** manifest.
2. Migrate the **2 `subcategories` images** from Supabase Storage to Cloudinary (`cedar/subcategories/`), and update their DB rows.
3. Migrate the **1 `quote_attachments` PDF** from public Cloudinary to private Supabase `quote-documents` (if still needed).
4. Delete verified orphaned/Phase-2-only Cloudinary assets (e.g., `business-verification/*`, duplicate unreferenced `cedar/*` uploads).
5. Clean up unreferenced legacy files in Supabase Storage (`categories`, `banners`, old `avatars`) and unused duplicate `.png`s in `public/`.

---

## 13. Task 3 Implementation Requirements (Automated Upload & Optimization Pipeline)

1. Consolidate `/api/upload`, `/api/upload/cloudinary`, `/api/upload-cloudinary`, and the 3 Cloudinary helper files into **one unified media service** + **one signed-upload intent route** + **one server upload route** protected by `requireAdmin()`.
2. Fix `getPublicIdFromUrl()` and always persist `public_id` alongside `secure_url`.
3. Update `settings/website/page.tsx` and `homepage-promotion-form.tsx` away from broken `/api/upload`.
4. Switch `src/components/common/file-upload.tsx` (customer quote attachments) from unsigned public Cloudinary to a private Supabase `quote-documents` upload endpoint.
5. Enforce automatic `f_auto,q_auto` delivery transformations, standardized `cedar/<entity>/` folders, and safe replace/delete cleanup.

---

## 14. Final Recommended Phase 1 Storage Architecture

- **Cloudinary (`dfjmqeigc`)** — Single source of truth for all **public** storefront & admin-managed media (`cedar/products/`, `cedar/categories/`, `cedar/subcategories/`, `cedar/applications/`, `cedar/elevator-types/`, `cedar/collections/`, `cedar/banners/`, `cedar/website/`, `cedar/videos/`).
- **Supabase Storage (Private: `quote-documents`)** — Single source of truth for **private** business & customer documents (issued quotation PDFs + customer quote attachments), accessed only via `requireAdmin()` or verified quote ownership.
- **Repository (`public/`)** — Lean static UI assets only (PWA icons, `.webp` logos, empty-state `.webp`s, tick animation, static hero fallback).
- **Supabase PostgreSQL** — Stores only references (`public_id`, `secure_url`, `bucket`, `storage_path`, MIME/size/alt metadata), never binary files.
