# Stage 4C — Updated Manual UAT Status

**Checklist Source:** `docs/production-testing/stage-4/MANUAL-ACCEPTANCE-CHECKLIST.md`  
**Policy:** No human UAT item is marked `PASS` without actual human execution evidence. Automated Preview coverage is noted only where applicable; physical-device, inbox, and admin interactive items remain `NOT TESTED` until executed by the project owner.

---

## 1. Admin Auth, MFA & RBAC

| Item | Status | Notes |
|---|---|---|
| Admin password -> Resend 6-digit Email OTP inbox delivery (SPF/DKIM/DMARC, non-Spam) -> Step 2 -> optional TOTP MFA | **NOT TESTED** | Requires human inbox & authenticator verification. (Unauthenticated `/admin` gate verified `PASS` in E2E-03.) |
| Custom role (`dashboard.view`, `quotes.view` only), employee invite, `/admin/invite/[token]`, `403` enforcement | **NOT TESTED** | Requires human/interactive admin session on Preview; server-side `401`/`403` contracts verified in Vitest. |
| Last Super Admin & self-modification protection | **NOT TESTED** | Requires human Super Admin session on Preview. |

## 2. Quotation Lifecycle, PDF & Email

| Item | Status | Notes |
|---|---|---|
| Guest quotation form with GSTIN + Visiting Card JPG/PNG -> `/quotes/success` Lottie + Resend email layout (Gmail/Outlook/Apple Mail) | **NOT TESTED** | API submission, idempotency, and visiting card upload verified `PASS` in E2E-02; visual Lottie & email client rendering require human review. |
| Price 15+ items with discounts & 18% GST -> issue quotation -> inspect Quotation PDF (logo, `₹`, GST, page breaks, bank details) | **NOT TESTED** | Requires human admin pricing & visual PDF inspection. |
| `/quotes/view/[token]` incognito PDF download & `/quotes/track` OTP login | **NOT TESTED** | Invalid token rejection verified `PASS` in E2E-02; valid OTP inbox flow requires human check. |

## 3. Invoice, Payments & Stock Fulfilment

| Item | Status | Notes |
|---|---|---|
| Generate `CED-INV-YYMMDD-XXXX` invoice -> inspect Invoice PDF | **NOT TESTED** | Requires human admin session & PDF inspection. |
| Record partial (`partially_paid`) and final (`paid`) payments -> verify exact balance | **NOT TESTED** | RPC atomicity verified in Staging DB tests; UI workflow requires human UAT. |
| Stock Check Preview insufficient-stock block -> restock -> complete deal -> atomic stock deduction & audit log | **NOT TESTED** | Requires human admin UAT. |

## 4. Products, Variants, SKU, Cloudinary & Banners

| Item | Status | Notes |
|---|---|---|
| Create product & multi-variant options -> `JC-XXX` & `JC-XXX-XX` SKU + copy icon on Storefront & Admin | **NOT TESTED** | Requires human admin & storefront visual check. |
| Upload product image to `cedar-staging/` -> delete in Admin -> confirm removed from UI & Cloudinary | **NOT TESTED** | Requires human admin & Cloudinary Media Library check. |
| Homepage Hero Banner (single + carousel + CTA Type A/B + fallback) & Shop by Elevator Type on Desktop, Tablet, Mobile | **NOT TESTED** | Responsive rendering & `0` axe violations verified in E2E-01/E2E-04; banner/CTA visual check requires human review. |

## 5. Physical Mobile Devices & PWA

| Item | Status | Notes |
|---|---|---|
| Physical **Android Chrome** and **iOS Safari**: mobile dock, touch targets, camera visiting-card upload, PWA install prompt, `/~offline` | **NOT TESTED** | Requires physical Android and iOS devices operated by the project owner. |
