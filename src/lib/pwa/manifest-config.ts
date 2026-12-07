import type { MetadataRoute } from 'next'

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1'])

/**
 * Extracts normalized lowercase hostname without port from request headers/URL.
 */
export function normalizeHostname(rawHost: string | null | undefined): string {
  if (!rawHost) return ''
  return rawHost.split(',')[0].trim().split(':')[0].toLowerCase()
}

/**
 * Returns true when the incoming request targets the dedicated Admin host
 * (`admin.cedarelevators.in`, `admin.localhost`, or configured `ADMIN_DOMAIN`).
 */
export function isAdminHost(rawHost: string | null | undefined): boolean {
  const host = normalizeHostname(rawHost)
  if (!host) return false

  const configuredAdminDomain = normalizeHostname(
    (process.env.ADMIN_DOMAIN || 'admin.cedarelevators.in').replace(/^https?:\/\//, '')
  )

  return (
    host === 'admin.localhost' ||
    host === 'admin.cedarelevators.in' ||
    Boolean(configuredAdminDomain && host === configuredAdminDomain)
  )
}

export function isLocalOrPreviewHost(rawHost: string | null | undefined): boolean {
  const host = normalizeHostname(rawHost)
  return LOCAL_HOSTNAMES.has(host) || process.env.VERCEL_ENV === 'preview' || host.endsWith('.vercel.app')
}

export function getStorefrontManifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Cedar Elevators',
    short_name: 'Cedar',
    description:
      'Shop quality elevator components and spare parts. Find safety gear, controllers, door operators, and more for elevator maintenance and installation.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#FFFFFF',
    theme_color: '#F97316',
    orientation: 'portrait-primary',
    icons: [
      {
        src: '/web-app-manifest-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/web-app-manifest-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/storefront-maskable-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icons/storefront-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    categories: ['business', 'shopping'],
    lang: 'en-IN',
    dir: 'ltr',
  }
}

export function getAdminManifest(isSubdomain: boolean): MetadataRoute.Manifest {
  const entryPath = isSubdomain ? '/' : '/admin'

  return {
    id: entryPath,
    name: 'Cedar Admin',
    short_name: 'Cedar Admin',
    description:
      'Cedar Elevators internal administration portal for catalog, quotations, banners, and operations.',
    start_url: entryPath,
    scope: entryPath,
    display: 'standalone',
    background_color: '#1E2420',
    theme_color: '#1E2420',
    orientation: 'any',
    icons: [
      {
        src: '/icons/admin-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/admin-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/admin-maskable-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icons/admin-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    lang: 'en-IN',
    dir: 'ltr',
  }
}
