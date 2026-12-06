"use client"

import { useRef, useState } from "react"
import {
  ArrowLeft,
  ArrowRight,
  Image as ImageIcon,
  Loader2,
  Star,
  Trash2,
  Upload,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { CollapsibleEditorCard } from "../collapsible-editor-card"
import type { ProductImageItem } from "../types"

interface MediaCardProps {
  images: ProductImageItem[]
  onImagesChange: (images: ProductImageItem[], thumbnailUrl?: string) => void
  onUploadingChange?: (isUploading: boolean) => void
}

const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB
const ALLOWED_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"]

export function MediaCard({ images, onImagesChange, onUploadingChange }: MediaCardProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({})

  const syncPrimary = (next: ProductImageItem[]): { list: ProductImageItem[]; thumb?: string } => {
    if (next.length === 0) return { list: [], thumb: undefined }
    const hasPrimary = next.some((img) => img.isPrimary)
    const normalized = next.map((img, idx) => ({
      ...img,
      isPrimary: hasPrimary ? img.isPrimary : idx === 0,
      sort_order: idx,
    }))
    const primary = normalized.find((i) => i.isPrimary) || normalized[0]
    return { list: normalized, thumb: primary?.url }
  }

  const setProcessingState = (uploading: boolean) => {
    setIsProcessing(uploading)
    onUploadingChange?.(uploading)
  }

  const processFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    setUploadError(null)
    setProcessingState(true)

    try {
      const files = Array.from(fileList)
      const validFiles: File[] = []
      const errors: string[] = []

      for (const file of files) {
        if (file.size > MAX_FILE_SIZE) {
          errors.push(`${file.name}: exceeds 10MB limit`)
          continue
        }
        if (!ALLOWED_TYPES.includes(file.type)) {
          errors.push(`${file.name}: only JPG, PNG, WebP, or GIF allowed`)
          continue
        }
        validFiles.push(file)
      }

      const added: ProductImageItem[] = []

      if (validFiles.length > 0) {
        const results = await Promise.all(
          validFiles.map(async (file, idx) => {
            const isMainSlot = images.length === 0 && idx === 0
            const sigRes = await fetch("/api/media/cloudinary/sign", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                category: isMainSlot ? "product-main" : "product-gallery",
                entitySlug: file.name.replace(/\.[^.]+$/, ""),
                index: images.length + idx,
              }),
            })

            if (!sigRes.ok) {
              const sigErr = await sigRes.json().catch(() => ({}))
              throw new Error(sigErr?.error || "Failed to initialize image upload.")
            }

            const { signature, timestamp, cloudName, apiKey, folder, publicId, displayName } =
              await sigRes.json()
            const uploadUrl = `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`

            const payload = new FormData()
            payload.append("file", file)
            payload.append("api_key", apiKey)
            payload.append("timestamp", String(timestamp))
            payload.append("signature", signature)
            payload.append("asset_folder", folder)
            payload.append("public_id", publicId)
            payload.append("display_name", displayName)

            const res = await fetch(uploadUrl, {
              method: "POST",
              body: payload,
            })

            if (!res.ok) {
              const errData = await res.json().catch(() => ({}))
              throw new Error(
                errData?.error?.message || `Failed to upload ${file.name}`
              )
            }

            const data = await res.json()

            // Server-side verification of the uploaded asset
            const verifyRes = await fetch("/api/media/cloudinary/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                publicId: data.public_id,
                resourceType: "image",
              }),
            })
            if (!verifyRes.ok) {
              const vErr = await verifyRes.json().catch(() => ({}))
              throw new Error(vErr?.error || `Failed to verify ${file.name}`)
            }
            const verified = await verifyRes.json()

            return {
              id: verified.publicId || data.public_id || `img-${Date.now()}-${idx}`,
              url: (verified.url || data.secure_url) as string,
              alt: file.name.replace(/\.[^.]+$/, ""),
              isPrimary: isMainSlot,
              public_id: (verified.publicId || data.public_id) as string,
            } satisfies ProductImageItem
          })
        )

        added.push(...results)
      }

      if (errors.length > 0) {
        setUploadError(errors.join(" • "))
      }

      if (added.length > 0) {
        const { list, thumb } = syncPrimary([...images, ...added])
        onImagesChange(list, thumb)
      }
    } catch (err: any) {
      setUploadError(err?.message || "Failed to upload selected image(s).")
    } finally {
      setProcessingState(false)
    }
  }

  const handleSetPrimary = (id: string) => {
    const updated = images.map((img) => ({
      ...img,
      isPrimary: img.id === id,
    }))
    const primary = updated.find((i) => i.isPrimary)
    onImagesChange(updated, primary?.url)
  }

  const handleRemove = (id: string) => {
    const filtered = images.filter((img) => img.id !== id)
    const { list, thumb } = syncPrimary(filtered)
    onImagesChange(list, thumb)
  }

  const handleMove = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= images.length) return
    const copy = [...images]
    const [moved] = copy.splice(index, 1)
    copy.splice(targetIndex, 0, moved)
    const { list, thumb } = syncPrimary(copy)
    onImagesChange(list, thumb)
  }

  return (
    <CollapsibleEditorCard
      id="section-media"
      title="Product Media"
      subtitle="Upload product photos, set the primary thumbnail, and reorder gallery display"
      summary={images.length > 0 ? `${images.length} ${images.length === 1 ? "image" : "images"}` : "No images"}
      defaultOpen={true}
    >
      <div className="space-y-4">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/gif"
          onChange={(e) => {
            processFiles(e.target.files)
            e.target.value = ""
          }}
          className="hidden"
        />

        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragOver(false)
            processFiles(e.dataTransfer.files)
          }}
          className={cn(
            "rounded-xl border border-dashed px-4 py-6 text-center transition-colors",
            dragOver
              ? "border-[#E85A24] bg-[#FFF8F5]"
              : "border-[#D9D5CD] bg-[#FAF9F6]/60 hover:bg-[#FAF9F6]"
          )}
        >
          <div className="flex flex-col items-center gap-2">
            <div className="w-9 h-9 rounded-lg bg-white border border-[#EAE8E2] flex items-center justify-center">
              {isProcessing ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#E85A24]" />
              ) : (
                <Upload className="w-4 h-4 text-[#77736D]" />
              )}
            </div>
            <div>
              <p className="text-xs font-medium text-[#171717]">
                Drag and drop images here, or{" "}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-[#E85A24] hover:underline font-semibold cursor-pointer"
                >
                  browse files
                </button>
              </p>
              <p className="text-[11px] text-[#77736D] mt-0.5">
                {isProcessing
                  ? "Uploading image(s) to Cloudinary..."
                  : "JPG, PNG, WebP, or GIF up to 10MB. Uploaded directly to Cloudinary."}
              </p>
            </div>
          </div>
        </div>

        {uploadError && (
          <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {uploadError}
          </p>
        )}

        {/* Image Grid */}
        {images.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {images.map((img, index) => (
              <div
                key={img.id}
                className={cn(
                  "group relative rounded-lg border bg-[#FAF9F6] overflow-hidden flex flex-col",
                  img.isPrimary ? "border-[#E85A24] ring-1 ring-[#E85A24]/30" : "border-[#EAE8E2]"
                )}
              >
                <div className="aspect-square w-full bg-white flex items-center justify-center overflow-hidden relative">
                  {img.url && !failedUrls[img.id] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={img.url}
                      alt={img.alt || `Product image ${index + 1}`}
                      onError={() => setFailedUrls((p) => ({ ...p, [img.id]: true }))}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ImageIcon className="w-6 h-6 text-[#A09B94]" />
                  )}

                  {img.isPrimary && (
                    <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-1 rounded-md bg-[#E85A24] px-1.5 py-0.5 text-[10px] font-semibold text-white shadow-sm">
                      <Star className="w-2.5 h-2.5 fill-current" />
                      Primary
                    </span>
                  )}
                </div>

                {/* Compact action bar */}
                <div className="flex items-center justify-between gap-1 px-1.5 py-1.5 bg-white border-t border-[#F0EDE6]">
                  <div className="flex items-center gap-0.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={index === 0}
                      onClick={() => handleMove(index, -1)}
                      aria-label="Move image left"
                      className="h-6 w-6 text-[#77736D] hover:text-[#171717]"
                    >
                      <ArrowLeft className="w-3 h-3" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={index === images.length - 1}
                      onClick={() => handleMove(index, 1)}
                      aria-label="Move image right"
                      className="h-6 w-6 text-[#77736D] hover:text-[#171717]"
                    >
                      <ArrowRight className="w-3 h-3" />
                    </Button>
                  </div>

                  <div className="flex items-center gap-1">
                    {!img.isPrimary && (
                      <button
                        type="button"
                        onClick={() => handleSetPrimary(img.id)}
                        className="text-[10.5px] font-medium text-[#6B6760] hover:text-[#E85A24] px-1 cursor-pointer"
                      >
                        Primary
                      </button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => handleRemove(img.id)}
                      aria-label="Remove image"
                      className="h-6 w-6 text-[#77736D] hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </CollapsibleEditorCard>
  )
}
