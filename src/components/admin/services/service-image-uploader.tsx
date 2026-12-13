'use client'

import { useRef, useState } from 'react'
import {
  AlertCircle,
  ImageIcon,
  Loader2,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { getOptimizedImageUrl } from '@/lib/media/image-url'

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
])
const MAX_BYTES = 10 * 1024 * 1024 // 10 MB

export function uploadServiceImageToCloudinary(
  file: File,
  options: {
    category: 'service-main' | 'service-gallery'
    entitySlug?: string
    assetName: string
    index?: number
  },
  onProgress: (percent: number) => void
): Promise<{ success: boolean; url?: string; error?: string }> {
  return new Promise((resolve) => {
    const form = new FormData()
    form.append('file', file)
    form.append('category', options.category)
    if (options.entitySlug) form.append('entitySlug', options.entitySlug)
    form.append('assetName', options.assetName)
    if (options.index !== undefined) form.append('index', String(options.index))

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
        if (
          xhr.status >= 200 &&
          xhr.status < 300 &&
          parsed.success &&
          (parsed.secureUrl || parsed.url)
        ) {
          onProgress(100)
          resolve({ success: true, url: parsed.secureUrl || parsed.url })
          return
        }
        resolve({
          success: false,
          error: parsed.error || `Upload failed (HTTP ${xhr.status})`,
        })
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

export function validateServiceImageFile(file: File): string | null {
  if (!ALLOWED_TYPES.has(file.type.toLowerCase())) {
    return 'Unsupported format. Please select a JPG, PNG, WEBP, or GIF image.'
  }
  if (file.size <= 0) {
    return 'The selected file is empty.'
  }
  if (file.size > MAX_BYTES) {
    return 'Image exceeds the 10 MB size limit.'
  }
  return null
}

interface ServiceImageUploaderProps {
  value: string
  entitySlug?: string
  assetName: string
  disabled?: boolean
  onChange: (nextUrl: string) => void
  onSessionUpload?: (uploadedUrl: string) => void
}

export function ServiceImageUploader({
  value,
  entitySlug,
  assetName,
  disabled = false,
  onChange,
  onSessionUpload,
}: ServiceImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [failedUrl, setFailedUrl] = useState<string | null>(null)

  const previewSrc = value ? getOptimizedImageUrl(value, 'detail') || value : ''
  const previewFailed = Boolean(value && failedUrl === value)

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    const validationError = validateServiceImageFile(file)
    if (validationError) {
      setError(validationError)
      return
    }

    setUploading(true)
    setProgress(5)
    const res = await uploadServiceImageToCloudinary(
      file,
      {
        category: 'service-main',
        entitySlug: entitySlug || undefined,
        assetName: assetName || file.name.replace(/\.[^.]+$/, ''),
      },
      setProgress
    )
    setUploading(false)

    if (!res.success || !res.url) {
      setError(res.error || 'Failed to upload image.')
      setProgress(0)
      return
    }

    setFailedUrl(null)
    onSessionUpload?.(res.url)
    onChange(res.url)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    if (disabled || uploading) return
    const file = e.dataTransfer.files?.[0]
    void handleFile(file)
  }

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        disabled={disabled || uploading}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          void handleFile(file)
        }}
      />

      {value ? (
        <div className="space-y-2.5">
          <div
            onDragOver={(e) => {
              e.preventDefault()
              if (!disabled && !uploading) setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`relative aspect-video w-full overflow-hidden rounded-lg border bg-gray-100 transition-colors ${
              dragging ? 'border-[#E85A24] ring-2 ring-[#E85A24]/25' : 'border-gray-200'
            }`}
          >
            {previewFailed ? (
              <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-gray-400 p-4 text-center">
                <ImageIcon className="w-6 h-6" />
                <span className="text-xs">Image preview unavailable</span>
              </div>
            ) : (
              <img
                src={previewSrc}
                alt={assetName || 'Primary service image'}
                className="w-full h-full object-cover"
                onError={() => setFailedUrl(value)}
              />
            )}

            {uploading && (
              <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center gap-2 px-6">
                <Loader2 className="w-5 h-5 text-white animate-spin" />
                <Progress value={progress} className="w-full max-w-[180px] h-1.5" />
                <span className="text-[11px] text-white tabular-nums">{progress}%</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled || uploading}
              onClick={() => inputRef.current?.click()}
              className="flex-1 text-xs"
            >
              <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
              <span>Replace</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled || uploading}
              onClick={() => {
                setError(null)
                setFailedUrl(null)
                onChange('')
              }}
              className="text-xs text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
            >
              <Trash2 className="w-3.5 h-3.5 mr-1.5" />
              <span>Remove</span>
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled || uploading}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault()
            if (!disabled && !uploading) setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`w-full aspect-video rounded-lg border-2 border-dashed flex flex-col items-center justify-center gap-2 p-4 text-center transition-colors cursor-pointer disabled:opacity-60 ${
            dragging
              ? 'border-[#E85A24] bg-orange-50/60 text-[#E85A24]'
              : 'border-gray-300 bg-gray-50/70 hover:border-gray-400 hover:bg-gray-50 text-gray-600'
          }`}
        >
          {uploading ? (
            <>
              <Loader2 className="w-6 h-6 animate-spin text-[#E85A24]" />
              <Progress value={progress} className="w-full max-w-[160px] h-1.5" />
              <span className="text-xs text-gray-500 tabular-nums">
                Uploading… {progress}%
              </span>
            </>
          ) : (
            <>
              <div className="w-10 h-10 rounded-full bg-white border border-gray-200 flex items-center justify-center shadow-2xs">
                <Upload className="w-4 h-4 text-gray-600" />
              </div>
              <div className="space-y-0.5">
                <p className="text-xs font-medium text-gray-800">
                  Drag &amp; drop or browse image
                </p>
                <p className="text-[11px] text-gray-500">
                  JPG, PNG, WEBP, GIF · Max 10 MB · 16:9 recommended
                </p>
              </div>
            </>
          )}
        </button>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
    </div>
  )
}
