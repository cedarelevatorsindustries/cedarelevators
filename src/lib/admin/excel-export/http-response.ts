import { NextResponse } from 'next/server'

export const ADMIN_EXPORT_NO_STORE = { 'Cache-Control': 'private, no-store' }

export function xlsxBinaryResponse(buffer: Buffer, filename: string): NextResponse {
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': String(buffer.byteLength),
      'X-Content-Type-Options': 'nosniff',
      ...ADMIN_EXPORT_NO_STORE,
    },
  })
}

export function emptyExportResponse(message: string): NextResponse {
  return NextResponse.json(
    { error: message, code: 'NO_RECORDS' },
    { status: 404, headers: ADMIN_EXPORT_NO_STORE }
  )
}

export function exportErrorResponse(error: unknown, fallbackMessage: string): NextResponse {
  const message = error instanceof Error ? error.message : fallbackMessage
  return NextResponse.json(
    { error: message || fallbackMessage },
    { status: 500, headers: ADMIN_EXPORT_NO_STORE }
  )
}
