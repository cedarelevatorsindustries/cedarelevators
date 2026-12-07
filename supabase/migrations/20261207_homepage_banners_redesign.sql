-- ============================================================================
-- Cedar Elevators - Homepage Banner Module Redesign
-- Additive migration for the two supported homepage placements:
--   1. 'homepage-hero' (Hero Banner)
--   2. 'shop-by-elevator-type' (Secondary Banner / Carousel)
-- ============================================================================

-- Allow title (optional heading) to be null/empty for image-only hero & secondary banners
ALTER TABLE IF EXISTS public.banners
  ALTER COLUMN title DROP NOT NULL;

-- Add CTA interaction mode for Hero Banners ('button' | 'image' | 'none')
ALTER TABLE IF EXISTS public.banners
  ADD COLUMN IF NOT EXISTS cta_type TEXT NOT NULL DEFAULT 'none';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'banners_cta_type_check'
      AND conrelid = 'public.banners'::regclass
  ) THEN
    ALTER TABLE public.banners
      ADD CONSTRAINT banners_cta_type_check
      CHECK (cta_type IN ('button', 'image', 'none'));
  END IF;
END $$;

-- Composite index for fast storefront retrieval of active banners by placement & order
CREATE INDEX IF NOT EXISTS idx_banners_placement_active_pos
  ON public.banners (placement, is_active, position, created_at DESC);
