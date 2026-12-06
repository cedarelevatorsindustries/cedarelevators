import { createAdminClient } from '@/lib/supabase/server'
import { PRIVATE_DOCUMENTS_BUCKET } from './media-config'
import { resolveMediaDestination } from './media-router'
import { validateFileMagicBytes, validateMediaFile } from './media-validation'
import type { SupabasePrivateUploadResult } from './media-types'

export const PRIVATE_STORAGE_URI_PREFIX = `supabase://${PRIVATE_DOCUMENTS_BUCKET}/`

export function toPrivateStorageUri(storagePath: string): string {
  return `${PRIVATE_STORAGE_URI_PREFIX}${storagePath.replace(/^\/+/, '')}`
}

export function parsePrivateStorageUri(uri: string): {
  bucket: string
  storagePath: string
} | null {
  if (!uri || !uri.startsWith('supabase://')) return null
  const withoutScheme = uri.slice('supabase://'.length)
  const slashIdx = withoutScheme.indexOf('/')
  if (slashIdx <= 0) return null
  return {
    bucket: withoutScheme.slice(0, slashIdx),
    storagePath: withoutScheme.slice(slashIdx + 1),
  }
}

export async function uploadPrivateQuoteAttachment(params: {
  file: File
  quoteIdOrSession: string
}): Promise<SupabasePrivateUploadResult> {
  const { file, quoteIdOrSession } = params

  const validation = validateMediaFile('quote-attachment', {
    name: file.name,
    type: file.type,
    size: file.size,
  })
  if (!validation.valid) {
    return {
      success: false,
      provider: 'supabase',
      bucket: PRIVATE_DOCUMENTS_BUCKET,
      error: validation.error,
    }
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer())
    if (!validateFileMagicBytes(buffer, file.type)) {
      return {
        success: false,
        provider: 'supabase',
        bucket: PRIVATE_DOCUMENTS_BUCKET,
        error: 'File content does not match the declared file type.',
      }
    }

    const dest = resolveMediaDestination('quote-attachment', {
      quoteId: quoteIdOrSession,
      originalFilename: file.name,
    })

    if (!dest.bucket || !dest.storagePath) {
      throw new Error('Failed to resolve private storage destination')
    }

    const supabase = createAdminClient()
    const { error } = await supabase.storage
      .from(dest.bucket)
      .upload(dest.storagePath, buffer, {
        contentType: file.type,
        upsert: false,
      })

    if (error) {
      return {
        success: false,
        provider: 'supabase',
        bucket: dest.bucket,
        error: error.message || 'Failed to upload attachment',
      }
    }

    return {
      success: true,
      provider: 'supabase',
      bucket: dest.bucket,
      storagePath: dest.storagePath,
      originalFilename: file.name,
      mimeType: file.type,
      fileSize: file.size,
    }
  } catch (err: any) {
    return {
      success: false,
      provider: 'supabase',
      bucket: PRIVATE_DOCUMENTS_BUCKET,
      error: err?.message || 'Private storage upload failed',
    }
  }
}

export async function createPrivateSignedUrl(
  storagePath: string,
  expiresInSeconds = 300,
  bucket = PRIVATE_DOCUMENTS_BUCKET
): Promise<{ success: boolean; signedUrl?: string; error?: string }> {
  try {
    const supabase = createAdminClient()
    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUrl(storagePath, expiresInSeconds)

    if (error || !data?.signedUrl) {
      return { success: false, error: error?.message || 'Failed to sign URL' }
    }
    return { success: true, signedUrl: data.signedUrl }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Signed URL generation failed' }
  }
}

export async function downloadPrivateStorageFile(
  storagePath: string,
  bucket = PRIVATE_DOCUMENTS_BUCKET
): Promise<{ success: boolean; buffer?: Buffer; error?: string }> {
  try {
    const supabase = createAdminClient()
    const { data, error } = await supabase.storage.from(bucket).download(storagePath)
    if (error || !data) {
      return { success: false, error: error?.message || 'File not found' }
    }
    return { success: true, buffer: Buffer.from(await data.arrayBuffer()) }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Download failed' }
  }
}

export async function deletePrivateStorageFile(
  storagePath: string,
  bucket = PRIVATE_DOCUMENTS_BUCKET
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = createAdminClient()
    const { error } = await supabase.storage.from(bucket).remove([storagePath])
    if (error) {
      return { success: false, error: error.message }
    }
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Delete failed' }
  }
}
