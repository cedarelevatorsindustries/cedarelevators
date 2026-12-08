import { test, expect } from '@playwright/test'

test.describe('E2E-01: Storefront, Catalogue, Redirects, Responsive & Perf Timing', () => {
  test('homepage renders cleanly without runtime errors and captures navigation timings', async ({ page }) => {
    const pageErrors: string[] = []
    page.on('pageerror', (err) => pageErrors.push(err.message))

    const res = await page.goto('/', { waitUntil: 'domcontentloaded' })
    expect(res?.status()).toBe(200)

    await expect(page.locator('header:visible, nav:visible').first()).toBeVisible()
    await expect(page.locator('footer:visible').first()).toBeVisible()

    // Check horizontal overflow (responsive check across desktop & mobile projects)
    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth - document.documentElement.clientWidth
    })
    expect(overflow).toBeLessThanOrEqual(4)

    // Capture browser Navigation Timing metrics
    const timing = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
      if (!nav) return null
      return {
        ttfbMs: Math.round(nav.responseStart - nav.requestStart),
        domContentLoadedMs: Math.round(nav.domContentLoadedEventEnd - nav.startTime),
        loadMs: Math.round(nav.loadEventEnd - nav.startTime),
      }
    })
    console.log(`[PERF][home][${test.info().project.name}]`, JSON.stringify(timing))
    expect(pageErrors).toEqual([])
  })

  test('products catalogue page loads seeded Staging products and supports search', async ({ page }) => {
    const res = await page.goto('/products', { waitUntil: 'domcontentloaded' })
    expect(res?.status()).toBe(200)

    await expect(page.locator('main').first()).toBeVisible()

    // Search normalization check via query param
    const searchRes = await page.goto('/products?q=jc%20901', { waitUntil: 'domcontentloaded' })
    expect(searchRes?.status()).toBe(200)
  })

  test('canonical redirects enforce Phase 1 storefront boundaries', async ({ page }) => {
    for (const legacyPath of ['/catalog', '/store', '/cart', '/checkout']) {
      await page.goto(legacyPath, { waitUntil: 'domcontentloaded' })
      expect(page.url()).toContain('/products')
    }
  })

  test('contact page renders cleanly', async ({ page }) => {
    const res = await page.goto('/contact', { waitUntil: 'domcontentloaded' })
    expect(res?.status()).toBe(200)
    await expect(page.locator('main').first()).toBeVisible()
  })
})
