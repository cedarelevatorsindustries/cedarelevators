/**
 * Dedicated cryptographic secret resolver for guest quotation OTP hashing
 * and signed pending-upload session cookies.
 *
 * Security invariants (ISS-008 / SEC-06):
 * - NEVER reuses SUPABASE_SERVICE_ROLE_KEY.
 * - Requires at least 32 characters (~256 bits of entropy) in production.
 * - Fails closed in production when unset or too short.
 */

const MIN_SECRET_LENGTH = 32
const DEV_ONLY_FALLBACK = 'cedar-local-dev-only-guest-quote-secret-32chars-min'

function isProductionRuntime(): boolean {
  return (
    process.env.NODE_ENV === 'production' ||
    process.env.VERCEL_ENV === 'production'
  )
}

export function getGuestQuoteSecret(): string {
  const configured = process.env.GUEST_QUOTE_SECRET?.trim()

  if (configured && configured.length >= MIN_SECRET_LENGTH) {
    return configured
  }

  if (isProductionRuntime()) {
    throw new Error(
      'GUEST_QUOTE_SECRET must be configured with at least 32 characters in production.'
    )
  }

  if (configured && configured.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `GUEST_QUOTE_SECRET must be at least ${MIN_SECRET_LENGTH} characters.`
    )
  }

  return DEV_ONLY_FALLBACK
}
