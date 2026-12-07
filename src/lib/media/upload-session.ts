import crypto from 'node:crypto'

function getUploadSessionSecret(): string {
  return (
    process.env.GUEST_QUOTE_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'cedar-dev-quote-upload-secret'
  )
}

export function signSessionId(sessionId: string): string {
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
