-- ============================================================================
-- Cedar Elevators - Phase 1: Quote-to-Invoice, Payment & Inventory Fulfilment
-- ============================================================================

-- 1. Atomic daily invoice counter (CED-INV-YYMMDD-XXXX)
CREATE TABLE IF NOT EXISTS invoice_counters (
  date DATE PRIMARY KEY,
  last_number INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION increment_invoice_counter(p_date DATE)
RETURNS INTEGER AS $$
DECLARE
  v_counter INTEGER;
BEGIN
  INSERT INTO invoice_counters (date, last_number)
  VALUES (p_date, 0)
  ON CONFLICT (date) DO NOTHING;

  UPDATE invoice_counters
  SET last_number = last_number + 1,
      updated_at = NOW()
  WHERE date = p_date
  RETURNING last_number INTO v_counter;

  RETURN v_counter;
END;
$$ LANGUAGE plpgsql;

-- 2. Quote Invoices (1 active non-cancelled invoice per quote)
CREATE TABLE IF NOT EXISTS quote_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id UUID NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
  invoice_number TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'issued' CHECK (status IN ('issued', 'cancelled')),
  invoice_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  currency TEXT NOT NULL DEFAULT 'INR',

  subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0,
  discount_total NUMERIC(12, 2) NOT NULL DEFAULT 0,
  taxable_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  tax_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  tax_rate NUMERIC(5, 2) NOT NULL DEFAULT 0,
  tax_total NUMERIC(12, 2) NOT NULL DEFAULT 0,
  grand_total NUMERIC(12, 2) NOT NULL DEFAULT 0,

  amount_paid NUMERIC(12, 2) NOT NULL DEFAULT 0,
  outstanding_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  payment_status TEXT NOT NULL DEFAULT 'unpaid'
    CHECK (payment_status IN ('unpaid', 'partially_paid', 'paid', 'overpaid')),
  fulfilment_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (fulfilment_status IN ('pending', 'completed')),

  company_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  customer_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  terms_and_conditions TEXT,
  notes TEXT,
  pdf_storage_path TEXT,

  issued_by TEXT NOT NULL,
  issued_by_name TEXT,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  completed_at TIMESTAMPTZ,
  completed_by TEXT,
  completed_by_name TEXT,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Prevent duplicate active (issued) invoices for the same quote
CREATE UNIQUE INDEX IF NOT EXISTS idx_quote_invoices_active_quote
  ON quote_invoices(quote_id)
  WHERE status = 'issued';

CREATE INDEX IF NOT EXISTS idx_quote_invoices_quote_id ON quote_invoices(quote_id);

-- 3. Immutable Invoice Line-Item Snapshot
CREATE TABLE IF NOT EXISTS quote_invoice_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES quote_invoices(id) ON DELETE CASCADE,
  quote_item_id UUID REFERENCES quote_items(id) ON DELETE SET NULL,
  product_id UUID REFERENCES products(id) ON DELETE SET NULL,
  variant_id UUID REFERENCES product_variants(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  sku TEXT,
  variant_title TEXT,
  unit TEXT NOT NULL DEFAULT 'Unit',
  specifications JSONB,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(12, 2) NOT NULL DEFAULT 0,
  discount_percentage NUMERIC(5, 2) NOT NULL DEFAULT 0,
  discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  line_total NUMERIC(12, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_quote_invoice_items_invoice_id ON quote_invoice_items(invoice_id);

-- 4. Append-Only Manual Payment Records
CREATE TABLE IF NOT EXISTS quote_invoice_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES quote_invoices(id) ON DELETE CASCADE,
  amount_received NUMERIC(12, 2) NOT NULL CHECK (amount_received > 0),
  payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('UPI', 'Bank Transfer', 'Cash', 'Cheque', 'Other')),
  reference_id TEXT,
  internal_note TEXT,
  idempotency_key TEXT UNIQUE,
  recorded_by TEXT NOT NULL,
  recorded_by_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_quote_invoice_payments_invoice_id
  ON quote_invoice_payments(invoice_id, created_at DESC);

-- 5. RLS Policies (private to admin/service role; no public access)
ALTER TABLE invoice_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE quote_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE quote_invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE quote_invoice_payments ENABLE ROW LEVEL SECURITY;

-- 6. Transactional RPC: Record Payment & Recalculate Totals
CREATE OR REPLACE FUNCTION record_quote_invoice_payment(
  p_invoice_id UUID,
  p_amount_received NUMERIC,
  p_payment_date DATE,
  p_payment_method TEXT,
  p_reference_id TEXT,
  p_internal_note TEXT,
  p_idempotency_key TEXT,
  p_recorded_by TEXT,
  p_recorded_by_name TEXT
) RETURNS JSONB AS $$
DECLARE
  v_invoice quote_invoices%ROWTYPE;
  v_existing_payment quote_invoice_payments%ROWTYPE;
  v_new_payment quote_invoice_payments%ROWTYPE;
  v_total_paid NUMERIC(12, 2);
  v_outstanding NUMERIC(12, 2);
  v_payment_status TEXT;
BEGIN
  IF p_amount_received IS NULL OR p_amount_received <= 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Payment amount must be greater than zero.');
  END IF;

  -- Idempotency guard against accidental double-submissions
  IF p_idempotency_key IS NOT NULL AND TRIM(p_idempotency_key) <> '' THEN
    SELECT * INTO v_existing_payment
    FROM quote_invoice_payments
    WHERE idempotency_key = p_idempotency_key
    LIMIT 1;

    IF FOUND THEN
      SELECT * INTO v_invoice FROM quote_invoices WHERE id = v_existing_payment.invoice_id;
      RETURN jsonb_build_object(
        'success', true,
        'duplicate', true,
        'payment', to_jsonb(v_existing_payment),
        'invoice', to_jsonb(v_invoice)
      );
    END IF;
  END IF;

  -- Lock invoice row
  SELECT * INTO v_invoice
  FROM quote_invoices
  WHERE id = p_invoice_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invoice not found.');
  END IF;

  IF v_invoice.status <> 'issued' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Payments can only be recorded on issued invoices.');
  END IF;

  INSERT INTO quote_invoice_payments (
    invoice_id,
    amount_received,
    payment_date,
    payment_method,
    reference_id,
    internal_note,
    idempotency_key,
    recorded_by,
    recorded_by_name
  ) VALUES (
    p_invoice_id,
    ROUND(p_amount_received, 2),
    COALESCE(p_payment_date, CURRENT_DATE),
    p_payment_method,
    NULLIF(TRIM(p_reference_id), ''),
    NULLIF(TRIM(p_internal_note), ''),
    NULLIF(TRIM(p_idempotency_key), ''),
    p_recorded_by,
    p_recorded_by_name
  ) RETURNING * INTO v_new_payment;

  SELECT COALESCE(ROUND(SUM(amount_received), 2), 0)
  INTO v_total_paid
  FROM quote_invoice_payments
  WHERE invoice_id = p_invoice_id;

  v_outstanding := ROUND(v_invoice.grand_total - v_total_paid, 2);

  IF v_total_paid <= 0 THEN
    v_payment_status := 'unpaid';
  ELSIF v_total_paid < v_invoice.grand_total THEN
    v_payment_status := 'partially_paid';
  ELSIF v_total_paid = v_invoice.grand_total THEN
    v_payment_status := 'paid';
  ELSE
    v_payment_status := 'overpaid';
  END IF;

  UPDATE quote_invoices
  SET amount_paid = v_total_paid,
      outstanding_amount = v_outstanding,
      payment_status = v_payment_status,
      updated_at = NOW()
  WHERE id = p_invoice_id
  RETURNING * INTO v_invoice;

  RETURN jsonb_build_object(
    'success', true,
    'duplicate', false,
    'payment', to_jsonb(v_new_payment),
    'invoice', to_jsonb(v_invoice)
  );
END;
$$ LANGUAGE plpgsql;

-- 7. Atomic RPC: Complete Deal & Deduct Inventory
CREATE OR REPLACE FUNCTION complete_quote_invoice_deal(
  p_invoice_id UUID,
  p_admin_id TEXT,
  p_admin_name TEXT
) RETURNS JSONB AS $$
DECLARE
  v_invoice quote_invoices%ROWTYPE;
  v_item RECORD;
  v_track_inventory BOOLEAN;
  v_available INTEGER;
  v_insufficient JSONB := '[]'::jsonb;
  v_deductions JSONB := '[]'::jsonb;
  v_prod_name TEXT;
  v_new_qty INTEGER;
BEGIN
  -- Lock invoice row to prevent concurrent completion / double deduction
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

  -- Pass 1: Aggregate required quantities by (product_id, variant_id), lock rows in deterministic order, and validate stock
  FOR v_item IN
    SELECT
      product_id,
      variant_id,
      MAX(product_name) AS product_name,
      MAX(variant_title) AS variant_title,
      SUM(quantity)::INTEGER AS total_required
    FROM quote_invoice_items
    WHERE invoice_id = p_invoice_id
      AND product_id IS NOT NULL
    GROUP BY product_id, variant_id
    ORDER BY product_id, variant_id NULLS FIRST
  LOOP
    SELECT COALESCE(track_inventory, true), COALESCE(stock_quantity, 0), name
    INTO v_track_inventory, v_available, v_prod_name
    FROM products
    WHERE id = v_item.product_id
    FOR UPDATE;

    IF NOT FOUND THEN
      v_insufficient := v_insufficient || jsonb_build_array(jsonb_build_object(
        'product_id', v_item.product_id,
        'variant_id', v_item.variant_id,
        'product_name', v_item.product_name,
        'available', 0,
        'required', v_item.total_required,
        'reason', 'Product record not found'
      ));
      CONTINUE;
    END IF;

    IF NOT v_track_inventory THEN
      CONTINUE;
    END IF;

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
          'required', v_item.total_required,
          'reason', 'Variant record not found'
        ));
        CONTINUE;
      END IF;
    END IF;

    IF v_available < v_item.total_required THEN
      v_insufficient := v_insufficient || jsonb_build_array(jsonb_build_object(
        'product_id', v_item.product_id,
        'variant_id', v_item.variant_id,
        'product_name', v_item.product_name,
        'variant_title', v_item.variant_title,
        'available', v_available,
        'required', v_item.total_required
      ));
    END IF;
  END LOOP;

  -- Block entire operation if any product has insufficient stock
  IF jsonb_array_length(v_insufficient) > 0 THEN
    RETURN jsonb_build_object(
      'success', false,
      'insufficient_stock', true,
      'error', 'Insufficient stock for one or more products. Update stock before completing.',
      'shortages', v_insufficient
    );
  END IF;

  -- Pass 2: Deduct stock and record inventory_adjustments
  FOR v_item IN
    SELECT *
    FROM quote_invoice_items
    WHERE invoice_id = p_invoice_id
      AND product_id IS NOT NULL
    ORDER BY product_id, variant_id NULLS FIRST, id
  LOOP
    SELECT COALESCE(track_inventory, true), COALESCE(stock_quantity, 0)
    INTO v_track_inventory, v_available
    FROM products
    WHERE id = v_item.product_id;

    IF NOT v_track_inventory THEN
      CONTINUE;
    END IF;

    IF v_item.variant_id IS NOT NULL THEN
      SELECT COALESCE(inventory_quantity, 0)
      INTO v_available
      FROM product_variants
      WHERE id = v_item.variant_id;

      v_new_qty := v_available - v_item.quantity;
      IF v_new_qty < 0 THEN
        RAISE EXCEPTION 'Negative stock prevented for variant %', v_item.variant_id;
      END IF;

      UPDATE product_variants
      SET inventory_quantity = v_new_qty,
          updated_at = NOW()
      WHERE id = v_item.variant_id;
    ELSE
      v_new_qty := v_available - v_item.quantity;
      IF v_new_qty < 0 THEN
        RAISE EXCEPTION 'Negative stock prevented for product %', v_item.product_id;
      END IF;

      UPDATE products
      SET stock_quantity = v_new_qty,
          updated_at = NOW()
      WHERE id = v_item.product_id;
    END IF;

    INSERT INTO inventory_adjustments (
      product_id,
      adjustment_type,
      quantity_before,
      quantity_after,
      quantity_changed,
      reason,
      notes,
      adjusted_by,
      adjusted_by_name
    ) VALUES (
      v_item.product_id,
      'reduce',
      v_available,
      v_new_qty,
      -v_item.quantity,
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
      'before', v_available,
      'deducted', v_item.quantity,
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

-- 8. Restrict RPC execution strictly to service_role (never anon/authenticated)
REVOKE ALL ON FUNCTION increment_invoice_counter(DATE) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION increment_invoice_counter(DATE) TO service_role;

REVOKE ALL ON FUNCTION record_quote_invoice_payment(UUID, NUMERIC, DATE, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION record_quote_invoice_payment(UUID, NUMERIC, DATE, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

REVOKE ALL ON FUNCTION complete_quote_invoice_deal(UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION complete_quote_invoice_deal(UUID, TEXT, TEXT) TO service_role;

-- 9. Refresh PostgREST schema cache
NOTIFY pgrst, 'reload schema';
