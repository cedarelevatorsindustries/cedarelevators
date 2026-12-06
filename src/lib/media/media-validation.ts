import { MEDIA_CATEGORY_CONFIG } from './media-config'
import type { MediaAssetCategory } from './media-types'

export interface FileValidationInput {
  name: string
  type: string
  size: number
}

export interface FileValidationResult {
  valid: boolean
  error?: string
}

export function getFileExtension(filename: string): string {
  const clean = (filename || '').split('?')[0].trim().toLowerCase()
  const idx = clean.lastIndexOf('.')
  return idx === -1 ? '' : clean.slice(idx + 1)
}

export function validateMediaFile(
  category: MediaAssetCategory,
  file: FileValidationInput
): FileValidationResult {
  const rule = MEDIA_CATEGORY_CONFIG[category]
  if (!rule) {
    return { valid: false, error: `Unsupported media category: ${category}` }
  }

  if (!file || !file.name) {
    return { valid: false, error: 'Missing file or filename.' }
  }

  if (file.size <= 0) {
    return { valid: false, error: 'File is empty.' }
  }

  if (file.size > rule.maxSizeBytes) {
    const maxMb = Math.round((rule.maxSizeBytes / (1024 * 1024)) * 10) / 10
    return { valid: false, error: `File size exceeds maximum ${maxMb}MB limit.` }
  }

  const normalizedType = (file.type || '').toLowerCase().trim()
  if (!rule.allowedMimeTypes.includes(normalizedType)) {
    return {
      valid: false,
      error: `Invalid file type (${normalizedType || 'unknown'}). Allowed: ${rule.allowedExtensions.join(', ').toUpperCase()}.`,
    }
  }

  const ext = getFileExtension(file.name)
  if (ext && !rule.allowedExtensions.includes(ext)) {
    return {
      valid: false,
      error: `Invalid file extension (.${ext}). Allowed: ${rule.allowedExtensions.join(', ').toUpperCase()}.`,
    }
  }

  return { valid: true }
}

/**
 * Verifies actual file header magic bytes on the server to prevent MIME spoofing.
 */
export function validateFileMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (!buffer || buffer.length < 4) return false
  const mime = mimeType.toLowerCase()

  if (mime === 'application/pdf') {
    return buffer.subarray(0, 5).toString('ascii') === '%PDF-'
  }
  if (mime === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    )
  }
  if (mime === 'image/jpeg' || mime === 'image/jpg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  }
  if (mime === 'image/gif') {
    const hdr = buffer.subarray(0, 6).toString('ascii')
    return hdr === 'GIF87a' || hdr === 'GIF89a'
  }
  if (mime === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    )
  }
  if (mime === 'video/mp4' || mime === 'video/quicktime') {
    return buffer.length >= 8 && buffer.subarray(4, 8).toString('ascii') === 'ftyp'
  }
  if (mime === 'video/webm') {
    return (
      buffer[0] === 0x1a &&
      buffer[1] === 0x45 &&
      buffer[2] === 0xdf &&
      buffer[3] === 0xa3
    )
  }

  return false
}
