import { test, expect } from '@playwright/test'

test.describe('E2E-02: Guest Quotation, Visiting Card Upload & Tracking', () => {
  test('guest quote request page renders form and business verification options', async ({ page }) => {
    const res = await page.goto('/quotes/new', { waitUntil: 'domcontentloaded' })
    expect(res?.status()).toBe(200)
    await expect(page.locator('main').first()).toBeVisible()
    await expect(page.locator('form').first()).toBeVisible()
  })

  test('guest quote API accepts valid Staging submission and enforces idempotency', async ({ request }) => {
    const runId = `e2e-${Date.now()}`
    const idempotencyKey = `e2e-idem-${runId}`
    const payload = {
      name: 'TEST-E2E Buyer',
      email: `e2e-${runId}@test.cedarelevators.local`,
      phone: '+919876543210',
      company_name: 'TEST-E2E Elevators Pvt Ltd',
      gst_number: '33AABCU9603R1ZM',
      project_name: 'TEST-E2E Tower',
      project_location: 'Chennai',
      notes: 'Stage 4A Playwright E2E live Staging quotation submission',
      idempotency_key: idempotencyKey,
      items: [],
    }

    const res1 = await request.post('/api/quotes', { data: payload })
    expect([200, 201]).toContain(res1.status())
    const json1 = await res1.json()
    expect(json1.success).toBe(true)
    expect(json1.quoteNumber || json1.referenceNumber).toBeTruthy()

    // Idempotency replay
    const res2 = await request.post('/api/quotes', { data: payload })
    expect([200, 201]).toContain(res2.status())
    const json2 = await res2.json()
    expect(json2.success).toBe(true)
    expect(json2.quoteId).toBe(json1.quoteId)
  })

  test('visiting card JPG upload to private quote-documents succeeds and blocks cross-session delete', async ({ request }) => {
    // Minimal valid 1x1 JPEG bytes
    const jpegBytes = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
      0x01, 0x01, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xff, 0xdb, 0x00, 0x43,
      0x00, 0xff, 0xd9,
    ])

    const uploadRes = await request.post('/api/media/quote-attachment', {
      multipart: {
        file: {
          name: 'test-visiting-card.jpg',
          mimeType: 'image/jpeg',
          buffer: jpegBytes,
        },
      },
    })
    expect(uploadRes.status()).toBe(200)
    const uploaded = await uploadRes.json()
    expect(uploaded.success).toBe(true)
    expect(uploaded.bucket).toBe('quote-documents')

    // Cross-session delete attempt must be rejected with 403
    const crossDel = await request.delete('/api/media/quote-attachment', {
      data: { storagePath: 'attachments/pending-other-session/stolen.jpg' },
    })
    expect(crossDel.status()).toBe(403)

    // Own-session cleanup delete succeeds
    const ownDel = await request.delete('/api/media/quote-attachment', {
      data: { storagePath: uploaded.storagePath },
    })
    expect(ownDel.status()).toBe(200)
  })

  test('quote tracking page loads and invalid bearer token view is safely rejected', async ({ page }) => {
    const trackRes = await page.goto('/quotes/track', { waitUntil: 'domcontentloaded' })
    expect(trackRes?.status()).toBe(200)

    const invalidRes = await page.goto('/quotes/view/invalid-token-does-not-exist-12345', {
      waitUntil: 'domcontentloaded',
    })
    expect([200, 401, 404]).toContain(invalidRes?.status() ?? 200)
    const bodyText = (await page.locator('body').textContent()) || ''
    expect(bodyText.toLowerCase()).not.toContain('ced-qt-')
  })
})
