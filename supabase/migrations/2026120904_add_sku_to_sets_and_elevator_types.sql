-- ============================================================================
-- Migration: Add SKU to product_sets and elevator_types + backfill existing rows
-- Date: 2026-12-09
-- ============================================================================

ALTER TABLE public.product_sets
  ADD COLUMN IF NOT EXISTS sku TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_product_sets_sku_unique
  ON public.product_sets (sku) WHERE sku IS NOT NULL;

ALTER TABLE public.elevator_types
  ADD COLUMN IF NOT EXISTS sku TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_elevator_types_sku_unique
  ON public.elevator_types (sku) WHERE sku IS NOT NULL;

-- Backfill SKUs for any existing product_sets without a SKU
WITH numbered_sets AS (
  SELECT
    id,
    set_type,
    ROW_NUMBER() OVER (PARTITION BY set_type ORDER BY created_at ASC, id ASC) AS rn
  FROM public.product_sets
  WHERE sku IS NULL OR TRIM(sku) = ''
)
UPDATE public.product_sets ps
SET sku = CASE
  WHEN ns.set_type = 'bundle' THEN 'CED-BND-' || LPAD(ns.rn::TEXT, 3, '0')
  ELSE 'CED-SET-' || LPAD(ns.rn::TEXT, 3, '0')
END
FROM numbered_sets ns
WHERE ps.id = ns.id;

-- Backfill SKUs for any existing elevator_types without a SKU
WITH numbered_et AS (
  SELECT
    id,
    ROW_NUMBER() OVER (ORDER BY title ASC, id ASC) AS rn
  FROM public.elevator_types
  WHERE sku IS NULL OR TRIM(sku) = ''
)
UPDATE public.elevator_types et
SET sku = 'CED-ET-' || LPAD(ne.rn::TEXT, 3, '0')
FROM numbered_et ne
WHERE et.id = ne.id;

NOTIFY pgrst, 'reload schema';
