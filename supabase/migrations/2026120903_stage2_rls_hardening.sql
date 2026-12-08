-- =============================================================================
-- Migration: Stage 2 Supabase RLS Hardening (ISS-005 / ISS-006 / SEC-04)
-- Additive & Reversible — Apply to STAGING first, then Production via operator
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Public Catalogue Tables (categories, subcategories, product_applications)
--    - Storefront requires public read-only SELECT.
--    - Writes restricted exclusively to service_role (and active admins via is_admin()).
-- -----------------------------------------------------------------------------

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subcategories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_applications ENABLE ROW LEVEL SECURITY;

-- Public read-only SELECT policies for storefront catalogue
DROP POLICY IF EXISTS "Public read access for categories" ON public.categories;
CREATE POLICY "Public read access for categories"
  ON public.categories
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public read access for subcategories" ON public.subcategories;
CREATE POLICY "Public read access for subcategories"
  ON public.subcategories
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public read access for product_applications" ON public.product_applications;
CREATE POLICY "Public read access for product_applications"
  ON public.product_applications
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Explicit service_role full-access policies for admin server actions
DROP POLICY IF EXISTS "Service role manage categories" ON public.categories;
CREATE POLICY "Service role manage categories"
  ON public.categories
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role manage subcategories" ON public.subcategories;
CREATE POLICY "Service role manage subcategories"
  ON public.subcategories
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role manage product_applications" ON public.product_applications;
CREATE POLICY "Service role manage product_applications"
  ON public.product_applications
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- -----------------------------------------------------------------------------
-- 2. Sensitive Internal Counter Table: reference_configs
--    - Holds SKU, QT, CUS, ENQ sequential counters & prefixes.
--    - MUST NOT be readable or writable by anon or authenticated users.
--    - RLS enabled with NO anon/authenticated policies (service_role + SECURITY DEFINER RPCs only).
-- -----------------------------------------------------------------------------

ALTER TABLE public.reference_configs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.reference_configs FROM anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. Intentionally Service-Role-Only Tables (ISS-006 Documentation & Defense-in-Depth)
--    The following tables ALREADY have RLS enabled with 0 anon/authenticated policies,
--    which is INTENTIONAL: all reads/writes occur exclusively via authorized server-side
--    Next.js Server Actions / API routes using service_role or SECURITY DEFINER RPCs:
--      - public.quote_invoices
--      - public.quote_invoice_items
--      - public.quote_invoice_payments
--      - public.invoice_counters
--      - public.admin_users
--    Explicitly ensure RLS remains enabled and revoke direct anon access.
-- -----------------------------------------------------------------------------

ALTER TABLE public.quote_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quote_invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quote_invoice_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.quote_invoices FROM anon;
REVOKE ALL ON TABLE public.quote_invoice_items FROM anon;
REVOKE ALL ON TABLE public.quote_invoice_payments FROM anon;
REVOKE ALL ON TABLE public.invoice_counters FROM anon;
REVOKE ALL ON TABLE public.admin_users FROM anon;
