import { getAbsoluteUrl } from '@/lib/config/urls'

/**
 * Cedar Elevators — Transactional Email Design Tokens
 * Strictly 3 colors: White (#FFFFFF), Black (#111111), Orange (#E85A24).
 */
export const EMAIL_TOKENS = {
  colors: {
    primaryOrange: '#E85A24',
    primaryOrangeDark: '#E85A24',
    primaryOrangeTint: '#FFFFFF',
    primaryOrangeBorder: '#E85A24',
    charcoal: '#111111',
    darkNavy: '#000000',
    secondaryBlue: '#111111',
    lightBlue: '#FFFFFF',
    lightBlueBorder: '#E5E5E5',
    textMain: '#111111',
    textSecondary: '#525252',
    textMuted: '#737373',
    pageBg: '#FFFFFF',
    cardBg: '#FFFFFF',
    subtleSurface: '#FFFFFF',
    border: '#E5E5E5',
    borderStrong: '#111111',
    successBg: '#FFFFFF',
    successBorder: '#111111',
    successText: '#111111',
    warningBg: '#FFFFFF',
    warningBorder: '#E85A24',
    warningText: '#111111',
    errorBg: '#FFFFFF',
    errorBorder: '#E85A24',
    errorText: '#111111',
    darkButtonBg: '#111111',
  },
  fonts: {
    sans: "'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, Helvetica, sans-serif",
    mono: "'Geist Mono', 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, Courier, monospace",
  },
  radii: {
    card: '0px',
    inner: '0px',
    button: '4px',
  },
} as const

export const EMAIL_BANNER_ASSETS = {
  sharedHeader: {
    path: '/email/action-confirmation-banner-logo.jpg',
    alt: 'CEDAR ELEVATORS INDUSTRIES',
    fallbackBg: '#071426',
    heightPx: 150,
  },
  securityOtp: {
    path: '/email/security-otp-banner-logo.jpg',
    alt: 'CEDAR ELEVATORS INDUSTRIES',
    fallbackBg: '#071426',
    heightPx: 150,
  },
  actionConfirmation: {
    path: '/email/action-confirmation-banner-logo.jpg',
    alt: 'CEDAR ELEVATORS INDUSTRIES',
    fallbackBg: '#071426',
    heightPx: 150,
  },
  commercialDocument: {
    path: '/email/action-confirmation-banner-logo.jpg',
    alt: 'CEDAR ELEVATORS INDUSTRIES',
    fallbackBg: '#071426',
    heightPx: 150,
  },
} as const

export function escapeHtml(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return ''
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

const DEFAULT_EMAIL_LOGO_URL =
  'https://res.cloudinary.com/dfjmqeigc/image/upload/v1796836260/cedar/brand/cei-icon.png'

export function getEmailLogoUrl(): string {
  return process.env.EMAIL_LOGO_URL?.trim() || DEFAULT_EMAIL_LOGO_URL
}

export function getPublicSiteUrl(path = '/'): string {
  return getAbsoluteUrl(path)
}

/**
 * Resolves an absolute URL for static email assets.
 * Uses EMAIL_ASSET_BASE_URL when configured, otherwise falls back to the canonical site URL.
 */
export function getEmailAssetUrl(assetPath: string): string {
  const cleanPath = assetPath.startsWith('/') ? assetPath : `/${assetPath}`
  const assetBase = process.env.EMAIL_ASSET_BASE_URL?.trim().replace(/\/+$/, '')
  if (assetBase) {
    return `${assetBase}${cleanPath}`
  }
  return getPublicSiteUrl(cleanPath)
}

export function formatEmailCurrencyInr(amount: number): string {
  const num = Number.isFinite(amount) ? amount : 0
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

/**
 * Normalize multi-line plain-text output for clean fallback rendering.
 */
export function normalizePlainText(lines: Array<string | null | undefined | false>): string {
  return lines
    .filter((line): line is string => typeof line === 'string')
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
