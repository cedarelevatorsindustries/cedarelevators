/**
 * Centralized URL Configuration for Cedar Elevators (Phase 1)
 *
 * Single source of truth for public site URLs, canonical URLs, email links,
 * quotation access links, and admin origins across local, preview, and production.
 */

function normalizeOrigin(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '')
  if (!trimmed) return ''
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return `https://${trimmed}`
}

/**
 * Resolves the canonical public site base URL without a trailing slash.
 *
 * Resolution order:
 * 1. NEXT_PUBLIC_SITE_URL (primary configured public URL)
 * 2. NEXT_PUBLIC_APP_URL (legacy alias)
 * 3. NEXT_PUBLIC_BASE_URL (legacy alias)
 * 4. VERCEL_URL (preview/branch deployments when explicit URL is unset)
 * 5. Environment default (https://cedarelevators.in in production, http://localhost:3000 locally)
 */
export function getSiteUrl(): string {
  const explicit =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXT_PUBLIC_BASE_URL

  if (explicit && explicit.trim()) {
    return normalizeOrigin(explicit)
  }

  if (process.env.VERCEL_ENV === 'preview' && process.env.VERCEL_URL) {
    return normalizeOrigin(process.env.VERCEL_URL)
  }

  if (process.env.VERCEL_URL && process.env.NODE_ENV !== 'production') {
    return normalizeOrigin(process.env.VERCEL_URL)
  }

  return process.env.NODE_ENV === 'production'
    ? 'https://cedarelevators.in'
    : 'http://localhost:3000'
}

/**
 * Builds an absolute URL against the public site base URL.
 */
export function getAbsoluteUrl(path = '/'): string {
  const base = getSiteUrl()
  if (!path || path === '/') return base
  const cleanPath = path.startsWith('/') ? path : `/${path}`
  return `${base}${cleanPath}`
}

/**
 * Builds a clean canonical URL (strips query parameters and hash fragments).
 */
export function getCanonicalUrl(path = '/'): string {
  const withoutQuery = (path || '/').split('?')[0].split('#')[0] || '/'
  return getAbsoluteUrl(withoutQuery)
}

/**
 * Resolves the base URL for admin routes (supports dedicated admin subdomain in production
 * or /admin path in local development and preview deployments).
 */
export function getAdminBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_ADMIN_URL?.trim()) {
    return normalizeOrigin(process.env.NEXT_PUBLIC_ADMIN_URL)
  }

  const isDevOrPreview =
    process.env.NODE_ENV === 'development' ||
    process.env.VERCEL_ENV === 'preview'

  if (!isDevOrPreview && process.env.ADMIN_DOMAIN?.trim()) {
    return normalizeOrigin(process.env.ADMIN_DOMAIN)
  }

  return `${getSiteUrl()}/admin`
}

/**
 * Resolves the origin used for server-side admin auth callback redirects.
 */
export function getAdminAuthOrigin(): string {
  if (process.env.NODE_ENV === 'development' || process.env.VERCEL_ENV === 'preview') {
    return getSiteUrl()
  }
  if (process.env.ADMIN_DOMAIN?.trim()) {
    return normalizeOrigin(process.env.ADMIN_DOMAIN)
  }
  return getSiteUrl()
}

export function getQuoteViewUrl(token: string): string {
  return getAbsoluteUrl(`/quotes/view/${encodeURIComponent(token)}`)
}

export function getQuotePdfUrl(token: string): string {
  return getAbsoluteUrl(`/api/quotes/view/${encodeURIComponent(token)}/pdf`)
}

export function getQuoteTrackUrl(): string {
  return getAbsoluteUrl('/quotes/track')
}

export function getAdminInviteUrl(token: string): string {
  return `${getAdminBaseUrl()}/invite/${encodeURIComponent(token)}`
}

export function getAdminQuoteUrl(quoteId: string): string {
  return `${getAdminBaseUrl()}/quotes/${encodeURIComponent(quoteId)}`
}
