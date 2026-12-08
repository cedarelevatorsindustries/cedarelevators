-- ============================================================================
-- Cedar Elevators - JC-XXX SKU System & Existing Catalog Renumbering
-- Format:
--   Base Product SKU : JC-001, JC-002, ..., JC-999, JC-1000 (auto-expands)
--   Variant SKU      : JC-001-NC, JC-001-NO, JC-014-24V (fallback JC-014-01)
-- Configurable in reference_configs (ref_key = 'SKU'):
--   prefix = 'JC', separator = '-', padding = 3, next_number = <MAX + 1>
-- ============================================================================

-- 1. Ensure reference_configs exists with configurable separator & next_number
CREATE TABLE IF NOT EXISTS reference_configs (
  ref_key TEXT PRIMARY KEY CHECK (ref_key IN ('SKU', 'QT', 'CUS', 'ENQ')),
  prefix TEXT NOT NULL,
  segment_code TEXT NOT NULL DEFAULT '',
  padding INTEGER NOT NULL DEFAULT 3 CHECK (padding BETWEEN 2 AND 8),
  include_date BOOLEAN NOT NULL DEFAULT FALSE,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE reference_configs
  ADD COLUMN IF NOT EXISTS separator TEXT NOT NULL DEFAULT '-',
  ADD COLUMN IF NOT EXISTS next_number INTEGER NOT NULL DEFAULT 1;

INSERT INTO reference_configs (ref_key, prefix, segment_code, separator, padding, next_number, include_date, timezone)
VALUES ('SKU', 'JC', '', '-', 3, 1, FALSE, 'Asia/Kolkata')
ON CONFLICT (ref_key) DO UPDATE
  SET prefix = 'JC',
      segment_code = '',
      separator = '-',
      padding = 3,
      updated_at = NOW();

-- 2. Atomic sequential SKU generator (concurrency-safe, auto-expands at 1000+)
CREATE OR REPLACE FUNCTION generate_next_sku(
  p_category_code TEXT DEFAULT NULL
) RETURNS TEXT AS $$
DECLARE
  v_prefix TEXT := 'JC';
  v_sep TEXT := '-';
  v_padding INTEGER := 3;
  v_num INTEGER;
  v_num_str TEXT;
  v_candidate TEXT;
  v_exists BOOLEAN;
BEGIN
  -- Ensure SKU config row exists
  INSERT INTO reference_configs (ref_key, prefix, segment_code, separator, padding, next_number)
  VALUES ('SKU', 'JC', '', '-', 3, 1)
  ON CONFLICT (ref_key) DO NOTHING;

  LOOP
    UPDATE reference_configs
       SET next_number = next_number + 1,
           updated_at = NOW()
     WHERE ref_key = 'SKU'
    RETURNING prefix, separator, padding, (next_number - 1)
      INTO v_prefix, v_sep, v_padding, v_num;

    v_prefix := COALESCE(NULLIF(TRIM(v_prefix), ''), 'JC');
    v_sep := COALESCE(v_sep, '-');
    v_padding := GREATEST(2, COALESCE(v_padding, 3));

    IF LENGTH(v_num::TEXT) >= v_padding THEN
      v_num_str := v_num::TEXT;
    ELSE
      v_num_str := LPAD(v_num::TEXT, v_padding, '0');
    END IF;

    v_candidate := v_prefix || v_sep || v_num_str;

    SELECT EXISTS (
      SELECT 1 FROM products WHERE UPPER(TRIM(sku)) = UPPER(v_candidate)
      UNION ALL
      SELECT 1 FROM product_variants WHERE UPPER(TRIM(sku)) = UPPER(v_candidate)
    ) INTO v_exists;

    EXIT WHEN NOT v_exists;
  END LOOP;

  RETURN v_candidate;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION generate_product_sku()
RETURNS TEXT AS $$
BEGIN
  RETURN generate_next_sku(NULL);
END;
$$ LANGUAGE plpgsql;

-- 3. Option-based Variant SKU derivation helper (e.g. JC-001-NC, JC-014-24V, fallback JC-014-01)
CREATE OR REPLACE FUNCTION derive_variant_sku(
  p_parent_sku TEXT,
  p_variant_label TEXT DEFAULT NULL,
  p_fallback_index INTEGER DEFAULT 1
) RETURNS TEXT AS $$
DECLARE
  v_parent TEXT;
  v_raw TEXT;
  v_token TEXT;
  v_candidate TEXT;
  v_suffix INTEGER := 2;
  v_exists BOOLEAN;
BEGIN
  v_parent := UPPER(TRIM(COALESCE(p_parent_sku, '')));
  IF v_parent = '' THEN
    v_parent := generate_next_sku(NULL);
  END IF;

  v_raw := UPPER(TRIM(COALESCE(p_variant_label, '')));
  IF v_raw = '' OR v_raw IN ('DEFAULT', 'STANDARD', 'BASE', 'SINGLE') THEN
    v_token := LPAD(GREATEST(1, COALESCE(p_fallback_index, 1))::TEXT, 2, '0');
  ELSE
    -- Keep alphanumeric tokens joined with hyphens, max 12 chars
    v_token := REGEXP_REPLACE(v_raw, '[^A-Z0-9]+', '-', 'g');
    v_token := TRIM(BOTH '-' FROM v_token);
    v_token := LEFT(v_token, 12);
    v_token := TRIM(BOTH '-' FROM v_token);
    IF v_token = '' THEN
      v_token := LPAD(GREATEST(1, COALESCE(p_fallback_index, 1))::TEXT, 2, '0');
    END IF;
  END IF;

  v_candidate := v_parent || '-' || v_token;

  LOOP
    SELECT EXISTS (
      SELECT 1 FROM products WHERE UPPER(TRIM(sku)) = UPPER(v_candidate)
      UNION ALL
      SELECT 1 FROM product_variants WHERE UPPER(TRIM(sku)) = UPPER(v_candidate)
    ) INTO v_exists;

    EXIT WHEN NOT v_exists;
    v_candidate := v_parent || '-' || v_token || '-' || v_suffix::TEXT;
    v_suffix := v_suffix + 1;
  END LOOP;

  RETURN v_candidate;
END;
$$ LANGUAGE plpgsql;

-- 4. Renumber all existing products sequentially (JC-001 -> JC-NNN) ordered by created_at ASC
--    and derive variant SKUs (JC-XXX-<OPTION> / JC-XXX-01) cleanly without collisions.
DO $$
DECLARE
  v_prod RECORD;
  v_var RECORD;
  v_counter INTEGER := 0;
  v_new_sku TEXT;
  v_var_idx INTEGER;
  v_var_label TEXT;
  v_new_var_sku TEXT;
  v_opt_vals TEXT;
BEGIN
  -- Stage 1: Temporary unique placeholders to prevent swap collisions during renumbering
  UPDATE products
     SET sku = '__RENUM_' || id::TEXT
   WHERE sku IS NOT NULL;

  UPDATE product_variants
     SET sku = '__RENUM_V_' || id::TEXT
   WHERE sku IS NOT NULL;

  -- Stage 2: Assign sequential JC-001, JC-002, ... ordered by created_at ASC, id ASC
  FOR v_prod IN
    SELECT id
      FROM products
     ORDER BY created_at ASC NULLS LAST, id ASC
  LOOP
    v_counter := v_counter + 1;
    IF LENGTH(v_counter::TEXT) >= 3 THEN
      v_new_sku := 'JC-' || v_counter::TEXT;
    ELSE
      v_new_sku := 'JC-' || LPAD(v_counter::TEXT, 3, '0');
    END IF;

    UPDATE products
       SET sku = v_new_sku
     WHERE id = v_prod.id;

    -- Derive variant SKUs for this product
    v_var_idx := 0;
    FOR v_var IN
      SELECT id, name, variant_title, options
        FROM product_variants
       WHERE product_id = v_prod.id
       ORDER BY created_at ASC NULLS LAST, id ASC
    LOOP
      v_var_idx := v_var_idx + 1;

      v_opt_vals := NULL;
      IF v_var.options IS NOT NULL AND jsonb_typeof(v_var.options) = 'object' THEN
        SELECT STRING_AGG(value, '-')
          INTO v_opt_vals
          FROM jsonb_each_text(v_var.options)
         WHERE NULLIF(TRIM(value), '') IS NOT NULL;
      END IF;

      v_var_label := COALESCE(
        NULLIF(TRIM(v_opt_vals), ''),
        NULLIF(TRIM(v_var.variant_title), ''),
        NULLIF(TRIM(v_var.name), '')
      );

      v_new_var_sku := derive_variant_sku(v_new_sku, v_var_label, v_var_idx);

      UPDATE product_variants
         SET sku = v_new_var_sku
       WHERE id = v_var.id;
    END LOOP;
  END LOOP;

  -- Stage 3: Advance reference_configs.next_number to MAX + 1
  UPDATE reference_configs
     SET next_number = GREATEST(1, v_counter + 1),
         updated_at = NOW()
   WHERE ref_key = 'SKU';
END $$;

-- 5. Case-insensitive uniqueness indexes on SKUs
CREATE UNIQUE INDEX IF NOT EXISTS idx_products_sku_upper_unique
  ON products (UPPER(TRIM(sku)))
  WHERE sku IS NOT NULL AND TRIM(sku) <> '';

CREATE UNIQUE INDEX IF NOT EXISTS idx_product_variants_sku_upper_unique
  ON product_variants (UPPER(TRIM(sku)))
  WHERE sku IS NOT NULL AND TRIM(sku) <> '';
