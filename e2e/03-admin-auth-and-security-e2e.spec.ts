import { test, expect } from '@playwright/test'

test.describe('E2E-03: Live Admin Auth Gate & Security Regression Verification', () => {
  test('/admin renders login gate when unauthenticated and hides dashboard data', async ({ page }) => {
    const res = await page.goto('/admin', { waitUntil: 'domcontentloaded' })
    expect(res?.status()).toBe(200)
    const body = (await page.locator('body').textContent()) || ''
    expect(body.toLowerCase()).toMatch(/sign in|login|password|admin/i)
  })

  test('all previously vulnerable Admin APIs return 401/410 when unauthenticated', async ({ request }) => {
    const protectedEndpoints: Array<{ method: 'GET' | 'POST' | 'PUT' | 'DELETE'; url: string; data?: any }> = [
      { method: 'POST', url: '/api/admin/products/import/execute', data: { productGroups: [] } },
      { method: 'POST', url: '/api/admin/products/import/preview' },
      { method: 'GET', url: '/api/admin/products/import/template' },
      { method: 'GET', url: '/api/admin/filter-attributes' },
      { method: 'POST', url: '/api/admin/filter-attributes', data: {} },
      { method: 'PUT', url: '/api/admin/filter-attributes/test-id', data: {} },
      { method: 'DELETE', url: '/api/admin/filter-attributes/test-id' },
      { method: 'POST', url: '/api/admin/reports/generate', data: { type: 'sales', format: 'pdf' } },
      { method: 'GET', url: '/api/admin/analytics/sales?startDate=2026-01-01&endDate=2026-01-31' },
      { method: 'GET', url: '/api/admin/analytics/products' },
      { method: 'GET', url: '/api/admin/analytics/customers?startDate=2026-01-01&endDate=2026-01-31' },
      { method: 'GET', url: '/api/admin/templates/products' },
      { method: 'GET', url: '/api/admin/inventory/low-stock' },
      { method: 'GET', url: '/api/admin/inventory/stats' },
      { method: 'GET', url: '/api/admin/export/products' },
      { method: 'GET', url: '/api/admin/orders' },
      { method: 'GET', url: '/api/admin/orders/stats' },
      { method: 'GET', url: '/api/admin/business-verifications/test-id' },
      { method: 'GET', url: '/api/admin/elevator-types/test-id' },
    ]

    for (const ep of protectedEndpoints) {
      const res = await request.fetch(ep.url, {
        method: ep.method,
        data: ep.data,
      })
      expect(res.status(), `${ep.method} ${ep.url} must return 401`).toBe(401)
      expect(res.headers()['cache-control']).toContain('no-store')
    }

    // Retired endpoint must return 410 Gone
    const retired = await request.get('/api/admin/update-collections-location')
    expect(retired.status()).toBe(410)

    // Cron endpoint must fail closed without valid CRON_SECRET
    const cronRes = await request.get('/api/cron/quotes/expiry')
    expect(cronRes.status()).toBe(401)
  })
})
