-- =============================================================================
-- Migration: Stage 2 Storage Bucket Hardening (ISS-003 / ISS-004 / SEC-03)
-- Additive & Reversible — Apply to STAGING first, then Production via operator
-- =============================================================================

-- 1. ISS-003: Allow visiting-card image formats alongside PDF in private quote-documents bucket
-- Preserves public = false and 10MB file_size_limit (10485760 bytes)
UPDATE storage.buckets
SET
  public = false,
  file_size_limit = COALESCE(file_size_limit, 10485760),
  allowed_mime_types = ARRAY[
    'application/pdf',
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp'
  ]
WHERE id = 'quote-documents';

-- 2. ISS-004: Make business-documents private (public = false)
-- Verified: only referenced in dormant /profile routes (redirected to /products).
-- Legitimate server-side access continues via service_role / signed URLs.
UPDATE storage.buckets
SET
  public = false,
  file_size_limit = COALESCE(file_size_limit, 5242880),
  allowed_mime_types = ARRAY[
    'application/pdf',
    'image/jpeg',
    'image/jpg',
    'image/png'
  ]
WHERE id = 'business-documents';

-- 3. Ensure business-verification-documents remains strictly private
UPDATE storage.buckets
SET public = false
WHERE id = 'business-verification-documents';

-- 4. Remove any overly permissive public/anon SELECT policies on private document buckets
-- (Private document retrieval is strictly mediated by authorized Next.js server routes
--  using service_role / signed URLs after ownership or RBAC verification.)
DO $$
DECLARE
  pol record;
BEGIN
  FOR pol IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND cmd = 'SELECT'
      AND (
        qual ILIKE '%quote-documents%'
        OR qual ILIKE '%business-documents%'
        OR qual ILIKE '%business-verification-documents%'
      )
      AND (
        'anon' = ANY(roles)
        OR 'public' = ANY(roles)
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', pol.policyname);
  END LOOP;
END $$;
