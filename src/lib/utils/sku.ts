/**
 * Shared SKU formatting, variant derivation, and smart search normalization utilities.
 * Canonical format: JC-001, JC-002, ..., JC-1000
 * Variant format  : JC-001-NC, JC-001-NO, JC-014-24V (fallback JC-014-01)
 */

const DEFAULT_VARIANT_LABELS = new Set(['DEFAULT', 'STANDARD', 'BASE', 'SINGLE'])

/**
 * Normalizes a manually entered SKU:
 * - Trims whitespace
 * - Uppercases
 * - Converts internal whitespace to hyphens
 * - Strips disallowed characters (keeps A-Z, 0-9, -, _)
 */
export function normalizeManualSku(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null
  const cleaned = raw
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '-')
    .replace(/[^A-Z0-9_-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')

  return cleaned.length > 0 ? cleaned : null
}

/**
 * Derives an option-based variant SKU from a parent product SKU and option/label.
 * Example: ("JC-001", "NC") -> "JC-001-NC"
 * Example: ("JC-014", "24V") -> "JC-014-24V"
 * Example: ("JC-014", "Default", 1) -> "JC-014-01"
 */
export function deriveVariantSkuLocal(
  parentSku: string,
  variantLabel?: string | null,
  fallbackIndex = 1
): string {
  const parent = normalizeManualSku(parentSku) || 'JC-000'
  const raw = (variantLabel || '').trim().toUpperCase()

  let token = ''
  if (!raw || DEFAULT_VARIANT_LABELS.has(raw)) {
    token = String(Math.max(1, fallbackIndex)).padStart(2, '0')
  } else {
    token = raw
      .replace(/[^A-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 12)
      .replace(/^-+|-+$/g, '')
    if (!token) {
      token = String(Math.max(1, fallbackIndex)).padStart(2, '0')
    }
  }

  return `${parent}-${token}`
}

/**
 * Builds normalized SKU search variants so queries like:
 * - "JC 001"
 * - "jc-001"
 * - "jc001"
 * - "001"
 * - "jc 001 nc"
 * all match "JC-001" / "JC-001-NC".
 */
export function buildSkuSearchPatterns(rawQuery: string, prefix = 'JC'): string[] {
  const trimmed = (rawQuery || '').trim()
  if (!trimmed) return []

  const patterns = new Set<string>([trimmed])
  const upper = trimmed.toUpperCase()

  // Replace spaces with hyphens: "JC 001" -> "JC-001", "JC 001 NC" -> "JC-001-NC"
  const hyphenated = upper.replace(/\s+/g, '-').replace(/-{2,}/g, '-')
  if (hyphenated !== trimmed) {
    patterns.add(hyphenated)
  }

  // Handle compact prefix + digits without separator: "JC001" or "JC001NC" -> "JC-001"
  const compactMatch = upper.match(new RegExp(`^${prefix}[\\s-]*(\\d+)(?:[\\s-]*([A-Z0-9]+))?$`))
  if (compactMatch) {
    const digits = compactMatch[1]
    const padded = digits.length >= 3 ? digits : digits.padStart(3, '0')
    const suffix = compactMatch[2] ? `-${compactMatch[2]}` : ''
    patterns.add(`${prefix}-${padded}${suffix}`)
    if (padded !== digits) {
      patterns.add(`${prefix}-${digits}${suffix}`)
    }
  }

  // Handle pure numeric queries like "001" or "14" -> also match "JC-001" / "JC-014"
  if (/^\d{1,5}$/.test(trimmed)) {
    const padded = trimmed.length >= 3 ? trimmed : trimmed.padStart(3, '0')
    patterns.add(`${prefix}-${padded}`)
  }

  return Array.from(patterns)
}
