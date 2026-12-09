import { buildSkuSearchPatterns } from '@/lib/utils/sku'

export type VariantMatchType = 'exact_sku' | 'partial_sku' | 'name' | 'attribute'

export interface MatchedVariantAttribute {
  key: string
  value: string
}

export interface MatchedVariantSummary {
  id: string
  name: string
  sku: string | null
  attributes: MatchedVariantAttribute[]
  matchType: VariantMatchType
  score: number
}

export interface SearchableVariantLike {
  id: string
  name?: string | null
  variant_title?: string | null
  title?: string | null
  sku?: string | null
  options?: Record<string, unknown> | null
  status?: string | null
}

function getScoreForMatchType(matchType: VariantMatchType): number {
  switch (matchType) {
    case 'exact_sku':
      return 400
    case 'partial_sku':
      return 300
    case 'name':
      return 200
    case 'attribute':
      return 100
  }
}

export function extractVariantAttributes(
  options: Record<string, unknown> | null | undefined
): MatchedVariantAttribute[] {
  if (!options || typeof options !== 'object') return []
  const attrs: MatchedVariantAttribute[] = []
  for (const [key, rawVal] of Object.entries(options)) {
    if (rawVal === null || rawVal === undefined) continue
    const val = String(rawVal).trim()
    if (!val) continue
    attrs.push({ key: key.trim(), value: val })
  }
  return attrs
}

/**
 * Evaluate whether a single variant matches a search query across SKU, name/title, and attributes.
 */
export function evaluateVariantMatch(
  variant: SearchableVariantLike,
  rawQuery: string
): MatchedVariantSummary | null {
  const query = rawQuery.trim()
  if (!query) return null

  if (variant.status && variant.status !== 'active') {
    return null
  }

  const lowerQuery = query.toLowerCase()
  const compactQuery = lowerQuery.replace(/[\s\-_]+/g, '')
  const skuPatterns = buildSkuSearchPatterns(query).map((p) => p.toLowerCase())

  const variantSku = (variant.sku || '').trim()
  const lowerSku = variantSku.toLowerCase()
  const compactSku = lowerSku.replace(/[\s\-_]+/g, '')

  const variantName = (
    variant.variant_title ||
    variant.name ||
    variant.title ||
    ''
  ).trim()
  const lowerName = variantName.toLowerCase()

  const attributes = extractVariantAttributes(variant.options)

  let matchType: VariantMatchType | null = null

  // 1. Exact SKU match (case-insensitive or normalized SKU)
  if (
    variantSku &&
    (lowerSku === lowerQuery ||
      (compactQuery.length >= 2 && compactSku === compactQuery) ||
      skuPatterns.some((p) => p === lowerSku))
  ) {
    matchType = 'exact_sku'
  }
  // 2. Partial SKU match
  else if (
    variantSku &&
    (lowerSku.includes(lowerQuery) ||
      (compactQuery.length >= 2 && compactSku.includes(compactQuery)) ||
      skuPatterns.some((p) => lowerSku.includes(p)))
  ) {
    matchType = 'partial_sku'
  }
  // 3. Variant name / title match
  else if (
    variantName &&
    (lowerName.includes(lowerQuery) ||
      (compactQuery.length >= 2 &&
        lowerName.replace(/[\s\-_]+/g, '').includes(compactQuery)))
  ) {
    matchType = 'name'
  }
  // 4. Variant attributes (options JSONB keys/values)
  else if (
    attributes.some(({ key, value }) => {
      const k = key.toLowerCase()
      const v = value.toLowerCase()
      const compactV = v.replace(/[\s\-_×x]+/g, '')
      const qNoMul = lowerQuery.replace(/[\s\-_×x]+/g, '')
      return (
        v.includes(lowerQuery) ||
        k.includes(lowerQuery) ||
        (qNoMul.length >= 2 && compactV.includes(qNoMul)) ||
        `${k}: ${v}`.includes(lowerQuery)
      )
    })
  ) {
    matchType = 'attribute'
  }

  if (!matchType) return null

  return {
    id: variant.id,
    name: variantName || variantSku || 'Variant',
    sku: variantSku || null,
    attributes,
    matchType,
    score: getScoreForMatchType(matchType),
  }
}

/**
 * Return all matching variants for a product sorted by match relevance (exact SKU first).
 */
export function matchVariantsForQuery(
  variants: SearchableVariantLike[] | null | undefined,
  rawQuery: string
): MatchedVariantSummary[] {
  if (!Array.isArray(variants) || variants.length === 0) return []
  const matches: MatchedVariantSummary[] = []
  for (const v of variants) {
    const m = evaluateVariantMatch(v, rawQuery)
    if (m) matches.push(m)
  }
  return matches.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
}

/**
 * Compute parent product SKU boost score for ranking search results.
 */
export function getParentSkuMatchScore(
  parentSku: string | null | undefined,
  rawQuery: string
): number {
  const query = rawQuery.trim()
  if (!query || !parentSku) return 0
  const lowerQuery = query.toLowerCase()
  const compactQuery = lowerQuery.replace(/[\s\-_]+/g, '')
  const lowerSku = parentSku.trim().toLowerCase()
  const compactSku = lowerSku.replace(/[\s\-_]+/g, '')

  if (lowerSku === lowerQuery || (compactQuery.length >= 2 && compactSku === compactQuery)) {
    return 450
  }
  if (lowerSku.includes(lowerQuery) || (compactQuery.length >= 2 && compactSku.includes(compactQuery))) {
    return 320
  }
  return 0
}

/**
 * Resolve initial variant + option selections from URL query params (?variant= or ?sku=).
 */
export function resolveInitialVariantSelection<T extends SearchableVariantLike>(
  variants: T[] | undefined | null,
  variantParam?: string,
  skuParam?: string
): { initialVariant: T | undefined; initialOptions: Record<string, string> } {
  if (!Array.isArray(variants) || variants.length === 0 || (!variantParam && !skuParam)) {
    return { initialVariant: undefined, initialOptions: {} }
  }

  const targetId = variantParam?.trim()
  const targetSku = skuParam?.trim().toLowerCase()

  const initialVariant = variants.find((v) => {
    if (targetId && v.id === targetId) return true
    if (targetSku && v.sku && v.sku.trim().toLowerCase() === targetSku) return true
    return false
  })

  if (!initialVariant?.options || typeof initialVariant.options !== 'object') {
    return { initialVariant, initialOptions: {} }
  }

  const initialOptions: Record<string, string> = {}
  for (const [key, val] of Object.entries(initialVariant.options)) {
    if (val !== null && val !== undefined) {
      initialOptions[key] = String(val)
    }
  }
  return { initialVariant, initialOptions }
}
