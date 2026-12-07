-- ============================================================================
-- Cedar Elevators - Minimal Customers Directory Module
-- Additive migration:
--   1. Extends customers table with location, first_enquiry_at, last_activity_at
--   2. Enforces unique normalized email + lookup indexes
--   3. Updates resolve_or_create_customer & create_quote_atomic for atomic linking
--   4. Safe, idempotent historical quotation backfill (preserves all quote data)
--   5. Enforces strict RLS on customers (active admins only; no public access)
--   6. Registers customers.view RBAC permission
-- ============================================================================

-- -----------------------------------------------------
-- 1. ENSURE CUSTOMERS TABLE, COLUMNS & INDEXES EXIST (SELF-CONTAINED)
-- -----------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS customer_reference_seq START WITH 1;

CREATE TABLE IF NOT EXISTS customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_reference TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  clerk_user_id TEXT UNIQUE,
  name TEXT,
  phone TEXT,
  company_name TEXT,
  gst_number TEXT,
  location TEXT,
  first_enquiry_at TIMESTAMPTZ,
  last_activity_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE IF EXISTS customers
  ADD COLUMN IF NOT EXISTS location TEXT,
  ADD COLUMN IF NOT EXISTS first_enquiry_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_activity_at TIMESTAMPTZ;

-- Normalize email casing/whitespace on existing rows when safe
UPDATE customers c
   SET email = LOWER(TRIM(c.email))
 WHERE c.email <> LOWER(TRIM(c.email))
   AND NOT EXISTS (
     SELECT 1 FROM customers other
      WHERE other.id <> c.id
        AND LOWER(TRIM(other.email)) = LOWER(TRIM(c.email))
   );

CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_normalized_email_unique
  ON customers (LOWER(TRIM(email)));

CREATE INDEX IF NOT EXISTS idx_customers_last_activity
  ON customers (last_activity_at DESC NULLS LAST);

CREATE INDEX IF NOT EXISTS idx_customers_company_name
  ON customers (company_name)
  WHERE company_name IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_customers_phone
  ON customers (phone)
  WHERE phone IS NOT NULL;

-- Ensure quotes.customer_id and quotes.customer_reference columns & indexes exist
ALTER TABLE IF EXISTS quotes
  ADD COLUMN IF NOT EXISTS enquiry_reference TEXT,
  ADD COLUMN IF NOT EXISTS customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS customer_reference TEXT;

CREATE INDEX IF NOT EXISTS idx_quotes_customer_id
  ON quotes (customer_id)
  WHERE customer_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_quotes_customer_reference
  ON quotes (customer_reference)
  WHERE customer_reference IS NOT NULL;

-- -----------------------------------------------------
-- 2. TRANSACTION-SAFE CUSTOMER UPSERT (NORMALIZED EMAIL)
-- -----------------------------------------------------
-- Drop previous 6-arg signature only if needed to avoid ambiguous overload
DROP FUNCTION IF EXISTS resolve_or_create_customer(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION resolve_or_create_customer(
  p_email TEXT,
  p_clerk_user_id TEXT DEFAULT NULL,
  p_name TEXT DEFAULT NULL,
  p_phone TEXT DEFAULT NULL,
  p_company_name TEXT DEFAULT NULL,
  p_gst_number TEXT DEFAULT NULL,
  p_location TEXT DEFAULT NULL,
  p_activity_at TIMESTAMPTZ DEFAULT NOW()
) RETURNS TABLE (
  customer_id UUID,
  customer_reference TEXT
) AS $$
DECLARE
  v_email TEXT;
  v_activity_at TIMESTAMPTZ;
  v_id UUID;
  v_ref TEXT;
  v_seq BIGINT;
  v_prefix TEXT := 'CED';
  v_seg TEXT := 'CUS';
  v_padding INTEGER := 4;
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'reference_configs') THEN
    SELECT prefix, segment_code, padding INTO v_prefix, v_seg, v_padding
      FROM reference_configs WHERE ref_key = 'CUS' LIMIT 1;
  END IF;
  v_prefix := COALESCE(NULLIF(TRIM(v_prefix), ''), 'CED');
  v_seg := COALESCE(NULLIF(TRIM(v_seg), ''), 'CUS');
  v_padding := COALESCE(v_padding, 4);

  v_email := LOWER(TRIM(COALESCE(p_email, '')));
  IF v_email = '' OR v_email NOT LIKE '%@%.%' THEN
    RAISE EXCEPTION 'Valid customer email is required to resolve or create customer record';
  END IF;

  v_activity_at := COALESCE(p_activity_at, NOW());

  -- 1. Lookup strictly by normalized email (primary identity key)
  SELECT c.id, c.customer_reference
    INTO v_id, v_ref
    FROM customers c
   WHERE LOWER(TRIM(c.email)) = v_email
   LIMIT 1;

  IF v_id IS NOT NULL THEN
    UPDATE customers
       SET clerk_user_id = COALESCE(customers.clerk_user_id, NULLIF(TRIM(p_clerk_user_id), '')),
           name = COALESCE(NULLIF(TRIM(p_name), ''), customers.name),
           phone = COALESCE(NULLIF(TRIM(p_phone), ''), customers.phone),
           company_name = COALESCE(NULLIF(TRIM(p_company_name), ''), customers.company_name),
           gst_number = COALESCE(NULLIF(TRIM(p_gst_number), ''), customers.gst_number),
           location = COALESCE(NULLIF(TRIM(p_location), ''), customers.location),
           first_enquiry_at = LEAST(COALESCE(customers.first_enquiry_at, customers.created_at, v_activity_at), v_activity_at),
           last_activity_at = GREATEST(COALESCE(customers.last_activity_at, customers.created_at, v_activity_at), v_activity_at),
           updated_at = NOW()
     WHERE id = v_id;

    RETURN QUERY SELECT v_id, v_ref;
    RETURN;
  END IF;

  -- 2. Allocate next unique customer reference (concurrency-safe)
  LOOP
    v_seq := nextval('customer_reference_seq');
    v_ref := v_prefix || '-' || v_seg || '-' || LPAD(v_seq::TEXT, v_padding, '0');
    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM customers WHERE customers.customer_reference = v_ref
    );
  END LOOP;

  -- 3. Concurrency-safe insert with ON CONFLICT upsert on normalized email
  INSERT INTO customers (
    customer_reference,
    email,
    clerk_user_id,
    name,
    phone,
    company_name,
    gst_number,
    location,
    first_enquiry_at,
    last_activity_at
  )
  VALUES (
    v_ref,
    v_email,
    NULLIF(TRIM(p_clerk_user_id), ''),
    NULLIF(TRIM(p_name), ''),
    NULLIF(TRIM(p_phone), ''),
    NULLIF(TRIM(p_company_name), ''),
    NULLIF(TRIM(p_gst_number), ''),
    NULLIF(TRIM(p_location), ''),
    v_activity_at,
    v_activity_at
  )
  ON CONFLICT (email) DO UPDATE
    SET clerk_user_id = COALESCE(customers.clerk_user_id, EXCLUDED.clerk_user_id),
        name = COALESCE(EXCLUDED.name, customers.name),
        phone = COALESCE(EXCLUDED.phone, customers.phone),
        company_name = COALESCE(EXCLUDED.company_name, customers.company_name),
        gst_number = COALESCE(EXCLUDED.gst_number, customers.gst_number),
        location = COALESCE(EXCLUDED.location, customers.location),
        first_enquiry_at = LEAST(COALESCE(customers.first_enquiry_at, customers.created_at, EXCLUDED.first_enquiry_at), EXCLUDED.first_enquiry_at),
        last_activity_at = GREATEST(COALESCE(customers.last_activity_at, customers.created_at, EXCLUDED.last_activity_at), EXCLUDED.last_activity_at),
        updated_at = NOW()
  RETURNING customers.id, customers.customer_reference INTO v_id, v_ref;

  -- Keep legacy users.customer_reference in sync if matching user exists
  UPDATE users
     SET customer_reference = COALESCE(customer_reference, v_ref)
   WHERE (p_clerk_user_id IS NOT NULL AND clerk_user_id = TRIM(p_clerk_user_id))
      OR LOWER(TRIM(email)) = v_email;

  RETURN QUERY SELECT v_id, v_ref;
END;
$$ LANGUAGE plpgsql;

-- -----------------------------------------------------
-- 3. ATOMIC QUOTE SUBMISSION RPC (PASSES LOCATION & UPDATES ACTIVITY)
-- -----------------------------------------------------
CREATE OR REPLACE FUNCTION create_quote_atomic(
  p_name TEXT,
  p_email TEXT,
  p_phone TEXT,
  p_company_name TEXT DEFAULT NULL,
  p_gst_number TEXT DEFAULT NULL,
  p_project_name TEXT DEFAULT NULL,
  p_project_location TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL,
  p_request_type TEXT DEFAULT 'general',
  p_items JSONB DEFAULT '[]'::JSONB,
  p_access_token_hash TEXT DEFAULT NULL,
  p_access_token_expires_at TIMESTAMPTZ DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL
) RETURNS JSONB AS $$
DECLARE
  v_existing RECORD;
  v_customer_id UUID;
  v_customer_ref TEXT;
  v_quote_id UUID;
  v_quote_number TEXT := NULL;
  v_enquiry_ref TEXT := NULL;
  v_items_count INTEGER := 0;
  v_item JSONB;
BEGIN
  -- 1. Idempotency check
  IF p_idempotency_key IS NOT NULL AND TRIM(p_idempotency_key) <> '' THEN
    SELECT q.id, q.quote_number, q.enquiry_reference, q.customer_reference,
           (SELECT COUNT(*) FROM quote_items qi WHERE qi.quote_id = q.id) AS items_count
      INTO v_existing
      FROM quotes q
      WHERE q.idempotency_key = TRIM(p_idempotency_key)
      LIMIT 1;

    IF FOUND THEN
      RETURN jsonb_build_object(
        'quote_id', v_existing.id,
        'quote_number', v_existing.quote_number,
        'enquiry_reference', v_existing.enquiry_reference,
        'customer_reference', v_existing.customer_reference,
        'items_count', v_existing.items_count,
        'duplicate', TRUE
      );
    END IF;
  END IF;

  -- 2. Resolve or create customer automatically by normalized email
  SELECT rc.customer_id, rc.customer_reference
    INTO v_customer_id, v_customer_ref
    FROM resolve_or_create_customer(
      p_email,
      NULL,
      p_name,
      p_phone,
      p_company_name,
      p_gst_number,
      p_project_location,
      NOW()
    ) rc;

  -- 3. Generate Enquiry Reference for general enquiries OR Quotation Number for product quotes
  IF p_request_type = 'general' THEN
    v_enquiry_ref := generate_daily_reference('ENQ');
    v_quote_number := NULL;
  ELSE
    v_quote_number := generate_daily_reference('QT');
    v_enquiry_ref := NULL;
  END IF;

  -- 4. Insert quote/enquiry record linked to customer_id
  INSERT INTO quotes (
    quote_number,
    enquiry_reference,
    customer_id,
    customer_reference,
    guest_name,
    guest_email,
    guest_phone,
    requester_name,
    requester_email,
    requester_phone,
    company_name,
    gst_number,
    project_name,
    project_location,
    notes,
    request_type,
    account_type,
    status,
    access_token_hash,
    access_token_expires_at,
    idempotency_key
  )
  VALUES (
    v_quote_number,
    v_enquiry_ref,
    v_customer_id,
    v_customer_ref,
    p_name,
    LOWER(TRIM(p_email)),
    p_phone,
    p_name,
    LOWER(TRIM(p_email)),
    p_phone,
    p_company_name,
    p_gst_number,
    p_project_name,
    p_project_location,
    p_notes,
    COALESCE(NULLIF(p_request_type, ''), 'general'),
    'guest',
    'submitted',
    p_access_token_hash,
    p_access_token_expires_at,
    NULLIF(TRIM(p_idempotency_key), '')
  )
  RETURNING id INTO v_quote_id;

  -- 5. Insert quote items
  IF p_items IS NOT NULL AND jsonb_typeof(p_items) = 'array' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
    LOOP
      INSERT INTO quote_items (
        quote_id,
        product_id,
        variant_id,
        quantity,
        product_name,
        product_sku,
        product_thumbnail,
        variant_title,
        variant_sku,
        specifications
      )
      VALUES (
        v_quote_id,
        NULLIF(v_item->>'product_id', '')::UUID,
        NULLIF(v_item->>'variant_id', '')::UUID,
        GREATEST(1, COALESCE((v_item->>'quantity')::INTEGER, 1)),
        COALESCE(v_item->>'product_name', 'Product'),
        NULLIF(v_item->>'product_sku', ''),
        NULLIF(v_item->>'product_thumbnail', ''),
        NULLIF(v_item->>'variant_title', ''),
        NULLIF(v_item->>'variant_sku', ''),
        CASE
          WHEN v_item->'specifications' IS NOT NULL AND jsonb_typeof(v_item->'specifications') = 'object'
          THEN v_item->'specifications'
          ELSE NULL
        END
      );
      v_items_count := v_items_count + 1;
    END LOOP;
  END IF;

  RETURN jsonb_build_object(
    'quote_id', v_quote_id,
    'quote_number', v_quote_number,
    'enquiry_reference', v_enquiry_ref,
    'customer_reference', v_customer_ref,
    'items_count', v_items_count,
    'duplicate', FALSE
  );
END;
$$ LANGUAGE plpgsql;

-- -----------------------------------------------------
-- 4. SAFE, IDEMPOTENT HISTORICAL QUOTATION BACKFILL
-- Links any unlinked quotes with valid emails & populates customer dates/location
-- without modifying any historical quote status, amount, or timestamp.
-- -----------------------------------------------------
DO $$
DECLARE
  v_row RECORD;
  v_cust RECORD;
  v_email TEXT;
BEGIN
  FOR v_row IN
    SELECT q.id,
           LOWER(TRIM(COALESCE(NULLIF(q.requester_email, ''), NULLIF(q.guest_email, '')))) AS email,
           COALESCE(NULLIF(TRIM(q.requester_name), ''), NULLIF(TRIM(q.guest_name), '')) AS name,
           COALESCE(NULLIF(TRIM(q.requester_phone), ''), NULLIF(TRIM(q.guest_phone), '')) AS phone,
           NULLIF(TRIM(q.company_name), '') AS company_name,
           NULLIF(TRIM(q.gst_number), '') AS gst_number,
           NULLIF(TRIM(q.project_location), '') AS project_location,
           q.created_at
      FROM quotes q
     WHERE (q.customer_id IS NULL OR q.customer_reference IS NULL)
       AND LOWER(TRIM(COALESCE(NULLIF(q.requester_email, ''), NULLIF(q.guest_email, '')))) LIKE '%@%.%'
     ORDER BY q.created_at ASC
  LOOP
    v_email := v_row.email;

    SELECT rc.customer_id, rc.customer_reference
      INTO v_cust
      FROM resolve_or_create_customer(
        v_email,
        NULL,
        v_row.name,
        v_row.phone,
        v_row.company_name,
        v_row.gst_number,
        v_row.project_location,
        v_row.created_at
      ) rc;

    UPDATE quotes
       SET customer_id = COALESCE(customer_id, v_cust.customer_id),
           customer_reference = COALESCE(customer_reference, v_cust.customer_reference)
     WHERE id = v_row.id
       AND (customer_id IS NULL OR customer_reference IS NULL);
  END LOOP;

  -- Backfill first_enquiry_at, last_activity_at, and missing location from linked quotes
  UPDATE customers c
     SET first_enquiry_at = COALESCE(
           LEAST(c.first_enquiry_at, agg.first_quote_at),
           agg.first_quote_at,
           c.created_at
         ),
         last_activity_at = COALESCE(
           GREATEST(c.last_activity_at, agg.last_quote_at),
           agg.last_quote_at,
           c.updated_at,
           c.created_at
         ),
         location = COALESCE(NULLIF(TRIM(c.location), ''), agg.latest_location)
    FROM (
      SELECT q.customer_id,
             MIN(q.created_at) AS first_quote_at,
             MAX(GREATEST(q.created_at, COALESCE(q.updated_at, q.created_at))) AS last_quote_at,
             (
               SELECT NULLIF(TRIM(q2.project_location), '')
                 FROM quotes q2
                WHERE q2.customer_id = q.customer_id
                  AND NULLIF(TRIM(q2.project_location), '') IS NOT NULL
                ORDER BY q2.created_at DESC
                LIMIT 1
             ) AS latest_location
        FROM quotes q
       WHERE q.customer_id IS NOT NULL
       GROUP BY q.customer_id
    ) agg
   WHERE c.id = agg.customer_id;

  -- Ensure any customer without quotes still has valid dates
  UPDATE customers
     SET first_enquiry_at = COALESCE(first_enquiry_at, created_at),
         last_activity_at = COALESCE(last_activity_at, updated_at, created_at)
   WHERE first_enquiry_at IS NULL OR last_activity_at IS NULL;
END $$;

-- -----------------------------------------------------
-- 5. ROW LEVEL SECURITY ON CUSTOMERS (ADMIN ONLY)
-- -----------------------------------------------------
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access customers" ON customers;
CREATE POLICY "Service role full access customers"
  ON customers FOR ALL TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Active admins can read customers" ON customers;
CREATE POLICY "Active admins can read customers"
  ON customers FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_profiles ap
       WHERE ap.user_id = auth.uid()
         AND ap.is_active = TRUE
    )
  );

-- -----------------------------------------------------
-- 6. RBAC PERMISSION SEEDING (customers.view)
-- -----------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'admin_permissions') THEN
    INSERT INTO admin_permissions (key, name, description, module, system_protected)
    VALUES (
      'customers.view',
      'View customers directory',
      'Browse the customer directory and inspect customer quotation history.',
      'Customers',
      FALSE
    )
    ON CONFLICT (key) DO NOTHING;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'admin_roles')
       AND EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'admin_role_permissions') THEN
      INSERT INTO admin_role_permissions (role_id, permission_id)
      SELECT r.id, p.id
        FROM admin_roles r
        JOIN admin_permissions p ON p.key = 'customers.view'
       WHERE r.slug IN ('super_admin', 'admin', 'manager')
      ON CONFLICT DO NOTHING;
    END IF;
  END IF;
END $$;
