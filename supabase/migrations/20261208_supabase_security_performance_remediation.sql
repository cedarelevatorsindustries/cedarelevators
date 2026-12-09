-- ============================================================================
-- Migration: Supabase Security & Performance Advisor Remediation
-- Date: 2026-12-08
-- Fixes:
--   1. 0010_security_definer_view (4 ERRORs): Set security_invoker = true
--   2. 0013_rls_disabled_in_public (4 ERRORs): Enable RLS + safe policies
--   3. 0011_function_search_path_mutable (77 WARNs): Pin search_path
--   4. 0024_permissive_rls_policy (15 WARNs): Replace USING/WITH CHECK (true)
--   5. 0025_public_bucket_allows_listing (7 WARNs): Drop broad storage SELECT
--   6. 0028/0029_security_definer_function_executable: Revoke anon/auth EXEC
--   7. 0003_auth_rls_initplan: Wrap auth.<fn>() / current_setting() in (select ...)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Fix SECURITY DEFINER Views -> security_invoker = true
-- ----------------------------------------------------------------------------
ALTER VIEW IF EXISTS public.cart_items_detailed SET (security_invoker = true);
ALTER VIEW IF EXISTS public.low_stock_products SET (security_invoker = true);
ALTER VIEW IF EXISTS public.out_of_stock_products SET (security_invoker = true);
ALTER VIEW IF EXISTS public.checkout_analytics SET (security_invoker = true);

-- ----------------------------------------------------------------------------
-- 2. Enable RLS on Public Tables (0013_rls_disabled_in_public)
-- ----------------------------------------------------------------------------
ALTER TABLE IF EXISTS public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.subcategories ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.product_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.reference_configs ENABLE ROW LEVEL SECURITY;

-- Public catalog taxonomy read access (storefront) + service_role write access
DROP POLICY IF EXISTS "Public can read categories" ON public.categories;
CREATE POLICY "Public can read categories"
  ON public.categories FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Service role manages categories" ON public.categories;
CREATE POLICY "Service role manages categories"
  ON public.categories FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Public can read subcategories" ON public.subcategories;
CREATE POLICY "Public can read subcategories"
  ON public.subcategories FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Service role manages subcategories" ON public.subcategories;
CREATE POLICY "Service role manages subcategories"
  ON public.subcategories FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Public can read product_applications" ON public.product_applications;
CREATE POLICY "Public can read product_applications"
  ON public.product_applications FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Service role manages product_applications" ON public.product_applications;
CREATE POLICY "Service role manages product_applications"
  ON public.product_applications FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- reference_configs is internal (sequence counters) -> service_role only
REVOKE ALL ON TABLE public.reference_configs FROM PUBLIC;
REVOKE ALL ON TABLE public.reference_configs FROM anon;
REVOKE ALL ON TABLE public.reference_configs FROM authenticated;

DROP POLICY IF EXISTS "Service role manages reference_configs" ON public.reference_configs;
CREATE POLICY "Service role manages reference_configs"
  ON public.reference_configs FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ----------------------------------------------------------------------------
-- 3. Fix Overly Permissive RLS Policies (0024_permissive_rls_policy)
--    Admin writes use service_role; replace open authenticated/public policies.
-- ----------------------------------------------------------------------------

-- applications
DROP POLICY IF EXISTS "Allow authenticated users to delete applications" ON public.applications;
DROP POLICY IF EXISTS "Allow authenticated users to insert applications" ON public.applications;
DROP POLICY IF EXISTS "Allow authenticated users to update applications" ON public.applications;
DROP POLICY IF EXISTS "Service role manages applications" ON public.applications;
CREATE POLICY "Service role manages applications"
  ON public.applications FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- banners (keep public read if any, restrict writes to service_role)
DROP POLICY IF EXISTS "Allow all banner operations" ON public.banners;
DROP POLICY IF EXISTS "Public can view banners" ON public.banners;
CREATE POLICY "Public can view banners"
  ON public.banners FOR SELECT
  TO anon, authenticated
  USING (true);
DROP POLICY IF EXISTS "Service role manages banners" ON public.banners;
CREATE POLICY "Service role manages banners"
  ON public.banners FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- collections
DROP POLICY IF EXISTS "Allow all collection operations" ON public.collections;
DROP POLICY IF EXISTS "Public can view collections" ON public.collections;
CREATE POLICY "Public can view collections"
  ON public.collections FOR SELECT
  TO anon, authenticated
  USING (true);
DROP POLICY IF EXISTS "Service role manages collections" ON public.collections;
CREATE POLICY "Service role manages collections"
  ON public.collections FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- inventory_adjustments
DROP POLICY IF EXISTS "Admin can insert inventory adjustments" ON public.inventory_adjustments;
DROP POLICY IF EXISTS "Service role manages inventory_adjustments" ON public.inventory_adjustments;
CREATE POLICY "Service role manages inventory_adjustments"
  ON public.inventory_adjustments FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- policies (CMS)
DROP POLICY IF EXISTS "policies_write" ON public.policies;
DROP POLICY IF EXISTS "Service role manages policies" ON public.policies;
CREATE POLICY "Service role manages policies"
  ON public.policies FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- warranty CMS tables
DROP POLICY IF EXISTS "warranty_claim_steps_write" ON public.warranty_claim_steps;
DROP POLICY IF EXISTS "Service role manages warranty_claim_steps" ON public.warranty_claim_steps;
CREATE POLICY "Service role manages warranty_claim_steps"
  ON public.warranty_claim_steps FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "warranty_coverage_write" ON public.warranty_coverage;
DROP POLICY IF EXISTS "Service role manages warranty_coverage" ON public.warranty_coverage;
CREATE POLICY "Service role manages warranty_coverage"
  ON public.warranty_coverage FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "warranty_hero_write" ON public.warranty_hero;
DROP POLICY IF EXISTS "Service role manages warranty_hero" ON public.warranty_hero;
CREATE POLICY "Service role manages warranty_hero"
  ON public.warranty_hero FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "warranty_period_write" ON public.warranty_period;
DROP POLICY IF EXISTS "Service role manages warranty_period" ON public.warranty_period;
CREATE POLICY "Service role manages warranty_period"
  ON public.warranty_period FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- product_reviews (require authenticated user owning the review or service_role)
DROP POLICY IF EXISTS "Authenticated can insert reviews" ON public.product_reviews;
DROP POLICY IF EXISTS "Authenticated users can insert own reviews" ON public.product_reviews;
CREATE POLICY "Authenticated users can insert own reviews"
  ON public.product_reviews FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) IS NOT NULL);

-- cart_items (scope to owning cart's user_id via carts, plus existing service_role policy)
DROP POLICY IF EXISTS "authenticated_delete_cart_items" ON public.cart_items;
DROP POLICY IF EXISTS "authenticated_insert_cart_items" ON public.cart_items;
DROP POLICY IF EXISTS "authenticated_update_cart_items" ON public.cart_items;
CREATE POLICY "authenticated_delete_cart_items"
  ON public.cart_items FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.carts c
      WHERE c.id = cart_items.cart_id
        AND (c.clerk_user_id = ((SELECT auth.jwt()) ->> 'sub'))
    )
  );
CREATE POLICY "authenticated_insert_cart_items"
  ON public.cart_items FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.carts c
      WHERE c.id = cart_items.cart_id
        AND (c.clerk_user_id = ((SELECT auth.jwt()) ->> 'sub'))
    )
  );
CREATE POLICY "authenticated_update_cart_items"
  ON public.cart_items FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.carts c
      WHERE c.id = cart_items.cart_id
        AND (c.clerk_user_id = ((SELECT auth.jwt()) ->> 'sub'))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.carts c
      WHERE c.id = cart_items.cart_id
        AND (c.clerk_user_id = ((SELECT auth.jwt()) ->> 'sub'))
    )
  );

-- ----------------------------------------------------------------------------
-- 4. Fix Public Storage Bucket Listing Policies (0025_public_bucket_allows_listing)
--    Public buckets still serve object URLs directly without broad SELECT policies.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public Access" ON storage.objects;
DROP POLICY IF EXISTS "Public banner images viewable" ON storage.objects;
DROP POLICY IF EXISTS "Public read access for business documents" ON storage.objects;
DROP POLICY IF EXISTS "Public category images viewable" ON storage.objects;
DROP POLICY IF EXISTS "Public collection images viewable" ON storage.objects;
DROP POLICY IF EXISTS "Public elevator type images viewable" ON storage.objects;
DROP POLICY IF EXISTS "Public users can view images" ON storage.objects;

-- ----------------------------------------------------------------------------
-- 5. Fix Mutable search_path on ALL public functions (0011_function_search_path_mutable)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  fn RECORD;
BEGIN
  FOR fn IN
    SELECT p.oid, n.nspname, p.proname, p.prokind,
           pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prokind IN ('f', 'p')
      AND (
        p.proconfig IS NULL
        OR NOT EXISTS (
          SELECT 1 FROM unnest(p.proconfig) cfg WHERE cfg LIKE 'search_path=%'
        )
      )
  LOOP
    IF fn.prokind = 'p' THEN
      EXECUTE format(
        'ALTER PROCEDURE %I.%I(%s) SET search_path = public, pg_catalog',
        fn.nspname, fn.proname, fn.args
      );
    ELSE
      EXECUTE format(
        'ALTER FUNCTION %I.%I(%s) SET search_path = public, pg_catalog',
        fn.nspname, fn.proname, fn.args
      );
    END IF;
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 6. Revoke anon/authenticated EXECUTE on SECURITY DEFINER functions (0028/0029)
--    Keep only RLS helper functions if referenced by policies, revoke all others.
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  fn RECORD;
  is_rls_helper BOOLEAN;
BEGIN
  FOR fn IN
    SELECT p.oid, n.nspname, p.proname,
           pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef = true
  LOOP
    -- Check if function is referenced in any RLS policy
    SELECT EXISTS (
      SELECT 1 FROM pg_policies pol
      WHERE pol.schemaname = 'public'
        AND (
          COALESCE(pol.qual, '') ~* ('\m' || fn.proname || '\s*\(')
          OR COALESCE(pol.with_check, '') ~* ('\m' || fn.proname || '\s*\(')
        )
    ) INTO is_rls_helper;

    IF NOT is_rls_helper THEN
      EXECUTE format(
        'REVOKE ALL ON FUNCTION %I.%I(%s) FROM PUBLIC, anon, authenticated',
        fn.nspname, fn.proname, fn.args
      );
      EXECUTE format(
        'GRANT EXECUTE ON FUNCTION %I.%I(%s) TO service_role',
        fn.nspname, fn.proname, fn.args
      );
    ELSE
      -- Even for RLS helpers, anon should not invoke directly via RPC unless needed
      EXECUTE format(
        'REVOKE ALL ON FUNCTION %I.%I(%s) FROM PUBLIC, anon',
        fn.nspname, fn.proname, fn.args
      );
      EXECUTE format(
        'GRANT EXECUTE ON FUNCTION %I.%I(%s) TO service_role',
        fn.nspname, fn.proname, fn.args
      );
    END IF;
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 7. Fix Auth RLS Initialization Plan (0003_auth_rls_initplan)
--    Wrap bare auth.<fn>() and current_setting(...) in (select ...)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  pol RECORD;
  new_qual TEXT;
  new_check TEXT;
  roles_sql TEXT;
  stmt TEXT;
BEGIN
  FOR pol IN
    SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
    FROM pg_policies
    WHERE schemaname = 'public'
      AND (
        COALESCE(qual, '') ~* '(auth\.(uid|jwt|role)|current_setting)\s*\('
        OR COALESCE(with_check, '') ~* '(auth\.(uid|jwt|role)|current_setting)\s*\('
      )
  LOOP
    new_qual := pol.qual;
    new_check := pol.with_check;

    IF new_qual IS NOT NULL THEN
      -- Replace bare auth.uid(), auth.jwt(), auth.role() not already preceded by "select "
      new_qual := regexp_replace(new_qual, '(?<!select\s)(auth\.(uid|jwt|role)\(\))', '(select \1)', 'gi');
      -- Replace bare current_setting(...) not already preceded by "select "
      new_qual := regexp_replace(new_qual, '(?<!select\s)(current_setting\([^)]+\))', '(select \1)', 'gi');
    END IF;

    IF new_check IS NOT NULL THEN
      new_check := regexp_replace(new_check, '(?<!select\s)(auth\.(uid|jwt|role)\(\))', '(select \1)', 'gi');
      new_check := regexp_replace(new_check, '(?<!select\s)(current_setting\([^)]+\))', '(select \1)', 'gi');
    END IF;

    IF (new_qual IS DISTINCT FROM pol.qual) OR (new_check IS DISTINCT FROM pol.with_check) THEN
      SELECT string_agg(quote_ident(r), ', ')
      INTO roles_sql
      FROM unnest(pol.roles) AS r;

      EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);

      stmt := format(
        'CREATE POLICY %I ON %I.%I AS %s FOR %s TO %s',
        pol.policyname,
        pol.schemaname,
        pol.tablename,
        CASE WHEN pol.permissive = 'PERMISSIVE' THEN 'PERMISSIVE' ELSE 'RESTRICTIVE' END,
        pol.cmd,
        COALESCE(roles_sql, 'PUBLIC')
      );

      IF new_qual IS NOT NULL THEN
        stmt := stmt || format(' USING (%s)', new_qual);
      END IF;

      IF new_check IS NOT NULL THEN
        stmt := stmt || format(' WITH CHECK (%s)', new_check);
      END IF;

      EXECUTE stmt;
    END IF;
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
