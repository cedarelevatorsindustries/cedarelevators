-- =============================================================================
-- Migration: Stage 2.6 Staging Schema Parity (Additive, Schema-Only, Zero Data)
-- Generated from read-only Production pg_catalog metadata introspection.
-- Resolves historical migration drift for all active application tables,
-- columns, RLS enablement, and critical RPCs.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public."admin_invites" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "email" text,
  "role" text,
  "token_hash" text,
  "invited_by" uuid,
  "expires_at" timestamp with time zone,
  "used_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now(),
  "updated_at" timestamp with time zone DEFAULT now(),
  "target_role_slug" text,
  PRIMARY KEY ("id")
);
ALTER TABLE public."admin_invites" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."admin_roles" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "name" text,
  "slug" text,
  "description" text DEFAULT ''::text NOT NULL,
  "is_system" boolean DEFAULT false NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "assignable_role_slugs" text[] DEFAULT '{}'::text[] NOT NULL,
  "created_by" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY ("id")
);
ALTER TABLE public."admin_roles" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."admin_permissions" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "key" text,
  "name" text,
  "description" text DEFAULT ''::text NOT NULL,
  "module" text,
  "system_protected" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY ("id")
);
ALTER TABLE public."admin_permissions" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."admin_role_permissions" (
  "role_id" uuid NOT NULL,
  "permission_id" uuid NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY ("role_id", "permission_id")
);
ALTER TABLE public."admin_role_permissions" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."admin_profile_roles" (
  "admin_profile_id" uuid NOT NULL,
  "role_id" uuid,
  "assigned_by" uuid,
  "assigned_at" timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY ("admin_profile_id")
);
ALTER TABLE public."admin_profile_roles" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."applications" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "title" text,
  "subtitle" text,
  "handle" text,
  "thumbnail" text,
  "banner_url" text,
  "product_card_position" text,
  "seo_meta_title" text,
  "seo_meta_description" text,
  "status" text DEFAULT 'active'::text,
  "created_at" timestamp with time zone DEFAULT now(),
  "updated_at" timestamp with time zone DEFAULT now(),
  "description" text,
  "is_active" boolean DEFAULT true,
  "metadata" jsonb DEFAULT '{}'::jsonb,
  "Badge" text,
  PRIMARY KEY ("id")
);
ALTER TABLE public."applications" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."application_categories" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "application_id" uuid,
  "category_id" uuid,
  "sort_order" integer DEFAULT 0,
  "created_at" timestamp with time zone DEFAULT now(),
  PRIMARY KEY ("id")
);
ALTER TABLE public."application_categories" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."category_subcategories" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "category_id" uuid,
  "subcategory_id" uuid,
  "sort_order" integer DEFAULT 0,
  "created_at" timestamp with time zone DEFAULT now(),
  "updated_at" timestamp with time zone DEFAULT now(),
  PRIMARY KEY ("id")
);
ALTER TABLE public."category_subcategories" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."product_categories" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "product_id" uuid,
  "category_id" uuid,
  "created_at" timestamp with time zone DEFAULT now(),
  "is_primary" boolean DEFAULT false,
  "position" integer DEFAULT 0,
  "updated_at" timestamp with time zone DEFAULT now(),
  PRIMARY KEY ("id")
);
ALTER TABLE public."product_categories" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."product_subcategories" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "product_id" uuid,
  "subcategory_id" uuid,
  "created_at" timestamp with time zone DEFAULT now(),
  PRIMARY KEY ("id")
);
ALTER TABLE public."product_subcategories" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."product_types" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "product_id" uuid,
  "type_id" uuid,
  "created_at" timestamp with time zone DEFAULT now(),
  "position" integer DEFAULT 0,
  PRIMARY KEY ("id")
);
ALTER TABLE public."product_types" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."customers" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "customer_reference" text,
  "email" text,
  "clerk_user_id" text,
  "name" text,
  "phone" text,
  "company_name" text,
  "gst_number" text,
  "location" text,
  "first_enquiry_at" timestamp with time zone,
  "last_activity_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY ("id")
);
ALTER TABLE public."customers" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."inventory_items" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "variant_id" uuid,
  "warehouse_id" uuid,
  "quantity" integer DEFAULT 0 NOT NULL,
  "reserved" integer DEFAULT 0 NOT NULL,
  "available_quantity" integer,
  "low_stock_threshold" integer DEFAULT 10,
  "last_restock_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now(),
  "updated_at" timestamp with time zone DEFAULT now(),
  PRIMARY KEY ("id")
);
ALTER TABLE public."inventory_items" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."quote_admin_responses" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "quote_id" uuid,
  "response_note" text,
  "responded_by" text,
  "responded_at" timestamp with time zone DEFAULT now(),
  PRIMARY KEY ("id")
);
ALTER TABLE public."quote_admin_responses" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."quote_email_verifications" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "email_normalized" text,
  "email_hash" text,
  "code_hash" text,
  "expires_at" timestamp with time zone,
  "attempts" integer DEFAULT 0 NOT NULL,
  "max_attempts" integer DEFAULT 5 NOT NULL,
  "consumed_at" timestamp with time zone,
  "ip_address" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY ("id")
);
ALTER TABLE public."quote_email_verifications" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."quote_guest_sessions" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "session_token_hash" text,
  "email_normalized" text,
  "email_hash" text,
  "expires_at" timestamp with time zone,
  "revoked_at" timestamp with time zone,
  "last_used_at" timestamp with time zone,
  "ip_address" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY ("id")
);
ALTER TABLE public."quote_guest_sessions" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."quote_notifications" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "quote_id" uuid,
  "revision_number" integer,
  "event_type" text,
  "recipient_email" text,
  "subject" text,
  "status" text DEFAULT 'pending'::text NOT NULL,
  "attempts" integer DEFAULT 0 NOT NULL,
  "provider_message_id" text,
  "last_error" text,
  "payload" jsonb DEFAULT '{}'::jsonb,
  "dedupe_key" text,
  "sent_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY ("id")
);
ALTER TABLE public."quote_notifications" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."quote_revisions" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "quote_id" uuid,
  "revision_number" integer,
  "status" text DEFAULT 'issued'::text NOT NULL,
  "subtotal" numeric(12,2) DEFAULT 0 NOT NULL,
  "discount_total" numeric(12,2) DEFAULT 0 NOT NULL,
  "taxable_amount" numeric(12,2) DEFAULT 0 NOT NULL,
  "tax_rate" numeric(5,2) DEFAULT 0 NOT NULL,
  "tax_total" numeric(12,2) DEFAULT 0 NOT NULL,
  "grand_total" numeric(12,2) DEFAULT 0 NOT NULL,
  "currency" text DEFAULT 'INR'::text NOT NULL,
  "valid_until" timestamp with time zone,
  "terms_and_conditions" text,
  "customer_message" text,
  "company_snapshot" jsonb,
  "customer_snapshot" jsonb,
  "items_snapshot" jsonb,
  "pdf_storage_bucket" text,
  "pdf_storage_path" text,
  "pdf_size_bytes" integer,
  "pdf_sha256" text,
  "issued_by" uuid,
  "issued_by_name" text,
  "issued_at" timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY ("id")
);
ALTER TABLE public."quote_revisions" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."policies" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "policy_type" text,
  "title" text,
  "last_updated" date DEFAULT CURRENT_DATE NOT NULL,
  "content" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "status" text DEFAULT 'draft'::text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now(),
  "updated_at" timestamp with time zone DEFAULT now(),
  PRIMARY KEY ("id")
);
ALTER TABLE public."policies" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."warranty_hero" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "title" text DEFAULT 'Warranty Information'::text NOT NULL,
  "description" text DEFAULT 'Peace of mind included. Simple, transparent coverage for your components.'::text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now(),
  "updated_at" timestamp with time zone DEFAULT now(),
  PRIMARY KEY ("id")
);
ALTER TABLE public."warranty_hero" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."warranty_period" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "months" integer DEFAULT 12 NOT NULL,
  "warranty_type" text DEFAULT 'Limited Manufacturing Warranty'::text NOT NULL,
  "applies_to" text DEFAULT 'All Cedar Components'::text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now(),
  "updated_at" timestamp with time zone DEFAULT now(),
  PRIMARY KEY ("id")
);
ALTER TABLE public."warranty_period" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."warranty_coverage" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "level_type" text DEFAULT 'category'::text NOT NULL,
  "reference_id" uuid,
  "reference_name" text,
  "duration" text DEFAULT '1 Year'::text NOT NULL,
  "coverage_text" text DEFAULT ''::text NOT NULL,
  "sort_order" integer DEFAULT 0,
  "created_at" timestamp with time zone DEFAULT now(),
  "updated_at" timestamp with time zone DEFAULT now(),
  PRIMARY KEY ("id")
);
ALTER TABLE public."warranty_coverage" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."warranty_claim_steps" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "step_number" integer DEFAULT 1 NOT NULL,
  "title" text,
  "description" text,
  "sort_order" integer DEFAULT 0,
  "created_at" timestamp with time zone DEFAULT now(),
  "updated_at" timestamp with time zone DEFAULT now(),
  PRIMARY KEY ("id")
);
ALTER TABLE public."warranty_claim_steps" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."documents" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "title" text,
  "product_id" text,
  "category" text,
  "type" text,
  "file_url" text,
  "version" text,
  "updated_at" timestamp with time zone DEFAULT now(),
  PRIMARY KEY ("id")
);
ALTER TABLE public."documents" ENABLE ROW LEVEL SECURITY;

-- Additive missing columns on existing tables
ALTER TABLE public."admin_profiles" ADD COLUMN IF NOT EXISTS "display_name" text;
ALTER TABLE public."admin_profiles" ADD COLUMN IF NOT EXISTS "avatar_url" text;
ALTER TABLE public."categories" ADD COLUMN IF NOT EXISTS "title" text;
ALTER TABLE public."categories" ADD COLUMN IF NOT EXISTS "handle" text;
ALTER TABLE public."categories" ADD COLUMN IF NOT EXISTS "thumbnail" text;
ALTER TABLE public."categories" ADD COLUMN IF NOT EXISTS "banner_url" text;
ALTER TABLE public."categories" ADD COLUMN IF NOT EXISTS "categories_card_position" integer;
ALTER TABLE public."categories" ADD COLUMN IF NOT EXISTS "seo_meta_title" text;
ALTER TABLE public."categories" ADD COLUMN IF NOT EXISTS "seo_meta_description" text;
ALTER TABLE public."collections" ADD COLUMN IF NOT EXISTS "collection_type" character varying(50) DEFAULT 'general'::character varying;
ALTER TABLE public."collections" ADD COLUMN IF NOT EXISTS "is_business_only" boolean DEFAULT false;
ALTER TABLE public."collections" ADD COLUMN IF NOT EXISTS "display_order" integer DEFAULT 0;
ALTER TABLE public."collections" ADD COLUMN IF NOT EXISTS "show_in_guest" boolean DEFAULT true;
ALTER TABLE public."collections" ADD COLUMN IF NOT EXISTS "status" character varying DEFAULT 'draft'::character varying;
ALTER TABLE public."elevator_types" ADD COLUMN IF NOT EXISTS "title" character varying(100);
ALTER TABLE public."elevator_types" ADD COLUMN IF NOT EXISTS "subtitle" text;
ALTER TABLE public."elevator_types" ADD COLUMN IF NOT EXISTS "card_position" character varying(20) DEFAULT 'image-top'::character varying;
ALTER TABLE public."elevator_types" ADD COLUMN IF NOT EXISTS "default_sort" character varying(20) DEFAULT 'newest'::character varying;
ALTER TABLE public."elevator_types" ADD COLUMN IF NOT EXISTS "status" character varying(20) DEFAULT 'active'::character varying;
ALTER TABLE public."elevator_types" ADD COLUMN IF NOT EXISTS "visibility" character varying(20) DEFAULT 'public'::character varying;
ALTER TABLE public."elevator_types" ADD COLUMN IF NOT EXISTS "meta_title" character varying(255);
ALTER TABLE public."elevator_types" ADD COLUMN IF NOT EXISTS "meta_description" text;
ALTER TABLE public."product_applications" ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid();
ALTER TABLE public."product_applications" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now();
ALTER TABLE public."product_variants" ADD COLUMN IF NOT EXISTS "options" jsonb DEFAULT '{}'::jsonb;
ALTER TABLE public."product_variants" ADD COLUMN IF NOT EXISTS "variant_title" text;
ALTER TABLE public."products" ADD COLUMN IF NOT EXISTS "thumbnail_url" text;
ALTER TABLE public."products" ADD COLUMN IF NOT EXISTS "allow_backorders" boolean DEFAULT false;
ALTER TABLE public."products" ADD COLUMN IF NOT EXISTS "track_inventory" boolean DEFAULT true;
ALTER TABLE public."products" ADD COLUMN IF NOT EXISTS "bulk_pricing_available" boolean DEFAULT false;
ALTER TABLE public."products" ADD COLUMN IF NOT EXISTS "bulk_pricing_note" text;
ALTER TABLE public."products" ADD COLUMN IF NOT EXISTS "taxable" boolean DEFAULT true;
ALTER TABLE public."products" ADD COLUMN IF NOT EXISTS "meta_title" text;
ALTER TABLE public."products" ADD COLUMN IF NOT EXISTS "meta_description" text;
ALTER TABLE public."quote_attachments" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now();
ALTER TABLE public."quote_audit_log" ADD COLUMN IF NOT EXISTS "admin_id" text;
ALTER TABLE public."quote_audit_log" ADD COLUMN IF NOT EXISTS "actor_type" text DEFAULT 'system'::text;
ALTER TABLE public."quote_invoice_items" ADD COLUMN IF NOT EXISTS "quote_item_id" uuid;
ALTER TABLE public."quote_invoice_items" ADD COLUMN IF NOT EXISTS "product_name" text;
ALTER TABLE public."quote_invoice_items" ADD COLUMN IF NOT EXISTS "sku" text;
ALTER TABLE public."quote_invoice_items" ADD COLUMN IF NOT EXISTS "variant_title" text;
ALTER TABLE public."quote_invoice_items" ADD COLUMN IF NOT EXISTS "unit" text DEFAULT 'Unit'::text;
ALTER TABLE public."quote_invoice_items" ADD COLUMN IF NOT EXISTS "specifications" jsonb;
ALTER TABLE public."quote_invoice_items" ADD COLUMN IF NOT EXISTS "discount_percentage" numeric(5,2) DEFAULT 0;
ALTER TABLE public."quote_invoice_items" ADD COLUMN IF NOT EXISTS "discount_amount" numeric(12,2) DEFAULT 0;
ALTER TABLE public."quote_invoices" ADD COLUMN IF NOT EXISTS "status" text DEFAULT 'issued'::text;
ALTER TABLE public."quote_invoices" ADD COLUMN IF NOT EXISTS "invoice_date" timestamp with time zone DEFAULT now();
ALTER TABLE public."quote_invoices" ADD COLUMN IF NOT EXISTS "currency" text DEFAULT 'INR'::text;
ALTER TABLE public."quote_invoices" ADD COLUMN IF NOT EXISTS "subtotal" numeric(12,2) DEFAULT 0;
ALTER TABLE public."quote_invoices" ADD COLUMN IF NOT EXISTS "discount_total" numeric(12,2) DEFAULT 0;
ALTER TABLE public."quote_invoices" ADD COLUMN IF NOT EXISTS "taxable_amount" numeric(12,2) DEFAULT 0;
ALTER TABLE public."quote_invoices" ADD COLUMN IF NOT EXISTS "tax_enabled" boolean DEFAULT false;
ALTER TABLE public."quote_invoices" ADD COLUMN IF NOT EXISTS "tax_rate" numeric(5,2) DEFAULT 0;
ALTER TABLE public."quote_invoices" ADD COLUMN IF NOT EXISTS "tax_total" numeric(12,2) DEFAULT 0;
ALTER TABLE public."quote_invoices" ADD COLUMN IF NOT EXISTS "outstanding_amount" numeric(12,2) DEFAULT 0;
ALTER TABLE public."quote_invoices" ADD COLUMN IF NOT EXISTS "fulfilment_status" text DEFAULT 'pending'::text;
ALTER TABLE public."quote_invoices" ADD COLUMN IF NOT EXISTS "company_snapshot" jsonb DEFAULT '{}'::jsonb;
ALTER TABLE public."quote_invoices" ADD COLUMN IF NOT EXISTS "customer_snapshot" jsonb DEFAULT '{}'::jsonb;
ALTER TABLE public."quote_invoices" ADD COLUMN IF NOT EXISTS "terms_and_conditions" text;
ALTER TABLE public."quote_invoices" ADD COLUMN IF NOT EXISTS "notes" text;
ALTER TABLE public."quote_invoices" ADD COLUMN IF NOT EXISTS "pdf_storage_path" text;
ALTER TABLE public."quote_invoices" ADD COLUMN IF NOT EXISTS "issued_by" text;
ALTER TABLE public."quote_invoices" ADD COLUMN IF NOT EXISTS "issued_by_name" text;
ALTER TABLE public."quote_invoices" ADD COLUMN IF NOT EXISTS "issued_at" timestamp with time zone DEFAULT now();
ALTER TABLE public."quote_invoices" ADD COLUMN IF NOT EXISTS "completed_at" timestamp with time zone;
ALTER TABLE public."quote_invoices" ADD COLUMN IF NOT EXISTS "completed_by" text;
ALTER TABLE public."quote_invoices" ADD COLUMN IF NOT EXISTS "completed_by_name" text;
ALTER TABLE public."quote_items" ADD COLUMN IF NOT EXISTS "variant_title" text;
ALTER TABLE public."quote_items" ADD COLUMN IF NOT EXISTS "variant_sku" text;
ALTER TABLE public."quote_items" ADD COLUMN IF NOT EXISTS "specifications" jsonb;
ALTER TABLE public."quote_items" ADD COLUMN IF NOT EXISTS "discount_amount" numeric(12,2) DEFAULT 0;
ALTER TABLE public."quote_items" ADD COLUMN IF NOT EXISTS "tax_rate" numeric(5,2) DEFAULT 0;
ALTER TABLE public."quote_items" ADD COLUMN IF NOT EXISTS "tax_amount" numeric(12,2) DEFAULT 0;
ALTER TABLE public."quote_items" ADD COLUMN IF NOT EXISTS "line_total" numeric(12,2);
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "user_id" text;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "account_type" text;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "admin_response_message" text;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "admin_internal_notes" text;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "requester_name" text;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "requester_email" text;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "requester_phone" text;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "rejected_at" timestamp with time zone;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "checkout_enabled" boolean DEFAULT false;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "approved_pricing" jsonb;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "company_name" text;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "gst_number" text;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "project_name" text;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "project_location" text;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "request_type" text DEFAULT 'general'::text;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "currency" text DEFAULT 'INR'::text;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "overall_discount_type" text DEFAULT 'fixed'::text;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "overall_discount_value" numeric(12,2) DEFAULT 0;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "tax_rate" numeric(5,2) DEFAULT 0;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "tax_enabled" boolean DEFAULT true;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "taxable_amount" numeric(12,2) DEFAULT 0;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "terms_and_conditions" text;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "reviewing_started_at" timestamp with time zone;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "reviewing_by" uuid;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "issued_at" timestamp with time zone;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "issued_by" uuid;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "rejected_by" uuid;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "expired_at" timestamp with time zone;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "current_revision" integer DEFAULT 0;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "latest_pdf_path" text;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "access_token_hash" text;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "access_token_expires_at" timestamp with time zone;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "access_token_revoked_at" timestamp with time zone;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "idempotency_key" text;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "enquiry_reference" text;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "customer_id" uuid;
ALTER TABLE public."quotes" ADD COLUMN IF NOT EXISTS "customer_reference" text;
ALTER TABLE public."store_settings" ADD COLUMN IF NOT EXISTS "address_line1" text;
ALTER TABLE public."store_settings" ADD COLUMN IF NOT EXISTS "address_line2" text;
ALTER TABLE public."store_settings" ADD COLUMN IF NOT EXISTS "city" text;
ALTER TABLE public."store_settings" ADD COLUMN IF NOT EXISTS "state" text;
ALTER TABLE public."store_settings" ADD COLUMN IF NOT EXISTS "postal_code" text;
ALTER TABLE public."store_settings" ADD COLUMN IF NOT EXISTS "country" text DEFAULT 'India'::text;
ALTER TABLE public."store_settings" ADD COLUMN IF NOT EXISTS "business_hours" jsonb;
ALTER TABLE public."store_settings" ADD COLUMN IF NOT EXISTS "social_media" jsonb;
ALTER TABLE public."store_settings" ADD COLUMN IF NOT EXISTS "whatsapp_number" text;
ALTER TABLE public."store_settings" ADD COLUMN IF NOT EXISTS "gst_number" text;
ALTER TABLE public."store_settings" ADD COLUMN IF NOT EXISTS "secondary_phone" text;
ALTER TABLE public."store_settings" ADD COLUMN IF NOT EXISTS "default_quote_validity_days" integer DEFAULT 30;
ALTER TABLE public."store_settings" ADD COLUMN IF NOT EXISTS "quote_terms_and_conditions" text;
ALTER TABLE public."store_settings" ADD COLUMN IF NOT EXISTS "admin_notification_email" text;
ALTER TABLE public."store_settings" ADD COLUMN IF NOT EXISTS "show_product_prices" boolean DEFAULT true;
ALTER TABLE public."store_settings" ADD COLUMN IF NOT EXISTS "hidden_price_message" text DEFAULT 'Pricing available on request. Submit a quotation enquiry to receive a customized price.'::text;
ALTER TABLE public."store_settings" ADD COLUMN IF NOT EXISTS "email_sender_name" text DEFAULT 'Cedar Elevators'::text;
ALTER TABLE public."store_settings" ADD COLUMN IF NOT EXISTS "email_sender_address" text DEFAULT 'noreply@updates.cedarelevators.in'::text;
ALTER TABLE public."store_settings" ADD COLUMN IF NOT EXISTS "email_reply_to" text;
ALTER TABLE public."store_settings" ADD COLUMN IF NOT EXISTS "notify_customer_quote_confirmation" boolean DEFAULT true;
ALTER TABLE public."store_settings" ADD COLUMN IF NOT EXISTS "notify_admin_new_quote" boolean DEFAULT true;
ALTER TABLE public."store_settings" ADD COLUMN IF NOT EXISTS "notify_customer_quote_issued" boolean DEFAULT true;
ALTER TABLE public."store_settings" ADD COLUMN IF NOT EXISTS "enquiry_notification_email" text;
ALTER TABLE public."store_settings" ADD COLUMN IF NOT EXISTS "notify_customer_enquiry_confirmation" boolean DEFAULT true;
ALTER TABLE public."store_settings" ADD COLUMN IF NOT EXISTS "website_sections_meta" jsonb DEFAULT '{}'::jsonb;

-- Key unique indexes required by atomic RPCs
CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_email_unique ON public.customers (lower(email));
CREATE UNIQUE INDEX IF NOT EXISTS idx_quotes_idempotency_key_unique ON public.quotes (idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_quote_invoice_payments_idempotency_unique ON public.quote_invoice_payments (idempotency_key) WHERE idempotency_key IS NOT NULL;

-- Public read-only SELECT RLS policies for storefront catalogue & CMS tables
DROP POLICY IF EXISTS "Public read access for applications" ON public."applications";
CREATE POLICY "Public read access for applications" ON public."applications" FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Public read access for application_categories" ON public."application_categories";
CREATE POLICY "Public read access for application_categories" ON public."application_categories" FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Public read access for category_subcategories" ON public."category_subcategories";
CREATE POLICY "Public read access for category_subcategories" ON public."category_subcategories" FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Public read access for product_categories" ON public."product_categories";
CREATE POLICY "Public read access for product_categories" ON public."product_categories" FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Public read access for product_subcategories" ON public."product_subcategories";
CREATE POLICY "Public read access for product_subcategories" ON public."product_subcategories" FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Public read access for product_types" ON public."product_types";
CREATE POLICY "Public read access for product_types" ON public."product_types" FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Public read access for policies" ON public."policies";
CREATE POLICY "Public read access for policies" ON public."policies" FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Public read access for warranty_hero" ON public."warranty_hero";
CREATE POLICY "Public read access for warranty_hero" ON public."warranty_hero" FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Public read access for warranty_period" ON public."warranty_period";
CREATE POLICY "Public read access for warranty_period" ON public."warranty_period" FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Public read access for warranty_coverage" ON public."warranty_coverage";
CREATE POLICY "Public read access for warranty_coverage" ON public."warranty_coverage" FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Public read access for warranty_claim_steps" ON public."warranty_claim_steps";
CREATE POLICY "Public read access for warranty_claim_steps" ON public."warranty_claim_steps" FOR SELECT TO anon, authenticated USING (true);

-- Critical application RPCs (schema-only definitions from Production)
-- Function: public.complete_quote_invoice_deal
CREATE OR REPLACE FUNCTION public.complete_quote_invoice_deal(p_invoice_id uuid, p_admin_id text, p_admin_name text)
 RETURNS jsonb
 LANGUAGE plpgsql
AS $function$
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
$function$;

-- Function: public.create_quote_atomic
CREATE OR REPLACE FUNCTION public.create_quote_atomic(p_name text, p_email text, p_phone text, p_company_name text DEFAULT NULL::text, p_gst_number text DEFAULT NULL::text, p_project_name text DEFAULT NULL::text, p_project_location text DEFAULT NULL::text, p_notes text DEFAULT NULL::text, p_request_type text DEFAULT 'general'::text, p_items jsonb DEFAULT '[]'::jsonb, p_access_token_hash text DEFAULT NULL::text, p_access_token_expires_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_idempotency_key text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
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
$function$;

-- Function: public.derive_variant_sku
CREATE OR REPLACE FUNCTION public.derive_variant_sku(p_parent_sku text, p_variant_label text DEFAULT NULL::text, p_fallback_index integer DEFAULT 1)
 RETURNS text
 LANGUAGE plpgsql
AS $function$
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
$function$;

-- Function: public.get_search_suggestions
CREATE OR REPLACE FUNCTION public.get_search_suggestions(search_query text, result_limit integer DEFAULT 8)
 RETURNS TABLE(id uuid, name text, slug text, sku text, category text, price numeric, thumbnail_url text)
 LANGUAGE plpgsql
 STABLE
AS $function$
BEGIN
  RETURN QUERY
  SELECT 
    p.id,
    p.name,
    p.slug,
    p.sku,
    p.category,
    p.price,
    p.thumbnail_url
  FROM products p
  WHERE 
    p.status = 'active'
    AND (
      p.search_vector @@ plainto_tsquery('english', search_query)
      OR p.name ILIKE '%' || search_query || '%'
      OR p.sku ILIKE '%' || search_query || '%'
      OR EXISTS (SELECT 1 FROM unnest(p.tags) t WHERE t ILIKE '%' || search_query || '%')
    )
  ORDER BY 
    ts_rank(p.search_vector, plainto_tsquery('english', search_query)) DESC,
    p.name ASC
  LIMIT result_limit;
END;
$function$;

-- Function: public.increment_invoice_counter
CREATE OR REPLACE FUNCTION public.increment_invoice_counter(p_date date)
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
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
$function$;

-- Function: public.increment_quote_counter
CREATE OR REPLACE FUNCTION public.increment_quote_counter(p_date date, p_user_type text)
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_counter INTEGER;
BEGIN
    INSERT INTO quote_counters (date, user_type, last_number)
    VALUES (p_date, p_user_type, 0)
    ON CONFLICT (date, user_type) DO NOTHING;

    UPDATE quote_counters
    SET last_number = last_number + 1,
        updated_at = NOW()
    WHERE date = p_date AND user_type = p_user_type
    RETURNING last_number INTO v_counter;

    RETURN v_counter;
END;
$function$;

-- Function: public.inventory_adjust
CREATE OR REPLACE FUNCTION public.inventory_adjust(p_variant_id uuid, p_quantity_delta integer, p_reserved_delta integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  UPDATE inventory_items
  SET 
    quantity = quantity + p_quantity_delta,
    reserved = GREATEST(0, reserved + p_reserved_delta),
    updated_at = NOW()
  WHERE variant_id = p_variant_id;
END;
$function$;

-- Function: public.move_subcategory
CREATE OR REPLACE FUNCTION public.move_subcategory(p_subcategory_id uuid, p_from_category_id uuid, p_to_category_id uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
    v_result json;
BEGIN
    -- Check if the subcategory exists
    IF NOT EXISTS (SELECT 1 FROM subcategories WHERE id = p_subcategory_id) THEN
        RETURN json_build_object(
            'success', false,
            'error', 'Subcategory does not exist'
        );
    END IF;

    -- Check if target category exists
    IF NOT EXISTS (SELECT 1 FROM categories WHERE id = p_to_category_id) THEN
        RETURN json_build_object(
            'success', false,
            'error', 'Target category does not exist'
        );
    END IF;

    -- Check if relationship already exists with target category
    IF EXISTS (
        SELECT 1 FROM category_subcategories 
        WHERE category_id = p_to_category_id 
        AND subcategory_id = p_subcategory_id
    ) THEN
        RETURN json_build_object(
            'success', false,
            'error', 'Subcategory is already in target category'
        );
    END IF;

    -- Delete old relationship if from_category is specified
    IF p_from_category_id IS NOT NULL THEN
        DELETE FROM category_subcategories 
        WHERE category_id = p_from_category_id 
        AND subcategory_id = p_subcategory_id;
    END IF;

    -- Create new relationship
    INSERT INTO category_subcategories (category_id, subcategory_id, sort_order)
    VALUES (p_to_category_id, p_subcategory_id, 0)
    ON CONFLICT (category_id, subcategory_id) DO NOTHING;

    RETURN json_build_object(
        'success', true,
        'message', 'Subcategory moved successfully'
    );
EXCEPTION
    WHEN OTHERS THEN
        RETURN json_build_object(
            'success', false,
            'error', SQLERRM
        );
END;
$function$;

-- Function: public.record_quote_invoice_payment
CREATE OR REPLACE FUNCTION public.record_quote_invoice_payment(p_invoice_id uuid, p_amount_received numeric, p_payment_date date, p_payment_method text, p_reference_id text, p_internal_note text, p_idempotency_key text, p_recorded_by text, p_recorded_by_name text)
 RETURNS jsonb
 LANGUAGE plpgsql
AS $function$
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
$function$;

-- Function: public.resolve_or_create_customer
CREATE OR REPLACE FUNCTION public.resolve_or_create_customer(p_email text, p_clerk_user_id text DEFAULT NULL::text, p_name text DEFAULT NULL::text, p_phone text DEFAULT NULL::text, p_company_name text DEFAULT NULL::text, p_gst_number text DEFAULT NULL::text, p_location text DEFAULT NULL::text, p_activity_at timestamp with time zone DEFAULT now())
 RETURNS TABLE(customer_id uuid, customer_reference text)
 LANGUAGE plpgsql
AS $function$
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
     SET customer_reference = COALESCE(users.customer_reference, v_ref)
   WHERE (p_clerk_user_id IS NOT NULL AND users.clerk_user_id = TRIM(p_clerk_user_id))
      OR LOWER(TRIM(users.email)) = v_email;

  RETURN QUERY SELECT v_id, v_ref;
END;
$function$;

-- Function: public.search_products_with_tags
CREATE OR REPLACE FUNCTION public.search_products_with_tags(search_query text, result_limit integer DEFAULT 10, result_offset integer DEFAULT 0)
 RETURNS TABLE(id uuid, name text, slug text, thumbnail_url text, price numeric, sku text, short_description text, category_name text, tags text[], rank real)
 LANGUAGE plpgsql
 STABLE
AS $function$
BEGIN
    RETURN QUERY
    SELECT 
        p.id,
        p.name,
        p.slug,
        p.thumbnail_url,
        p.price,
        p.sku,
        p.short_description,
        c.title as category_name,
        COALESCE(p.tags, ARRAY[]::TEXT[]) as tags,
        ts_rank(
            to_tsvector('english', 
                COALESCE(p.name, '') || ' ' ||
                COALESCE(p.description, '') || ' ' ||
                COALESCE(p.short_description, '') || ' ' ||
                COALESCE(p.sku, '') || ' ' ||
                COALESCE(array_to_string(p.tags, ' '), '')
            ),
            to_tsquery('english', search_query)
        )::REAL as rank
    FROM products p
    LEFT JOIN product_categories pc ON p.id = pc.product_id
    LEFT JOIN categories c ON pc.category_id = c.id
    WHERE 
        p.status = 'active'
        AND to_tsvector('english', 
            COALESCE(p.name, '') || ' ' ||
            COALESCE(p.description, '') || ' ' ||
            COALESCE(p.short_description, '') || ' ' ||
            COALESCE(p.sku, '') || ' ' ||
            COALESCE(array_to_string(p.tags, ' '), '')
        ) @@ to_tsquery('english', search_query)
    GROUP BY p.id, p.name, p.slug, p.thumbnail_url, p.price, p.sku, p.short_description, c.title, p.tags
    ORDER BY rank DESC, p.name ASC
    LIMIT result_limit
    OFFSET result_offset;
END;
$function$;

-- Required PostgreSQL sequences for reference/quote/order numbering
CREATE SEQUENCE IF NOT EXISTS public.customer_reference_seq START 1;
CREATE SEQUENCE IF NOT EXISTS public.order_number_seq START 1;
CREATE SEQUENCE IF NOT EXISTS public.quote_number_seq START 1;

-- Ensure invoice_counters has canonical Production columns (date, last_number, created_at, updated_at)
ALTER TABLE public.invoice_counters ADD COLUMN IF NOT EXISTS "date" date;
ALTER TABLE public.invoice_counters ADD COLUMN IF NOT EXISTS "last_number" integer DEFAULT 0;
ALTER TABLE public.invoice_counters ADD COLUMN IF NOT EXISTS "created_at" timestamptz DEFAULT now();
ALTER TABLE public.invoice_counters ADD COLUMN IF NOT EXISTS "updated_at" timestamptz DEFAULT now();
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'invoice_counters' AND column_name = 'counter_date'
  ) THEN
    ALTER TABLE public.invoice_counters DROP CONSTRAINT IF EXISTS invoice_counters_pkey;
    ALTER TABLE public.invoice_counters ALTER COLUMN "counter_date" DROP NOT NULL;
  END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS idx_invoice_counters_date_unique ON public.invoice_counters ("date");

-- Exact unique indexes matching ON CONFLICT clauses in atomic RPCs
CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_email_exact_unique ON public.customers (email);
CREATE UNIQUE INDEX IF NOT EXISTS idx_quote_counters_date_user_type_unique ON public.quote_counters ("date", user_type);
CREATE UNIQUE INDEX IF NOT EXISTS idx_category_subcategories_pair_unique ON public.category_subcategories (category_id, subcategory_id);

-- Legacy public.users table referenced by resolve_or_create_customer RPC (RLS enabled, no anon access)
CREATE TABLE IF NOT EXISTS public.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_user_id text UNIQUE,
  email text,
  customer_reference text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.users FROM anon;

-- Reference helper functions required by create_quote_atomic
-- Function: public.generate_order_number
CREATE OR REPLACE FUNCTION public.generate_order_number()
 RETURNS text
 LANGUAGE plpgsql
AS $function$
DECLARE
  next_val BIGINT;
  order_num TEXT;
BEGIN
  next_val := nextval('order_number_seq');
  order_num := 'ORD-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || LPAD(next_val::TEXT, 6, '0');
  RETURN order_num;
END;
$function$;

-- Function: public.generate_quote_number
CREATE OR REPLACE FUNCTION public.generate_quote_number()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_date date;
    v_type_code text;
    v_seq integer;
BEGIN
  IF NEW.quote_number IS NULL THEN
    v_date := (NOW() AT TIME ZONE 'Asia/Kolkata')::date;
    v_type_code := CASE COALESCE(NEW.account_type, 'guest')
      WHEN 'individual' THEN 'IN'
      WHEN 'business' THEN 'BZ'
      ELSE 'GS'
    END;
    v_seq := public.increment_quote_counter(v_date, v_type_code);
    NEW.quote_number := 'CED-QT-' || v_type_code || '-' || to_char(v_date, 'YYMMDD') || '-' || lpad(v_seq::text, 6, '0');
  END IF;
  RETURN NEW;
END;
$function$;

-- Daily reference counters & generator required by create_quote_atomic (from 20261205_automatic_reference_numbers.sql)
CREATE TABLE IF NOT EXISTS public.daily_reference_counters (
  ref_type TEXT NOT NULL CHECK (ref_type IN ('QT', 'ENQ')),
  ref_date DATE NOT NULL,
  last_number INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (ref_type, ref_date)
);
ALTER TABLE public.daily_reference_counters ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.daily_reference_counters FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.generate_daily_reference(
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

-- Match Production nullable constraints on quotes (from 20261125_update_quote_constraints & 20261205)
ALTER TABLE public.quotes ALTER COLUMN user_type DROP NOT NULL;
ALTER TABLE public.quotes ALTER COLUMN quote_number DROP NOT NULL;

-- Match Production quotes_status_check constraint (includes 'submitted' from 20261125_update_quote_constraints)
ALTER TABLE public.quotes DROP CONSTRAINT IF EXISTS quotes_status_check;
ALTER TABLE public.quotes ADD CONSTRAINT quotes_status_check
  CHECK (status IN ('draft', 'pending', 'submitted', 'reviewing', 'quoted', 'approved', 'rejected', 'converted', 'expired'));
