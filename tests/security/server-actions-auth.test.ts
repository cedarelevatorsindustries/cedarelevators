import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockRequirePermission = vi.fn()
const mockRequireAdmin = vi.fn()
const mockResolveAdminAccess = vi.fn()
const mockCreateAdminClient = vi.fn()

vi.mock('@/lib/auth/rbac-server', () => ({
  requirePermission: (...args: any[]) => mockRequirePermission(...args),
  resolveAdminAccess: (...args: any[]) => mockResolveAdminAccess(...args),
}))

vi.mock('@/lib/auth/require-admin', () => ({
  requireAdmin: (...args: any[]) => mockRequireAdmin(...args),
}))

vi.mock('@/lib/supabase/server', () => ({
  createAdminClient: (...args: any[]) => mockCreateAdminClient(...args),
  createServerSupabaseClient: vi.fn(),
  createClerkSupabaseClient: vi.fn(),
}))

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}))

import { createBannerSlide, updateBannerSlide, deleteBannerSlide, reorderBannerSlides } from '@/lib/actions/banner-slides'
import { createApplication, updateApplication, deleteApplication } from '@/lib/actions/applications'
import { createCollection, updateCollection, deleteCollection, toggleCollectionStatus } from '@/lib/actions/collections'
import { createElevatorType, updateElevatorType, deleteElevatorType } from '@/lib/actions/elevator-types'
import { createSubcategory, updateSubcategory, deleteSubcategory } from '@/lib/actions/subcategories'
import { upsertPolicyAction, updatePolicyStatusAction } from '@/lib/actions/policies-cms'
import { updateWarrantyHeroAction, deleteWarrantyCoverageAction } from '@/lib/actions/warranty-cms'
import { updateHeroAction, deleteItemAction } from '@/lib/actions/why-choose-cms'
import { createCMSPage, updateCMSPage, deleteCMSPage, duplicateCMSPage } from '@/lib/actions/admin-cms'
import { generateSKU, generateVariantSKU } from '@/lib/actions/sku-generator'

interface ActionCase {
  name: string
  permission: string
  invoke: () => Promise<any>
  expectDenied: (res: any) => void
}

const ACTION_MATRIX: ActionCase[] = [
  {
    name: 'banner-slides.createBannerSlide',
    permission: 'cms.homepage',
    invoke: () => createBannerSlide('b-1', { image_url: 'https://example.com/a.jpg', sort_order: 0 }),
    expectDenied: (res) => expect(res.success).toBe(false),
  },
  {
    name: 'banner-slides.updateBannerSlide',
    permission: 'cms.homepage',
    invoke: () => updateBannerSlide('s-1', { sort_order: 1 }),
    expectDenied: (res) => expect(res.success).toBe(false),
  },
  {
    name: 'banner-slides.deleteBannerSlide',
    permission: 'cms.homepage',
    invoke: () => deleteBannerSlide('s-1'),
    expectDenied: (res) => expect(res.success).toBe(false),
  },
  {
    name: 'banner-slides.reorderBannerSlides',
    permission: 'cms.homepage',
    invoke: () => reorderBannerSlides('b-1', ['s-1', 's-2']),
    expectDenied: (res) => expect(res.success).toBe(false),
  },
  {
    name: 'applications.createApplication',
    permission: 'catalogue.applications',
    invoke: () => createApplication({ name: 'Test', slug: 'test' } as any),
    expectDenied: (res) => expect(res.success).toBe(false),
  },
  {
    name: 'applications.updateApplication',
    permission: 'catalogue.applications',
    invoke: () => updateApplication('a-1', { name: 'Updated' }),
    expectDenied: (res) => expect(res.success).toBe(false),
  },
  {
    name: 'applications.deleteApplication',
    permission: 'catalogue.applications',
    invoke: () => deleteApplication('a-1'),
    expectDenied: (res) => expect(res.success).toBe(false),
  },
  {
    name: 'collections.createCollection',
    permission: 'catalogue.collections',
    invoke: () => createCollection({ name: 'Test', slug: 'test' } as any),
    expectDenied: (res) => expect(res.success).toBe(false),
  },
  {
    name: 'collections.updateCollection',
    permission: 'catalogue.collections',
    invoke: () => updateCollection('c-1', { title: 'Updated' } as any),
    expectDenied: (res) => expect(res.success).toBe(false),
  },
  {
    name: 'collections.deleteCollection',
    permission: 'catalogue.collections',
    invoke: () => deleteCollection('c-1'),
    expectDenied: (res) => expect(res.success).toBe(false),
  },
  {
    name: 'collections.toggleCollectionStatus',
    permission: 'catalogue.collections',
    invoke: () => toggleCollectionStatus('c-1'),
    expectDenied: (res) => expect(res.success).toBe(false),
  },
  {
    name: 'elevator-types.createElevatorType',
    permission: 'catalogue.elevator_types',
    invoke: () => createElevatorType({ name: 'Passenger', slug: 'passenger' } as any),
    expectDenied: (res) => expect(res.success).toBe(false),
  },
  {
    name: 'elevator-types.updateElevatorType',
    permission: 'catalogue.elevator_types',
    invoke: () => updateElevatorType('et-1', { title: 'Freight' } as any),
    expectDenied: (res) => expect(res.success).toBe(false),
  },
  {
    name: 'elevator-types.deleteElevatorType',
    permission: 'catalogue.elevator_types',
    invoke: () => deleteElevatorType('et-1'),
    expectDenied: (res) => expect(res.success).toBe(false),
  },
  {
    name: 'subcategories.createSubcategory',
    permission: 'catalogue.categories',
    invoke: () => createSubcategory({ name: 'Sub', slug: 'sub', parent_id: 'cat-1' } as any),
    expectDenied: (res) => expect(res.success).toBe(false),
  },
  {
    name: 'subcategories.updateSubcategory',
    permission: 'catalogue.categories',
    invoke: () => updateSubcategory('sub-1', { name: 'Sub 2' }),
    expectDenied: (res) => expect(res.success).toBe(false),
  },
  {
    name: 'subcategories.deleteSubcategory',
    permission: 'catalogue.categories',
    invoke: () => deleteSubcategory('sub-1'),
    expectDenied: (res) => expect(res.success).toBe(false),
  },
  {
    name: 'policies-cms.upsertPolicyAction',
    permission: 'cms.policies',
    invoke: () => upsertPolicyAction('privacy' as any, { title: 'Privacy', content: [], last_updated: '2026-12-08' }),
    expectDenied: (res) => expect(res.error).toBeTruthy(),
  },
  {
    name: 'policies-cms.updatePolicyStatusAction',
    permission: 'cms.policies',
    invoke: () => updatePolicyStatusAction('privacy' as any, 'published' as any),
    expectDenied: (res) => expect(res.error).toBeTruthy(),
  },
  {
    name: 'warranty-cms.updateWarrantyHeroAction',
    permission: 'cms.about_why_choose',
    invoke: () => updateWarrantyHeroAction({ title: 'W', description: 'D' }),
    expectDenied: (res) => expect(res.error).toBeTruthy(),
  },
  {
    name: 'warranty-cms.deleteWarrantyCoverageAction',
    permission: 'cms.about_why_choose',
    invoke: () => deleteWarrantyCoverageAction('wc-1'),
    expectDenied: (res) => expect(res.error).toBeTruthy(),
  },
  {
    name: 'why-choose-cms.updateHeroAction',
    permission: 'cms.about_why_choose',
    invoke: () => updateHeroAction({ title: 'Hero', description: 'Desc' }),
    expectDenied: (res) => expect(res.error).toBeTruthy(),
  },
  {
    name: 'why-choose-cms.deleteItemAction',
    permission: 'cms.about_why_choose',
    invoke: () => deleteItemAction('item-1'),
    expectDenied: (res) => expect(res.error).toBeTruthy(),
  },
  {
    name: 'admin-cms.createCMSPage',
    permission: 'cms.website',
    invoke: () => createCMSPage({ slug: 'test', title: 'Test', content: {} } as any),
    expectDenied: (res) => expect(res.success).toBe(false),
  },
  {
    name: 'admin-cms.updateCMSPage',
    permission: 'cms.website',
    invoke: () => updateCMSPage('p-1', { title: 'Updated' }),
    expectDenied: (res) => expect(res.success).toBe(false),
  },
  {
    name: 'admin-cms.deleteCMSPage',
    permission: 'cms.website',
    invoke: () => deleteCMSPage('p-1'),
    expectDenied: (res) => expect(res.success).toBe(false),
  },
  {
    name: 'admin-cms.duplicateCMSPage',
    permission: 'cms.website',
    invoke: () => duplicateCMSPage('p-1'),
    expectDenied: (res) => expect(res.success).toBe(false),
  },
]

describe('D3. Privileged Server Action Authorization (ISS-002 / SEC-02)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  for (const actionCase of ACTION_MATRIX) {
    describe(actionCase.name, () => {
      it('rejects unauthenticated callers BEFORE calling createAdminClient', async () => {
        mockRequirePermission.mockResolvedValueOnce({
          authorized: false,
          status: 401,
          error: 'Unauthorized: Authentication required',
        })

        const res = await actionCase.invoke()
        actionCase.expectDenied(res)
        expect(mockRequirePermission).toHaveBeenCalledWith(actionCase.permission)
        expect(mockCreateAdminClient).not.toHaveBeenCalled()
      })

      it('rejects authenticated users lacking required permission BEFORE calling createAdminClient', async () => {
        mockRequirePermission.mockResolvedValueOnce({
          authorized: false,
          status: 403,
          error: `Forbidden: Missing required permission (${actionCase.permission})`,
        })

        const res = await actionCase.invoke()
        actionCase.expectDenied(res)
        expect(mockCreateAdminClient).not.toHaveBeenCalled()
      })
    })
  }

  describe('sku-generator privileged actions', () => {
    it('rejects unauthenticated generateSKU / generateVariantSKU before DB access', async () => {
      mockRequireAdmin.mockResolvedValue({
        authorized: false,
        status: 401,
        error: 'Unauthorized: Authentication required',
      })

      await expect(generateSKU()).rejects.toThrow(/Unauthorized/)
      await expect(generateVariantSKU('JC-001', 'NC')).rejects.toThrow(/Unauthorized/)
      expect(mockCreateAdminClient).not.toHaveBeenCalled()
    })

    it('rejects authenticated staff lacking products.create / products.edit', async () => {
      mockRequireAdmin.mockResolvedValue({
        authorized: true,
        adminUser: { id: 'a-1', role: 'staff' },
      })
      mockResolveAdminAccess.mockResolvedValue({
        isSuperAdmin: false,
        permissions: ['products.view'],
      })

      await expect(generateSKU()).rejects.toThrow(/Forbidden/)
      expect(mockCreateAdminClient).not.toHaveBeenCalled()
    })
  })
})
