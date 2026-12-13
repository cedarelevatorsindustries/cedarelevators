# CEDAR ELEVATORS — PHASE 1: STORAGE CLEANUP & MIGRATION REPORT (TASK 2)

**Execution Status:** Complete (TypeScript check `pnpm exec tsc --noEmit` passed; 94/95 DB Cloudinary image URLs verified HTTP 200; 1 pre-existing missing banner image documented below).  
**Backups Location (Outside Git):** `C:\Users\manikandan\.gemini\antigravity\brain\df980ecb-9320-4a26-8c0f-0ff6e534a275\backups\`

---

## 1. Executive Summary

Task 2 executed a backup-first cleanup, standardization, and migration of Cedar Elevators' remote storage across **Cloudinary (`dfjmqeigc`)** and **Supabase Storage (`hbkdbrxzqaraarivudej`)**:

- **Full Backups Created Outside Git:**
  - **155/155** Cloudinary images downloaded with SHA-256 checksums (`backups/cloudinary/`).
  - **69/69** Supabase Storage files (`categories`, `banners`, `avatars`, `quote-documents`) downloaded with SHA-256 checksums (`backups/supabase/`).
  - Full JSON export of affected PostgreSQL tables (`backups/db/db-tables-backup.json`).
  - *Exception:* 1 Cloudinary raw PDF (`gosnuanveye0meshfqyw.pdf`) returned `HTTP 401` on CDN/archive download due to Cloudinary Free-plan PDF delivery restrictions and was **preserved untouched** per the no-destructive-action-without-backup rule.
- **Standardized Cloudinary Hierarchy (`cedar/`):**
  - Renamed/reorganized **88 active Cloudinary images** into canonical `cedar/` paths (`cedar/products/{slug}/main/`, `gallery/`, `variants/`, `cedar/categories/{slug}/`, `cedar/subcategories/{slug}/`, `cedar/applications/{slug}/`, `cedar/elevator-types/{slug}/`, `cedar/banners/homepage/`).
  - Updated **62+ PostgreSQL rows** across `products`, `product_variants`, `categories`, `subcategories`, `applications`, `elevator_types`, and `banners`.
  - Updated hardcoded fallback URLs in 4 homepage components:
    - `src/components/home/exclusive-cedar.tsx`
    - `src/components/home/product-categories-section.tsx`
    - `src/components/home/shop-by-application.tsx`
    - `src/components/home/shop-by-elevator-type.tsx`
  - Narrowly fixed `getPublicIdFromUrl()` in `src/lib/cloudinary/upload.ts` so nested folder prefixes are preserved instead of stripped.
- **Supabase → Cloudinary Migration:**
  - Migrated the active `subcategories` image (`safety-position-sensing-devices`) from Supabase Storage (`categories/ugn2spmm3qc-1767776651736.jpeg`) to `cedar/subcategories/safety-position-sensing-devices/safety-position-sensing-devices-cover` and updated both `thumbnail` and `thumbnail_image` in PostgreSQL.
- **Orphaned Asset Cleanup:**
  - Deleted **61 verified orphaned Cloudinary images** (not referenced in any PostgreSQL table or `src/` file, and not Phase 2).
  - Deleted **62 verified orphaned Supabase Storage files** across `categories` (50), `banners` (9), and old `avatars` (3).
  - Preserved all **6 private quotation PDFs** in `quote-documents`, the **1 active admin avatar** in `avatars`, and **Phase 2 `business-verification/`** assets.

---

## 2. Quantitative Summary

| Metric | Count | Notes |
|---|---:|---|
| Cloudinary assets inspected | 156 | 155 images, 1 raw PDF, 0 videos |
| Cloudinary assets retained | 90 | 89 active images (incl. migrated subcategory) + 1 active raw PDF + Phase 2 preserved |
| Cloudinary assets renamed & reorganized | 88 | Canonical `cedar/` folder & kebab-case naming |
| Cloudinary assets with `f_auto,q_auto:good` delivery verified | 94 | Verified via HTTP HEAD |
| Supabase → Cloudinary migrations | 1 | `subcategories` (`safety-position-sensing-devices`, 2 columns updated) |
| Cloudinary → private Supabase migrations | 0 | Blocked by Cloudinary Free-plan PDF `HTTP 401` on `gosnuanveye0meshfqyw.pdf` |
| Verified obsolete Cloudinary files deleted | 61 | All backed up with SHA-256 before deletion |
| Verified obsolete Supabase Storage files deleted | 62 | 50 `categories`, 9 `banners`, 3 old `avatars` |
| Phase 2 assets preserved | 1–2 | `business-verification/` preserved (not deleted) |

---

## 3. Verification & Unresolved Risks

- **TypeScript Check:** `pnpm exec tsc --noEmit` passed with **0 errors**.
- **Live DB URL Check:** **94 of 95** Cloudinary image URLs in PostgreSQL return `HTTP 200`.
- **Unresolved Item #1 (Pre-existing Broken Banner Image):**
  - `banners` row `be50d4aa-0a03-49be-950b-0948f81a7e7e` (*"Summer offer for elevators"*) references `https://res.cloudinary.com/dfjmqeigc/image/upload/v1795540873/cedar/banner-slides/zdfo8btgut1vx9r4148n.jpg`, which was already `404` in Cloudinary prior to Task 2. Re-upload this banner image in Admin → Banners when ready.
- **Unresolved Item #2 (Customer Quote Attachment PDF `HTTP 401`):**
  - `quote_attachments` row `b761b848-e3bd-4d12-b044-ecc653db3370` (`Invoice-CED-260117-4180.pdf`) points to `gosnuanveye0meshfqyw.pdf` on Cloudinary, which returns `HTTP 401` because Cloudinary Free accounts disable PDF/ZIP delivery by default.
  - **Action Required:** In Cloudinary Dashboard → **Settings → Security**, temporarily enable **"Allow delivery of PDF and ZIP files"**, then download & migrate `gosnuanveye0meshfqyw.pdf` into private Supabase Storage (`quote-documents/attachments/...`) and delete the Cloudinary copy.

---

## 4. Machine-Readable Deliverables

Created in repository root (`d:\web development\cedarelevators\`):
1. `cloudinary-assets-manifest.csv`
2. `cloudinary-rename-migration-map.csv`
3. `storage-cleanup-manifest.csv`
4. `storage-cleanup-summary.json`
