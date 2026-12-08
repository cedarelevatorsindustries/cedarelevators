import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const ROUTES = ['/', '/products', '/quotes/new', '/contact', '/admin']

test.describe('E2E-04: WCAG 2.0 / 2.1 AA Accessibility Audit (axe-core)', () => {
  for (const route of ROUTES) {
    test(`axe-core accessibility scan on ${route}`, async ({ page }) => {
      await page.goto(route, { waitUntil: 'domcontentloaded' })
      await page.waitForTimeout(500)

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze()

      const byImpact = {
        critical: results.violations.filter((v) => v.impact === 'critical'),
        serious: results.violations.filter((v) => v.impact === 'serious'),
        moderate: results.violations.filter((v) => v.impact === 'moderate'),
        minor: results.violations.filter((v) => v.impact === 'minor'),
      }

      console.log(
        `[AXE][${route}] total=${results.violations.length} critical=${byImpact.critical.length} serious=${byImpact.serious.length} moderate=${byImpact.moderate.length} minor=${byImpact.minor.length}`,
        results.violations.map((v) => `${v.impact}:${v.id}(${v.nodes.length})`).join(', ')
      )

      // Zero critical AND zero serious WCAG 2.0/2.1 AA violations required
      expect(
        byImpact.critical.map((v) => `${v.id}: ${v.help}`),
        `Critical accessibility violations on ${route}`
      ).toEqual([])
      expect(
        byImpact.serious.map((v) => `${v.id} (${v.nodes.length}): ${v.help}`),
        `Serious accessibility violations on ${route}`
      ).toEqual([])
    })
  }
})
