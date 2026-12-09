import { describe, expect, it } from 'vitest'
import {
  evaluateVariantMatch,
  matchVariantsForQuery,
  getParentSkuMatchScore,
  resolveInitialVariantSelection,
} from '@/lib/utils/variant-search'

const sampleVariants = [
  {
    id: 'v-100',
    name: '100 × 20 × 8',
    variant_title: '100 × 20 × 8',
    sku: 'JC-078-100X20X8',
    options: { Dimensions: '100 × 20 × 8 mm', Material: 'Cast Iron' },
    status: 'active',
  },
  {
    id: 'v-120',
    name: '120 × 20 × 8',
    variant_title: '120 × 20 × 8',
    sku: 'JC-078-120X20X8',
    options: { Dimensions: '120 × 20 × 8 mm', Material: 'Steel' },
    status: 'active',
  },
  {
    id: 'v-150',
    name: '150 × 25 × 10',
    variant_title: '150 × 25 × 10',
    sku: 'JC-078-150X25X10',
    options: { Dimensions: '150 × 25 × 10 mm', Color: 'Black' },
    status: 'active',
  },
]

describe('variant-search helpers', () => {
  it('matches exact variant SKU case-insensitively and with spaces', () => {
    const m = evaluateVariantMatch(sampleVariants[0], '  jc-078-100x20x8  ')
    expect(m).not.toBeNull()
    expect(m?.id).toBe('v-100')
    expect(m?.matchType).toBe('exact_sku')
    expect(m?.sku).toBe('JC-078-100X20X8')
  })

  it('matches partial variant SKU across multiple variants', () => {
    const matches = matchVariantsForQuery(sampleVariants, 'JC-078')
    expect(matches).toHaveLength(3)
    expect(matches.every((m) => m.matchType === 'partial_sku')).toBe(true)
  })

  it('ranks exact variant SKU ahead of partial SKU matches', () => {
    const matches = matchVariantsForQuery(sampleVariants, 'JC-078-120X20X8')
    expect(matches).toHaveLength(1)
    expect(matches[0].id).toBe('v-120')
    expect(matches[0].matchType).toBe('exact_sku')
  })

  it('matches variant name', () => {
    const matches = matchVariantsForQuery(sampleVariants, '150 × 25 × 10')
    expect(matches).toHaveLength(1)
    expect(matches[0].id).toBe('v-150')
    expect(matches[0].matchType).toBe('name')
  })

  it('matches variant attributes (options JSONB)', () => {
    const matches = matchVariantsForQuery(sampleVariants, 'Cast Iron')
    expect(matches).toHaveLength(1)
    expect(matches[0].id).toBe('v-100')
    expect(matches[0].matchType).toBe('attribute')
    expect(matches[0].attributes).toContainEqual({ key: 'Material', value: 'Cast Iron' })
  })

  it('returns empty for non-matching invalid SKU', () => {
    const matches = matchVariantsForQuery(sampleVariants, 'INVALID-SKU-99999')
    expect(matches).toHaveLength(0)
  })

  it('ranks exact parent SKU above partial parent SKU', () => {
    expect(getParentSkuMatchScore('GS-001', 'gs-001')).toBeGreaterThan(
      getParentSkuMatchScore('GS-001-ALT', 'gs-001')
    )
  })

  it('resolves initial PDP variant selection from ?variant= or ?sku=', () => {
    const byId = resolveInitialVariantSelection(sampleVariants, 'v-120')
    expect(byId.initialVariant?.id).toBe('v-120')
    expect(byId.initialOptions).toEqual({
      Dimensions: '120 × 20 × 8 mm',
      Material: 'Steel',
    })

    const bySku = resolveInitialVariantSelection(sampleVariants, undefined, 'jc-078-150x25x10')
    expect(bySku.initialVariant?.id).toBe('v-150')
    expect(bySku.initialOptions).toEqual({
      Dimensions: '150 × 25 × 10 mm',
      Color: 'Black',
    })
  })
})
