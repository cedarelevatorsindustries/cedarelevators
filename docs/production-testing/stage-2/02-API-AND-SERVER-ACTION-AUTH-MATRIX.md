# 02 — Admin API & Privileged Server Action Authorization Matrix

All routes and actions below enforce server-side authentication and granular RBAC via `requirePermission()` (`src/lib/auth/rbac-server.ts`) or `requireAdmin()` + `resolveAdminAccess()` BEFORE any privileged database query or mutation.

---

## 1. Remediated Admin API Routes Matrix

| Route | Method | Required Permission | Unauth (`anon`) | Missing Perm | Authorized | Cache-Control | Status |
|---|---|---|---|---|---|---|---|
| `/api/admin/products/import/execute` | `POST` | `products.create` | `401` | `403` | Allowed | `private, no-store` | `LOCALLY VERIFIED` |
| `/api/admin/products/import/preview` | `POST` | `products.create` | `401` | `403` | Allowed | `private, no-store` | `LOCALLY VERIFIED` |
| `/api/admin/products/import/template` | `GET` | `products.view` | `401` | `403` | Allowed | `private, no-store` | `LOCALLY VERIFIED` |
| `/api/admin/filter-attributes` | `GET` | `products.view` | `401` | `403` | Allowed | `private, no-store` | `LOCALLY VERIFIED` |
| `/api/admin/filter-attributes` | `POST` | `products.edit` | `401` | `403` | Allowed | `private, no-store` | `LOCALLY VERIFIED` |
| `/api/admin/filter-attributes/[id]` | `PUT` | `products.edit` | `401` | `403` | Allowed | `private, no-store` | `LOCALLY VERIFIED` |
| `/api/admin/filter-attributes/[id]` | `DELETE` | `products.delete` | `401` | `403` | Allowed | `private, no-store` | `LOCALLY VERIFIED` |
| `/api/admin/reports/generate` | `POST` | `dashboard.analytics` | `401` | `403` | Allowed | `private, no-store` | `LOCALLY VERIFIED` |
| `/api/admin/analytics/sales` | `GET` | `dashboard.analytics` | `401` | `403` | Allowed | `private, no-store` | `LOCALLY VERIFIED` |
| `/api/admin/analytics/products` | `GET` | `dashboard.analytics` | `401` | `403` | Allowed | `private, no-store` | `LOCALLY VERIFIED` |
| `/api/admin/analytics/customers` | `GET` | `dashboard.analytics` | `401` | `403` | Allowed | `private, no-store` | `LOCALLY VERIFIED` |
| `/api/admin/templates/[type]` | `GET` | `products.view` | `401` | `403` | Allowed | `private, no-store` | `LOCALLY VERIFIED` |
| `/api/admin/update-collections-location` | `GET` | *(Retired — 0 callers)* | `410` | `410` | `410` | `private, no-store` | `LOCALLY VERIFIED` |
| `/api/admin/business-verifications/[id]` | `GET` | `customers.view` | `401` | `403` | Allowed | `private, no-store` | `LOCALLY VERIFIED` |
| `/api/admin/business-verifications/[id]` | `PATCH` | `quotes.review` | `401` | `403` | Allowed | `private, no-store` | `LOCALLY VERIFIED` |
| `/api/admin/elevator-types/[id]` | `GET` | `products.view` | `401` | `403` | Allowed | `private, no-store` | `LOCALLY VERIFIED` |
| `/api/admin/elevator-types/[id]` | `PATCH` | `catalogue.elevator_types` | `401` | `403` | Allowed | `private, no-store` | `LOCALLY VERIFIED` |
| `/api/admin/elevator-types/[id]` | `DELETE` | `catalogue.elevator_types` | `401` | `403` | Allowed | `private, no-store` | `LOCALLY VERIFIED` |
| `/api/admin/elevator-types/[id]/products` | `GET` | `products.view` | `401` | `403` | Allowed | `private, no-store` | `LOCALLY VERIFIED` |
| `/api/admin/export/products` | `GET` | `products.view` | `401` | `403` | Allowed | `private, no-store` | `LOCALLY VERIFIED` |
| `/api/admin/import/products` | `POST` | `products.create` | `401` | `403` | Allowed | `private, no-store` | `LOCALLY VERIFIED` |
| `/api/admin/inventory/low-stock` | `GET` | `products.view` | `401` | `403` | Allowed | `private, no-store` | `LOCALLY VERIFIED` |
| `/api/admin/inventory/stats` | `GET` | `products.view` | `401` | `403` | Allowed | `private, no-store` | `LOCALLY VERIFIED` |
| `/api/admin/orders` | `GET` | `dashboard.analytics` | `401` | `403` | Allowed | `private, no-store` | `LOCALLY VERIFIED` |
| `/api/admin/orders/stats` | `GET` | `dashboard.analytics` | `401` | `403` | Allowed | `private, no-store` | `LOCALLY VERIFIED` |
| `/api/cron/quotes/expiry` | `GET` | `Bearer $CRON_SECRET` | `401` | `401` | `200` | `private, no-store` | `LOCALLY VERIFIED` |

---

## 2. Remediated Privileged Server Actions Matrix

| Module | Protected Functions | Required Permission | Public Read Functions Preserved | Status |
|---|---|---|---|---|
| `src/lib/actions/banner-slides.ts` | `createBannerSlide`, `updateBannerSlide`, `deleteBannerSlide`, `reorderBannerSlides`, `uploadSlideImage` | `cms.homepage` | `getBannerSlides` | `LOCALLY VERIFIED` |
| `src/lib/actions/applications.ts` | `createApplication`, `updateApplication`, `deleteApplication`, `uploadApplicationImage` | `catalogue.applications` | `getApplications`, `getApplicationById`, `getApplicationStats` (silent `createAdminClient()` fallback removed) | `LOCALLY VERIFIED` |
| `src/lib/actions/collections.ts` | `createCollection`, `updateCollection`, `deleteCollection`, `toggleCollectionStatus`, `addProductsToCollection`, `removeProductFromCollection`, `reorderCollectionProducts`, `uploadCollectionImage` | `catalogue.collections` | `getCollections`, `getCollectionById`, `getCollectionBySlug`, `getCollectionStats` (silent `createAdminClient()` fallback removed) | `LOCALLY VERIFIED` |
| `src/lib/actions/elevator-types.ts` | `createElevatorType`, `updateElevatorType`, `deleteElevatorType`, `uploadElevatorTypeImage` | `catalogue.elevator_types` | `getElevatorTypes`, `getElevatorTypeById`, `getElevatorTypeBySlug`, `getElevatorTypeStats`, `getProductsForElevatorType` | `LOCALLY VERIFIED` |
| `src/lib/actions/subcategories.ts` | `createSubcategory`, `updateSubcategory`, `deleteSubcategory` | `catalogue.categories` | `getAllSubcategories` (moved off `createAdminClient()`), `getSubcategoriesByParentId`, `getSubcategoryById` | `LOCALLY VERIFIED` |
| `src/lib/actions/policies-cms.ts` | `upsertPolicyAction`, `updatePolicyStatusAction` | `cms.policies` | `getPoliciesAction`, `getPolicyByTypeAction` | `LOCALLY VERIFIED` |
| `src/lib/actions/warranty-cms.ts` | `updateWarrantyHeroAction`, `updateWarrantyPeriodAction`, `createWarrantyCoverageAction`, `updateWarrantyCoverageAction`, `deleteWarrantyCoverageAction`, `bulkSaveWarrantyCoverageAction`, `updateWarrantyClaimStepAction`, `bulkSaveWarrantyClaimStepsAction` | `cms.about_why_choose` | `getWarrantyDataAction`, `getApplicationsForWarrantyAction`, `getCategoriesForWarrantyAction`, `getSubcategoriesForWarrantyAction` | `LOCALLY VERIFIED` |
| `src/lib/actions/why-choose-cms.ts` | `updateHeroAction`, `createItemAction`, `updateItemAction`, `deleteItemAction`, `reorderItemsAction`, `updateStatAction`, `updateCTAAction` | `cms.about_why_choose` | `getWhyChooseDataAction`, `getWhyChoosePublicDataAction` | `LOCALLY VERIFIED` |
| `src/lib/actions/admin-cms.ts` | `getAllCMSPages`, `getCMSPageById`, `createCMSPage`, `updateCMSPage`, `deleteCMSPage`, `publishCMSPage`, `unpublishCMSPage`, `duplicateCMSPage` | `cms.website` | *(Admin CMS workspace only)* | `LOCALLY VERIFIED` |
| `src/lib/actions/sku-generator.ts` | `generateSKU`, `generateVariantSKU`, `generateSKUForProductId`, `generateSKUs`, `checkSKUExists` | `products.create` OR `products.edit` | `isValidSKU` (pure regex/format check) | `LOCALLY VERIFIED` |
