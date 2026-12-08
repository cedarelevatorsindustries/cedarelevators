# 04 — Critical Business Workflow Test Plan

This document defines end-to-end test specifications for Cedar Elevators' **6 revenue- and operations-critical business workflows**. Each workflow includes preconditions, step-by-step execution, assertions (UI, API, DB, Email/Storage), edge cases, and negative tests. All automated execution MUST target an isolated **Staging** environment (never Production).

---

## Workflow 1: Guest Customer Quotation Submission

**Business Goal:** An unauthenticated B2B visitor discovers products, builds a Quote List, completes business verification (GSTIN or visiting card/document), and submits a quotation request atomically.

### Preconditions
- Staging DB seeded with active products (`JC-001`–`JC-005`), at least one multi-variant product (`JC-003-01`, `JC-003-02`), and valid `store_settings`.
- `quote-documents` Storage bucket MIME policy fixed to allow `application/pdf`, `image/jpeg`, `image/png`, `image/webp`.

### Happy Path Test Cases
| Step | Action | Expected Result & Verification |
|---|---|---|
| 1.1 | Browse `/products`, search `jc 001` (lowercase + space), open PDP `/products/[handle]` | Search normalizes and returns `JC-001`; copy SKU button copies exact code. |
| 1.2 | Select variant, click **Add to Quote List**, add a second product, navigate to `/quotes/new` | Quote List displays both items with accurate quantities/SKUs; draft persists across page reload (`sessionStorage`). |
| 1.3 | Fill contact details (Name, Email, Phone, Company, City) and select **Business Verification -> GSTIN** (valid 15-char Indian GSTIN) | Client + server regex validates GSTIN; form enables submission. |
| 1.4 | Variant B: Select **Business Verification -> Upload Visiting Card / Document** and upload a `.jpg` / `.png` / `.webp` and `.pdf` (< 10 MB) | `POST /api/media/quote-attachment` returns `200`, sets `HttpOnly` signed `cedar_pending_quote_upload` cookie, stores file in private `quote-documents` bucket. |
| 1.5 | Submit quotation (`POST /api/quotes`) | HTTP `201`; redirects to `/quotes/success` showing Lottie confirmation & generated `quoteNumber` (`CED-QT-...`). |
| 1.6 | Verify DB & Side Effects | `quotes` row created via `create_quote_atomic`; `quote_items` match basket; `customers` row created/linked via `resolve_or_create_customer`; `admin_notifications` row inserted; confirmation email dispatched to customer & admin (verified in staging inbox/mock). |

### Edge & Negative Cases
- **Duplicate submission (idempotency):** Re-submitting with identical `idempotencyKey` returns HTTP `200` with `duplicate: true` and does **not** create a second `quotes` row.
- **Invalid GSTIN / missing verification:** Rejected with HTTP `400` and clear field error.
- **Oversized file (> 10 MB) or disallowed MIME (`.exe`, `.svg`, `.html`):** Rejected with HTTP `400`.
- **Honeypot filled (`hp_website`):** Returns synthetic `200` (`CED-QT-GS-RECEIVED`) without inserting into DB or sending email.
- **Rate limit burst (> 10/10min per IP or > 8/10min per email):** Returns HTTP `429` with `Retry-After` header.
- **Pending upload deletion (`DELETE /api/media/quote-attachment`):** Succeeds for own session path; returns `403` for another session's path.

---

## Workflow 2: Admin Quotation Processing, PDF Issuance & Customer Access

**Business Goal:** An authorized admin reviews an incoming quotation, configures line-item pricing/discounts/GST, issues an official quotation PDF + email, and the customer views/downloads it securely.

### Preconditions
- Admin user logged in with `quotes.view`, `quotes.review`, `quotes.price`, `quotes.status`, `quotes.issue`.
- Submitted quotation from Workflow 1 in `submitted` / `pending` state.

### Happy Path Test Cases
| Step | Action | Expected Result & Verification |
|---|---|---|
| 2.1 | Open `/admin/quotes`, filter/search by quote number or customer email, open `/admin/quotes/[id]` | All requested items, SKUs, customer details, and private visiting card attachment (downloaded via signed/proxy URL) render accurately. |
| 2.2 | Enter unit prices, per-line discounts, and GST toggle/rate; save draft | Integer paise calculations (`calculateQuoteTotals`) produce exact subtotal, discount, taxable amount, GST, and grand total with zero floating-point drift. |
| 2.3 | Click **Issue & Send Quotation** | Status transitions to `quoted`; `quote_revisions` snapshot saved; PDF generated via `quote-pdf.ts` (`jsPDF`) and uploaded to private storage; bearer token hash saved (`access_token_hash` + 90-day expiry); email sent with `/quotes/view/[token]` link; `quote_audit_log` entry recorded. |
| 2.4 | Customer opens `/quotes/view/[token]` (unauthenticated) | Displays issued quotation details, pricing breakdown, company GST/bank details, and **Download PDF** button. |
| 2.5 | Customer calls `/api/quotes/view/[token]/pdf` | Streams valid PDF (`application/pdf`, non-empty bytes) matching issued totals. |
| 2.6 | Customer visits `/quotes/track`, enters email, receives 6-digit OTP, verifies at `/quotes/track/verify` | Sets `HttpOnly` `cedar_guest_quote_session` cookie (24h); `/quotes/track/history` lists all quotes for that email and allows PDF download. |

### Edge & Negative Cases
- **Invalid / expired / revoked token on `/quotes/view/[token]` and PDF route:** Returns `404`/`401` error view; never leaks quote data.
- **OTP brute force (> 5 wrong attempts):** Invalidates OTP and locks verification until new OTP requested.
- **Unauthorized role (admin without `quotes.issue`):** Issuing action returns `403 Forbidden`; status remains unchanged.
- **Unpriced line items (0 or negative price / negative quantity):** Blocked before issuance with validation error.

---

## Workflow 3: Customer Auto-Identification & History (CLP & CDP)

**Business Goal:** Submitting quotations automatically builds and deduplicates the Customer Directory without manual CRM entry, accurately tracking issued quotation value.

### Preconditions
- Admin user with `customers.view` permission.
- Same customer email submits 2 quotations (different casing/whitespace, e.g., `Buyer@Acme.com` and ` buyer@acme.com `); Quote 1 is issued (`₹50,000`), Quote 2 remains unissued/pending (`₹25,000` draft).

### Happy Path Test Cases
| Step | Action | Expected Result & Verification |
|---|---|---|
| 3.1 | Verify `customers` table after 2 submissions | Exactly **1** `customers` row exists (normalized lowercase email unique constraint); both quotes linked via `customer_id`. |
| 3.2 | Open `/admin/customers` (CLP) | Customer appears once with `quote_count = 2` and **Total Quoted Value = ₹50,000** (issued quotes ONLY — draft ₹25,000 excluded). |
| 3.3 | Search by customer name, company, email, and phone | Returns exact matching customer row. |
| 3.4 | Open `/admin/customers/[id]` (CDP) | Shows customer profile, summary metrics, and complete chronological quotation history with clickable links to `/admin/quotes/[id]`. |
| 3.5 | Verify strict scope boundaries | No Add Customer, Edit Customer, Delete Customer, or CRM notes/pipeline UI exists on CLP or CDP. |

### Edge & Negative Cases
- **Admin without `customers.view`:** Visiting `/admin/customers` or invoking customer server actions returns `403` / redirects cleanly.
- **Empty database state (0 quotes, 0 customers):** CLP renders clean empty state (no crash, no `PGRST205` error).

---

## Workflow 4: Invoice Generation & Payment Recording

**Business Goal:** From a finalized (`quoted`) quotation, an admin generates an immutable invoice (`CED-INV-YYMMDD-XXXX`), downloads/emails the invoice PDF, and records partial and final payments accurately.

### Preconditions
- Quotation in `quoted` status with Grand Total = `₹1,18,000` (including GST).
- `store_settings` has company legal name, address, GSTIN, and bank details.

### Happy Path Test Cases
| Step | Action | Expected Result & Verification |
|---|---|---|
| 4.1 | Open Invoice Preview on `/admin/quotes/[id]` | Preview totals match quotation totals; flags any missing company fields if unset. |
| 4.2 | Generate Invoice | `increment_invoice_counter` RPC creates sequential `CED-INV-YYMMDD-0001`; inserts `quote_invoices` + `quote_invoice_items`; generates PDF via `quote-invoice-pdf.ts` and uploads to private storage; `GET /api/admin/quotes/[id]/invoice/pdf` streams valid PDF. |
| 4.3 | Record Partial Payment (`₹50,000`, NEFT/UPI, reference ID, idempotency key) | `record_quote_invoice_payment` RPC inserts `quote_invoice_payments` row; `amount_paid = 50000`, `balance_due = 68000`, `payment_status = 'partially_paid'`. |
| 4.4 | Re-submit identical payment with same `idempotency_key` | Idempotently ignored / returns existing payment without double-counting. |
| 4.5 | Record Final Payment (`₹68,000`) | `amount_paid = 118000`, `balance_due = 0`, `payment_status = 'paid'`. |

### Edge & Negative Cases
- **Generate invoice for unissued quote (`submitted`/`draft`):** Blocked with error (`Quotation must be finalized (Quoted) before generating an invoice`).
- **Overpayment (amount > balance_due) or zero/negative payment:** Rejected by RPC & server action validation.
- **Concurrent invoice generation:** `increment_invoice_counter` guarantees unique sequential numbers with zero collisions.

---

## Workflow 5: Deal Fulfilment & Atomic Stock Deduction

**Business Goal:** Completing a paid/invoiced deal previews live stock availability, blocks fulfilment if any variant has insufficient stock, and atomically deducts inventory when stock is sufficient.

### Preconditions
- Issued invoice for Product A Variant 1 (qty `5`, current stock `10`) and Product B Variant 1 (qty `3`, current stock `2`).

### Happy Path & Negative Test Cases
| Step | Action | Expected Result & Verification |
|---|---|---|
| 5.1 | Open **Stock Check Preview** on invoice | UI highlights Product A (`10 available >= 5 needed` — OK) and Product B (`2 available < 3 needed` — INSUFFICIENT). |
| 5.2 | Attempt **Complete Deal** while Product B is short | `complete_quote_invoice_deal` RPC aborts atomically; returns insufficient stock error; Product A stock remains `10` (zero partial deduction!). |
| 5.3 | Admin adjusts Product B stock to `5` via Inventory Management | `inventory_items` & `product_variants` sync to `5`; `inventory_adjustments` log created. |
| 5.4 | Click **Complete Deal** again | RPC succeeds atomically: Product A stock -> `5`, Product B stock -> `2`; `inventory_adjustments` records fulfilment deductions; invoice & quote status transition to completed/fulfilled; `quote_audit_log` recorded. |
| 5.5 | Attempt **Complete Deal** a second time (double-click / replay) | Rejected idempotently; stock is **not** deducted twice. |

---

## Workflow 6: Team Invitations, Custom Roles & Permission Enforcement

**Business Goal:** Super Admin creates a custom role with restricted permissions, invites an employee via email token, the employee onboards, and restricted actions are enforced server-side.

### Preconditions
- Logged-in `super_admin` on `/admin/settings/users`.

### Happy Path Test Cases
| Step | Action | Expected Result & Verification |
|---|---|---|
| 6.1 | Create Custom Role `"Quote Viewer"` with ONLY `dashboard.view` and `quotes.view` | Saved in `admin_roles` & `admin_role_permissions`; system-protected permissions cannot be altered by non-super-admins. |
| 6.2 | Invite new employee email with `"Quote Viewer"` role | `admin_invites` row created with hashed token & expiry; email sent (`emailSent: true` verified). |
| 6.3 | Employee opens `/admin/invite/[token]`, sets password, completes onboarding | Invite `used_at` claimed atomically; Supabase Auth user + `admin_profiles` + `admin_profile_roles` created; re-using the same invite link fails (`410`/`400`). |
| 6.4 | Employee logs in via 3-layer auth (Password + Email OTP) | Lands on `/admin`; can view Dashboard & Quotations list. |
| 6.5 | Employee attempts restricted actions (issue quote, delete product, access `/admin/customers`, modify Team & Access, call admin mutation server actions directly) | All restricted UI controls hidden AND all server actions / API routes reject with `403 Forbidden`. |

### Edge & Negative Cases
- **Inviting as `super_admin`:** Explicitly blocked by invitation validation.
- **Last Super Admin protection:** Super Admin cannot demote, deactivate, or delete themselves when they are the sole active `super_admin`.
- **Self-modification protection:** Admin cannot escalate their own role or disable their own account.
- **Revoked / expired invite token:** Rejected cleanly on `/admin/invite/[token]`.
