import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

const mockCheckRateLimit = vi.fn()
const mockSubmitUnifiedQuote = vi.fn()
const mockUploadPrivateQuoteAttachment = vi.fn()
const mockDeletePrivateStorageFile = vi.fn()
const mockCookieGet = vi.fn()

vi.mock('@/lib/services/rate-limit', () => ({
  checkRateLimit: (...args: any[]) => mockCheckRateLimit(...args),
}))

vi.mock('@/lib/services/quote-service', () => ({
  submitUnifiedQuote: (...args: any[]) => mockSubmitUnifiedQuote(...args),
}))

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: (...args: any[]) => mockCookieGet(...args),
  })),
}))

vi.mock('@/lib/media', async () => {
  const actual = await vi.importActual<typeof import('@/lib/media')>('@/lib/media')
  return {
    ...actual,
    uploadPrivateQuoteAttachment: (...args: any[]) => mockUploadPrivateQuoteAttachment(...args),
    deletePrivateStorageFile: (...args: any[]) => mockDeletePrivateStorageFile(...args),
  }
})

import { POST as quotesPOST } from '@/app/api/quotes/route'
import { POST as attachmentPOST, DELETE as attachmentDELETE } from '@/app/api/media/quote-attachment/route'
import { signSessionId } from '@/lib/media/upload-session'

describe('D4. Guest Quotation API (POST /api/quotes)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockCheckRateLimit.mockResolvedValue({ allowed: true, retryAfterSeconds: 0 })
  })

  it('creates a quotation and returns 201 on valid submission', async () => {
    mockSubmitUnifiedQuote.mockResolvedValueOnce({
      success: true,
      quoteId: 'q-123',
      quoteNumber: 'CED-QT-261208-0001',
      itemsCount: 2,
      requestType: 'product_quote',
      duplicate: false,
      emailStatus: 'sent',
      submittedAt: '2026-12-08T10:00:00Z',
      message: 'Received',
    })

    const req = new NextRequest('http://localhost/api/quotes', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.10' },
      body: JSON.stringify({
        name: 'Test Buyer',
        email: 'buyer@test.cedarelevators.local',
        phone: '+919876543210',
        items: [{ productId: 'p-1', quantity: 2 }],
      }),
    })

    const res = await quotesPOST(req)
    expect(res.status).toBe(201)
    const json = await res.json()
    expect(json.success).toBe(true)
    expect(json.quoteNumber).toBe('CED-QT-261208-0001')
  })

  it('returns 400 on invalid JSON payload', async () => {
    const req = new NextRequest('http://localhost/api/quotes', {
      method: 'POST',
      body: '{invalid-json',
    })
    const res = await quotesPOST(req)
    expect(res.status).toBe(400)
    expect(mockSubmitUnifiedQuote).not.toHaveBeenCalled()
  })

  it('traps honeypot bots with synthetic 200 without invoking quote submission', async () => {
    const req = new NextRequest('http://localhost/api/quotes', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Bot',
        email: 'bot@spam.invalid',
        hp_website: 'https://spam.invalid',
      }),
    })
    const res = await quotesPOST(req)
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.quoteNumber).toBe('CED-QT-GS-RECEIVED')
    expect(mockSubmitUnifiedQuote).not.toHaveBeenCalled()
  })

  it('returns 200 with duplicate=true on idempotent replay', async () => {
    mockSubmitUnifiedQuote.mockResolvedValueOnce({
      success: true,
      quoteId: 'q-123',
      quoteNumber: 'CED-QT-261208-0001',
      duplicate: true,
    })

    const req = new NextRequest('http://localhost/api/quotes', {
      method: 'POST',
      body: JSON.stringify({ email: 'buyer@test.cedarelevators.local', idempotencyKey: 'key-1' }),
    })
    const res = await quotesPOST(req)
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.duplicate).toBe(true)
  })

  it('enforces IP rate limiting with 429 and Retry-After header', async () => {
    mockCheckRateLimit.mockResolvedValueOnce({ allowed: false, retryAfterSeconds: 120 })
    const req = new NextRequest('http://localhost/api/quotes', {
      method: 'POST',
      body: JSON.stringify({ email: 'buyer@test.cedarelevators.local' }),
    })
    const res = await quotesPOST(req)
    expect(res.status).toBe(429)
    expect(res.headers.get('retry-after')).toBe('120')
    expect(mockSubmitUnifiedQuote).not.toHaveBeenCalled()
  })
})

describe('D5. Quote Attachment Upload & Delete Security (/api/media/quote-attachment)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockCheckRateLimit.mockResolvedValue({ allowed: true, retryAfterSeconds: 0 })
    mockCookieGet.mockReturnValue(undefined)
  })

  const ALLOWED_TYPES = [
    { name: 'visiting-card.pdf', mime: 'application/pdf' },
    { name: 'visiting-card.jpg', mime: 'image/jpeg' },
    { name: 'visiting-card.png', mime: 'image/png' },
    { name: 'visiting-card.webp', mime: 'image/webp' },
  ]

  for (const sample of ALLOWED_TYPES) {
    it(`accepts ${sample.mime} upload and sets HttpOnly signed pending session cookie`, async () => {
      mockUploadPrivateQuoteAttachment.mockResolvedValueOnce({
        success: true,
        bucket: 'quote-documents',
        storagePath: `attachments/pending-123/${sample.name}`,
        originalFilename: sample.name,
        fileSize: 1024,
        mimeType: sample.mime,
      })

      const form = new FormData()
      form.append('file', new File(['sample-bytes'], sample.name, { type: sample.mime }))

      const req = new NextRequest('http://localhost/api/media/quote-attachment', {
        method: 'POST',
        body: form,
      })

      const res = await attachmentPOST(req)
      expect(res.status).toBe(200)
      const json = await res.json()
      expect(json.success).toBe(true)
      expect(json.mimeType).toBe(sample.mime)
      expect(res.headers.get('set-cookie')).toContain('cedar_pending_quote_upload=')
      expect(res.headers.get('set-cookie')).toContain('HttpOnly')
    })
  }

  it('rejects files exceeding 10MB limit with 400 before touching storage', async () => {
    const oversized = new File([new Uint8Array(10 * 1024 * 1024 + 10)], 'huge.jpg', {
      type: 'image/jpeg',
    })
    const form = new FormData()
    form.append('file', oversized)

    const req = new NextRequest('http://localhost/api/media/quote-attachment', {
      method: 'POST',
      body: form,
    })

    const res = await attachmentPOST(req)
    expect(res.status).toBe(400)
    expect(mockUploadPrivateQuoteAttachment).not.toHaveBeenCalled()
  })

  it('rejects unsupported MIME types propagated from upload validation with 400', async () => {
    mockUploadPrivateQuoteAttachment.mockResolvedValueOnce({
      success: false,
      error: 'Unsupported file type: text/html',
    })

    const form = new FormData()
    form.append('file', new File(['<script>alert(1)</script>'], 'evil.html', { type: 'text/html' }))

    const req = new NextRequest('http://localhost/api/media/quote-attachment', {
      method: 'POST',
      body: form,
    })

    const res = await attachmentPOST(req)
    expect(res.status).toBe(400)
  })

  it('blocks cross-session DELETE attempts with 403 Forbidden', async () => {
    const ownSession = 'pending-session-a'
    mockCookieGet.mockReturnValue({ value: signSessionId(ownSession) })

    const req = new NextRequest('http://localhost/api/media/quote-attachment', {
      method: 'DELETE',
      body: JSON.stringify({
        storagePath: 'attachments/pending-session-b/other-user-card.jpg',
      }),
    })

    const res = await attachmentDELETE(req)
    expect(res.status).toBe(403)
    expect(mockDeletePrivateStorageFile).not.toHaveBeenCalled()
  })

  it('allows DELETE only for attachments belonging to the caller signed session', async () => {
    const ownSession = 'pending-session-a'
    mockCookieGet.mockReturnValue({ value: signSessionId(ownSession) })
    mockDeletePrivateStorageFile.mockResolvedValueOnce({ success: true })

    const req = new NextRequest('http://localhost/api/media/quote-attachment', {
      method: 'DELETE',
      body: JSON.stringify({
        storagePath: `attachments/${ownSession}/my-card.jpg`,
      }),
    })

    const res = await attachmentDELETE(req)
    expect(res.status).toBe(200)
    expect(mockDeletePrivateStorageFile).toHaveBeenCalledWith(
      `attachments/${ownSession}/my-card.jpg`
    )
  })
})
