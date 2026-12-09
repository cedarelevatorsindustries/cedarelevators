-- ============================================================================
-- Migration: Unified Product + Variant Global Search RPC
-- Date: 2026-12-09
-- Purpose:
--   Efficiently search product_variants (sku, name, variant_title, options JSONB)
--   for active products without fetching the full catalog to the client.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.search_variant_matches(
  search_query TEXT,
  result_limit INTEGER DEFAULT 40
)
RETURNS TABLE (
  product_id UUID,
  variant_id UUID,
  variant_name TEXT,
  variant_sku TEXT,
  variant_options JSONB,
  match_rank INTEGER
)
LANGUAGE plpgsql
STABLE
SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_clean TEXT := TRIM(COALESCE(search_query, ''));
  v_compact TEXT;
  v_like TEXT;
  v_compact_like TEXT;
BEGIN
  IF LENGTH(v_clean) < 2 THEN
    RETURN;
  END IF;

  v_compact := REGEXP_REPLACE(LOWER(v_clean), '[\s\-_]+', '', 'g');
  v_like := '%' || v_clean || '%';
  v_compact_like := '%' || v_compact || '%';

  RETURN QUERY
  SELECT
    pv.product_id,
    pv.id AS variant_id,
    COALESCE(NULLIF(TRIM(pv.variant_title), ''), NULLIF(TRIM(pv.name), ''), pv.sku, 'Variant') AS variant_name,
    pv.sku AS variant_sku,
    pv.options AS variant_options,
    (
      CASE
        WHEN pv.sku IS NOT NULL AND (
          LOWER(TRIM(pv.sku)) = LOWER(v_clean)
          OR (LENGTH(v_compact) >= 2 AND REGEXP_REPLACE(LOWER(pv.sku), '[\s\-_]+', '', 'g') = v_compact)
        ) THEN 400
        WHEN pv.sku IS NOT NULL AND (
          pv.sku ILIKE v_like
          OR (LENGTH(v_compact) >= 2 AND REGEXP_REPLACE(LOWER(pv.sku), '[\s\-_]+', '', 'g') LIKE v_compact_like)
        ) THEN 300
        WHEN COALESCE(pv.variant_title, '') ILIKE v_like
          OR COALESCE(pv.name, '') ILIKE v_like THEN 200
        ELSE 100
      END
    )::INTEGER AS match_rank
  FROM public.product_variants pv
  INNER JOIN public.products p ON p.id = pv.product_id
  WHERE
    p.status = 'active'
    AND (pv.status IS NULL OR pv.status = 'active')
    AND (
      (pv.sku IS NOT NULL AND (
        pv.sku ILIKE v_like
        OR (LENGTH(v_compact) >= 2 AND REGEXP_REPLACE(LOWER(pv.sku), '[\s\-_]+', '', 'g') LIKE v_compact_like)
      ))
      OR COALESCE(pv.variant_title, '') ILIKE v_like
      OR COALESCE(pv.name, '') ILIKE v_like
      OR (pv.options IS NOT NULL AND pv.options::TEXT ILIKE v_like)
    )
  ORDER BY match_rank DESC, p.name ASC, pv.sku ASC NULLS LAST
  LIMIT GREATEST(1, LEAST(COALESCE(result_limit, 40), 200));
END;
$function$;

REVOKE ALL ON FUNCTION public.search_variant_matches(TEXT, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_variant_matches(TEXT, INTEGER) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
