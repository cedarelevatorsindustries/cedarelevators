-- ============================================================================
-- Migration: Cedar Elevators Services & Service Enquiries Integration
-- Date: 2026-12-08
-- Purpose:
--   1. Create public.services table and seed the 4 Cedar Elevators services
--   2. Extend public.quotes with enquiry_type ('product' | 'service'),
--      service_id, service_name, service_slug, project_requirements
--   3. Update create_quote_atomic RPC to support service enquiries while
--      preserving all existing product quote behavior
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Create public.services table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  short_description TEXT NOT NULL,
  full_description TEXT NOT NULL,
  scope_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  image_url TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_services_active_order
  ON public.services (is_active, display_order ASC);

DROP TRIGGER IF EXISTS update_services_updated_at ON public.services;
CREATE TRIGGER update_services_updated_at
  BEFORE UPDATE ON public.services
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view active services" ON public.services;
CREATE POLICY "Public can view active services"
  ON public.services FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

DROP POLICY IF EXISTS "Service role manages services" ON public.services;
CREATE POLICY "Service role manages services"
  ON public.services FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Seed the 4 Cedar Elevators Services
INSERT INTO public.services (name, slug, short_description, full_description, scope_items, image_url, display_order, is_active)
VALUES
  (
    'Lift Shaft Civil Work & Entrance',
    'lift-shaft-civil-work-and-entrance',
    'Precision RCC shaft construction, plumb alignment, and landing entrance finishing engineered to elevator OEM tolerances.',
    'Cedar Elevators executes end-to-end lift shaft civil work and landing entrance preparation for residential, commercial, and industrial buildings. From pit excavation and RCC wall alignment to lintel beams, sill grooves, and architrave-ready entrance openings, every millimeter is verified against elevator OEM shaft drawings.',
    '["Pit excavation, PCC bed, and buffer foundation preparation", "RCC shaft plumb verification, chipping, and dimensional correction", "Landing door opening sizing, lintel casting, and sill groove cutting", "Machine room / headroom slab hooks, ventilation, and trap-door cutouts", "Clean masonry finishing around landing frames and entrance surrounds"]'::jsonb,
    '/images/hero/Aurora Elevator Machinery Illustration.png',
    1,
    true
  ),
  (
    'Lift Shaft Waterproofing & Whitewash',
    'lift-shaft-waterproofing-and-whitewash',
    'Multi-coat crystalline pit waterproofing, seepage sealing, and high-reflectance interior shaft whitewash.',
    'Sub-surface water ingress and dampness inside lift pits and shafts cause premature corrosion of guide rails, buffers, and electrical conduits. Our specialized waterproofing and whitewash service seals hairline cracks, applies elastomeric and crystalline waterproof membranes, and finishes the entire shaft interior in bright, dust-resistant whitewash for safe inspection and maintenance.',
    '["High-pressure cleaning and crack routing along pit walls and floor joints", "Crystalline and polymer-modified waterproofing treatment for lift pits", "Seepage arrest at construction joints and wall-to-slab junctions", "Anti-damp primer and two-coat bright whitewash across full shaft height", "Moisture inspection and pit drainage readiness check prior to erection"]'::jsonb,
    '/images/hero/Futuristic Elevator Machine Assembly.png',
    2,
    true
  ),
  (
    'Lift Shaft Electrical & Earthing',
    'lift-shaft-electrical-and-earthing',
    'Dedicated 3-phase main supply routing, shaft lighting, pit emergency stop, and copper/GI earthing systems.',
    'Reliable elevator operation depends on clean power distribution, compliant shaft illumination, and low-resistance earthing. Cedar Elevators installs dedicated main isolator panels, armored power cabling, weatherproof shaft bulkheads, pit sockets, and independent chemical or copper-plate earthing pits tested to IS/IEC safety standards.',
    '["Dedicated 3-phase + neutral isolator and MCB/RCCB distribution in machine room", "Armored power cable routing from main panel to elevator controller", "LED shaft lighting circuit with two-way switches at pit and top landing", "Pit emergency stop switch, alarm bell wiring, and 230V service socket", "Independent copper/GI earthing pit installation with earth resistance testing"]'::jsonb,
    '/images/hero/admin-hero-bg.webp',
    3,
    true
  ),
  (
    'Lift Shaft Steel Structure Work',
    'lift-shaft-steel-structure-work',
    'Custom-fabricated structural steel lift shafts, glass-ready framing, and bracket supports for retrofit and new builds.',
    'Ideal for existing buildings without a concrete shaft or modern architectural facades, Cedar Elevators designs, fabricates, and erects self-supporting structural steel lift shafts. Every column, bracings frame, and rail-bracket support is precision-welded, plumbed, and anti-corrosion coated for passenger, panoramic, or goods elevators.',
    '["Site structural survey and load-bearing baseplate foundation anchoring", "ISMB/ISMC and hollow-section steel shaft fabrication to OEM shaft loads", "Precision laser-plumbed erection with bolted/welded cross-bracing", "Integrated guide-rail bracket cleats, separator beams, and machine-room deck", "Epoxy zinc-phosphate primer and industrial weather-resistant finish coat"]'::jsonb,
    '/images/image.webp',
    4,
    true
  )
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  short_description = EXCLUDED.short_description,
  full_description = EXCLUDED.full_description,
  scope_items = EXCLUDED.scope_items,
  image_url = EXCLUDED.image_url,
  display_order = EXCLUDED.display_order,
  is_active = EXCLUDED.is_active;

-- ----------------------------------------------------------------------------
-- 2. Extend public.quotes minimally for Service Enquiries
-- ----------------------------------------------------------------------------
ALTER TABLE public.quotes
  ADD COLUMN IF NOT EXISTS enquiry_type TEXT NOT NULL DEFAULT 'product',
  ADD COLUMN IF NOT EXISTS service_id UUID REFERENCES public.services(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS service_name TEXT,
  ADD COLUMN IF NOT EXISTS service_slug TEXT,
  ADD COLUMN IF NOT EXISTS project_requirements TEXT;

DO $$ BEGIN
  ALTER TABLE public.quotes
    ADD CONSTRAINT quotes_enquiry_type_check
    CHECK (enquiry_type IN ('product', 'service'));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_quotes_enquiry_type
  ON public.quotes (enquiry_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_quotes_service_id
  ON public.quotes (service_id)
  WHERE service_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 3. Update create_quote_atomic RPC to accept optional service enquiry fields
--    while keeping all existing product quote calls 100% compatible.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_quote_atomic(
  p_name text,
  p_email text,
  p_phone text,
  p_company_name text DEFAULT NULL::text,
  p_gst_number text DEFAULT NULL::text,
  p_project_name text DEFAULT NULL::text,
  p_project_location text DEFAULT NULL::text,
  p_notes text DEFAULT NULL::text,
  p_request_type text DEFAULT 'general'::text,
  p_items jsonb DEFAULT '[]'::jsonb,
  p_access_token_hash text DEFAULT NULL::text,
  p_access_token_expires_at timestamp with time zone DEFAULT NULL::timestamp with time zone,
  p_idempotency_key text DEFAULT NULL::text,
  p_enquiry_type text DEFAULT 'product'::text,
  p_service_id uuid DEFAULT NULL::uuid,
  p_service_name text DEFAULT NULL::text,
  p_service_slug text DEFAULT NULL::text,
  p_project_requirements text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_existing RECORD;
  v_customer_id UUID;
  v_customer_ref TEXT;
  v_quote_id UUID;
  v_quote_number TEXT := NULL;
  v_enquiry_ref TEXT := NULL;
  v_items_count INTEGER := 0;
  v_item JSONB;
  v_effective_enquiry_type TEXT := CASE WHEN p_enquiry_type = 'service' THEN 'service' ELSE 'product' END;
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

  -- 3. Generate Enquiry Reference for general/service enquiries OR Quotation Number for product quotes
  IF v_effective_enquiry_type = 'service' THEN
    v_enquiry_ref := generate_daily_reference('SRV');
    v_quote_number := NULL;
  ELSIF p_request_type = 'general' THEN
    v_enquiry_ref := generate_daily_reference('ENQ');
    v_quote_number := NULL;
  ELSE
    v_quote_number := generate_daily_reference('QT');
    v_enquiry_ref := NULL;
  END IF;

  -- 4. Insert quote / enquiry header
  INSERT INTO quotes (
    customer_id,
    customer_reference,
    account_type,
    status,
    priority,
    request_type,
    enquiry_type,
    service_id,
    service_name,
    service_slug,
    project_requirements,
    quote_number,
    enquiry_reference,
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
    access_token_hash,
    access_token_expires_at,
    idempotency_key,
    currency
  )
  VALUES (
    v_customer_id,
    v_customer_ref,
    CASE WHEN COALESCE(NULLIF(TRIM(p_company_name), ''), NULL) IS NOT NULL THEN 'business' ELSE 'guest' END,
    'submitted',
    'medium',
    CASE
      WHEN p_request_type IN ('general', 'single', 'bulk') THEN p_request_type
      ELSE 'general'
    END,
    v_effective_enquiry_type,
    p_service_id,
    NULLIF(TRIM(COALESCE(p_service_name, '')), ''),
    NULLIF(TRIM(COALESCE(p_service_slug, '')), ''),
    NULLIF(TRIM(COALESCE(p_project_requirements, '')), ''),
    v_quote_number,
    v_enquiry_ref,
    p_name,
    p_email,
    p_phone,
    p_name,
    p_email,
    p_phone,
    NULLIF(TRIM(COALESCE(p_company_name, '')), ''),
    NULLIF(UPPER(TRIM(COALESCE(p_gst_number, ''))), ''),
    NULLIF(TRIM(COALESCE(p_project_name, '')), ''),
    NULLIF(TRIM(COALESCE(p_project_location, '')), ''),
    NULLIF(TRIM(COALESCE(p_notes, '')), ''),
    p_access_token_hash,
    p_access_token_expires_at,
    NULLIF(TRIM(COALESCE(p_idempotency_key, '')), ''),
    'INR'
  )
  RETURNING id INTO v_quote_id;

  -- 5. Insert quote items for product quotations
  IF v_effective_enquiry_type = 'product' AND p_items IS NOT NULL AND jsonb_typeof(p_items) = 'array' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
    LOOP
      INSERT INTO quote_items (
        quote_id,
        product_id,
        variant_id,
        product_name,
        product_sku,
        product_thumbnail,
        variant_title,
        variant_sku,
        specifications,
        quantity,
        bulk_pricing_requested
      )
      VALUES (
        v_quote_id,
        (v_item->>'product_id')::uuid,
        NULLIF(v_item->>'variant_id', '')::uuid,
        v_item->>'product_name',
        NULLIF(v_item->>'product_sku', ''),
        NULLIF(v_item->>'product_thumbnail', ''),
        NULLIF(v_item->>'variant_title', ''),
        NULLIF(v_item->>'variant_sku', ''),
        v_item->'specifications',
        GREATEST(1, COALESCE((v_item->>'quantity')::integer, 1)),
        GREATEST(1, COALESCE((v_item->>'quantity')::integer, 1)) >= 10
      );
      v_items_count := v_items_count + 1;
    END LOOP;
  END IF;

  -- 6. Audit entry
  INSERT INTO quote_audit_log (
    quote_id,
    action_type,
    actor_type,
    admin_name,
    new_status,
    notes,
    metadata
  )
  VALUES (
    v_quote_id,
    'created',
    'customer',
    p_name,
    'submitted',
    CASE
      WHEN v_effective_enquiry_type = 'service' THEN 'Service enquiry submitted via public service page'
      ELSE 'Quotation request submitted via public form'
    END,
    jsonb_build_object(
      'enquiry_type', v_effective_enquiry_type,
      'service_id', p_service_id,
      'service_name', p_service_name,
      'request_type', p_request_type,
      'items_count', v_items_count,
      'quote_number', v_quote_number,
      'enquiry_reference', v_enquiry_ref
    )
  );

  RETURN jsonb_build_object(
    'quote_id', v_quote_id,
    'quote_number', v_quote_number,
    'enquiry_reference', v_enquiry_ref,
    'customer_reference', v_customer_ref,
    'items_count', v_items_count,
    'duplicate', FALSE
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.create_quote_atomic(text, text, text, text, text, text, text, text, text, jsonb, text, timestamp with time zone, text, text, uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_quote_atomic(text, text, text, text, text, text, text, text, text, jsonb, text, timestamp with time zone, text, text, uuid, text, text, text) TO service_role;

NOTIFY pgrst, 'reload schema';
