-- ============================================================================
-- Migration: Product Sets (Bundles & Component Sets) + Elevator Type Quantities
-- Date: 2026-12-09
-- Purpose:
--   1. Create public.product_sets and public.product_set_items referencing
--      existing public.products records without duplicating product data.
--   2. Extend public.product_elevator_types with default_quantity & display_order
--      for predefined Elevator Type bulk quotation configurations.
-- ============================================================================

-- 1. Product Sets
CREATE TABLE IF NOT EXISTS public.product_sets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  set_type TEXT NOT NULL CHECK (set_type IN ('bundle', 'component_set')),
  description TEXT,
  image_url TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_product_sets_status_type
  ON public.product_sets (status, set_type, created_at DESC);

DROP TRIGGER IF EXISTS update_product_sets_updated_at ON public.product_sets;
CREATE TRIGGER update_product_sets_updated_at
  BEFORE UPDATE ON public.product_sets
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- 2. Product Set Items
CREATE TABLE IF NOT EXISTS public.product_set_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_set_id UUID NOT NULL REFERENCES public.product_sets(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 1 AND quantity <= 10000),
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_product_set_items_set_product UNIQUE (product_set_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_product_set_items_set_order
  ON public.product_set_items (product_set_id, display_order ASC);

CREATE INDEX IF NOT EXISTS idx_product_set_items_product
  ON public.product_set_items (product_id);

DROP TRIGGER IF EXISTS update_product_set_items_updated_at ON public.product_set_items;
CREATE TRIGGER update_product_set_items_updated_at
  BEFORE UPDATE ON public.product_set_items
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- 3. RLS for Product Sets & Items
ALTER TABLE public.product_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_set_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view active product sets" ON public.product_sets;
CREATE POLICY "Public can view active product sets"
  ON public.product_sets FOR SELECT
  TO anon, authenticated
  USING (status = 'active');

DROP POLICY IF EXISTS "Service role manages product sets" ON public.product_sets;
CREATE POLICY "Service role manages product sets"
  ON public.product_sets FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Public can view active product set items" ON public.product_set_items;
CREATE POLICY "Public can view active product set items"
  ON public.product_set_items FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.product_sets ps
      WHERE ps.id = product_set_items.product_set_id
        AND ps.status = 'active'
    )
    AND EXISTS (
      SELECT 1
      FROM public.products p
      WHERE p.id = product_set_items.product_id
        AND p.status = 'active'
    )
  );

DROP POLICY IF EXISTS "Service role manages product set items" ON public.product_set_items;
CREATE POLICY "Service role manages product set items"
  ON public.product_set_items FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- 4. Extend existing product_elevator_types with default_quantity & display_order
ALTER TABLE public.product_elevator_types
  ADD COLUMN IF NOT EXISTS default_quantity INTEGER NOT NULL DEFAULT 1
    CHECK (default_quantity >= 1 AND default_quantity <= 10000),
  ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_product_elevator_types_et_order
  ON public.product_elevator_types (elevator_type_id, display_order ASC);

NOTIFY pgrst, 'reload schema';
