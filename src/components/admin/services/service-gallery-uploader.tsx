'use client'

import { useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ImageIcon,
  Loader2,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import type { ServiceGalleryRecord } from '@/lib/data/services'
import { getOptimizedImageUrl } from '@/lib/media/image-url'
import {
  uploadServiceImageToCloudinary,
  validateServiceImageFile,
} from './service-image-uploader'

interface ServiceGalleryUploaderProps {
  images: ServiceGalleryRecord[]
  entitySlug?: string
  assetName: string
  disabled?: boolean
  onChange: (nextImages: ServiceGalleryRecord[]) => void
  onSessionUpload?: (uploadedUrl: string) => void
}

export function ServiceGalleryUploader({
  images,
  entitySlug,
  assetName,
  disabled = false,
  onChange,
  onSessionUpload,
}: ServiceGalleryUploaderProps) {
  const multiInputRef = useRef<HTMLInputElement>(null)
  const replaceInputRef = useRef<HTMLInputElement>(null)
  const replaceIndexRef = useRef<number | null>(null)

  const [dragging, setDragging] = useState(false)
  const [uploadingCount, setUploadingCount] = useState(0)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({})

  const handleUploadFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList)
    if (files.length === 0) return

    setError(null)
    const validFiles: File[] = []
    for (const file of files) {
      const err = validateServiceImageFile(file)
      if (err) {
        setError(`${file.name}: ${err}`)
        continue
      }
      validFiles.push(file)
    }
    if (validFiles.length === 0) return

    setUploadingCount(validFiles.length)
    setProgress(5)

    const uploaded: ServiceGalleryRecord[] = []
    for (let i = 0; i < validFiles.length; i++) {
      const file = validFiles[i]
      const res = await uploadServiceImageToCloudinary(
        file,
        {
          category: 'service-gallery',
          entitySlug: entitySlug || undefined,
          assetName: assetName || file.name.replace(/\.[^.]+$/, ''),
          index: images.length + i,
        },
        (p) => {
          const overall = Math.round(((i + p / 100) / validFiles.length) * 100)
          setProgress(overall)
        }
      )

      if (res.success && res.url) {
        onSessionUpload?.(res.url)
        uploaded.push({
          url: res.url,
          alt: `${assetName || 'Service'} gallery image ${images.length + uploaded.length + 1}`,
        })
      } else {
        setError(res.error || `Failed to upload ${file.name}`)
      }
    }

    setUploadingCount(0)
    setProgress(0)
    if (uploaded.length > 0) {
      onChange([...images, ...uploaded])
    }
  }

  const handleReplaceFile = async (file: File | undefined) => {
    const targetIdx = replaceIndexRef.current
    replaceIndexRef.current = null
    if (!file || targetIdx === null) return

    setError(null)
    const validationErr = validateServiceImageFile(file)
    if (validationErr) {
      setError(validationErr)
      return
    }

    setUploadingCount(1)
    setProgress(10)
    const res = await uploadServiceImageToCloudinary(
      file,
      {
        category: 'service-gallery',
        entitySlug: entitySlug || undefined,
        assetName: assetName || file.name.replace(/\.[^.]+$/, ''),
        index: targetIdx,
      },
      setProgress
    )
    setUploadingCount(0)
    setProgress(0)

    if (!res.success || !res.url) {
      setError(res.error || 'Failed to replace image.')
      return
    }

    onSessionUpload?.(res.url)
    onChange(
      images.map((img, idx) => (idx === targetIdx ? { ...img, url: res.url! } : img))
    )
  }

  const moveImage = (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= images.length) return
    const next = [...images]
    const [moved] = next.splice(index, 1)
    next.splice(target, 0, moved)
    onChange(next)
  }

  const removeImage = (index: number) => {
    onChange(images.filter((_, idx) => idx !== index))
  }

  const updateAlt = (index: number, alt: string) => {
    onChange(images.map((img, idx) => (idx === index ? { ...img, alt } : img)))
  }

  const isUploading = uploadingCount > 0

  return (
    <div className="space-y-4">
      <input
        ref={multiInputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        disabled={disabled || isUploading}
        onChange={(e) => {
          if (e.target.files) void handleUploadFiles(e.target.files)
          e.target.value = ''
        }}
      />
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        disabled={disabled || isUploading}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          void handleReplaceFile(file)
        }}
      />

      {/* Dropzone */}
      <button
        type="button"
        disabled={disabled || isUploading}
        onClick={() => multiInputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          if (!disabled && !isUploading) setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          if (disabled || isUploading) return
          if (e.dataTransfer.files?.length) void handleUploadFiles(e.dataTransfer.files)
        }}
        className={`w-full rounded-lg border-2 border-dashed px-4 py-6 flex flex-col items-center justify-center gap-2 text-center transition-colors cursor-pointer disabled:opacity-60 ${
          dragging
            ? 'border-[#E85A24] bg-orange-50/60 text-[#E85A24]'
            : 'border-gray-300 bg-gray-50/70 hover:border-gray-400 hover:bg-gray-50 text-gray-600'
        }`}
      >
        {isUploading ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin text-[#E85A24]" />
            <Progress value={progress} className="w-full max-w-[220px] h-1.5" />
            <span className="text-xs text-gray-500 tabular-nums">
              Uploading {uploadingCount} {uploadingCount === 1 ? 'image' : 'images'}… {progress}%
            </span>
          </>
        ) : (
          <>
            <Upload className="w-5 h-5 text-gray-500" />
            <div className="space-y-0.5">
              <p className="text-xs sm:text-sm font-medium text-gray-800">
                Drag &amp; drop gallery images or click to browse
              </p>
              <p className="text-[11px] text-gray-500">
                Multiple files supported · JPG, PNG, WEBP, GIF · Max 10 MB each
              </p>
            </div>
          </>
        )}
      </button>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Uploaded Gallery Grid */}
      {images.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {images.map((img, idx) => {
            const thumb = getOptimizedImageUrl(img.url, 'card') || img.url
            const broken = Boolean(failedUrls[img.url])

            return (
              <div
                key={`${img.url}-${idx}`}
                className="rounded-lg border border-gray-200 bg-white overflow-hidden flex flex-col"
              >
                <div className="relative aspect-[4/3] bg-gray-100 overflow-hidden">
                  {broken ? (
                    <div className="w-full h-full flex items-center justify-center text-gray-400">
                      <ImageIcon className="w-6 h-6" />
                    </div>
                  ) : (
                    <img
                      src={thumb}
                      alt={img.alt || `Gallery image ${idx + 1}`}
                      className="w-full h-full object-cover"
                      onError={() =>
                        setFailedUrls((prev) => ({ ...prev, [img.url]: true }))
                      }
                    />
                  )}
                  <span className="absolute top-2 left-2 rounded bg-black/65 px-1.5 py-0.5 text-[10px] tabular-nums text-white">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                </div>

                <div className="p-2.5 space-y-2 flex-1 flex flex-col justify-between">
                  <Input
                    value={img.alt ?? ''}
                    onChange={(e) => updateAlt(idx, e.target.value)}
                    placeholder="Alt text (optional)"
                    className="h-8 text-xs"
                  />

                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveImage(idx, -1)}
                        disabled={disabled || idx === 0}
                        aria-label="Move image left"
                        className="p-1.5 rounded border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowLeft className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveImage(idx, 1)}
                        disabled={disabled || idx === images.length - 1}
                        aria-label="Move image right"
                        className="p-1.5 rounded border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          replaceIndexRef.current = idx
                          replaceInputRef.current?.click()
                        }}
                        disabled={disabled || isUploading}
                        aria-label="Replace image"
                        className="p-1.5 rounded border border-gray-200 text-gray-600 hover:bg-gray-50 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeImage(idx)}
                        disabled={disabled || isUploading}
                        aria-label="Remove image"
                        className="p-1.5 rounded border border-gray-200 text-gray-400 hover:text-red-600 hover:bg-red-50 hover:border-red-200 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
