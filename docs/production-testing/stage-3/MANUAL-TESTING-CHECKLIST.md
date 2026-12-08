# 07 — Manual Testing & Pre-Launch UAT Checklist (Stage 3 -> Stage 4)

The following items cannot be fully automated without weakening security controls (e.g. bypassing 3-layer Email OTP) or require human visual/device inspection on the deployed **Vercel Preview (Staging)** URL before Production go-live.

---

## 1. Admin 3-Layer Authentication & RBAC (`MANUAL VERIFICATION REQUIRED`)
- [ ] Sign in to Staging Admin (`/admin`) with Password -> verify Resend 6-digit Email OTP arrives in inbox (not Spam) -> complete Step 2 -> verify optional TOTP MFA enrollment in Settings -> Security.
- [ ] Create custom role `"Quote Viewer"` (`dashboard.view`, `quotes.view` only), invite a test user, complete `/admin/invite/[token]` onboarding, and verify restricted buttons/routes return `403` / hidden.
- [ ] Verify Last Super Admin protection and self-modification protection in `/admin/settings/users`.
- [ ] Verify logout clears session cookies and prevents back-button access to `/admin`.

## 2. End-to-End Quotation, PDF & Email Rendering (`MANUAL VERIFICATION REQUIRED`)
- [ ] Submit a guest quotation on Staging Preview with both **GSTIN** and **Visiting Card JPG/PNG upload** -> verify Lottie `/quotes/success` screen and confirmation email rendering in Gmail / Outlook / Apple Mail.
- [ ] Open the quotation in Admin (`/admin/quotes/[id]`), price 15+ line items with discounts & 18% GST, issue quotation -> open generated **Quotation PDF** and verify logo, `₹` alignment, GST table, page breaks, and bank details.
- [ ] Open customer `/quotes/view/[token]` link in incognito browser -> verify PDF download and `/quotes/track` OTP login flow.

## 3. Invoice, Payments & Atomic Stock Fulfilment (`MANUAL VERIFICATION REQUIRED`)
- [ ] Generate invoice (`CED-INV-YYMMDD-XXXX`) from issued quote -> visually inspect **Invoice PDF**.
- [ ] Record partial payment -> verify `partially_paid` balance -> record final payment -> verify `paid`.
- [ ] Test **Stock Check Preview** with 1 insufficient-stock variant -> confirm fulfilment is blocked with 0 partial deduction -> restock variant -> complete deal -> verify atomic stock deduction and audit log entry.

## 4. Product, SKU, Banner & Cloudinary Dual-Delete (`MANUAL VERIFICATION REQUIRED`)
- [ ] Create product in Admin -> verify auto-assigned `JC-XXX` SKU and variant SKU derivation -> verify copyable SKU icon on Storefront PLP/PDP and Admin list/detail.
- [ ] Upload product image to `cedar-staging/` -> delete image in Admin -> verify removal from both UI thumbnail AND Cloudinary Media Library.
- [ ] Test Homepage Hero Banner (single image + multi-slide carousel + CTA Type A/B + default fallback) and Shop by Elevator Type banner on Desktop, Tablet, and Mobile.

## 5. Real Mobile Device, PWA & Production Cutover (`MANUAL VERIFICATION REQUIRED`)
- [ ] Test on physical iOS Safari & Android Chrome: mobile dock, touch targets, camera photo upload of visiting card on `/quotes/new`, PWA installability, and `/~offline` airplane-mode fallback.
- [ ] **Production Cutover Order:** (1) Set `GUEST_QUOTE_SECRET` (32+ chars) in Vercel Production -> (2) Apply `2026120901`, `2026120902`, `2026120903` to Production -> (3) Deploy -> (4) Verify `cedarelevators.in/admin` redirects `308` -> `admin.cedarelevators.in` and unauthenticated `/api/admin/*` returns `401`.
