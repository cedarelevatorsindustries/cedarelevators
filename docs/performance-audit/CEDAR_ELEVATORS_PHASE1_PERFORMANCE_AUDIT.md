# CEDAR ELEVATORS — PHASE 1 COMPLETE WEBSITE & ADMIN PERFORMANCE AUDIT

> **Audit Scope:** Read-only architectural, bundle, database, API, media, caching, and runtime measurement audit (Task 1 of Phase 1 Performance Optimization).  
> **Code / Schema / Config Changes Made:** None (strictly read-only).  
> **Supabase Project Region:** `ap-south-1` (Mumbai, `ACTIVE_HEALTHY`).  
> **Deployed Production RUM Data:** **Unavailable** (`/api/analytics/web-vitals` logs to stdout only and Vercel Speed Insights analytics telemetry is not configured/stored). All runtime timings below come directly from local production-build execution (`next start`), headless Chromium CDP (`1440×900` desktop & `390×844` 4× CPU / simulated 4G mobile), `.next` manifest analysis, and live Supabase queries.

---

## 1. Executive Summary

Cedar Elevators feels slow on both the public storefront and admin dashboard due to **four compounding structural bottlenecks** uncovered by direct measurement:

1. **9.35 MB of Inline Base64 PNG Data Stored in PostgreSQL (`subcategories` table):** Two rows (`Display & Signal Wiring`: `978,542` chars; `Door Safety & Sensing Devices`: `8,366,558` chars) store raw `data:image/png;base64,...` strings directly in `subcategories.thumbnail`. Fetching `subcategories` (`select('*')`) takes **3,814.5 ms** from Supabase and bloats `/products?category=electrical-components` to **3,260,038 bytes (3.11 MB) of raw HTML**, pushing simulated Mobile **FCP and LCP to 10,660 ms** (`> 4×` the 2,500 ms CWV target).
2. **Broken ISR & Forced Dynamic Rendering Across Public Pages:** Although `src/app/(main)/page.tsx` declares `export const revalidate = 3600`, **0 public catalog routes are statically prerendered/ISR cached** (`prerender-manifest.json` excludes `/`, `/products`, `/products/[handle]`; response headers return `private, no-cache, no-store, must-revalidate`). Every hit to `/` executes full dynamic SSR because `getStoreSettings()` calls `cookies()` and `LayoutWrapper` awaits auth/user helpers sequentially.
3. **Untransformed Raw Cloudinary Originals & 100-Product Unpaginated Loads:** Storefront cards (`ProductCard`, `ProductCategoriesSection`, `ShopByApplication`, `ShopByElevatorType`) render raw `<img>` / CSS `background-image` URLs without Cloudinary delivery presets (`f_auto,q_auto:good,w_400/640`), causing **3,174.9 KB (3.1 MB) of images** (`123` requests) on `/` mobile and **3,114.1 KB** (`132` requests) on `/products`, resulting in **8,022 ms** (`/` mobile) and **10,950 ms** (`/products` mobile, `5` long JS tasks totaling `661 ms`) total load times.
4. **Admin Client-Side Blocking Auth Waterfall & Heavy Client Bundles:** `src/app/admin/(dashboard)/layout.tsx` and every admin `page.tsx` are `"use client"` components. Initial navigation stalls on `<LoadingScreen />` until `checkAdminSessionAction()` completes, followed by **5+ separate `requireAdmin()` / auth calls** and **13 parallel dashboard queries** (including unbounded table scans and 20s/25s/30s polling loops across `AdminTopNavbar`, `AdminMobileDock`, and `AdminDashboard`), while loading **1,676.9–1,902.4 KB** of uncompressed route+root JS manifests (`Recharts 438.7 KB`, `xlsx 398.9 KB`, `jsPDF/html2canvas 321.6 KB`, `Motion 542.5 KB`).
5. **Broken Storefront Search & Filter Endpoints:** `/api/store/products` returns **HTTP 500** (`column products.is_featured does not exist` in `src/lib/services/filterService.ts`), and `/api/store/search` returns **HTTP 400** (`Clerk: auth() was called without clerkMiddleware()` in `src/lib/actions/store-search.ts`).

---

## 2. Current Performance Baseline (Local Production Build `next start` + Chromium CDP)

| Route | Profile | TTFB (ms) | FCP (ms) | LCP (ms) | CLS | Total Transfer (KB) | JS Transfer (KB) | Image Transfer (KB) | Requests | Server HTML (KB) | Cache Status |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `/` | Desktop (`1440×900`) | 155 | 1,064 | 1,064 | 0.0003 | 948.3 | 563.2 | 134.9 | 52 | 270.4 | `no-store` (Dynamic) |
| `/` | Mobile (`390×844`, 4×/4G) | 75 | 1,412 | `unavailable` | 0.0317 | **3,905.5** | 455.6 | **3,174.9** | **123** | 270.4 | `no-store` (Dynamic) |
| `/products` | Desktop (`1440×900`) | 54 | 984 | 1,048 | 0.0003 | **3,741.2** | 354.9 | **3,114.1** | **132** | **607.2** | `no-store` (Dynamic) |
| `/products` | Mobile (`390×844`, 4×/4G) | 75 | 1,804 | 1,988 | 0.0000 | **3,766.6** | 406.5 | **3,113.7** | **117** | **607.2** | `no-store` (5 long tasks, 661 ms) |
| `/products?category=electrical-components` | Desktop (`1440×900`) | 15 | 1,464 | 2,364 | 0.0037 | **5,050.2** | 354.9 | **2,318.1** | **111** | **3,183.6** | `no-store` (Dynamic) |
| `/products?category=electrical-components` | Mobile (`390×844`, 4×/4G) | 75 | **10,660** | **10,660** | 0.0150 | **4,916.6** | 338.6 | **2,221.3** | **96** | **3,183.6** | `no-store` (3 long tasks, 212 ms) |
| `/products/6-core-cable` | Desktop (`1440×900`) | 37 | 244 | 892 | **0.1233** | 909.3 | 304.7 | 400.6 | 100 | 95.6 | `no-store` (Dynamic) |
| `/products/6-core-cable` | Mobile (`390×844`, 4×/4G) | 75 | 896 | 896 | 0.0004 | 734.7 | 283.1 | 299.9 | 50 | 95.6 | `no-store` (Dynamic) |
| `/quotes/new` | Desktop (`1440×900`) | 26 | 248 | 248 | 0.0005 | 529.5 | 319.7 | 35.1 | 67 | 67.3 | `no-store` (Dynamic) |
| `/quotes/new` | Mobile (`390×844`, 4×/4G) | 75 | 996 | 996 | 0.0004 | 504.0 | 315.2 | 31.1 | 49 | 67.3 | `no-store` (Dynamic) |
| `/contact` | Desktop (`1440×900`) | 10 | 272 | 272 | 0.0021 | 446.8 | 268.2 | 20.6 | 55 | 41.4 | **Static/ISR HIT** |
| `/contact` | Mobile (`390×844`, 4×/4G) | 75 | 1,184 | 1,184 | 0.0013 | 705.2 | 455.0 | 31.1 | 68 | 41.4 | **Static/ISR HIT** |
| `/catalog*` (`/catalog`, `/catalog/categories/*`, `/catalog/applications/*`, `/catalog/types/*`) | Both | 1.1–4.8 | `unavailable` | `unavailable` | `unavailable` | 0.0–0.1 | 0.0 | 0.0 | 1 | 0.0 | **301 Redirect to `/products`** |
| `/admin/*` | Authenticated Browser | `unavailable` | `unavailable` | `unavailable` | `unavailable` | `unavailable` | 1,676.9–1,902.4 KB (uncompressed manifest) | `unavailable` | `unavailable` | `unavailable` | Client-rendered (`"use client"`) |

> **Target Thresholds:** LCP ≤ 2,500 ms, INP ≤ 200 ms (`unavailable` locally without interaction trace), CLS ≤ 0.1. `/products?category=electrical-components` mobile (**10,660 ms** LCP) and `/products/6-core-cable` desktop (**0.1233** CLS) fail Core Web Vitals thresholds today.

---

## 3. Public Website Findings

1. **Homepage (`/`, [page.tsx](file:///d:/web%20development/cedarelevators/src/app/(main)/page.tsx)):**
   - Declared `export const revalidate = 3600`, but fails static/ISR generation (`Error: Dynamic server usage: Route / couldn't be rendered statically because it used cookies` in build log) because `getStoreSettings()` calls `createServerSupabase()` (`cookies()`).
   - Executes **6 parallel fetches** on every hit, including `collections-display-context.ts` (nested `Promise.all` N+1 over collections + `product:products(*, product_variants(*))` returning `144.6 KB`), followed by redundant `JSON.parse(JSON.stringify(...))` deep serialization (lines 83–86).
   - `LayoutWrapper` ([layout-wrapper/index.tsx](file:///d:/web%20development/cedarelevators/src/modules/layout/components/layout-wrapper/index.tsx)) runs sequential `await listCategories()`, `await isAuthenticated()`, `await getUserType()`, `await getCompanyName()` — duplicating `listCategories()` again right before `HomePage` runs it, AND mounting `<CartProvider>` (`src/contexts/cart-context.tsx`, importing `@supabase/supabase-js` **174.6 KB** chunk) despite Phase 1 dormant cart (`isSignedIn = false`).
   - Mobile downloads **3,174.9 KB of untransformed Cloudinary JPGs** across `123` requests (`loadMs = 8,022 ms`).

2. **Product Listing & Filtered Catalog (`/products`, `/catalog*`):**
   - `src/app/(main)/products/page.tsx` fetches `limit: 100` products eagerly on the server (loading all `78` products in HTML, resulting in **607.2 KB HTML**, **132 requests**, and **3,114.1 KB images**).
   - Runs **sequential waterfalls**: `getCategory()` → `getSubcategoriesByParentId()` → `getApplicationBySlug()` → `getApplicationCategories()` → `getElevatorTypeBySlug()` → `getCollectionBySlug()` → `listProducts()` → `listCategories()` → `getBannersByPlacement()`.
   - When filtered by `?category=electrical-components`, `getSubcategoriesByParentId()` pulls `Display & Signal Wiring`'s **978 KB base64 PNG** into the HTML RSC stream (**3.26 MB HTML**, **10,660 ms Mobile LCP**). Calling `?category=safety-components` pulls `Door Safety & Sensing Devices`'s **8.37 MB base64 PNG**.
   - `/catalog`, `/catalog/categories/[handle]`, `/catalog/applications/[handle]`, and `/catalog/types/[handle]` execute `301` redirects to `/products?...`, adding a redirect round-trip to inbound links and category/application/type cards.

3. **Product Detail Page (`/products/[handle]`, [page.tsx](file:///d:/web%20development/cedarelevators/src/app/(main)/products/%5Bhandle%5D/page.tsx)):**
   - Calls `getProductByHandle(handle)` **twice** (`generateMetadata` + `ProductPage`) because it is not wrapped in React `cache()`.
   - Calls `await headers()` solely for UA `isMobile` branching, opting every PDP out of static/ISR caching (`private, no-store`).
   - Runs sequential queries: `getProductByHandle` → `listProducts({ category_id, limit: 5 })` → `listProducts({ limit: 4 })` → `getProductReviews()`, plus `listProducts()` invokes `getGlobalShowPrices()` (`store_settings`) on every call!
   - Measured **CLS = 0.1233** on Desktop (`> 0.1` CWV failure) caused by client-mounted layout/pricing/wishlist hydration inside `desktop-pdp-page.tsx` and image/card sections.

4. **Search (`/search` & APIs) & Quotation Request (`/quotes/new`) & Contact (`/contact`):**
   - `/api/store/products` returns **HTTP 500** (`column products.is_featured does not exist` in `src/lib/services/filterService.ts`).
   - `/api/store/search` returns **HTTP 400** (`Clerk: auth() was called without clerkMiddleware()` in `src/lib/actions/store-search.ts`).
   - `/api/search/suggestions?q=ca` takes **402.9 ms** server-side.
   - `/quotes/new` loads **1,141.4 KB** client manifest JS (`319.7 KB` transferred desktop) and forces dynamic `no-store` due to `LayoutWrapper` even when `?from=quote-list` is absent.
   - `/contact` is currently the **only main route hitting static/ISR cache (`HIT`, 10 ms Desktop TTFB, 41.4 KB HTML)**.

---

## 4. Admin Panel Performance Findings

1. **Full-Tree Client Rendering Lock (`"use client"` in [admin/(dashboard)/layout.tsx](file:///d:/web%20development/cedarelevators/src/app/admin/(dashboard)/layout.tsx) & every `page.tsx`):**
   - Every `/admin/*` page component (`dashboard`, `products`, `quotes`, `categories`, `banners`, `customers`, `settings`, etc.) declares `"use client"`, except `products/[id]/page.tsx`.
   - `AdminLayout` blocks rendering behind `<LoadingScreen />` while running `checkAdminSessionAction()` in `useEffect`.
   - `/admin/settings` (`src/app/admin/(dashboard)/settings/page.tsx`) uses a client `useEffect(() => router.replace(...))` instead of a Server Component `redirect()`.

2. **Redundant Auth Lookups & Background Polling Storm:**
   - Navigating to `/admin` triggers parallel/repeated auth + DB checks across 4 components simultaneously:
     - `AdminLayout` → `checkAdminSessionAction()`
     - `AdminTopNavbar` → `getAdminNewQuotesCount()` + `getUnreadNotificationCountAction()` + `getCurrentAdminAction()` (plus re-polling every **20 seconds**, on every `pathname` change, and on `visibilitychange`)
     - `AdminMobileDock` → duplicates `getAdminNewQuotesCount()` every **30 seconds** even on desktop (only hidden via CSS `lg:hidden`)
     - `AdminDashboard` → `getAdminDashboardOverview()` + `getRecentActivity(10)` every **25 seconds** and on `visibilitychange`.

3. **Unbounded Admin Queries & Heavy Admin JS Bundles:**
   - `getAdminDashboardOverview()` ([admin-dashboard.ts](file:///d:/web%20development/cedarelevators/src/lib/actions/admin-dashboard.ts)) executes **13 parallel queries**, including scanning all `quotes` rows and all `products` rows (`476.1 ms` for the products scan alone in JS) rather than SQL aggregation.
   - Every `/admin/(dashboard)/*` route pulls **1,676.9–1,902.4 KB** uncompressed client JS (`34–45` chunks), including `3565-*.js` (**438.7 KB** Recharts + Radix), `2170a4aa-*.js` (**398.9 KB** `xlsx`), and `164f4fb6-*.js` (**321.6 KB** `jsPDF` + `html2canvas`).

---

## 5. Frontend & Rendering Findings

- **Root Bundle Contamination:** `rootMainFiles` totals **382.1 KB** (`4bd1b696` **193.9 KB** + `3794` **184.1 KB** Framer/Motion chunks) loaded on every route.
- **`next.config.ts` Misconfiguration:** `experimental.optimizePackageImports` lists `'framer-motion'` while `package.json` uses `'motion'` (`^12.23.26`), so `motion` exports are not tree-shaken. `recharts` and `@tiptap/*` are also missing from `optimizePackageImports`.
- **Excessive Hydration & Unused Contexts:** Purely presentational homepage sections (`ProductCategoriesSection`, `ShopByElevatorType`, etc.) and dormant `CartProvider` + `FloatingActionCard` hydrate on `/` and every storefront page.
- **Unnecessary Head Script (`src/app/layout.tsx` lines 127–151):** Inline `<script>` enumerates `navigator.serviceWorker.getRegistrations()` and `caches.keys()` on every navigation alongside `@ducanh2912/next-pwa` still wired in `next.config.ts`.
- **Global CSS:** Compiled CSS totals **247.1 KB** (`ded112332713cf2f.css`) + route stylesheets (`39.9–121.0 KB` transferred on `/`).

---

## 6. Database & API Findings

- **Live Query Latencies (from local network to `ap-south-1` Supabase):**
  - `subcategories:select(*)`: **3,814.5 ms** (`9,355,188 bytes` — two base64 thumbnails).
  - `homepage:products(20)+variants+cats`: **689.2 ms** (`20,966 bytes`).
  - `admin:products:all(name,status,created_at,category)`: **476.1 ms** (`78` rows).
  - `collections+products+variants`: **260.9 ms** (`144,633 bytes`, N+1 `Promise.all` loop).
  - `store:listProducts(limit=100)+relations`: **190.4 ms** (`63,200 bytes`).
  - `admin_notifications:unread`: **179.8 ms**.
  - `elevator_types:select(*)`: **184.8 ms** (`7` rows).
  - `categories:select(*)`: **142.1 ms** (`3` rows).
- **Index Coverage (`111` indexes in `public`):** Primary, FK, status, slug, handle, and `products_search_vector_idx` indexes already exist (`products` has `16` indexes, `quotes` has `13` indexes). **Slowness is NOT caused by missing basic indexes**, but by `select('*')`, inline 9.35 MB base64 blobs, N+1 `Promise.all` loops (`collections-display-context.ts`, `products/page.tsx`), and repeated uncached queries (`getGlobalShowPrices`, `listCategories`).

---

## 7. Caching Findings

| Data Tier | Current Behavior | Issue Found | Recommended Rule |
|---|---|---|---|
| **Public Static Catalog** (`categories`, `subcategories`, `applications`, `elevator_types`, `collections`) | `listCategories()` uses `getSupabaseClient()` with no cache; `store_settings` uses `createServerSupabase()` (`cookies()`) | Calling `cookies()` forces dynamic SSR (`private, no-store`); duplicate queries across Layout + Page | Wrap public read-only catalog & public `store_settings` (`show_product_prices`) in `unstable_cache` + `revalidateTag` (`revalidate = 3600`) using cookie-free anon/admin public read (no private columns) |
| **Dynamic Public Queries** (`search`, filtered `/api/store/products`, facets) | `/api/store/products` & `/api/store/filters/facets` emit **no `Cache-Control`**; `/api/store/products` errors (`500`) | Zero CDN/edge caching on public facet & suggestion endpoints | Fix endpoint errors and apply `public, s-maxage=60, stale-while-revalidate=300` on public filter/suggestion GETs |
| **Private Admin & User Quotes** | `quotes` & `admin/*` use `requireAdmin()` + Redis `getCached` (note: Redis `getProducts` caches across filters) | Must never leak across users/roles; `AdminLayout` + navbar re-check auth excessively | Keep `private, no-store` on quotes/customers/admin APIs; lift `requireAdmin` session verification to server layout / `React cache()` per-request deduplication |

---

## 8. Media, Cloudinary & Fonts Findings

- **Raw Cloudinary Delivery on Storefront:**
  - `ShopByApplication`, `ShopByElevatorType`, `ProductCategoriesSection`, and `ProductCard` render raw Cloudinary URLs (`https://res.cloudinary.com/dfjmqeigc/image/upload/v.../cover.jpg`) with `<img>` or `style={{ backgroundImage }}`, bypassing `f_auto,q_auto:good,w_...`.
  - Measured top transferred mobile images on `/`: `manual-door-elevator-cover.jpg` (**354.9 KB**), `testing-cover.jpg` (**298.4 KB**), `door-track-roller-main.jpg` (**291.6 KB**), `erection-cover.jpg` (**266.3 KB**), `service-cover.jpg` (**265.9 KB**).
- **Oversized Static Assets in `public/`:**
  - `public/videos/auth/elevator-machinery-showcase.mp4` (**1.31 MB**)
  - `public/images/auth-pannels/*.png` (**~5.5 MB** across 6 ~1 MB PNGs)
  - `public/images/banners/footer/AMC friendly spars.png` (**948 KB**), `Bulk order discount.png` (**297 KB**), `Industry grade quality.png` (**254 KB**)
  - `public/images/hero/desktop hero.png` (**630 KB**) + redundant `public/image.png`, `public/image copy.png`, `public/images/image.png` (**502 KB** combined).
- **Fonts:** `GeistSans` (`68.3 KB`) loads cleanly from local `geist` package, **but `src/app/layout.tsx` line 124 still includes an unnecessary `<link rel="preconnect" href="https://fonts.googleapis.com" />`**.

---

## 9. Infrastructure & Deployment Findings

- **Supabase Region:** Verified via Management API as **`ap-south-1` (Mumbai)** (`db.hbkdbrxzqaraarivudej.supabase.co`).
- **Vercel Configuration (`vercel.json`):** No `regions` field is pinned in `vercel.json` (so Vercel defaults to **`iad1` / US East** unless configured to `bom1` Mumbai in project settings). Because storefront pages fail ISR (`private, no-store`) and run multi-step sequential DB waterfalls (`6–8` sequential round-trips on `/products`), running functions in `iad1` against `ap-south-1` adds ~180–240 ms per sequential hop (~1–1.5s pure network RTT!).
- **Unused Dependencies (`13` candidates in `package.json`):** `@clerk/nextjs` (legacy runtime throws in `store-search.ts`), `@ducanh2912/next-pwa` (active in `next.config.ts` while inline script unregisters SWs), `@react-pdf/renderer`, `@react-email/components`, `@radix-ui/react-select` vs custom select usage, unused `@tiptap/extension-*`, `pusher`, `pusher-js`, `react-beautiful-dnd`, `tailwindcss-radix`, `lucid`.

---

## 10. Top 10 Prioritized Bottlenecks & Recommended Implementation Order

| Priority | Severity | Issue | Target Files / Table | Expected Gain |
|---:|---|---|---|---|
| **1** | **CRITICAL** | Migrate **9.35 MB inline base64 PNGs** in `subcategories.thumbnail` to Cloudinary URLs & select explicit columns | `subcategories`, `src/lib/actions/subcategories.ts` | `/products?category=*` HTML drops from **3.26 MB → ~150 KB**; Mobile LCP **10.66s → <2.0s** |
| **2** | **CRITICAL** | Fix broken `/api/store/products` (`is_featured` error) & `/api/store/search` (legacy Clerk `auth()`) | `src/lib/services/filterService.ts`, `src/lib/actions/store-search.ts` | Restores HTTP 500/400 store search & filtering endpoints to functional HTTP 200 |
| **3** | **CRITICAL** | Restore **ISR (`revalidate = 3600`)** on `/`, `/products`, `/products/[handle]` by eliminating `cookies()` / `headers()` / `getStoreSettings()` SSR bailouts | `src/modules/layout/components/layout-wrapper/index.tsx`, `src/lib/services/settings.ts`, `src/app/(main)/page.tsx`, `src/app/(main)/products/[handle]/page.tsx` | Cuts public SSR TTFB/render from **525–745 ms → <50 ms CDN HIT** and removes cross-region DB waterfalls |
| **4** | **HIGH** | Apply Cloudinary delivery transforms (`f_auto,q_auto:good,w_400/640`) + `next/image` dimensions to Homepage, Category, Application, Elevator Type, and Product cards | `src/components/home/*`, `src/components/ui/product-card.tsx`, `src/lib/media/image-url.ts` | Cuts `/` & `/products` image weight from **3.17 MB → ~400 KB (~85% savings)** |
| **5** | **HIGH** | Remove dormant `CartProvider` (`@supabase/supabase-js` 174.6 KB) from public `LayoutWrapper`; fix `optimizePackageImports: ['motion']` + dynamically import `recharts`, `xlsx`, `jspdf`, `lottie-react` | `src/modules/layout/components/layout-wrapper/index.tsx`, `next.config.ts`, `src/app/admin/(dashboard)/page.tsx` | Shrinks public initial JS by **200–350 KB+** and admin JS by **400+ KB** |
| **6** | **HIGH** | Fix PDP **CLS = 0.1233** (`/products/[handle]`) & deduplicate `getProductByHandle` + `listProducts` via React `cache()` and `Promise.all` | `src/app/(main)/products/[handle]/page.tsx`, `src/lib/data/products.ts`, `src/modules/products/templates/desktop-pdp-page.tsx` | Brings PDP CLS **≤ 0.05** (`< 0.1` target) and halves PDP DB work |
| **7** | **HIGH** | Paginate `/products` SSR catalog (`limit: 24` instead of `100`) & parallelize `products/page.tsx` metadata/data queries | `src/app/(main)/products/page.tsx` | Reduces `/products` HTML (**607 KB → ~180 KB**) and eliminates 5 mobile long JS tasks (`661 ms`) |
| **8** | **HIGH** | Move `AdminLayout` session check to Server Component; consolidate 20s/25s/30s admin navbar/dock/dashboard polling & replace unbounded JS scans with SQL aggregations | `src/app/admin/(dashboard)/layout.tsx`, `src/components/admin/admin-top-navbar.tsx`, `src/lib/actions/admin-dashboard.ts` | Eliminates blocking client auth skeleton and cuts initial admin DB load by **~70%** |
| **9** | **MEDIUM** | Convert multi-MB `public/images/auth-pannels/*.png` & footer PNGs to WebP/AVIF; remove head SW-unregister `<script>` + unused `fonts.googleapis.com` preconnect | `public/images/*`, `src/app/layout.tsx`, `next.config.ts` | Reduces static asset footprint by **~70%** and cleans critical `<head>` |
| **10** | **LOW** | Remove unused packages (`@clerk/nextjs`, `pusher`, `react-beautiful-dnd`, `lucid`, etc.) & convert `/admin/settings` to server `redirect()` | `package.json`, `src/app/admin/(dashboard)/settings/page.tsx` | Cleaner build output & zero client redirect spinner on `/admin/settings` |

---

## 11. Expected Measurable Improvements (Post-Task 2 Estimates)

- **`/products?category=*` Mobile LCP:** **10,660 ms → ~1,200–1,800 ms** (`~85%` faster) after removing base64 DB blobs & enabling Cloudinary transforms + ISR.
- **`/` Homepage Mobile Transfer:** **3.91 MB → ~0.7–0.9 MB** (`~78%` smaller) via `f_auto,q_auto:good,w_400/640` Cloudinary images and removing dormant `CartProvider`.
- **`/` & `/products` Warm TTFB on Vercel Edge:** **~500–750 ms dynamic SSR → ~20–50 ms Edge ISR HIT**.
- **`/products/[handle]` Desktop CLS:** **0.1233 → ≤ 0.02**.
- **Admin Dashboard JS Payload:** **~1.7–1.9 MB → ~0.9–1.1 MB** via dynamic `recharts`/`xlsx`/`jsPDF` splitting.

---

## 12. Task 2 Implementation Plan (Proposed Phased Execution)

1. **Task 2A — Database & API Integrity Hotfixes:** Upload/migrate the two `subcategories` base64 thumbnails to Cloudinary, remove `products.is_featured` from `FilterService`, remove legacy Clerk `auth()` from `store-search.ts`, and eliminate `getGlobalShowPrices()` per-call DB overhead.
2. **Task 2B — Public Storefront ISR, Caching & Media Optimization:** Make `LayoutWrapper` cookie-free for public routes (removing dormant `CartProvider`), wrap `listCategories`/`store_settings` with `unstable_cache`, enforce `f_auto,q_auto:good,w_...` Cloudinary transforms across homepage & catalog cards, paginate `/products` (`limit: 24`), deduplicate PDP queries (`cache()`), and fix `/products/[handle]` CLS.
3. **Task 2C — Bundle Splitting & Admin Performance:** Fix `optimizePackageImports` (`motion`, `recharts`), lazy-load `recharts`/`xlsx`/`jspdf`/`lottie-react`, move `AdminLayout` auth verification to SSR/server boundary, replace admin polling storms with React Query deduplication, move dashboard metrics to SQL/RPC aggregation, and optimize static `public/` assets.

---

## Supporting CSV Deliverables
- [performance-route-baseline.csv](file:///d:/web%20development/cedarelevators/docs/performance-audit/performance-route-baseline.csv)
- [performance-api-baseline.csv](file:///d:/web%20development/cedarelevators/docs/performance-audit/performance-api-baseline.csv)
- [performance-database-findings.csv](file:///d:/web%20development/cedarelevators/docs/performance-audit/performance-database-findings.csv)
- [performance-bundle-analysis.csv](file:///d:/web%20development/cedarelevators/docs/performance-audit/performance-bundle-analysis.csv)
- [performance-priority-plan.csv](file:///d:/web%20development/cedarelevators/docs/performance-audit/performance-priority-plan.csv)
