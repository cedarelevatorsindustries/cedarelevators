# Stage 4B — Manual Acceptance Checklist (Pre-Production Sign-Off)

Execute on the deployed **Vercel Preview** (`https://cedarelevators-c13xmgcqz-muthu-lingams-projects.vercel.app`, signed into Vercel SSO) using Staging data only. Do **not** sign off until each applicable check is physically verified.

---

## 1. Admin Auth, MFA & RBAC (`Manual verification required`)
- [ ] Sign in to `/admin` with password -> receive Resend 6-digit Email OTP in inbox (confirm SPF/DKIM/DMARC, not Spam) -> verify Step 2 -> verify optional TOTP MFA enrollment in Settings -> Security.
- [ ] Create custom role (`dashboard.view`, `quotes.view` only), invite employee, complete `/admin/invite/[token]`, verify restricted routes/actions return `403`.
- [ ] Confirm Last Super Admin protection and self-modification protection work.

## 2. Quotation Lifecycle, PDF & Email (`Manual verification required`)
- [ ] Submit guest quotation with GSTIN and with Visiting Card JPG/PNG upload -> verify `/quotes/success` Lottie confirmation & Resend confirmation email layout (Gmail/Outlook/Apple Mail).
- [ ] Price 15+ items with discounts & 18% GST in `/admin/quotes/[id]` -> issue quotation -> inspect generated **Quotation PDF** (logo, `₹` alignment, GST totals, page breaks, bank details).
- [ ] Open `/quotes/view/[token]` in incognito -> verify PDF download and `/quotes/track` OTP login.

## 3. Invoice, Payments & Stock Fulfilment (`Manual verification required`)
- [ ] Generate `CED-INV-YYMMDD-XXXX` invoice -> inspect **Invoice PDF**.
- [ ] Record partial payment (`partially_paid`) and final payment (`paid`) -> verify exact balance calculation.
- [ ] Test Stock Check Preview with 1 insufficient-stock variant -> verify fulfilment is blocked with 0 partial deduction -> restock -> complete deal -> verify atomic stock deduction and audit log entry.

## 4. Products, Variants, SKU, Cloudinary & Banners (`Manual verification required`)
- [ ] Create product & multi-variant options -> verify `JC-XXX` & `JC-XXX-XX` SKU generation and copy icon on Storefront & Admin.
- [ ] Upload product image to `cedar-staging/` -> delete image in Admin -> confirm removed from both UI thumbnail and Cloudinary Media Library.
- [ ] Verify Homepage Hero Banner (single + carousel + CTA Type A/B + default fallback) and Shop by Elevator Type banner on Desktop, Tablet, and Mobile.

## 5. Physical Mobile Devices & PWA (`Manual verification required`)
- [ ] Verify on physical **Android Chrome** and **iOS Safari**: mobile dock, touch targets, camera visiting-card upload, PWA install prompt, and `/~offline` airplane-mode fallback.
