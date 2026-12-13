-- Allow PDF, JPEG, PNG, and WebP uploads in the private quote-documents bucket
-- to match MEDIA_CATEGORY_CONFIG['quote-attachment'] in src/lib/media/media-config.ts.
UPDATE storage.buckets
SET allowed_mime_types = ARRAY[
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp'
]
WHERE id = 'quote-documents';
