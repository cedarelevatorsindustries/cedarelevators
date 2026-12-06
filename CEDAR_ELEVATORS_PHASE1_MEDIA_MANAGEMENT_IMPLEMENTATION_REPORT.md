# CEDAR ELEVATORS — PHASE 1: UNIFIED MEDIA MANAGEMENT IMPLEMENTATION REPORT (TASK 3)

**Status:** Complete (`tsc --noEmit`, `tests/quote-module.test.mjs`, and `pnpm run build` all passing)  
**Scope:** Centralized media routing, automatic naming, Cloudinary signed/server uploads, delivery optimization, private Supabase Storage for customer quote attachments, and retirement of fragmented/Clerk-broken upload routes.

---

## 1. Centralized Architecture Implemented

Created a single authoritative media-management layer under `src/lib/media/`:

| File | Responsibility |
|---|---|
| `src/lib/media/media-types.ts` | Shared TypeScript types (`MediaProvider`, `MediaAssetCategory`, `MediaDeliveryPreset`, `CloudinaryUploadResult`, `SupabasePrivateUploadResult`) |
| `src/lib/media/media-config.ts` | Authoritative `MEDIA_CATEGORY_CONFIG` (provider, destination, MIME types, extensions, size limits, privacy/auth flags) & `DELIVERY_TRANSFORM_PRESETS` |
| `src/lib/media/media-validation.ts` | Extension, MIME type, size limit, and server-side **magic-byte** validation (`validateMediaFile`, `validateFileMagicBytes`) |
| `src/lib/media/media-naming.ts` | Collision-safe kebab-case naming (`buildCloudinaryFolderAndPublicId`, `buildPrivateQuoteAttachmentPath`, `sanitizeSafeFilename`) |
| `src/lib/media/media-router.ts` | Deterministic category-to-provider routing (`resolveMediaDestination`); rejects unsupported categories or arbitrary client folders |
| `src/lib/media/cloudinary.ts` | Signed upload generation, server-side upload & verification (`cloudinary.api.resource`), safe shared-check deletion, `extractCloudinaryPublicId`, and `getOptimizedCloudinaryUrl` |
| `src/lib/media/supabase-storage.ts` | Private `quote-documents` upload, short-lived signed URLs, authenticated download, and deletion (`supabase://quote-documents/...` URI helpers) |
| `src/lib/media/index.ts` | Barrel export |

---

## 2. Upload Routes Created, Consolidated & Retired

### Created Unified Routes
- `POST /api/media/upload` (`src/app/api/media/upload/route.ts`) — `requireAdmin()`-protected server-side upload for admin forms (variants, website CMS, homepage promotions).
- `POST /api/media/cloudinary/sign` (`src/app/api/media/cloudinary/sign/route.ts`) — `requireAdmin()`-protected signed upload parameters for direct browser-to-Cloudinary uploads.
- `POST /api/media/cloudinary/verify` (`src/app/api/media/cloudinary/verify/route.ts`) — `requireAdmin()`-protected server-side verification of uploaded Cloudinary assets (`cedar/` prefix enforced).
- `POST /api/media/delete` (`src/app/api/media/delete/route.ts`) — `requireAdmin()`-protected safe deletion that checks all active DB tables before deleting a Cloudinary `public_id`.
- `POST /api/media/quote-attachment` & `DELETE /api/media/quote-attachment` (`src/app/api/media/quote-attachment/route.ts`) — Rate-limited, HMAC-session-scoped private Supabase upload/delete for customer quote attachments.
- `GET /api/media/quote-attachment/download` (`src/app/api/media/quote-attachment/download/route.ts`) — Authorized download endpoint (Admin `requireAdmin()`, verified quote owner via access token or OTP guest session, or pending upload session owner).

### Retired Legacy Routes & Services
- **Deleted:** `src/app/api/upload/route.ts` (had broken Clerk `auth()`), `src/app/api/upload/cloudinary/route.ts`, `src/app/api/upload/cloudinary/signature/route.ts`, `src/app/api/upload-cloudinary/route.ts`, `src/lib/services/cloudinary.ts`.
- **Updated:** `src/lib/constants/routes.ts` (`UPLOAD` → `/api/media/upload`, `UPLOAD_CLOUDINARY` → `/api/media/cloudinary/sign`).
- **Updated:** `src/lib/cloudinary/upload.ts` now delegates `uploadToCloudinary`, `deleteFromCloudinary`, and `getPublicIdFromUrl` to `@/lib/media` so all 7 entity server actions (`categories`, `applications`, `elevator-types`, `collections`, `banners`, `banner-slides`, `entity-banners`) use centralized validation, naming, and folder prefixes.

---

## 3. Files Created and Modified

### Created
- `src/lib/media/media-types.ts`
- `src/lib/media/media-config.ts`
- `src/lib/media/media-validation.ts`
- `src/lib/media/media-naming.ts`
- `src/lib/media/media-router.ts`
- `src/lib/media/cloudinary.ts`
- `src/lib/media/supabase-storage.ts`
- `src/lib/media/index.ts`
- `src/app/api/media/upload/route.ts`
- `src/app/api/media/cloudinary/sign/route.ts`
- `src/app/api/media/cloudinary/verify/route.ts`
- `src/app/api/media/delete/route.ts`
- `src/app/api/media/quote-attachment/route.ts`
- `src/app/api/media/quote-attachment/download/route.ts`

### Modified
- `src/lib/cloudinary/upload.ts`
- `src/lib/constants/routes.ts`
- `src/lib/services/file-upload.ts` (corrected `QUOTE_ATTACHMENTS_BUCKET` from `'quote-attachments'` to `'quote-documents'`)
- `src/modules/admin/product-editor/cards/media-card.tsx`
- `src/modules/admin/product-detail/variant-form-fields.tsx`
- `src/app/admin/(dashboard)/settings/website/page.tsx`
- `src/modules/admin/settings/homepage-promotion-form.tsx`
- `src/components/common/file-upload.tsx`
- `src/modules/quote/components/quote-detail.tsx`

---

## 4. Asset Category Routing Configuration

All routing is enforced server-side in `src/lib/media/media-config.ts` and `src/lib/media/media-naming.ts`:
- **Cloudinary (`cedar/`):** `product-main`, `product-gallery`, `product-variant`, `category`, `subcategory`, `application`, `elevator-type`, `collection`, `banner-homepage`, `banner-promotional`, `banner-entity`, `website-cms`, `video-product`, `video-promotional`.
- **Supabase Storage (`quote-documents`, Private):** `quote-attachment` (`attachments/{quoteIdOrSession}/{uuid}-{safeFilename}`), `quote-pdf` (`{quoteId}/rev-{n}.pdf` via `src/lib/services/quote-pdf.ts`).
- **Admin Avatars:** Preserved in `avatars` bucket via `src/lib/actions/admin-auth.ts`.

---

## 5. Cloudinary Image & Video Optimization

- Originals are uploaded intact (`overwrite: false`) with standardized kebab-case `public_id`s and `asset_folder`s.
- Delivery optimization uses `f_auto,q_auto:good` and `c_limit` responsive widths (`thumbnail`: 400px, `card`: 640px, `gallery`: 1200px, `detail`: 1600px, `banner`: 1920px) via `getOptimizedCloudinaryUrl()`.
- Video categories (`video-product`, `video-promotional`) support `MP4`, `WebM`, and `MOV` up to 100 MB with magic-byte validation and `f_auto,q_auto` video delivery.

---

## 6. Supabase Private Storage & Customer Quote Attachment Workflow

1. Customer selects up to 2 files (PDF, JPG, PNG, WebP ≤10 MB) in `src/components/common/file-upload.tsx`.
2. Browser posts `FormData` to `POST /api/media/quote-attachment`.
3. Server enforces IP rate limiting, issues/verifies an `HttpOnly` HMAC-signed `cedar_pending_quote_upload` cookie, validates magic bytes, and uploads to private bucket `quote-documents` under `attachments/pending-{uuid}/...`.
4. Database `quote_attachments.file_url` stores the opaque reference `supabase://quote-documents/attachments/...` (no public URL).
5. `src/modules/quote/components/quote-detail.tsx` renders private attachments via `/api/media/quote-attachment/download?id=<attachmentId>`, which verifies `requireAdmin()`, quote `accessToken`, OTP guest session, or pending upload cookie before streaming.
6. Removing a pending file before submission calls `DELETE /api/media/quote-attachment`, scoped strictly to the caller's signed session prefix.

---

## 7. Database Changes

- **None required.** Existing `quote_attachments` (`file_url`), `quote_revisions` (`pdf_bucket`, `pdf_path`), and Cloudinary entity columns/JSONB structures were reused without schema changes, preserving backward compatibility with legacy records.

---

## 8. Security Controls

- All admin upload, sign, verify, and delete routes enforce `requireAdmin()`.
- Client-supplied arbitrary folders/buckets are rejected; only `MediaAssetCategory` keys in `MEDIA_CATEGORY_CONFIG` are accepted.
- Server-side magic-byte checks prevent MIME spoofing.
- `CLOUDINARY_API_SECRET` and `SUPABASE_SERVICE_ROLE_KEY` remain strictly server-side.
- Private attachments cannot be accessed anonymously or by guessing paths.

---

## 9. Replacement & Deletion Behavior

- Replacement uploads the new asset first, verifies it server-side (`verifyUploadedCloudinaryAsset`), persists the DB record, and only then calls `/api/media/delete` (`safeDeleteCloudinaryAsset`), which checks all 7 media-bearing tables before destroying the old `public_id`.

---

## 10. Test & Build Results

- `pnpm exec tsc --noEmit`: **Passed (0 errors)**
- `node tests/quote-module.test.mjs`: **Passed (7/7 tests)**
- `pnpm run build`: **Passed (exit code 0)** — all 6 `/api/media/*` routes compiled cleanly; no `/api/upload*` routes remain. *(Note: static pre-render during offline/sandboxed `next build` logs expected Supabase DNS `ENOTFOUND` fallback warnings since sandboxed build has no external network access.)*

---

## 11. Unresolved Issues

- **Legacy Customer Attachment (`gosnuanveye0meshfqyw.pdf`):** Still preserved in Cloudinary (`quote_attachments` row `b761b848-e3bd-4d12-b044-ecc653db3370`) because Cloudinary Free-plan PDF delivery returns `HTTP 401`. Enable **"Allow delivery of PDF and ZIP files"** in Cloudinary Dashboard → **Settings → Security** to download, migrate to `quote-documents`, and remove the Cloudinary copy.

---

## 12. How to Add a New Media Category

1. Add the category key to `MediaAssetCategory` in `src/lib/media/media-types.ts`.
2. Add its rule (provider, resourceType, `baseDestination`, MIME types, extensions, maxSizeBytes) to `MEDIA_CATEGORY_CONFIG` in `src/lib/media/media-config.ts`.
3. Add its naming rule in `buildCloudinaryFolderAndPublicId()` (or `media-naming.ts`) in `src/lib/media/media-naming.ts`.
4. Call `POST /api/media/upload` or `POST /api/media/cloudinary/sign` with `category: '<your-category>'` — no new upload route is needed.
