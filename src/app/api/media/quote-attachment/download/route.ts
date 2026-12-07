import { cookies } from 'next/headers'
import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth/require-admin'
import {
  getVerifiedGuestSession,
  hashToken,
} from '@/lib/auth/guest-quote-auth'
import { createAdminClient } from '@/lib/supabase/server'
import {
  downloadPrivateStorageFile,
  parsePrivateStorageUri,
  PRIVATE_DOCUMENTS_BUCKET,
} from '@/lib/media'
import { verifySignedUploadSession } from '@/lib/media/upload-session'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const attachmentId = searchParams.get('id')?.trim()
    const rawPathParam = searchParams.get('path')?.trim()
    const accessToken = searchParams.get('token')?.trim()

    let storagePath: string | null = null
    let filename = 'attachment'
    let quoteId: string | null = null

    const supabase = createAdminClient()

    if (attachmentId) {
      const { data: att, error } = await supabase
        .from('quote_attachments')
        .select('id, quote_id, file_name, file_url')
        .eq('id', attachmentId)
        .maybeSingle()

      if (error || !att) {
        return NextResponse.json({ error: 'Attachment not found' }, { status: 404 })
      }
      filename = att.file_name || 'attachment'
      quoteId = att.quote_id

      const parsed = parsePrivateStorageUri(att.file_url || '')
      if (parsed) {
        storagePath = parsed.storagePath
      } else if (att.file_url?.startsWith('attachments/')) {
        storagePath = att.file_url
      } else {
        return NextResponse.json({ error: 'Attachment is not in private storage' }, { status: 400 })
      }
    } else if (rawPathParam) {
      if (rawPathParam.includes('..') || !rawPathParam.startsWith('attachments/')) {
        return NextResponse.json({ error: 'Invalid attachment path' }, { status: 400 })
      }
      storagePath = rawPathParam
      filename = rawPathParam.split('/').pop() || 'attachment'

      const { data: att } = await supabase
        .from('quote_attachments')
        .select('quote_id, file_name')
        .or(`file_url.eq.supabase://${PRIVATE_DOCUMENTS_BUCKET}/${storagePath},file_url.eq.${storagePath}`)
        .maybeSingle()

      if (att) {
        quoteId = att.quote_id
        filename = att.file_name || filename
      }
    } else {
      return NextResponse.json({ error: 'Missing attachment id or path' }, { status: 400 })
    }

    if (!storagePath) {
      return NextResponse.json({ error: 'Invalid attachment path' }, { status: 400 })
    }

    // Authorization check: Admin OR verified quote owner OR pending upload session owner
    let authorized = false

    const adminCheck = await requireAdmin()
    if (adminCheck.authorized) {
      authorized = true
    }

    const cookieStore = await cookies()

    if (!authorized) {
      const pendingSession = verifySignedUploadSession(
        cookieStore.get('cedar_pending_quote_upload')?.value
      )
      if (pendingSession && storagePath.startsWith(`attachments/${pendingSession}/`)) {
        authorized = true
      }
    }

    if (!authorized && quoteId) {
      if (accessToken) {
        const tokenHash = hashToken(accessToken)
        const { data: q } = await supabase
          .from('quotes')
          .select('id')
          .eq('id', quoteId)
          .eq('access_token_hash', tokenHash)
          .maybeSingle()
        if (q) authorized = true
      }

      if (!authorized) {
        const session = await getVerifiedGuestSession()
        if (session?.emailHash) {
          const { data: q } = await supabase
            .from('quotes')
            .select('id')
            .eq('id', quoteId)
            .eq('customer_email_hash', session.emailHash)
            .maybeSingle()
          if (q) authorized = true
        }
      }
    }

    if (!authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const dl = await downloadPrivateStorageFile(storagePath, PRIVATE_DOCUMENTS_BUCKET)
    if (!dl.success || !dl.buffer) {
      return NextResponse.json({ error: dl.error || 'File not found' }, { status: 404 })
    }

    const lower = filename.toLowerCase()
    const contentType = lower.endsWith('.pdf')
      ? 'application/pdf'
      : lower.endsWith('.png')
        ? 'image/png'
        : lower.endsWith('.webp')
          ? 'image/webp'
          : 'image/jpeg'

    return new NextResponse(new Uint8Array(dl.buffer), {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `inline; filename="${filename.replace(/"/g, '')}"`,
        'Cache-Control': 'private, no-store',
      },
    })
  } catch (error: any) {
    console.error('[api/media/quote-attachment/download] error:', error)
    return NextResponse.json({ error: 'Failed to download attachment' }, { status: 500 })
  }
}
