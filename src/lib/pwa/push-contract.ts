/**
 * Future-Ready Admin Web Push Contracts & Safe Path Validation (Preparation Only).
 *
 * NOTE: No Web Push subscriptions, permission requests, VAPID keys, or event
 * triggers are active. These types and helpers keep the Admin PWA boundary and
 * safe notification deep-link rules aligned for a future phase.
 */

export type FutureAdminPushEventType =
  | 'quote_request'
  | 'quote_issued'
  | 'payment_recorded'
  | 'deal_completed'
  | 'quote_email_failed'
  | 'stock_insufficient'

export interface FutureAdminPushPayload {
  /** Generic event classification (no customer PII, emails, phones, or amounts) */
  type: FutureAdminPushEventType
  /** Generic operational alert title (e.g. "New quotation request") */
  title: string
  /** Non-sensitive summary body */
  body: string
  /** Approved internal admin path to open on notificationclick */
  targetPath: string
  /** Deduplication tag used as Web Notification `tag` */
  tag: string
  /** ISO timestamp of event emission */
  occurredAt: string
}

export const APPROVED_ADMIN_PUSH_PREFIXES = [
  '/quotes',
  '/orders',
  '/inventory',
  '/products',
  '/activity-log',
  '/settings',
] as const

/**
 * Validates that a notification click destination resolves strictly to an approved
 * internal Admin path and normalizes between `admin.cedarelevators.in` (`/quotes/...`)
 * and path-based localhost/preview (`/admin/quotes/...`).
 */
export function resolveApprovedAdminPushPath(
  rawPath: string | null | undefined,
  isAdminSubdomain: boolean
): string {
  const fallback = isAdminSubdomain ? '/quotes' : '/admin/quotes'
  if (!rawPath || typeof rawPath !== 'string') return fallback

  const trimmed = rawPath.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return fallback

  const strippedAdminPrefix = trimmed.startsWith('/admin/')
    ? trimmed.slice('/admin'.length)
    : trimmed === '/admin'
      ? '/'
      : trimmed

  const pathnameOnly = strippedAdminPrefix.split(/[?#]/)[0]
  const isApproved =
    pathnameOnly === '/' ||
    APPROVED_ADMIN_PUSH_PREFIXES.some(
      (prefix) => pathnameOnly === prefix || pathnameOnly.startsWith(`${prefix}/`)
    )

  if (!isApproved) return fallback

  return isAdminSubdomain
    ? strippedAdminPrefix
    : strippedAdminPrefix === '/'
      ? '/admin'
      : `/admin${strippedAdminPrefix}`
}
