import crypto from 'node:crypto'
import { cookies } from 'next/headers'
import { NextRequest, NextResponse } from 'next/server'
import { checkRateLimit } from '@/lib/services/rate-limit'
import {
  deletePrivateStorageFile,
  MEDIA_CATEGORY_CONFIG,
  parsePrivateStorageUri,
  toPrivateStorageUri,
  uploadPrivateQuoteAttachment,
} from '@/lib/media'

const PENDING_UPLOAD_COOKIE = 'cedar_pending_quote_upload'

function getUploadSessionSecret(): string {
  return (
    process.env.GUEST_QUOTE_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'cedar-dev-quote-upload-secret'
  )
}

function signSessionId(sessionId: string): string {
  const sig = crypto
    .createHmac('sha256', getUploadSessionSecret())
    .update(sessionId)
    .digest('base64url')
  return `${sessionId}.${sig}`
}

export function verifySignedUploadSession(cookieValue: string | undefined): string | null {
  if (!cookieValue) return null
  const dotIdx = cookieValue.indexOf('.')
  if (dotIdx <= 0) return null
  const sessionId = cookieValue.slice(0, dotIdx)
  const expected = signSessionId(sessionId)
  if (cookieValue.length !== expected.length) return null
  const ok = crypto.timingSafeEqual(Buffer.from(cookieValue), Buffer.from(expected))
  return ok ? sessionId : null
}

export async function POST(request: NextRequest) {
  try {
    const ip =
      request.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
      request.headers.get('x-real-ip') ||
      'unknown'

    const limit = await checkRateLimit(`quote-upload:ip:${ip}`, 15, 600)
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'Too many file uploads. Please wait a few minutes.' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
      )
    }

    const cookieStore = await cookies()
    const existingCookie = cookieStore.get(PENDING_UPLOAD_COOKIE)?.value
    let sessionId = verifySignedUploadSession(existingCookie)
    let isNewSession = false
    if (!sessionId) {
      sessionId = `pending-${crypto.randomUUID()}`
      isNewSession = true
    }

    const formData = await request.formData()
    const file = formData.get('file') as File | null
    if (!file) {
      return NextResponse.json({ error: 'No file provided.' }, { status: 400 })
    }

    const rule = MEDIA_CATEGORY_CONFIG['quote-attachment']
    if (file.size > rule.maxSizeBytes) {
      return NextResponse.json({ error: 'File size exceeds 10MB limit.' }, { status: 400 })
    }

    const result = await uploadPrivateQuoteAttachment({
      file,
      quoteIdOrSession: sessionId,
    })

    if (!result.success || !result.storagePath) {
      return NextResponse.json(
        { error: result.error || 'Failed to upload attachment.' },
        { status: 400 }
      )
    }

    const storageUri = toPrivateStorageUri(result.storagePath)
    const downloadUrl = `/api/media/quote-attachment/download?path=${encodeURIComponent(result.storagePath)}`

    const response = NextResponse.json({
      success: true,
      name: result.originalFilename,
      size: result.fileSize,
      mimeType: result.mimeType,
      bucket: result.bucket,
      storagePath: result.storagePath,
      storageUri,
      downloadUrl,
    })

    if (isNewSession) {
      response.cookies.set(PENDING_UPLOAD_COOKIE, signSessionId(sessionId), {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        maxAge: 60 * 60 * 2, // 2 hours
        path: '/',
      })
    }

    return response
  } catch (error: any) {
    console.error('[api/media/quote-attachment] POST error:', error)
    return NextResponse.json(
      { error: error?.message || 'Upload failed' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const cookieStore = await cookies()
    const sessionId = verifySignedUploadSession(cookieStore.get(PENDING_UPLOAD_COOKIE)?.value)
    if (!sessionId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json().catch(() => ({}))
    const rawPath = String(body?.storagePath || body?.storageUri || '').trim()
    const parsed = rawPath.startsWith('supabase://') ? parsePrivateStorageUri(rawPath) : null
    const storagePath = parsed ? parsed.storagePath : rawPath

    // Only allow deleting pending uploads belonging to THIS caller's session
    if (!storagePath || !storagePath.startsWith(`attachments/${sessionId}/`)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const del = await deletePrivateStorageFile(storagePath)
    if (!del.success) {
      return NextResponse.json({ error: del.error || 'Delete failed' }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('[api/media/quote-attachment] DELETE error:', error)
    return NextResponse.json(
      { error: error?.message || 'Delete failed' },
      { status: 500 }
    )
  }
}
