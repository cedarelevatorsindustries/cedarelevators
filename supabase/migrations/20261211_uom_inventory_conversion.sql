-- ============================================================================
-- Migration: Flexible Unit of Measurement (UOM) & Inventory Conversion System
-- Date: 2026-12-11
-- Scope: Additive, non-destructive schema migration for Staging validation.
--        Preserves all existing stock numbers and marks legacy products as
--        uom_config_status = 'pending_review' until explicitly confirmed.
-- ============================================================================

-- 1. Canonical UOM Reference Catalogue
CREATE TABLE IF NOT EXISTS public.uom_units (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL CHECK (category IN ('count', 'length', 'weight', 'volume', 'area', 'packaging')),
  symbol TEXT NOT NULL,
  label TEXT NOT NULL,
  plural_label TEXT NOT NULL,
  allows_fractional BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.uom_units (id, category, symbol, label, plural_label, allows_fractional, is_active, sort_order)
VALUES
  -- Count
  ('pcs', 'count', 'pcs', 'Piece', 'Pieces', false, true, 10),
  ('set', 'count', 'set', 'Set', 'Sets', false, true, 20),
  ('pair', 'count', 'pair', 'Pair', 'Pairs', false, true, 30),
  ('box', 'count', 'box', 'Box', 'Boxes', false, true, 40),
  -- Length
  ('m', 'length', 'm', 'Metre', 'Metres', true, true, 110),
  ('mm', 'length', 'mm', 'Millimetre', 'Millimetres', true, true, 120),
  ('ft', 'length', 'ft', 'Foot', 'Feet', true, true, 130),
  ('in', 'length', 'in', 'Inch', 'Inches', true, true, 140),
  -- Weight
  ('g', 'weight', 'g', 'Gram', 'Grams', true, true, 210),
  ('kg', 'weight', 'kg', 'Kilogram', 'Kilograms', true, true, 220),
  ('t', 'weight', 't', 'Tonne', 'Tonnes', true, true, 230),
  -- Volume
  ('ml', 'volume', 'ml', 'Millilitre', 'Millilitres', true, true, 310),
  ('l', 'volume', 'L', 'Litre', 'Litres', true, true, 320),
  -- Area
  ('m2', 'area', 'm²', 'Square metre', 'Square metres', true, true, 410),
  ('ft2', 'area', 'ft²', 'Square foot', 'Square feet', true, true, 420),
  -- Packaging
  ('roll', 'packaging', 'roll', 'Roll', 'Rolls', false, true, 510),
  ('coil', 'packaging', 'coil', 'Coil', 'Coils', false, true, 520),
  ('bundle', 'packaging', 'bundle', 'Bundle', 'Bundles', false, true, 530),
  ('pack', 'packaging', 'pack', 'Pack', 'Packs', false, true, 540),
  ('container', 'packaging', 'container', 'Container', 'Containers', false, true, 550)
ON CONFLICT (id) DO UPDATE SET
  category = EXCLUDED.category,
  symbol = EXCLUDED.symbol,
  label = EXCLUDED.label,
  plural_label = EXCLUDED.plural_label,
  allows_fractional = EXCLUDED.allows_fractional,
  is_active = EXCLUDED.is_active,
  sort_order = EXCLUDED.sort_order;

ALTER TABLE public.uom_units ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read uom_units" ON public.uom_units;
CREATE POLICY "Public can read uom_units"
  ON public.uom_units FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

DROP POLICY IF EXISTS "Service role manages uom_units" ON public.uom_units;
CREATE POLICY "Service role manages uom_units"
  ON public.uom_units FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- 2. Extend public.products with UOM Configuration & Legacy Review Status
-- Add uom_config_status with DEFAULT 'pending_review' first so existing legacy rows
-- are explicitly flagged as requiring UOM confirmation, then set future default to 'verified'.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS uom_config_status TEXT NOT NULL DEFAULT 'pending_review'
    CHECK (uom_config_status IN ('pending_review', 'verified'));

ALTER TABLE public.products
  ALTER COLUMN uom_config_status SET DEFAULT 'verified';

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS measurement_category TEXT NOT NULL DEFAULT 'count'
    CHECK (measurement_category IN ('count', 'length', 'weight', 'volume', 'area', 'packaging')),
  ADD COLUMN IF NOT EXISTS base_unit_id TEXT NOT NULL DEFAULT 'pcs' REFERENCES public.uom_units(id),
  ADD COLUMN IF NOT EXISTS purchase_unit_id TEXT NOT NULL DEFAULT 'pcs' REFERENCES public.uom_units(id),
  ADD COLUMN IF NOT EXISTS selling_unit_id TEXT NOT NULL DEFAULT 'pcs' REFERENCES public.uom_units(id),
  ADD COLUMN IF NOT EXISTS purchase_conversion_factor NUMERIC(18, 6) NOT NULL DEFAULT 1
    CHECK (purchase_conversion_factor > 0),
  ADD COLUMN IF NOT EXISTS selling_conversion_factor NUMERIC(18, 6) NOT NULL DEFAULT 1
    CHECK (selling_conversion_factor > 0),
  ADD COLUMN IF NOT EXISTS price_basis_unit_id TEXT NOT NULL DEFAULT 'pcs' REFERENCES public.uom_units(id),
  ADD COLUMN IF NOT EXISTS quantity_precision INTEGER NOT NULL DEFAULT 0
    CHECK (quantity_precision BETWEEN 0 AND 4),
  ADD COLUMN IF NOT EXISTS minimum_order_quantity NUMERIC(14, 4) NOT NULL DEFAULT 1
    CHECK (minimum_order_quantity > 0),
  ADD COLUMN IF NOT EXISTS quantity_increment NUMERIC(14, 4) NOT NULL DEFAULT 1
    CHECK (quantity_increment > 0),
  ADD COLUMN IF NOT EXISTS inventory_tracking_mode TEXT NOT NULL DEFAULT 'variable_measurement'
    CHECK (inventory_tracking_mode IN (
      'variable_measurement',
      'fixed_packaging',
      'packaged_purchase_variable_sale',
      'quotation_only'
    )),
  ADD COLUMN IF NOT EXISTS allow_fractional_quantity BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS uom_verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS uom_verified_by TEXT;

CREATE INDEX IF NOT EXISTS idx_products_uom_config_status
  ON public.products (uom_config_status);

-- 3. Widen Stock & Quantity Columns to NUMERIC(14, 4) (preserving existing values)
DROP VIEW IF EXISTS public.low_stock_products;
DROP VIEW IF EXISTS public.out_of_stock_products;

ALTER TABLE public.products
  ALTER COLUMN stock_quantity TYPE NUMERIC(14, 4) USING COALESCE(stock_quantity, 0)::NUMERIC(14, 4),
  ALTER COLUMN low_stock_threshold TYPE NUMERIC(14, 4) USING COALESCE(low_stock_threshold, 10)::NUMERIC(14, 4);

ALTER TABLE public.products
  ALTER COLUMN stock_quantity SET DEFAULT 0,
  ALTER COLUMN low_stock_threshold SET DEFAULT 10;

CREATE OR REPLACE VIEW public.low_stock_products
WITH (security_invoker = true) AS
SELECT
  p.id,
  p.name,
  p.sku,
  p.stock_quantity,
  p.low_stock_threshold,
  p.price,
  p.status,
  p.base_unit_id,
  p.uom_config_status
FROM public.products p
WHERE p.stock_quantity > 0
  AND p.stock_quantity <= COALESCE(p.low_stock_threshold, 10)
  AND p.status = 'active'
  AND p.inventory_tracking_mode <> 'quotation_only'
ORDER BY p.stock_quantity ASC;

CREATE OR REPLACE VIEW public.out_of_stock_products
WITH (security_invoker = true) AS
SELECT
  p.id,
  p.name,
  p.sku,
  p.stock_quantity,
  p.price,
  p.status,
  p.base_unit_id,
  p.uom_config_status
FROM public.products p
WHERE p.stock_quantity = 0
  AND p.status = 'active'
  AND p.inventory_tracking_mode <> 'quotation_only'
ORDER BY p.updated_at DESC;

ALTER TABLE public.product_variants
  ALTER COLUMN inventory_quantity TYPE NUMERIC(14, 4) USING COALESCE(inventory_quantity, 0)::NUMERIC(14, 4);

ALTER TABLE public.product_variants
  ALTER COLUMN inventory_quantity SET DEFAULT 0;

-- 4. Extend inventory_adjustments with NUMERIC quantities & UOM transaction snapshots
ALTER TABLE public.inventory_adjustments
  ALTER COLUMN quantity_before TYPE NUMERIC(14, 4) USING quantity_before::NUMERIC(14, 4),
  ALTER COLUMN quantity_after TYPE NUMERIC(14, 4) USING quantity_after::NUMERIC(14, 4),
  ALTER COLUMN quantity_changed TYPE NUMERIC(14, 4) USING quantity_changed::NUMERIC(14, 4);

ALTER TABLE public.inventory_adjustments
  ADD COLUMN IF NOT EXISTS variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS transaction_unit_id TEXT REFERENCES public.uom_units(id),
  ADD COLUMN IF NOT EXISTS transaction_quantity NUMERIC(14, 4),
  ADD COLUMN IF NOT EXISTS conversion_factor NUMERIC(18, 6),
  ADD COLUMN IF NOT EXISTS base_unit_id TEXT REFERENCES public.uom_units(id),
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT UNIQUE;

CREATE INDEX IF NOT EXISTS idx_inventory_adjustments_variant
  ON public.inventory_adjustments (variant_id)
  WHERE variant_id IS NOT NULL;

-- 5. Extend quote_items & quote_invoice_items with NUMERIC(14, 4) & Immutable UOM Snapshots
ALTER TABLE public.quote_items
  ALTER COLUMN quantity TYPE NUMERIC(14, 4) USING quantity::NUMERIC(14, 4);

ALTER TABLE public.quote_items
  ADD COLUMN IF NOT EXISTS unit_id TEXT,
  ADD COLUMN IF NOT EXISTS unit_label TEXT,
  ADD COLUMN IF NOT EXISTS price_basis_unit_id TEXT,
  ADD COLUMN IF NOT EXISTS price_basis_label TEXT,
  ADD COLUMN IF NOT EXISTS selling_conversion_factor NUMERIC(18, 6);

ALTER TABLE public.quote_invoice_items
  ALTER COLUMN quantity TYPE NUMERIC(14, 4) USING quantity::NUMERIC(14, 4);

ALTER TABLE public.quote_invoice_items
  ADD COLUMN IF NOT EXISTS unit_id TEXT,
  ADD COLUMN IF NOT EXISTS unit_label TEXT,
  ADD COLUMN IF NOT EXISTS price_basis_unit_id TEXT,
  ADD COLUMN IF NOT EXISTS price_basis_label TEXT,
  ADD COLUMN IF NOT EXISTS selling_conversion_factor NUMERIC(18, 6),
  ADD COLUMN IF NOT EXISTS base_quantity_deducted NUMERIC(14, 4);

-- 6. Update Atomic Deal Completion & Inventory Deduction RPC for UOM Conversion & Review Guard
CREATE OR REPLACE FUNCTION public.complete_quote_invoice_deal(
  p_invoice_id UUID,
  p_admin_id TEXT,
  p_admin_name TEXT
) RETURNS JSONB
SET search_path = public
AS $$
DECLARE
  v_invoice quote_invoices%ROWTYPE;
  v_item RECORD;
  v_track_inventory BOOLEAN;
  v_tracking_mode TEXT;
  v_uom_status TEXT;
  v_base_unit_id TEXT;
  v_prod_selling_factor NUMERIC(18, 6);
  v_effective_factor NUMERIC(18, 6);
  v_available NUMERIC(14, 4);
  v_required_base NUMERIC(14, 4);
  v_insufficient JSONB := '[]'::jsonb;
  v_unclassified JSONB := '[]'::jsonb;
  v_deductions JSONB := '[]'::jsonb;
  v_prod_name TEXT;
  v_new_qty NUMERIC(14, 4);
  v_item_deduct_base NUMERIC(14, 4);
BEGIN
  SELECT * INTO v_invoice
  FROM quote_invoices
  WHERE id = p_invoice_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invoice not found.');
  END IF;

  IF v_invoice.status <> 'issued' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Only issued invoices can be completed.');
  END IF;

  IF v_invoice.fulfilment_status = 'completed' THEN
    RETURN jsonb_build_object('success', false, 'already_completed', true, 'error', 'Deal is already marked as completed.');
  END IF;

  -- Pass 1: Lock products/variants in deterministic order, enforce UOM verification & validate base stock
  FOR v_item IN
    SELECT
      qii.product_id,
      qii.variant_id,
      MAX(qii.product_name) AS product_name,
      MAX(qii.variant_title) AS variant_title,
      SUM(
        qii.quantity * COALESCE(NULLIF(qii.selling_conversion_factor, 0), NULL)
      )::NUMERIC(14, 4) AS snapshot_required_base,
      SUM(qii.quantity)::NUMERIC(14, 4) AS raw_qty_sum
    FROM quote_invoice_items qii
    WHERE qii.invoice_id = p_invoice_id
      AND qii.product_id IS NOT NULL
    GROUP BY qii.product_id, qii.variant_id
    ORDER BY qii.product_id, qii.variant_id NULLS FIRST
  LOOP
    SELECT
      COALESCE(track_inventory, true),
      COALESCE(inventory_tracking_mode, 'variable_measurement'),
      COALESCE(uom_config_status, 'pending_review'),
      COALESCE(base_unit_id, 'pcs'),
      COALESCE(selling_conversion_factor, 1),
      COALESCE(stock_quantity, 0),
      name
    INTO
      v_track_inventory,
      v_tracking_mode,
      v_uom_status,
      v_base_unit_id,
      v_prod_selling_factor,
      v_available,
      v_prod_name
    FROM products
    WHERE id = v_item.product_id
    FOR UPDATE;

    IF NOT FOUND THEN
      v_insufficient := v_insufficient || jsonb_build_array(jsonb_build_object(
        'product_id', v_item.product_id,
        'variant_id', v_item.variant_id,
        'product_name', v_item.product_name,
        'available', 0,
        'required', v_item.raw_qty_sum,
        'reason', 'Product record not found'
      ));
      CONTINUE;
    END IF;

    -- Quotation-only or untracked products do not deduct inventory
    IF NOT v_track_inventory OR v_tracking_mode = 'quotation_only' THEN
      CONTINUE;
    END IF;

    -- Block unclassified legacy products from inventory-sensitive deductions
    IF v_uom_status = 'pending_review' THEN
      v_unclassified := v_unclassified || jsonb_build_array(jsonb_build_object(
        'product_id', v_item.product_id,
        'product_name', v_prod_name
      ));
      CONTINUE;
    END IF;

    v_required_base := COALESCE(
      v_item.snapshot_required_base,
      ROUND(v_item.raw_qty_sum * v_prod_selling_factor, 4)
    );

    IF v_item.variant_id IS NOT NULL THEN
      SELECT COALESCE(inventory_quantity, 0)
      INTO v_available
      FROM product_variants
      WHERE id = v_item.variant_id
      FOR UPDATE;

      IF NOT FOUND THEN
        v_insufficient := v_insufficient || jsonb_build_array(jsonb_build_object(
          'product_id', v_item.product_id,
          'variant_id', v_item.variant_id,
          'product_name', v_item.product_name,
          'available', 0,
          'required', v_required_base,
          'reason', 'Variant record not found'
        ));
        CONTINUE;
      END IF;
    END IF;

    IF v_available < v_required_base THEN
      v_insufficient := v_insufficient || jsonb_build_array(jsonb_build_object(
        'product_id', v_item.product_id,
        'variant_id', v_item.variant_id,
        'product_name', v_item.product_name,
        'variant_title', v_item.variant_title,
        'base_unit_id', v_base_unit_id,
        'available', v_available,
        'required', v_required_base
      ));
    END IF;
  END LOOP;

  IF jsonb_array_length(v_unclassified) > 0 THEN
    RETURN jsonb_build_object(
      'success', false,
      'unclassified_uom', true,
      'error', 'One or more products require UOM configuration review before deducting inventory.',
      'unclassified_products', v_unclassified
    );
  END IF;

  IF jsonb_array_length(v_insufficient) > 0 THEN
    RETURN jsonb_build_object(
      'success', false,
      'insufficient_stock', true,
      'error', 'Insufficient stock for one or more products. Update stock before completing.',
      'shortages', v_insufficient
    );
  END IF;

  -- Pass 2: Deduct base-unit stock and record UOM-aware inventory_adjustments
  FOR v_item IN
    SELECT *
    FROM quote_invoice_items
    WHERE invoice_id = p_invoice_id
      AND product_id IS NOT NULL
    ORDER BY product_id, variant_id NULLS FIRST, id
  LOOP
    SELECT
      COALESCE(track_inventory, true),
      COALESCE(inventory_tracking_mode, 'variable_measurement'),
      COALESCE(base_unit_id, 'pcs'),
      COALESCE(selling_conversion_factor, 1),
      COALESCE(stock_quantity, 0)
    INTO
      v_track_inventory,
      v_tracking_mode,
      v_base_unit_id,
      v_prod_selling_factor,
      v_available
    FROM products
    WHERE id = v_item.product_id;

    IF NOT v_track_inventory OR v_tracking_mode = 'quotation_only' THEN
      CONTINUE;
    END IF;

    v_effective_factor := COALESCE(NULLIF(v_item.selling_conversion_factor, 0), v_prod_selling_factor, 1);
    v_item_deduct_base := ROUND(v_item.quantity * v_effective_factor, 4);

    IF v_item.variant_id IS NOT NULL THEN
      SELECT COALESCE(inventory_quantity, 0)
      INTO v_available
      FROM product_variants
      WHERE id = v_item.variant_id;

      v_new_qty := ROUND(v_available - v_item_deduct_base, 4);
      IF v_new_qty < 0 THEN
        RAISE EXCEPTION 'Negative stock prevented for variant %', v_item.variant_id;
      END IF;

      UPDATE product_variants
      SET inventory_quantity = v_new_qty,
          updated_at = NOW()
      WHERE id = v_item.variant_id;
    ELSE
      v_new_qty := ROUND(v_available - v_item_deduct_base, 4);
      IF v_new_qty < 0 THEN
        RAISE EXCEPTION 'Negative stock prevented for product %', v_item.product_id;
      END IF;

      UPDATE products
      SET stock_quantity = v_new_qty,
          updated_at = NOW()
      WHERE id = v_item.product_id;
    END IF;

    UPDATE quote_invoice_items
    SET base_quantity_deducted = v_item_deduct_base
    WHERE id = v_item.id;

    INSERT INTO inventory_adjustments (
      product_id,
      variant_id,
      adjustment_type,
      quantity_before,
      quantity_after,
      quantity_changed,
      transaction_unit_id,
      transaction_quantity,
      conversion_factor,
      base_unit_id,
      reason,
      notes,
      adjusted_by,
      adjusted_by_name
    ) VALUES (
      v_item.product_id,
      v_item.variant_id,
      'reduce',
      v_available,
      v_new_qty,
      -v_item_deduct_base,
      COALESCE(v_item.unit_id, v_base_unit_id),
      v_item.quantity,
      v_effective_factor,
      v_base_unit_id,
      'Quotation deal completed: ' || v_invoice.invoice_number,
      CASE WHEN v_item.variant_title IS NOT NULL
        THEN 'Variant: ' || v_item.variant_title
        ELSE NULL
      END,
      p_admin_id,
      p_admin_name
    );

    v_deductions := v_deductions || jsonb_build_array(jsonb_build_object(
      'product_id', v_item.product_id,
      'variant_id', v_item.variant_id,
      'product_name', v_item.product_name,
      'base_unit_id', v_base_unit_id,
      'before', v_available,
      'deducted', v_item_deduct_base,
      'after', v_new_qty
    ));
  END LOOP;

  UPDATE quote_invoices
  SET fulfilment_status = 'completed',
      completed_at = NOW(),
      completed_by = p_admin_id,
      completed_by_name = p_admin_name,
      updated_at = NOW()
  WHERE id = p_invoice_id
  RETURNING * INTO v_invoice;

  RETURN jsonb_build_object(
    'success', true,
    'invoice', to_jsonb(v_invoice),
    'deductions', v_deductions
  );
END;
$$ LANGUAGE plpgsql;

REVOKE ALL ON FUNCTION public.complete_quote_invoice_deal(UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_quote_invoice_deal(UUID, TEXT, TEXT) TO service_role;

NOTIFY pgrst, 'reload schema';
