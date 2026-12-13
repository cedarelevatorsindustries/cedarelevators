-- ============================================================================
-- Migration: Extend public.services with optional primary image, gallery & FAQs
-- Date: 2026-12-13
-- Purpose:
--   1. Allow image_url to be empty/optional for typography-led hero fallbacks
--   2. Add gallery_images JSONB column (array of { url, alt?, caption? })
--   3. Add faqs JSONB column (array of { question, answer })
--   Preserves all existing service IDs, slugs, scope_items, visibility,
--   display_order, and quote/enquiry relationships.
-- ============================================================================

ALTER TABLE public.services
  ALTER COLUMN image_url DROP NOT NULL,
  ALTER COLUMN image_url SET DEFAULT '';

ALTER TABLE public.services
  ADD COLUMN IF NOT EXISTS gallery_images JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS faqs JSONB NOT NULL DEFAULT '[]'::jsonb;

NOTIFY pgrst, 'reload schema';
