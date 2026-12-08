import { describe, it, expect, afterEach } from 'vitest'
import { calculateQuoteLineItem, calculateQuoteTotals } from '@/lib/utils/quote-pricing'
import {
  isValidTransition,
  isIssuedQuoteStatus,
  canIssueQuoteStatus,
  isTerminalState,
  isQuoteLocked,
} from '@/lib/quote-state-machine'
import {
  normalizeManualSku,
  deriveVariantSkuLocal,
  buildSkuSearchPatterns,
} from '@/lib/utils/sku'
import {
  ALL_PERMISSION_KEYS,
  BUILTIN_ROLE_DEFAULTS,
  PROTECTED_SYSTEM_PERMISSIONS,
  getPermissionDefinition,
} from '@/lib/auth/permissions'
import { hasRolePermission } from '@/lib/auth/require-admin'
import { getGuestQuoteSecret } from '@/lib/auth/guest-quote-secret'
import { signSessionId, verifySignedUploadSession } from '@/lib/media/upload-session'
import { assertStagingEnvironment } from '../../scripts/test/staging-guard'

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/

describe('D1. Core Business Logic & Security Utilities', () => {
  describe('Quote Pricing & Integer-Paise GST Calculations', () => {
    it('calculates line item with discount without floating-point drift', () => {
      const line = calculateQuoteLineItem({
        quantity: 3,
        unit_price: 199.99,
        discount_percentage: 10,
      })
      expect(line.gross_amount).toBe(599.97)
      expect(line.discount_amount).toBe(60)
      expect(line.net_amount).toBe(539.97)
    })

    it('clamps invalid negative prices, zero quantities, and >100% discounts safely', () => {
      const line = calculateQuoteLineItem({
        quantity: 0,
        unit_price: -500,
        discount_percentage: 150,
      })
      expect(line.quantity).toBe(1)
      expect(line.unit_price).toBe(0)
      expect(line.discount_percentage).toBe(100)
      expect(line.net_amount).toBe(0)
    })

    it('calculates multi-item subtotal, overall percentage discount, and 18% GST accurately', () => {
      const summary = calculateQuoteTotals({
        items: [
          { quantity: 2, unit_price: 10000, discount_percentage: 0 },
          { quantity: 5, unit_price: 2000, discount_percentage: 10 },
        ],
        overallDiscountType: 'percentage',
        overallDiscountValue: 5,
        taxEnabled: true,
        taxRate: 18,
      })
      // Subtotal = 20000 + 10000 = 30000
      // Item discount = 1000 -> afterItem = 29000
      // Overall 5% discount = 1450 -> taxable = 27550
      // GST 18% of 27550 = 4959 -> grandTotal = 32509
      expect(summary.subtotal).toBe(30000)
      expect(summary.item_discount_total).toBe(1000)
      expect(summary.overall_discount_amount).toBe(1450)
      expect(summary.discount_total).toBe(2450)
      expect(summary.taxable_amount).toBe(27550)
      expect(summary.tax_total).toBe(4959)
      expect(summary.grand_total).toBe(32509)
    })

    it('disables tax cleanly when taxEnabled is false', () => {
      const summary = calculateQuoteTotals({
        items: [{ quantity: 1, unit_price: 5000 }],
        taxEnabled: false,
        taxRate: 18,
      })
      expect(summary.tax_total).toBe(0)
      expect(summary.grand_total).toBe(5000)
    })
  })

  describe('Quote State Machine Transitions', () => {
    it('allows valid forward lifecycle transitions and revision reissue', () => {
      expect(isValidTransition('submitted', 'reviewing')).toBe(true)
      expect(isValidTransition('reviewing', 'quoted')).toBe(true)
      expect(isValidTransition('quoted', 'quoted')).toBe(true)
      expect(isValidTransition('quoted', 'converted')).toBe(true)
      expect(isValidTransition('quoted', 'expired')).toBe(true)
    })

    it('blocks invalid transitions from terminal states', () => {
      expect(isValidTransition('rejected', 'quoted')).toBe(false)
      expect(isValidTransition('converted', 'reviewing')).toBe(false)
      expect(isValidTransition('expired', 'quoted')).toBe(false)
      expect(isTerminalState('rejected')).toBe(true)
      expect(isTerminalState('converted')).toBe(true)
      expect(isTerminalState('expired')).toBe(true)
      expect(isQuoteLocked('converted')).toBe(true)
      expect(isQuoteLocked('reviewing')).toBe(false)
    })

    it('identifies issued and issuable quote statuses accurately', () => {
      expect(isIssuedQuoteStatus('quoted')).toBe(true)
      expect(isIssuedQuoteStatus('approved')).toBe(true)
      expect(isIssuedQuoteStatus('submitted')).toBe(false)
      expect(canIssueQuoteStatus('reviewing')).toBe(true)
      expect(canIssueQuoteStatus('draft')).toBe(false)
      expect(canIssueQuoteStatus('rejected')).toBe(false)
    })
  })

  describe('SKU Normalization, Variant Derivation & Search Patterns', () => {
    it('normalizes manual SKUs cleanly', () => {
      expect(normalizeManualSku('  jc 001  ')).toBe('JC-001')
      expect(normalizeManualSku('jc--014/nc')).toBe('JC-014-NC')
      expect(normalizeManualSku('   ')).toBeNull()
      expect(normalizeManualSku(null)).toBeNull()
    })

    it('derives variant SKUs from option labels or fallback index', () => {
      expect(deriveVariantSkuLocal('JC-001', 'NC')).toBe('JC-001-NC')
      expect(deriveVariantSkuLocal('JC-014', '24V')).toBe('JC-014-24V')
      expect(deriveVariantSkuLocal('JC-014', 'Default', 1)).toBe('JC-014-01')
      expect(deriveVariantSkuLocal('JC-014', '', 3)).toBe('JC-014-03')
    })

    it('builds smart search patterns matching JC 001, jc-001, jc001, and 001', () => {
      expect(buildSkuSearchPatterns('JC 001')).toContain('JC-001')
      expect(buildSkuSearchPatterns('jc001')).toContain('JC-001')
      expect(buildSkuSearchPatterns('001')).toContain('JC-001')
      expect(buildSkuSearchPatterns('14')).toContain('JC-014')
      expect(buildSkuSearchPatterns('jc 001 nc')).toContain('JC-001-NC')
    })
  })

  describe('Indian GSTIN Validation', () => {
    it('accepts valid 15-character GSTINs and rejects malformed values', () => {
      expect(GSTIN_REGEX.test('33AABCU9603R1ZM')).toBe(true)
      expect(GSTIN_REGEX.test('29AAACC1206D1ZB')).toBe(true)
      expect(GSTIN_REGEX.test('33AABCU9603R1')).toBe(false)
      expect(GSTIN_REGEX.test('INVALID-GSTIN-00')).toBe(false)
      expect(GSTIN_REGEX.test('33aabcu9603r1zm')).toBe(false)
    })
  })

  describe('RBAC Role Hierarchy & Permission Registry', () => {
    it('enforces strict role hierarchy ordering', () => {
      expect(hasRolePermission('super_admin', 'admin')).toBe(true)
      expect(hasRolePermission('admin', 'manager')).toBe(true)
      expect(hasRolePermission('manager', 'staff')).toBe(true)
      expect(hasRolePermission('staff', 'manager')).toBe(false)
      expect(hasRolePermission('manager', 'super_admin')).toBe(false)
    })

    it('protects system role-management permissions from non-super-admin defaults', () => {
      expect(PROTECTED_SYSTEM_PERMISSIONS.has('team.roles.create')).toBe(true)
      expect(PROTECTED_SYSTEM_PERMISSIONS.has('team.roles.manage_permissions')).toBe(true)
      expect(BUILTIN_ROLE_DEFAULTS.super_admin.permissions).toEqual(ALL_PERMISSION_KEYS)
      expect(BUILTIN_ROLE_DEFAULTS.admin.permissions).not.toContain('team.roles.create')
      expect(BUILTIN_ROLE_DEFAULTS.staff.permissions).not.toContain('products.create')
      expect(getPermissionDefinition('customers.view')?.module).toBe('Customers')
    })
  })

  describe('Guest Quote Secret Fail-Closed & Signed Upload Session (ISS-008)', () => {
    const originalEnv = { ...process.env }

    afterEach(() => {
      process.env = { ...originalEnv }
    })

    it('fails closed in production when GUEST_QUOTE_SECRET is missing or too short', () => {
      ;(process.env as Record<string, string | undefined>).NODE_ENV = 'production'
      delete process.env.GUEST_QUOTE_SECRET
      process.env.SUPABASE_SERVICE_ROLE_KEY = 'should-never-be-reused-as-hmac-secret-key-12345'

      expect(() => getGuestQuoteSecret()).toThrow(/GUEST_QUOTE_SECRET/)

      process.env.GUEST_QUOTE_SECRET = 'too-short-secret'
      expect(() => getGuestQuoteSecret()).toThrow(/GUEST_QUOTE_SECRET/)

      process.env.GUEST_QUOTE_SECRET = 'a'.repeat(32)
      expect(getGuestQuoteSecret()).toBe('a'.repeat(32))
    })

    it('signs upload sessions and rejects tampered cookies', () => {
      process.env.GUEST_QUOTE_SECRET = '0123456789abcdef0123456789abcdef'
      const signed = signSessionId('pending-abc-123')
      expect(verifySignedUploadSession(signed)).toBe('pending-abc-123')
      expect(verifySignedUploadSession(`${signed}tampered`)).toBeNull()
      expect(verifySignedUploadSession('pending-abc-123.invalid-sig')).toBeNull()
      expect(verifySignedUploadSession(undefined)).toBeNull()
    })
  })

  describe('Staging Environment Safety Guard (Phase B)', () => {
    const originalEnv = { ...process.env }

    afterEach(() => {
      process.env = { ...originalEnv }
    })

    it('refuses to run without explicit CEDAR_ALLOW_STAGING_SEED=true', () => {
      delete process.env.CEDAR_ALLOW_STAGING_SEED
      expect(() => assertStagingEnvironment()).toThrow(/SAFETY BLOCK/)
    })

    it('refuses to run against the Production Supabase project ref', () => {
      process.env.CEDAR_ALLOW_STAGING_SEED = 'true'
      process.env.APPROVED_STAGING_SUPABASE_REF = 'hbkdbrxzqaraarivudej'
      process.env.STAGING_SUPABASE_URL = 'https://hbkdbrxzqaraarivudej.supabase.co'
      process.env.STAGING_SUPABASE_ANON_KEY = 'anon'
      process.env.STAGING_SUPABASE_SERVICE_ROLE_KEY = 'service'
      expect(() => assertStagingEnvironment()).toThrow(/Production/)
    })

    it('allows execution only for explicitly approved non-production staging ref', () => {
      process.env.CEDAR_ALLOW_STAGING_SEED = 'true'
      process.env.APPROVED_STAGING_SUPABASE_REF = 'cedarstagingref123'
      process.env.STAGING_SUPABASE_URL = 'https://cedarstagingref123.supabase.co'
      process.env.STAGING_SUPABASE_ANON_KEY = 'staging-anon'
      process.env.STAGING_SUPABASE_SERVICE_ROLE_KEY = 'staging-service'
      const cfg = assertStagingEnvironment()
      expect(cfg.projectRef).toBe('cedarstagingref123')
    })
  })
})
