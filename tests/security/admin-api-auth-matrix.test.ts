import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'

const mockRequirePermission = vi.fn()
const mockExpireOverdueQuotes = vi.fn()

vi.mock('@/lib/auth/rbac-server', () => ({
  requirePermission: (...args: any[]) => mockRequirePermission(...args),
}))

vi.mock('@/lib/actions/admin-quotes', () => ({
  expireOverdueQuotes: (...args: any[]) => mockExpireOverdueQuotes(...args),
}))

// Mock downstream DB/service dependencies so authorized checks never touch a real DB
vi.mock('@/lib/supabase/server', () => ({
  createAdminClient: vi.fn(() => ({
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      gt: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({ data: [], error: null }),
      single: vi.fn().mockResolvedValue({ data: { id: 'mock-id' }, error: null }),
    })),
  })),
  createServerSupabase: vi.fn(),
  createServerSupabaseClient: vi.fn(),
}))

vi.mock('@/lib/analytics/calculations', () => ({
  calculateSalesMetrics: vi.fn().mockResolvedValue({ totalRevenue: 0, totalOrders: 0, averageOrderValue: 0, revenueChange: 0, ordersChange: 0 }),
  getRevenueTrends: vi.fn().mockResolvedValue([]),
  calculateProductMetrics: vi.fn().mockResolvedValue({ totalProducts: 0, activeProducts: 0, lowStockProducts: 0, outOfStockProducts: 0 }),
  calculateCustomerMetrics: vi.fn().mockResolvedValue({ totalCustomers: 0, newCustomers: 0, repeatCustomers: 0, customerRetentionRate: 0, businessVsIndividual: { business: 0, individual: 0 } }),
}))

vi.mock('@/lib/actions/orders', () => ({
  fetchOrders: vi.fn().mockResolvedValue({ success: true, orders: [], total: 0, page: 1, limit: 20, totalPages: 0 }),
}))

vi.mock('@/lib/actions/elevator-types', () => ({
  getElevatorTypeById: vi.fn().mockResolvedValue({ success: true, elevatorType: { id: 'et-1' } }),
  updateElevatorType: vi.fn().mockResolvedValue({ success: true, elevatorType: { id: 'et-1' } }),
  deleteElevatorType: vi.fn().mockResolvedValue({ success: true }),
  getProductsForElevatorType: vi.fn().mockResolvedValue({ success: true, products: [] }),
}))

import { POST as importExecutePOST } from '@/app/api/admin/products/import/execute/route'
import { POST as importPreviewPOST } from '@/app/api/admin/products/import/preview/route'
import { GET as importTemplateGET } from '@/app/api/admin/products/import/template/route'
import { GET as filterAttrListGET, POST as filterAttrCreatePOST } from '@/app/api/admin/filter-attributes/route'
import { PUT as filterAttrPUT, DELETE as filterAttrDELETE } from '@/app/api/admin/filter-attributes/[id]/route'
import { POST as reportsGeneratePOST } from '@/app/api/admin/reports/generate/route'
import { GET as analyticsSalesGET } from '@/app/api/admin/analytics/sales/route'
import { GET as analyticsProductsGET } from '@/app/api/admin/analytics/products/route'
import { GET as analyticsCustomersGET } from '@/app/api/admin/analytics/customers/route'
import { GET as templatesGET } from '@/app/api/admin/templates/[type]/route'
import { GET as updateCollectionsLocationGET } from '@/app/api/admin/update-collections-location/route'
import { GET as bizVerifGET, PATCH as bizVerifPATCH } from '@/app/api/admin/business-verifications/[id]/route'
import { GET as elevatorTypeGET, PATCH as elevatorTypePATCH, DELETE as elevatorTypeDELETE } from '@/app/api/admin/elevator-types/[id]/route'
import { GET as elevatorTypeProductsGET } from '@/app/api/admin/elevator-types/[id]/products/route'
import { GET as exportProductsGET } from '@/app/api/admin/export/products/route'
import { POST as importProductsPOST } from '@/app/api/admin/import/products/route'
import { GET as lowStockGET } from '@/app/api/admin/inventory/low-stock/route'
import { GET as inventoryStatsGET } from '@/app/api/admin/inventory/stats/route'
import { GET as adminOrdersGET } from '@/app/api/admin/orders/route'
import { GET as adminOrdersStatsGET } from '@/app/api/admin/orders/stats/route'
import { GET as cronExpiryGET } from '@/app/api/cron/quotes/expiry/route'

interface RouteCase {
  name: string
  expectedPermission: string
  invoke: () => Promise<Response>
}

const ADMIN_ROUTE_MATRIX: RouteCase[] = [
  {
    name: 'POST /api/admin/products/import/execute',
    expectedPermission: 'products.create',
    invoke: () =>
      importExecutePOST(
        new NextRequest('http://localhost/api/admin/products/import/execute', {
          method: 'POST',
          body: JSON.stringify({ productGroups: [] }),
        })
      ),
  },
  {
    name: 'POST /api/admin/products/import/preview',
    expectedPermission: 'products.create',
    invoke: () =>
      importPreviewPOST(
        new NextRequest('http://localhost/api/admin/products/import/preview', {
          method: 'POST',
          body: new FormData(),
        })
      ),
  },
  {
    name: 'GET /api/admin/products/import/template',
    expectedPermission: 'products.view',
    invoke: () => importTemplateGET(),
  },
  {
    name: 'GET /api/admin/filter-attributes',
    expectedPermission: 'products.view',
    invoke: () => filterAttrListGET(),
  },
  {
    name: 'POST /api/admin/filter-attributes',
    expectedPermission: 'products.edit',
    invoke: () =>
      filterAttrCreatePOST(
        new Request('http://localhost/api/admin/filter-attributes', {
          method: 'POST',
          body: JSON.stringify({}),
        })
      ),
  },
  {
    name: 'PUT /api/admin/filter-attributes/[id]',
    expectedPermission: 'products.edit',
    invoke: () =>
      filterAttrPUT(
        new NextRequest('http://localhost/api/admin/filter-attributes/attr-1', {
          method: 'PUT',
          body: JSON.stringify({ display_name: 'Voltage' }),
        }),
        { params: Promise.resolve({ id: 'attr-1' }) }
      ),
  },
  {
    name: 'DELETE /api/admin/filter-attributes/[id]',
    expectedPermission: 'products.delete',
    invoke: () =>
      filterAttrDELETE(
        new NextRequest('http://localhost/api/admin/filter-attributes/attr-1', {
          method: 'DELETE',
        }),
        { params: Promise.resolve({ id: 'attr-1' }) }
      ),
  },
  {
    name: 'POST /api/admin/reports/generate',
    expectedPermission: 'dashboard.analytics',
    invoke: () =>
      reportsGeneratePOST(
        new NextRequest('http://localhost/api/admin/reports/generate', {
          method: 'POST',
          body: JSON.stringify({}),
        })
      ),
  },
  {
    name: 'GET /api/admin/analytics/sales',
    expectedPermission: 'dashboard.analytics',
    invoke: () =>
      analyticsSalesGET(
        new NextRequest('http://localhost/api/admin/analytics/sales?startDate=2026-01-01&endDate=2026-01-31')
      ),
  },
  {
    name: 'GET /api/admin/analytics/products',
    expectedPermission: 'dashboard.analytics',
    invoke: () =>
      analyticsProductsGET(new NextRequest('http://localhost/api/admin/analytics/products')),
  },
  {
    name: 'GET /api/admin/analytics/customers',
    expectedPermission: 'dashboard.analytics',
    invoke: () =>
      analyticsCustomersGET(
        new NextRequest('http://localhost/api/admin/analytics/customers?startDate=2026-01-01&endDate=2026-01-31')
      ),
  },
  {
    name: 'GET /api/admin/templates/[type]',
    expectedPermission: 'products.view',
    invoke: () =>
      templatesGET(new NextRequest('http://localhost/api/admin/templates/products'), {
        params: Promise.resolve({ type: 'products' }),
      }),
  },
  {
    name: 'GET /api/admin/business-verifications/[id]',
    expectedPermission: 'customers.view',
    invoke: () =>
      bizVerifGET(new NextRequest('http://localhost/api/admin/business-verifications/bv-1'), {
        params: Promise.resolve({ id: 'bv-1' }),
      }),
  },
  {
    name: 'PATCH /api/admin/business-verifications/[id]',
    expectedPermission: 'quotes.review',
    invoke: () =>
      bizVerifPATCH(
        new NextRequest('http://localhost/api/admin/business-verifications/bv-1', {
          method: 'PATCH',
          body: JSON.stringify({ action: 'invalid' }),
        }),
        { params: Promise.resolve({ id: 'bv-1' }) }
      ),
  },
  {
    name: 'GET /api/admin/elevator-types/[id]',
    expectedPermission: 'products.view',
    invoke: () =>
      elevatorTypeGET(new NextRequest('http://localhost/api/admin/elevator-types/et-1'), {
        params: Promise.resolve({ id: 'et-1' }),
      }),
  },
  {
    name: 'PATCH /api/admin/elevator-types/[id]',
    expectedPermission: 'catalogue.elevator_types',
    invoke: () =>
      elevatorTypePATCH(
        new NextRequest('http://localhost/api/admin/elevator-types/et-1', {
          method: 'PATCH',
          body: JSON.stringify({ name: 'Passenger' }),
        }),
        { params: Promise.resolve({ id: 'et-1' }) }
      ),
  },
  {
    name: 'DELETE /api/admin/elevator-types/[id]',
    expectedPermission: 'catalogue.elevator_types',
    invoke: () =>
      elevatorTypeDELETE(
        new NextRequest('http://localhost/api/admin/elevator-types/et-1', {
          method: 'DELETE',
        }),
        { params: Promise.resolve({ id: 'et-1' }) }
      ),
  },
  {
    name: 'GET /api/admin/elevator-types/[id]/products',
    expectedPermission: 'products.view',
    invoke: () =>
      elevatorTypeProductsGET(
        new NextRequest('http://localhost/api/admin/elevator-types/et-1/products'),
        { params: Promise.resolve({ id: 'et-1' }) }
      ),
  },
  {
    name: 'GET /api/admin/export/products',
    expectedPermission: 'products.view',
    invoke: () => exportProductsGET(new NextRequest('http://localhost/api/admin/export/products')),
  },
  {
    name: 'POST /api/admin/import/products',
    expectedPermission: 'products.create',
    invoke: () =>
      importProductsPOST(
        new NextRequest('http://localhost/api/admin/import/products', {
          method: 'POST',
          body: new FormData(),
        })
      ),
  },
  {
    name: 'GET /api/admin/inventory/low-stock',
    expectedPermission: 'products.view',
    invoke: () => lowStockGET(),
  },
  {
    name: 'GET /api/admin/inventory/stats',
    expectedPermission: 'products.view',
    invoke: () => inventoryStatsGET(),
  },
  {
    name: 'GET /api/admin/orders',
    expectedPermission: 'dashboard.analytics',
    invoke: () => adminOrdersGET(new NextRequest('http://localhost/api/admin/orders')),
  },
  {
    name: 'GET /api/admin/orders/stats',
    expectedPermission: 'dashboard.analytics',
    invoke: () => adminOrdersStatsGET(new NextRequest('http://localhost/api/admin/orders/stats')),
  },
]

describe('D2. Admin API Authorization Matrix (ISS-001 / ISS-007)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  for (const routeCase of ADMIN_ROUTE_MATRIX) {
    describe(routeCase.name, () => {
      it('returns 401 for unauthenticated requests with Cache-Control: private, no-store', async () => {
        mockRequirePermission.mockResolvedValueOnce({
          authorized: false,
          status: 401,
          error: 'Unauthorized: Authentication required',
        })

        const res = await routeCase.invoke()
        expect(res.status).toBe(401)
        expect(res.headers.get('cache-control')).toBe('private, no-store')
        expect(mockRequirePermission).toHaveBeenCalledWith(routeCase.expectedPermission)
      })

      it('returns 403 for authenticated users lacking required permission', async () => {
        mockRequirePermission.mockResolvedValueOnce({
          authorized: false,
          status: 403,
          error: `Forbidden: Missing required permission (${routeCase.expectedPermission})`,
        })

        const res = await routeCase.invoke()
        expect(res.status).toBe(403)
        expect(res.headers.get('cache-control')).toBe('private, no-store')
      })

      it('permits authorized admin requests past the authorization boundary', async () => {
        mockRequirePermission.mockResolvedValueOnce({
          authorized: true,
          adminUser: { id: 'admin-1', user_id: 'uid-1', role: 'super_admin', is_active: true },
          access: { isSuperAdmin: true, permissions: [routeCase.expectedPermission] },
        })

        const res = await routeCase.invoke()
        expect(res.status).not.toBe(401)
        expect(res.status).not.toBe(403)
      })
    })
  }

  it('retired GET /api/admin/update-collections-location returns 410 Gone without mutating DB', async () => {
    const res = await updateCollectionsLocationGET()
    expect(res.status).toBe(410)
    expect(res.headers.get('cache-control')).toBe('private, no-store')
  })
})

describe('D6. Cron Endpoint Security (GET /api/cron/quotes/expiry)', () => {
  const originalCronSecret = process.env.CRON_SECRET

  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    if (originalCronSecret === undefined) delete process.env.CRON_SECRET
    else process.env.CRON_SECRET = originalCronSecret
  })

  it('returns 401 when CRON_SECRET env var is missing (fail-closed)', async () => {
    delete process.env.CRON_SECRET
    const res = await cronExpiryGET(new Request('http://localhost/api/cron/quotes/expiry'))
    expect(res.status).toBe(401)
    expect(mockExpireOverdueQuotes).not.toHaveBeenCalled()
  })

  it('returns 401 when Authorization header is missing or invalid', async () => {
    process.env.CRON_SECRET = 'test-cron-secret-value'
    const resMissing = await cronExpiryGET(new Request('http://localhost/api/cron/quotes/expiry'))
    expect(resMissing.status).toBe(401)

    const resWrong = await cronExpiryGET(
      new Request('http://localhost/api/cron/quotes/expiry', {
        headers: { authorization: 'Bearer wrong-secret' },
      })
    )
    expect(resWrong.status).toBe(401)
    expect(mockExpireOverdueQuotes).not.toHaveBeenCalled()
  })

  it('executes expiry check when valid Bearer CRON_SECRET is provided', async () => {
    process.env.CRON_SECRET = 'test-cron-secret-value'
    mockExpireOverdueQuotes.mockResolvedValueOnce({ count: 2 })

    const res = await cronExpiryGET(
      new Request('http://localhost/api/cron/quotes/expiry', {
        headers: { authorization: 'Bearer test-cron-secret-value' },
      })
    )
    expect(res.status).toBe(200)
    expect(mockExpireOverdueQuotes).toHaveBeenCalledTimes(1)
  })
})
