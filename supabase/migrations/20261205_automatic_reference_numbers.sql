-- =====================================================
-- Cedar Elevators - Automatic Reference Number Generation
-- Formats:
--   SKU:                CED-[CAT]-[NUMBER]          (e.g. CED-DR-001)
--   Quotation Number:   CED-QT-[YYMMDD]-[NUMBER]    (e.g. CED-QT-261205-0001)
--   Customer Reference: CED-CUS-[NUMBER]            (e.g. CED-CUS-0001)
--   Enquiry Reference:  CED-ENQ-[YYMMDD]-[NUMBER]   (e.g. CED-ENQ-261205-0001)
-- Timezone for YYMMDD: Asia/Kolkata
-- =====================================================

-- -----------------------------------------------------
-- 0. DB-DRIVEN REFERENCE CONFIGURATION TABLE
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS reference_configs (
  ref_key TEXT PRIMARY KEY CHECK (ref_key IN ('SKU', 'QT', 'CUS', 'ENQ')),
  prefix TEXT NOT NULL,
  segment_code TEXT NOT NULL,
  padding INTEGER NOT NULL DEFAULT 4 CHECK (padding BETWEEN 2 AND 8),
  include_date BOOLEAN NOT NULL DEFAULT FALSE,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO reference_configs (ref_key, prefix, segment_code, padding, include_date, timezone)
VALUES
  ('SKU', 'CED', '',    3, FALSE, 'Asia/Kolkata'),
  ('QT',  'CED', 'QT',  4, TRUE,  'Asia/Kolkata'),
  ('CUS', 'CED', 'CUS', 4, FALSE, 'Asia/Kolkata'),
  ('ENQ', 'CED', 'ENQ', 4, TRUE,  'Asia/Kolkata')
ON CONFLICT (ref_key) DO NOTHING;

-- -----------------------------------------------------
-- 1. CATEGORY SHORT CODES & SKU SEQUENCES
-- -----------------------------------------------------
ALTER TABLE IF EXISTS categories
  ADD COLUMN IF NOT EXISTS code TEXT;

CREATE TABLE IF NOT EXISTS sku_category_counters (
  category_code TEXT PRIMARY KEY,
  last_number INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION derive_category_code(
  p_title TEXT,
  p_slug TEXT DEFAULT NULL
) RETURNS TEXT AS $$
DECLARE
  v_source TEXT;
  v_words TEXT[];
  v_code TEXT := '';
  v_w TEXT;
BEGIN
  v_source := LOWER(TRIM(COALESCE(NULLIF(p_title, ''), NULLIF(p_slug, ''), '')));
  IF v_source = '' THEN
    RETURN 'GN';
  END IF;

  -- Deterministic short codes for common Cedar Elevators categories
  IF v_source ~ 'door' THEN RETURN 'DR'; END IF;
  IF v_source ~ 'controller' THEN RETURN 'CT'; END IF;
  IF v_source ~ 'switch' THEN RETURN 'SW'; END IF;
  IF v_source ~ 'motor|traction' THEN RETURN 'MT'; END IF;
  IF v_source ~ 'cabin' THEN RETURN 'CB'; END IF;
  IF v_source ~ 'safety|governor|buffer' THEN RETURN 'SF'; END IF;
  IF v_source ~ 'sensor|reed' THEN RETURN 'SN'; END IF;
  IF v_source ~ 'indicator|display' THEN RETURN 'IN'; END IF;
  IF v_source ~ 'cable|wire|harness' THEN RETURN 'CL'; END IF;
  IF v_source ~ 'rail|guide' THEN RETURN 'GR'; END IF;
  IF v_source ~ 'brake' THEN RETURN 'BK'; END IF;
  IF v_source ~ 'rope|belt' THEN RETURN 'RP'; END IF;
  IF v_source ~ 'relay|contactor' THEN RETURN 'RL'; END IF;
  IF v_source ~ 'button|cop|lop|panel' THEN RETURN 'BT'; END IF;
  IF v_source ~ 'drive|inverter|vfd' THEN RETURN 'DV'; END IF;
  IF v_source ~ 'hydraulic' THEN RETURN 'HY'; END IF;
  IF v_source ~ 'landing' THEN RETURN 'LD'; END IF;
  IF v_source ~ 'electronic|pcb|board' THEN RETURN 'EL'; END IF;
  IF v_source ~ 'mechanical|hardware|bolt|fastener' THEN RETURN 'MC'; END IF;

  -- Fallback: initials of up to 3 words, or first 2-3 alphanumeric chars
  v_source := REGEXP_REPLACE(UPPER(v_source), '[^A-Z0-9\s]+', ' ', 'g');
  v_words := REGEXP_SPLIT_TO_ARRAY(TRIM(v_source), '\s+');

  IF ARRAY_LENGTH(v_words, 1) >= 2 THEN
    FOR i IN 1..LEAST(ARRAY_LENGTH(v_words, 1), 3) LOOP
      v_w := v_words[i];
      IF LENGTH(v_w) > 0 THEN
        v_code := v_code || SUBSTRING(v_w FROM 1 FOR 1);
      END IF;
    END LOOP;
  ELSE
    v_code := SUBSTRING(REGEXP_REPLACE(v_source, '[^A-Z0-9]', '', 'g') FROM 1 FOR 3);
  END IF;

  IF v_code IS NULL OR LENGTH(v_code) < 2 THEN
    RETURN 'GN';
  END IF;

  RETURN SUBSTRING(v_code FROM 1 FOR 4);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

CREATE OR REPLACE FUNCTION generate_next_sku(
  p_category_code TEXT DEFAULT 'GN'
) RETURNS TEXT AS $$
DECLARE
  v_code TEXT;
  v_next INTEGER;
  v_candidate TEXT;
  v_exists BOOLEAN;
  v_prefix TEXT := 'CED';
  v_padding INTEGER := 3;
BEGIN
  SELECT prefix, padding INTO v_prefix, v_padding
    FROM reference_configs WHERE ref_key = 'SKU' LIMIT 1;
  v_prefix := COALESCE(NULLIF(TRIM(v_prefix), ''), 'CED');
  v_padding := COALESCE(v_padding, 3);

  v_code := UPPER(REGEXP_REPLACE(COALESCE(p_category_code, 'GN'), '[^A-Za-z0-9]', '', 'g'));
  IF LENGTH(v_code) < 2 THEN
    v_code := 'GN';
  END IF;
  v_code := SUBSTRING(v_code FROM 1 FOR 4);

  LOOP
    INSERT INTO sku_category_counters (category_code, last_number, updated_at)
    VALUES (v_code, 1, NOW())
    ON CONFLICT (category_code) DO UPDATE
      SET last_number = sku_category_counters.last_number + 1,
          updated_at = NOW()
    RETURNING last_number INTO v_next;

    v_candidate := v_prefix || '-' || v_code || '-' || LPAD(v_next::TEXT, v_padding, '0');

    SELECT EXISTS (
      SELECT 1 FROM products WHERE sku = v_candidate
      UNION ALL
      SELECT 1 FROM product_variants WHERE sku = v_candidate
    ) INTO v_exists;

    EXIT WHEN NOT v_exists;
  END LOOP;

  RETURN v_candidate;
END;
$$ LANGUAGE plpgsql;

-- Keep legacy RPC name working if called anywhere
CREATE OR REPLACE FUNCTION generate_product_sku()
RETURNS TEXT AS $$
BEGIN
  RETURN generate_next_sku('GN');
END;
$$ LANGUAGE plpgsql;

CREATE UNIQUE INDEX IF NOT EXISTS idx_products_sku_unique
  ON products (sku) WHERE sku IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_product_variants_sku_unique
  ON product_variants (sku) WHERE sku IS NOT NULL;

-- -----------------------------------------------------
-- 2. CUSTOMERS & GLOBAL CUSTOMER REFERENCE (CED-CUS-0001)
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customers_email ON customers (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_customers_reference ON customers (customer_reference);

ALTER TABLE IF EXISTS users
  ADD COLUMN IF NOT EXISTS customer_reference TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_customer_reference_unique
  ON users (customer_reference) WHERE customer_reference IS NOT NULL;

CREATE OR REPLACE FUNCTION resolve_or_create_customer(
  p_email TEXT,
  p_clerk_user_id TEXT DEFAULT NULL,
  p_name TEXT DEFAULT NULL,
  p_phone TEXT DEFAULT NULL,
  p_company_name TEXT DEFAULT NULL,
  p_gst_number TEXT DEFAULT NULL
) RETURNS TABLE (
  customer_id UUID,
  customer_reference TEXT
) AS $$
DECLARE
  v_email TEXT;
  v_id UUID;
  v_ref TEXT;
  v_seq BIGINT;
  v_prefix TEXT := 'CED';
  v_seg TEXT := 'CUS';
  v_padding INTEGER := 4;
BEGIN
  SELECT prefix, segment_code, padding INTO v_prefix, v_seg, v_padding
    FROM reference_configs WHERE ref_key = 'CUS' LIMIT 1;
  v_prefix := COALESCE(NULLIF(TRIM(v_prefix), ''), 'CED');
  v_seg := COALESCE(NULLIF(TRIM(v_seg), ''), 'CUS');
  v_padding := COALESCE(v_padding, 4);
  v_email := LOWER(TRIM(COALESCE(p_email, '')));
  IF v_email = '' THEN
    RAISE EXCEPTION 'Customer email is required to resolve or create customer reference';
  END IF;

  -- 1. Try existing by clerk_user_id (if provided) or normalized email
  IF p_clerk_user_id IS NOT NULL AND TRIM(p_clerk_user_id) <> '' THEN
    SELECT c.id, c.customer_reference
      INTO v_id, v_ref
      FROM customers c
      WHERE c.clerk_user_id = TRIM(p_clerk_user_id)
      LIMIT 1;
  END IF;

  IF v_id IS NULL THEN
    SELECT c.id, c.customer_reference
      INTO v_id, v_ref
      FROM customers c
      WHERE LOWER(c.email) = v_email
      LIMIT 1;
  END IF;

  IF v_id IS NOT NULL THEN
    UPDATE customers
       SET clerk_user_id = COALESCE(customers.clerk_user_id, NULLIF(TRIM(p_clerk_user_id), '')),
           name = COALESCE(NULLIF(TRIM(p_name), ''), customers.name),
           phone = COALESCE(NULLIF(TRIM(p_phone), ''), customers.phone),
           company_name = COALESCE(NULLIF(TRIM(p_company_name), ''), customers.company_name),
           gst_number = COALESCE(NULLIF(TRIM(p_gst_number), ''), customers.gst_number),
           updated_at = NOW()
     WHERE id = v_id;

    RETURN QUERY SELECT v_id, v_ref;
    RETURN;
  END IF;

  -- 2. Allocate next global customer reference (concurrency-safe, DB-configured)
  LOOP
    v_seq := nextval('customer_reference_seq');
    v_ref := v_prefix || '-' || v_seg || '-' || LPAD(v_seq::TEXT, v_padding, '0');
    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM customers WHERE customers.customer_reference = v_ref
    );
  END LOOP;

  INSERT INTO customers (
    customer_reference,
    email,
    clerk_user_id,
    name,
    phone,
    company_name,
    gst_number
  )
  VALUES (
    v_ref,
    v_email,
    NULLIF(TRIM(p_clerk_user_id), ''),
    NULLIF(TRIM(p_name), ''),
    NULLIF(TRIM(p_phone), ''),
    NULLIF(TRIM(p_company_name), ''),
    NULLIF(TRIM(p_gst_number), '')
  )
  ON CONFLICT (email) DO UPDATE
    SET clerk_user_id = COALESCE(customers.clerk_user_id, EXCLUDED.clerk_user_id),
        name = COALESCE(EXCLUDED.name, customers.name),
        phone = COALESCE(EXCLUDED.phone, customers.phone),
        company_name = COALESCE(EXCLUDED.company_name, customers.company_name),
        gst_number = COALESCE(EXCLUDED.gst_number, customers.gst_number),
        updated_at = NOW()
  RETURNING customers.id, customers.customer_reference INTO v_id, v_ref;

  -- Sync to users table if matching record exists
  UPDATE users
     SET customer_reference = COALESCE(customer_reference, v_ref)
   WHERE (p_clerk_user_id IS NOT NULL AND clerk_user_id = TRIM(p_clerk_user_id))
      OR LOWER(email) = v_email;

  RETURN QUERY SELECT v_id, v_ref;
END;
$$ LANGUAGE plpgsql;

-- -----------------------------------------------------
-- 3. DAILY COUNTERS FOR QUOTATIONS (QT) & ENQUIRIES (ENQ)
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS daily_reference_counters (
  ref_type TEXT NOT NULL CHECK (ref_type IN ('QT', 'ENQ')),
  ref_date DATE NOT NULL,
  last_number INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (ref_type, ref_date)
);

CREATE OR REPLACE FUNCTION generate_daily_reference(
  p_ref_type TEXT,
  p_date DATE DEFAULT NULL
) RETURNS TEXT AS $$
DECLARE
  v_type TEXT;
  v_prefix TEXT := 'CED';
  v_seg TEXT;
  v_padding INTEGER := 4;
  v_tz TEXT := 'Asia/Kolkata';
  v_effective_date DATE;
  v_yymmdd TEXT;
  v_next INTEGER;
  v_candidate TEXT;
  v_exists BOOLEAN;
BEGIN
  v_type := UPPER(TRIM(COALESCE(p_ref_type, '')));
  IF v_type NOT IN ('QT', 'ENQ') THEN
    RAISE EXCEPTION 'Invalid daily reference type: %', p_ref_type;
  END IF;

  SELECT prefix, segment_code, padding, timezone
    INTO v_prefix, v_seg, v_padding, v_tz
    FROM reference_configs
   WHERE ref_key = v_type
   LIMIT 1;

  v_prefix := COALESCE(NULLIF(TRIM(v_prefix), ''), 'CED');
  v_seg := COALESCE(NULLIF(TRIM(v_seg), ''), v_type);
  v_padding := COALESCE(v_padding, 4);
  v_tz := COALESCE(NULLIF(TRIM(v_tz), ''), 'Asia/Kolkata');
  v_effective_date := COALESCE(p_date, (NOW() AT TIME ZONE v_tz)::DATE);
  v_yymmdd := TO_CHAR(v_effective_date, 'YYMMDD');

  LOOP
    INSERT INTO daily_reference_counters (ref_type, ref_date, last_number, updated_at)
    VALUES (v_type, v_effective_date, 1, NOW())
    ON CONFLICT (ref_type, ref_date) DO UPDATE
      SET last_number = daily_reference_counters.last_number + 1,
          updated_at = NOW()
    RETURNING last_number INTO v_next;

    v_candidate := v_prefix || '-' || v_seg || '-' || v_yymmdd || '-' || LPAD(v_next::TEXT, v_padding, '0');

    IF v_type = 'QT' THEN
      SELECT EXISTS (SELECT 1 FROM quotes WHERE quote_number = v_candidate) INTO v_exists;
    ELSE
      SELECT EXISTS (SELECT 1 FROM quotes WHERE enquiry_reference = v_candidate) INTO v_exists;
    END IF;

    EXIT WHEN NOT v_exists;
  END LOOP;

  RETURN v_candidate;
END;
$$ LANGUAGE plpgsql;

-- -----------------------------------------------------
-- 4. QUOTES TABLE EXTENSIONS & ENQUIRY CONVERSION
-- -----------------------------------------------------
ALTER TABLE IF EXISTS quotes
  ALTER COLUMN quote_number DROP NOT NULL;

ALTER TABLE IF EXISTS quotes
  ADD COLUMN IF NOT EXISTS enquiry_reference TEXT,
  ADD COLUMN IF NOT EXISTS customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS customer_reference TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_quotes_quote_number_unique
  ON quotes (quote_number) WHERE quote_number IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_quotes_enquiry_reference_unique
  ON quotes (enquiry_reference) WHERE enquiry_reference IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_quotes_customer_reference
  ON quotes (customer_reference) WHERE customer_reference IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_quotes_customer_id
  ON quotes (customer_id) WHERE customer_id IS NOT NULL;

CREATE OR REPLACE FUNCTION convert_enquiry_to_quotation(
  p_quote_id UUID
) RETURNS TEXT AS $$
DECLARE
  v_existing_qt TEXT;
  v_new_qt TEXT;
BEGIN
  SELECT quote_number
    INTO v_existing_qt
    FROM quotes
    WHERE id = p_quote_id
    FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Quote/Enquiry % not found', p_quote_id;
  END IF;

  -- Preserve existing quotation number if already assigned
  IF v_existing_qt IS NOT NULL AND TRIM(v_existing_qt) <> '' THEN
    RETURN v_existing_qt;
  END IF;

  v_new_qt := generate_daily_reference('QT');

  UPDATE quotes
     SET quote_number = v_new_qt,
         updated_at = NOW()
   WHERE id = p_quote_id;

  RETURN v_new_qt;
END;
$$ LANGUAGE plpgsql;

-- -----------------------------------------------------
-- 5. ATOMIC QUOTE / ENQUIRY SUBMISSION RPC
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

  -- 2. Resolve or create customer reference (reuses existing reference for returning email)
  SELECT rc.customer_id, rc.customer_reference
    INTO v_customer_id, v_customer_ref
    FROM resolve_or_create_customer(
      p_email,
      NULL,
      p_name,
      p_phone,
      p_company_name,
      p_gst_number
    ) rc;

  -- 3. Generate Enquiry Reference for general enquiries OR Quotation Number for product quotes
  IF p_request_type = 'general' THEN
    v_enquiry_ref := generate_daily_reference('ENQ');
    v_quote_number := NULL;
  ELSE
    v_quote_number := generate_daily_reference('QT');
    v_enquiry_ref := NULL;
  END IF;

  -- 4. Insert quote/enquiry record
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
-- 6. SAFE BACKFILL (MISSING IDENTIFIERS ONLY)
-- Never overwrites or renumbers existing historical identifiers.
-- -----------------------------------------------------
DO $$
DECLARE
  v_row RECORD;
  v_cat_code TEXT;
  v_base_code TEXT;
  v_suffix INTEGER;
  v_cust RECORD;
  v_email TEXT;
BEGIN
  -- Populate categories.code for existing categories (clean, unique short codes)
  FOR v_row IN
    SELECT id, title, slug
    FROM categories
    WHERE code IS NULL OR TRIM(code) = ''
    ORDER BY created_at ASC
  LOOP
    v_base_code := derive_category_code(v_row.title, v_row.slug);
    v_cat_code := v_base_code;
    v_suffix := 2;

    WHILE EXISTS (
      SELECT 1 FROM categories c
      WHERE c.id <> v_row.id
        AND UPPER(TRIM(c.code)) = v_cat_code
    ) LOOP
      v_cat_code := SUBSTRING(v_base_code FROM 1 FOR 3) || v_suffix::TEXT;
      v_suffix := v_suffix + 1;
    END LOOP;

    UPDATE categories
       SET code = v_cat_code
     WHERE id = v_row.id
       AND (code IS NULL OR TRIM(code) = '');
  END LOOP;

  -- Backfill missing product SKUs only (resolve category via product_categories or products.category)
  FOR v_row IN
    SELECT p.id,
           cat.title AS cat_title,
           cat.slug AS cat_slug,
           cat.code AS cat_code
    FROM products p
    LEFT JOIN LATERAL (
      SELECT c.title, c.slug, c.code
      FROM product_categories pc
      JOIN categories c ON c.id = pc.category_id
      WHERE pc.product_id = p.id
      ORDER BY pc.is_primary DESC NULLS LAST, pc.position ASC NULLS LAST, pc.created_at ASC
      LIMIT 1
    ) cat ON TRUE
    WHERE p.sku IS NULL OR TRIM(p.sku) = ''
    ORDER BY p.created_at ASC
  LOOP
    v_cat_code := COALESCE(NULLIF(TRIM(v_row.cat_code), ''), derive_category_code(v_row.cat_title, v_row.cat_slug));
    UPDATE products SET sku = generate_next_sku(v_cat_code) WHERE id = v_row.id AND (sku IS NULL OR TRIM(sku) = '');
  END LOOP;

  -- Backfill missing variant SKUs only
  FOR v_row IN
    SELECT pv.id,
           cat.title AS cat_title,
           cat.slug AS cat_slug,
           cat.code AS cat_code
    FROM product_variants pv
    LEFT JOIN LATERAL (
      SELECT c.title, c.slug, c.code
      FROM product_categories pc
      JOIN categories c ON c.id = pc.category_id
      WHERE pc.product_id = pv.product_id
      ORDER BY pc.is_primary DESC NULLS LAST, pc.position ASC NULLS LAST, pc.created_at ASC
      LIMIT 1
    ) cat ON TRUE
    WHERE pv.sku IS NULL OR TRIM(pv.sku) = ''
    ORDER BY pv.created_at ASC
  LOOP
    v_cat_code := COALESCE(NULLIF(TRIM(v_row.cat_code), ''), derive_category_code(v_row.cat_title, v_row.cat_slug));
    UPDATE product_variants SET sku = generate_next_sku(v_cat_code) WHERE id = v_row.id AND (sku IS NULL OR TRIM(sku) = '');
  END LOOP;

  -- Backfill missing customer references on existing quotes (chronological)
  FOR v_row IN
    SELECT id,
           LOWER(TRIM(COALESCE(NULLIF(requester_email, ''), NULLIF(guest_email, '')))) AS email,
           COALESCE(NULLIF(requester_name, ''), guest_name) AS name,
           COALESCE(NULLIF(requester_phone, ''), guest_phone) AS phone,
           company_name,
           gst_number
    FROM quotes
    WHERE customer_reference IS NULL
      AND COALESCE(NULLIF(TRIM(requester_email), ''), NULLIF(TRIM(guest_email), '')) IS NOT NULL
    ORDER BY created_at ASC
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
        v_row.gst_number
      ) rc;

    UPDATE quotes
       SET customer_id = v_cust.customer_id,
           customer_reference = v_cust.customer_reference
     WHERE id = v_row.id AND customer_reference IS NULL;
  END LOOP;
END $$;
