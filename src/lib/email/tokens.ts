import { getAbsoluteUrl } from '@/lib/config/urls'

/**
 * Cedar Elevators — Transactional Email Design Tokens
 * Aesthetic: Premium Industrial Corporate Correspondence
 */
export const EMAIL_TOKENS = {
  colors: {
    primaryOrange: '#E85A24',
    primaryOrangeDark: '#D14D1B',
    primaryOrangeTint: '#FFF0E8',
    primaryOrangeBorder: '#FAD4C0',
    textMain: '#202124',
    textSecondary: '#666666',
    textMuted: '#8A8D91',
    pageBg: '#F5F5F2',
    cardBg: '#FFFFFF',
    subtleSurface: '#FAF9F6',
    border: '#E8E7E3',
    borderStrong: '#D6D4CE',
    successBg: '#F2F8F4',
    successBorder: '#BFE0CA',
    successText: '#1E5E37',
    warningBg: '#FFF9EC',
    warningBorder: '#F2D799',
    warningText: '#7C530A',
    errorBg: '#FDF3F2',
    errorBorder: '#F2C0BA',
    errorText: '#8E261C',
    darkButtonBg: '#202124',
  },
  fonts: {
    sans: 'Arial, Helvetica, sans-serif',
    mono: "'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, Courier, monospace",
  },
  radii: {
    card: '10px',
    inner: '8px',
    button: '8px',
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
