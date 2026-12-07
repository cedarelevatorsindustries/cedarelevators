'use client'

import React, { useRef, useState } from 'react'
import Image from 'next/image'
import { AlertCircle, Image as ImageIcon, Loader2, RefreshCw, Trash2, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { getOptimizedImageUrl } from '@/lib/media/image-url'
import type { MediaAssetCategory, MediaDeliveryPreset } from '@/lib/media/media-types'

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
])
const MAX_IMAGE_BYTES = 10 * 1024 * 1024 // 10 MB

interface CatalogMediaFieldProps {
  id: string
  label: string
  helperText?: string
  variant: 'thumbnail' | 'banner'
  value: string
  mediaCategory: MediaAssetCategory
  entitySlug?: string
  assetName: string
  disabled?: boolean
  onChange: (nextUrl: string) => void
  onSessionUpload?: (uploadedUrl: string) => void
  onDiscardTempUrl?: (tempUrl: string) => void
}

function uploadFileWithProgress(
  file: File,
  options: {
    mediaCategory: MediaAssetCategory
    entitySlug?: string
    assetName: string
  },
  onProgress: (percent: number) => void
): Promise<{ success: boolean; url?: string; error?: string }> {
  return new Promise((resolve) => {
    const form = new FormData()
    form.append('file', file)
    form.append('category', options.mediaCategory)
    if (options.entitySlug) form.append('entitySlug', options.entitySlug)
    form.append('assetName', options.assetName)

    const xhr = new XMLHttpRequest()
    xhr.open('POST', '/api/media/upload', true)

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        onProgress(Math.min(95, Math.round((ev.loaded / ev.total) * 100)))
      }
    }

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || '{}')
        if (xhr.status >= 200 && xhr.status < 300 && parsed.success && (parsed.secureUrl || parsed.url)) {
          onProgress(100)
          resolve({ success: true, url: parsed.secureUrl || parsed.url })
          return
        }
        resolve({ success: false, error: parsed.error || `Upload failed (HTTP ${xhr.status})` })
      } catch {
        resolve({ success: false, error: 'Invalid response from upload server.' })
      }
    }

    xhr.onerror = () => {
      resolve({ success: false, error: 'Network error while uploading image.' })
    }

    xhr.send(form)
  })
}

export function CatalogMediaField({
  id,
  label,
  helperText,
  variant,
  value,
  mediaCategory,
  entitySlug,
  assetName,
  disabled = false,
  onChange,
  onSessionUpload,
  onDiscardTempUrl,
}: CatalogMediaFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [previewErrorUrl, setPreviewErrorUrl] = useState<string | null>(null)

  const preset: MediaDeliveryPreset = variant === 'banner' ? 'banner' : 'card'
  const optimizedSrc = value ? getOptimizedImageUrl(value, preset) : ''
  const previewFailed = Boolean(value && previewErrorUrl === value)

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return
    setUploadError(null)

    if (!ALLOWED_IMAGE_MIMES.has(file.type.toLowerCase())) {
      setUploadError('Unsupported format. Please select a JPG, PNG, WEBP, or GIF image.')
      return
    }
    if (file.size <= 0) {
      setUploadError('The selected file is empty.')
      return
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setUploadError('File exceeds the 10 MB size limit.')
      return
    }

    setIsUploading(true)
    setProgress(10)

    const previousValue = value
    const res = await uploadFileWithProgress(
      file,
      { mediaCategory, entitySlug, assetName },
      setProgress
    )

    setIsUploading(false)

    if (!res.success || !res.url) {
      setProgress(0)
      setUploadError(res.error || 'Failed to upload image.')
      return
    }

    if (previousValue && previousValue !== res.url) {
      onDiscardTempUrl?.(previousValue)
    }
    onSessionUpload?.(res.url)
    setPreviewErrorUrl(null)
    onChange(res.url)
  }

  const handleRemove = () => {
    setUploadError(null)
    if (value) {
      onDiscardTempUrl?.(value)
    }
    onChange('')
    if (inputRef.current) {
      inputRef.current.value = ''
    }
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <label htmlFor={id} className="text-xs font-medium text-gray-700">
            {label}
          </label>
          {helperText && <p className="text-[11px] text-gray-500">{helperText}</p>}
        </div>
      </div>

      <input
        ref={inputRef}
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="sr-only"
        disabled={disabled || isUploading}
        onChange={(e) => {
          const f = e.target.files?.[0]
          void handleFileSelected(f)
        }}
      />

      {variant === 'thumbnail' ? (
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-lg border border-gray-200 bg-[#FAF9F6] p-3.5">
          <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-lg border border-gray-200 bg-white flex items-center justify-center">
            {optimizedSrc && !previewFailed ? (
              <Image
                src={optimizedSrc}
                alt={`${label} preview`}
                fill
                unoptimized
                loading="lazy"
                onError={() => setPreviewErrorUrl(value)}
                className="object-cover"
              />
            ) : (
              <div className="flex flex-col items-center gap-1 text-gray-400">
                <ImageIcon className="h-6 w-6" />
                <span className="text-[10px]">No image</span>
              </div>
            )}
          </div>

          <div className="flex-1 space-y-2.5 min-w-0">
            {isUploading ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-gray-600">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E85A24]" />
                    Uploading to Cloudinary...
                  </span>
                  <span>{progress}%</span>
                </div>
                <Progress value={progress} className="h-1.5" />
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={disabled}
                  onClick={() => inputRef.current?.click()}
                  className="h-8 border-gray-200 bg-white text-xs font-medium text-gray-800 hover:bg-gray-50"
                >
                  {value ? (
                    <>
                      <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                      Replace Image
                    </>
                  ) : (
                    <>
                      <Upload className="mr-1.5 h-3.5 w-3.5" />
                      Upload Image
                    </>
                  )}
                </Button>

                {value && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={disabled}
                    onClick={handleRemove}
                    className="h-8 text-xs font-medium text-red-600 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                    Remove
                  </Button>
                )}
              </div>
            )}

            <p className="text-[11px] text-gray-500">
              Square 1:1 PNG, JPG, or WEBP up to 10 MB. Automatically optimized via Cloudinary.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5 rounded-lg border border-gray-200 bg-[#FAF9F6] p-3.5">
          <div className="relative aspect-[16/5] w-full overflow-hidden rounded-lg border border-gray-200 bg-white flex items-center justify-center">
            {optimizedSrc && !previewFailed ? (
              <Image
                src={optimizedSrc}
                alt={`${label} preview`}
                fill
                unoptimized
                loading="lazy"
                onError={() => setPreviewErrorUrl(value)}
                className="object-cover"
              />
            ) : (
              <div className="flex flex-col items-center gap-1.5 text-gray-400">
                <ImageIcon className="h-7 w-7" />
                <span className="text-xs">Recommended wide aspect (16:5) • No banner set</span>
              </div>
            )}
          </div>

          {isUploading ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-gray-600">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E85A24]" />
                  Uploading banner to Cloudinary...
                </span>
                <span>{progress}%</span>
              </div>
              <Progress value={progress} className="h-1.5" />
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-gray-500">
                Wide PNG, JPG, or WEBP up to 10 MB.
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={disabled}
                  onClick={() => inputRef.current?.click()}
                  className="h-8 border-gray-200 bg-white text-xs font-medium text-gray-800 hover:bg-gray-50"
                >
                  {value ? (
                    <>
                      <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                      Replace Banner
                    </>
                  ) : (
                    <>
                      <Upload className="mr-1.5 h-3.5 w-3.5" />
                      Upload Banner
                    </>
                  )}
                </Button>

                {value && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={disabled}
                    onClick={handleRemove}
                    className="h-8 text-xs font-medium text-red-600 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                    Remove
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {uploadError && (
        <div className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span className="flex-1">{uploadError}</span>
        </div>
      )}
    </div>
  )
}
