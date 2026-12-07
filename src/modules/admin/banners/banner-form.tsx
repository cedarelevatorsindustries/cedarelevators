'use client'

import React, { useState, useRef } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  Upload,
  Loader2,
  X,
  Image as ImageIcon,
  LayoutTemplate,
  GalleryHorizontalEnd,
  MousePointerClick,
  Link2,
  Ban,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ChevronUp,
  ChevronDown,
  Plus,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { useCreateBanner, useUpdateBanner } from '@/hooks/queries/useBanners'
import {
  HOMEPAGE_BANNER_PLACEMENTS,
  type Banner,
  type BannerCtaType,
  type BannerFormData,
  type BannerSlide,
  type HomepageBannerPlacement,
} from '@/lib/types/banners'

interface BannerFormProps {
  mode: 'create' | 'edit'
  initialBanner?: Banner | null
}

const MAX_IMAGE_BYTES = 10 * 1024 * 1024
const ACCEPTED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']

export function BannerForm({ mode, initialBanner }: BannerFormProps) {
  const router = useRouter()
  const createMutation = useCreateBanner()
  const updateMutation = useUpdateBanner()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const slideInputRef = useRef<HTMLInputElement>(null)

  const initialPlacement: HomepageBannerPlacement =
    initialBanner?.placement === 'shop-by-elevator-type'
      ? 'shop-by-elevator-type'
      : 'homepage-hero'

  const initialSlides: BannerSlide[] =
    initialPlacement === 'shop-by-elevator-type' &&
    Array.isArray(initialBanner?.slides) &&
    initialBanner.slides.length > 0
      ? [...initialBanner.slides].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      : []

  const [placement, setPlacement] = useState<HomepageBannerPlacement>(initialPlacement)
  const [displayMode, setDisplayMode] = useState<'single' | 'carousel'>(
    initialSlides.length > 1 ? 'carousel' : 'single'
  )
  const [slides, setSlides] = useState<BannerSlide[]>(initialSlides)
  const [internalName, setInternalName] = useState(initialBanner?.internal_name || '')
  const [imageUrl, setImageUrl] = useState(initialBanner?.image_url || '')
  const [title, setTitle] = useState(initialBanner?.title || '')
  const [subtitle, setSubtitle] = useState(initialBanner?.subtitle || '')
  const [ctaType, setCtaType] = useState<BannerCtaType>(
    initialPlacement === 'shop-by-elevator-type'
      ? 'image'
      : (initialBanner?.cta_type as BannerCtaType) || 'none'
  )
  const [ctaText, setCtaText] = useState(initialBanner?.cta_text || '')
  const [ctaLink, setCtaLink] = useState(initialBanner?.cta_link || '')
  const [position, setPosition] = useState<number>(initialBanner?.position ?? 0)
  const [isActive, setIsActive] = useState<boolean>(initialBanner?.is_active ?? true)

  const [isUploading, setIsUploading] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const isHero = placement === 'homepage-hero'
  const isSaving = createMutation.isPending || updateMutation.isPending
  const placementConfig = HOMEPAGE_BANNER_PLACEMENTS.find((p) => p.id === placement)!

  const handlePlacementChange = (next: HomepageBannerPlacement) => {
    setPlacement(next)
    setFormError(null)
    if (next === 'shop-by-elevator-type') {
      setCtaType('image')
    } else {
      setDisplayMode('single')
    }
  }

  const handleDisplayModeChange = (modeChoice: 'single' | 'carousel') => {
    setDisplayMode(modeChoice)
    setFormError(null)
    if (modeChoice === 'carousel' && slides.length === 0 && imageUrl.trim()) {
      setSlides([
        {
          id: `slide-${Date.now()}`,
          image_url: imageUrl.trim(),
          link: ctaLink.trim() || null,
          sort_order: 0,
        },
      ])
    } else if (modeChoice === 'single' && !imageUrl.trim() && slides.length > 0) {
      setImageUrl(slides[0].image_url)
    }
  }

  const uploadSingleImageFile = async (file: File): Promise<string | null> => {
    if (!ACCEPTED_TYPES.includes(file.type)) {
      toast.error(`${file.name}: Please upload a JPG, PNG, or WebP image.`)
      return null
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error(`${file.name}: Image must be 10MB or smaller.`)
      return null
    }

    const formData = new FormData()
    formData.append('file', file)
    formData.append(
      'category',
      placement === 'homepage-hero' ? 'banner-homepage' : 'banner-promotional'
    )

    const res = await fetch('/api/media/upload', {
      method: 'POST',
      body: formData,
    })
    const result = await res.json()

    if (!res.ok || !result.success || !result.url) {
      throw new Error(result.error || 'Image upload failed')
    }

    return result.url as string
  }

  const handleFileUpload = async (file: File) => {
    setIsUploading(true)
    try {
      const uploadedUrl = await uploadSingleImageFile(file)
      if (uploadedUrl) {
        setImageUrl(uploadedUrl)
        toast.success('Banner image uploaded')
      }
    } catch (err: any) {
      toast.error(err?.message || 'Failed to upload banner image')
    } finally {
      setIsUploading(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  const handleSlidesUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    const files = Array.from(fileList)
    setIsUploading(true)
    try {
      const added: BannerSlide[] = []
      for (const file of files) {
        const uploadedUrl = await uploadSingleImageFile(file)
        if (uploadedUrl) {
          added.push({
            id: `slide-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            image_url: uploadedUrl,
            link: null,
            sort_order: slides.length + added.length,
          })
        }
      }
      if (added.length > 0) {
        setSlides((prev) => {
          const next = [...prev, ...added].map((s, idx) => ({ ...s, sort_order: idx }))
          if (!imageUrl.trim() && next[0]?.image_url) {
            setImageUrl(next[0].image_url)
          }
          return next
        })
        toast.success(
          added.length === 1 ? 'Slide image added' : `${added.length} slide images added`
        )
      }
    } catch (err: any) {
      toast.error(err?.message || 'Failed to upload slide image')
    } finally {
      setIsUploading(false)
      if (slideInputRef.current) {
        slideInputRef.current.value = ''
      }
    }
  }

  const moveSlide = (index: number, direction: -1 | 1) => {
    setSlides((prev) => {
      const target = index + direction
      if (target < 0 || target >= prev.length) return prev
      const copy = [...prev]
      const [moved] = copy.splice(index, 1)
      copy.splice(target, 0, moved)
      return copy.map((s, idx) => ({ ...s, sort_order: idx }))
    })
  }

  const removeSlide = (index: number) => {
    setSlides((prev) => prev.filter((_, idx) => idx !== index).map((s, idx) => ({ ...s, sort_order: idx })))
  }

  const updateSlideLink = (index: number, value: string) => {
    setSlides((prev) =>
      prev.map((s, idx) => (idx === index ? { ...s, link: value } : s))
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)

    if (!internalName.trim()) {
      setFormError('Please enter a banner name for internal identification.')
      return
    }

    const isCarouselMode = !isHero && displayMode === 'carousel'
    const normalizedSlides: BannerSlide[] = isCarouselMode
      ? slides
          .filter((s) => s.image_url?.trim())
          .map((s, idx) => ({
            id: s.id || `slide-${idx}`,
            image_url: s.image_url.trim(),
            link: s.link?.trim() || null,
            sort_order: idx,
          }))
      : []

    const effectivePrimaryImage = isCarouselMode
      ? normalizedSlides[0]?.image_url || ''
      : imageUrl.trim()

    if (!effectivePrimaryImage) {
      setFormError(
        isCarouselMode
          ? 'Please upload at least one slide image for the carousel.'
          : 'Please upload a banner image.'
      )
      return
    }

    if (isHero) {
      if (ctaType === 'button') {
        if (!ctaText.trim()) {
          setFormError('Please enter a CTA button label.')
          return
        }
        if (!ctaLink.trim()) {
          setFormError('Please enter a destination URL for the CTA button.')
          return
        }
      } else if (ctaType === 'image' && !ctaLink.trim()) {
        setFormError('Please enter a destination URL for the clickable banner image.')
        return
      }
    } else {
      if (!ctaLink.trim()) {
        setFormError('Please enter a destination URL for this banner.')
        return
      }
    }

    const payload: BannerFormData = {
      internal_name: internalName.trim(),
      placement,
      image_url: effectivePrimaryImage,
      image_alt: isHero && title.trim() ? title.trim() : internalName.trim(),
      title: isHero ? title.trim() || null : null,
      subtitle: isHero ? subtitle.trim() || null : null,
      cta_type: isHero ? ctaType : 'image',
      cta_text: isHero && ctaType === 'button' ? ctaText.trim() : null,
      cta_link: isHero && ctaType === 'none' ? null : ctaLink.trim(),
      position: isHero ? 0 : Math.max(0, Number(position) || 0),
      is_active: isActive,
      slides: normalizedSlides,
    }

    try {
      if (mode === 'create') {
        await createMutation.mutateAsync(payload)
      } else if (initialBanner?.id) {
        await updateMutation.mutateAsync({ id: initialBanner.id, data: payload })
      }
      router.push('/admin/banners')
      router.refresh()
    } catch (err: any) {
      setFormError(err?.message || 'Unable to save banner.')
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pb-12">
      {/* Header — matches Product Editor & Collection Editor */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/admin/banners"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-gray-900 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Banners</span>
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight text-gray-900">
            {mode === 'create' ? 'Create Banner' : 'Edit Banner'}
          </h1>
          <p className="text-sm text-gray-600">
            Configure placement, imagery, and destination link for the homepage.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => router.push('/admin/banners')}
            disabled={isSaving}
            className="border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={isSaving || isUploading}
            className="bg-[#E85A24] hover:bg-[#d14c19] text-white shadow-xs"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                Saving...
              </>
            ) : mode === 'create' ? (
              'Create Banner'
            ) : (
              'Save Changes'
            )}
          </Button>
        </div>
      </div>

      {formError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50/70 px-4 py-3 flex items-start gap-2.5 text-sm text-red-800"
        >
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>{formError}</span>
        </div>
      )}

      {/* Main 8/4 Grid — matches Product Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (8 cols) */}
        <div className="lg:col-span-8 space-y-5 min-w-0">
          {/* 1. Placement Selection */}
          <Card className="border-gray-200 shadow-none">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold text-gray-900">
                Banner Placement
              </CardTitle>
              <p className="text-xs text-gray-500">
                Choose where this banner will appear on the public homepage.
              </p>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {HOMEPAGE_BANNER_PLACEMENTS.map((item) => {
                const selected = placement === item.id
                const Icon =
                  item.id === 'homepage-hero' ? LayoutTemplate : GalleryHorizontalEnd
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handlePlacementChange(item.id)}
                    className={`text-left rounded-xl border p-4 transition-all ${
                      selected
                        ? 'border-orange-500 bg-orange-50/50 ring-1 ring-orange-500/20'
                        : 'border-gray-200 bg-white hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="inline-flex items-center gap-2 text-sm font-semibold text-gray-900">
                        <Icon
                          className={`w-4 h-4 ${
                            selected ? 'text-orange-600' : 'text-gray-400'
                          }`}
                        />
                        <span>{item.label}</span>
                      </span>
                      {selected && (
                        <CheckCircle2 className="w-4 h-4 text-orange-600 shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-gray-600 leading-relaxed">
                      {item.description}
                    </p>
                    <p className="text-[11px] text-gray-500 mt-2 font-mono">
                      Recommended: {item.recommendedSize} ({item.aspectRatio})
                    </p>
                  </button>
                )
              })}
            </CardContent>
          </Card>

          {/* 2. Banner Identity & Image */}
          <Card className="border-gray-200 shadow-none">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold text-gray-900">
                Banner Details &amp; Media
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-1.5">
                <Label htmlFor="banner-name" className="text-sm text-gray-800">
                  Banner Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="banner-name"
                  value={internalName}
                  onChange={(e) => setInternalName(e.target.value)}
                  placeholder={
                    isHero
                      ? 'e.g. Monsoon Spares Hero Promo'
                      : 'e.g. Passenger Lift Components Banner'
                  }
                  className="bg-white border-gray-300"
                />
                <p className="text-xs text-gray-500">
                  Used internally in the admin list to identify this banner.
                </p>
              </div>

              {/* Display Mode Selector (Shop by Elevator Type only) */}
              {!isHero && (
                <div className="space-y-2">
                  <Label className="text-sm text-gray-800">Display Mode</Label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleDisplayModeChange('single')}
                      className={`text-left rounded-lg border p-3 transition-all ${
                        displayMode === 'single'
                          ? 'border-orange-500 bg-orange-50/50'
                          : 'border-gray-200 bg-white hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-xs font-semibold text-gray-900">
                        <ImageIcon
                          className={`w-3.5 h-3.5 ${
                            displayMode === 'single' ? 'text-orange-600' : 'text-gray-400'
                          }`}
                        />
                        <span>Single Image</span>
                      </div>
                      <p className="text-[11px] text-gray-500 mt-1">
                        Display one full-width clickable banner image.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDisplayModeChange('carousel')}
                      className={`text-left rounded-lg border p-3 transition-all ${
                        displayMode === 'carousel'
                          ? 'border-orange-500 bg-orange-50/50'
                          : 'border-gray-200 bg-white hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-xs font-semibold text-gray-900">
                        <GalleryHorizontalEnd
                          className={`w-3.5 h-3.5 ${
                            displayMode === 'carousel' ? 'text-orange-600' : 'text-gray-400'
                          }`}
                        />
                        <span>Multiple Images (Carousel)</span>
                      </div>
                      <p className="text-[11px] text-gray-500 mt-1">
                        Upload multiple banner slides with navigation arrows &amp; dots.
                      </p>
                    </button>
                  </div>
                </div>
              )}

              {/* Banner Image Upload (Single Mode OR Hero) */}
              {(isHero || displayMode === 'single') ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm text-gray-800">
                    Banner Image <span className="text-red-500">*</span>
                  </Label>
                  <span className="text-xs text-gray-500">
                    {placementConfig.recommendedSize}
                  </span>
                </div>

                {imageUrl ? (
                  <div className="space-y-2.5">
                    <div className="relative w-full aspect-[21/9] rounded-xl overflow-hidden border border-gray-200 bg-gray-100">
                      <Image
                        src={imageUrl}
                        alt={internalName || 'Banner preview'}
                        fill
                        sizes="(max-width: 1024px) 100vw, 66vw"
                        className="object-cover"
                      />
                      <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={isUploading}
                          className="h-7 px-2.5 text-xs bg-white/95 hover:bg-white text-gray-800 shadow-xs"
                        >
                          Replace
                        </Button>
                        <button
                          type="button"
                          onClick={() => setImageUrl('')}
                          aria-label="Remove banner image"
                          className="h-7 w-7 rounded-md bg-white/95 hover:bg-red-50 text-gray-600 hover:text-red-600 flex items-center justify-center shadow-xs transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => !isUploading && fileInputRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault()
                      setIsDragging(true)
                    }}
                    onDragLeave={(e) => {
                      e.preventDefault()
                      setIsDragging(false)
                    }}
                    onDrop={(e) => {
                      e.preventDefault()
                      setIsDragging(false)
                      const file = e.dataTransfer.files?.[0]
                      if (file) handleFileUpload(file)
                    }}
                    className={`rounded-xl border-2 border-dashed p-8 text-center transition-colors cursor-pointer ${
                      isDragging
                        ? 'border-orange-500 bg-orange-50/60'
                        : 'border-gray-300 bg-gray-50/50 hover:border-orange-400'
                    }`}
                  >
                    {isUploading ? (
                      <div className="flex flex-col items-center gap-2 text-gray-600">
                        <Loader2 className="w-7 h-7 animate-spin text-orange-600" />
                        <p className="text-sm font-medium">Uploading image...</p>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-1.5">
                        <Upload className="w-7 h-7 text-gray-400 mb-1" />
                        <p className="text-sm font-medium text-gray-800">
                          Click to upload or drag &amp; drop
                        </p>
                        <p className="text-xs text-gray-500">
                          JPG, PNG, or WebP up to 10MB · Recommended {placementConfig.recommendedSize}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPTED_TYPES.join(',')}
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) handleFileUpload(file)
                  }}
                  className="hidden"
                />
              </div>
              ) : (
                /* Multiple Images Carousel Uploader */
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm text-gray-800">
                      Carousel Slide Images <span className="text-red-500">*</span>
                    </Label>
                    <span className="text-xs text-gray-500">
                      {slides.length} {slides.length === 1 ? 'slide' : 'slides'} · {placementConfig.recommendedSize}
                    </span>
                  </div>

                  {slides.length > 0 && (
                    <div className="space-y-2.5">
                      {slides.map((slide, idx) => (
                        <div
                          key={slide.id || idx}
                          className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-xl border border-gray-200 bg-white"
                        >
                          <div className="relative w-full sm:w-36 aspect-[21/7] rounded-lg overflow-hidden border border-gray-200 bg-gray-100 shrink-0">
                            <Image
                              src={slide.image_url}
                              alt={`Slide ${idx + 1}`}
                              fill
                              sizes="144px"
                              className="object-cover"
                            />
                            <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/70 text-[10px] font-medium text-white">
                              #{idx + 1}
                            </span>
                          </div>

                          <div className="flex-1 min-w-0 space-y-1">
                            <Label className="text-xs text-gray-600">
                              Slide {idx + 1} Destination URL{' '}
                              <span className="text-gray-400">(optional override)</span>
                            </Label>
                            <Input
                              value={slide.link || ''}
                              onChange={(e) => updateSlideLink(idx, e.target.value)}
                              placeholder={ctaLink || '/products (defaults to main URL)'}
                              className="h-8 text-xs bg-white border-gray-300"
                            />
                          </div>

                          <div className="flex items-center gap-1 self-end sm:self-center shrink-0">
                            <button
                              type="button"
                              onClick={() => moveSlide(idx, -1)}
                              disabled={idx === 0}
                              aria-label="Move slide up"
                              className="p-1.5 rounded-md border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-30"
                            >
                              <ChevronUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveSlide(idx, 1)}
                              disabled={idx === slides.length - 1}
                              aria-label="Move slide down"
                              className="p-1.5 rounded-md border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-30"
                            >
                              <ChevronDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeSlide(idx)}
                              aria-label={`Remove slide ${idx + 1}`}
                              className="p-1.5 rounded-md border border-gray-200 text-gray-500 hover:text-red-600 hover:bg-red-50"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div
                    onClick={() => !isUploading && slideInputRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault()
                      setIsDragging(true)
                    }}
                    onDragLeave={(e) => {
                      e.preventDefault()
                      setIsDragging(false)
                    }}
                    onDrop={(e) => {
                      e.preventDefault()
                      setIsDragging(false)
                      handleSlidesUpload(e.dataTransfer.files)
                    }}
                    className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors cursor-pointer ${
                      isDragging
                        ? 'border-orange-500 bg-orange-50/60'
                        : 'border-gray-300 bg-gray-50/50 hover:border-orange-400'
                    }`}
                  >
                    {isUploading ? (
                      <div className="flex flex-col items-center gap-2 text-gray-600">
                        <Loader2 className="w-6 h-6 animate-spin text-orange-600" />
                        <p className="text-sm font-medium">Uploading slide images...</p>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-1">
                        <Plus className="w-6 h-6 text-orange-500 mb-0.5" />
                        <p className="text-sm font-medium text-gray-800">
                          {slides.length === 0
                            ? 'Upload multiple carousel images'
                            : 'Add more slide images'}
                        </p>
                        <p className="text-xs text-gray-500">
                          Select one or multiple JPG, PNG, or WebP files (max 10MB each)
                        </p>
                      </div>
                    )}
                  </div>

                  <input
                    ref={slideInputRef}
                    type="file"
                    multiple
                    accept={ACCEPTED_TYPES.join(',')}
                    onChange={(e) => handleSlidesUpload(e.target.files)}
                    className="hidden"
                  />
                </div>
              )}
            </CardContent>
          </Card>

          {/* 3. Conditional Placement Settings */}
          {isHero ? (
            <Card className="border-gray-200 shadow-none">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-semibold text-gray-900">
                  Hero Content &amp; Call to Action
                </CardTitle>
                <p className="text-xs text-gray-500">
                  Leave heading, description, and CTA empty to show a pure image banner.
                </p>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid grid-cols-1 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="hero-heading" className="text-sm text-gray-800">
                      Heading <span className="text-gray-400 text-xs">(Optional)</span>
                    </Label>
                    <Input
                      id="hero-heading"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Precision Elevator Components"
                      className="bg-white border-gray-300"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="hero-description" className="text-sm text-gray-800">
                      Description <span className="text-gray-400 text-xs">(Optional)</span>
                    </Label>
                    <textarea
                      id="hero-description"
                      rows={2}
                      value={subtitle}
                      onChange={(e) => setSubtitle(e.target.value)}
                      placeholder="Short supporting line displayed beneath the heading..."
                      className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                    />
                  </div>
                </div>

                {/* CTA Mode Selector */}
                <div className="space-y-2 pt-2 border-t border-gray-100">
                  <Label className="text-sm text-gray-800">CTA Interaction Mode</Label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {[
                      {
                        value: 'button' as BannerCtaType,
                        label: 'Direct CTA Button',
                        desc: 'Show a button over the banner',
                        icon: MousePointerClick,
                      },
                      {
                        value: 'image' as BannerCtaType,
                        label: 'Clickable Banner Image',
                        desc: 'Entire image links to URL',
                        icon: Link2,
                      },
                      {
                        value: 'none' as BannerCtaType,
                        label: 'No CTA',
                        desc: 'Display image only',
                        icon: Ban,
                      },
                    ].map((option) => {
                      const active = ctaType === option.value
                      const OptIcon = option.icon
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setCtaType(option.value)}
                          className={`text-left rounded-lg border p-3 transition-all ${
                            active
                              ? 'border-orange-500 bg-orange-50/50'
                              : 'border-gray-200 bg-white hover:border-gray-300'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-900">
                            <OptIcon
                              className={`w-3.5 h-3.5 ${
                                active ? 'text-orange-600' : 'text-gray-400'
                              }`}
                            />
                            <span>{option.label}</span>
                          </div>
                          <p className="text-[11px] text-gray-500 mt-1">{option.desc}</p>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {ctaType === 'button' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="hero-cta-label" className="text-sm text-gray-800">
                        CTA Label <span className="text-red-500">*</span>
                      </Label>
                      <Input
                        id="hero-cta-label"
                        value={ctaText}
                        onChange={(e) => setCtaText(e.target.value)}
                        placeholder="e.g. Explore Products"
                        className="bg-white border-gray-300"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="hero-cta-url" className="text-sm text-gray-800">
                        Destination URL <span className="text-red-500">*</span>
                      </Label>
                      <Input
                        id="hero-cta-url"
                        value={ctaLink}
                        onChange={(e) => setCtaLink(e.target.value)}
                        placeholder="/products or https://..."
                        className="bg-white border-gray-300"
                      />
                    </div>
                  </div>
                )}

                {ctaType === 'image' && (
                  <div className="space-y-1.5">
                    <Label htmlFor="hero-image-url" className="text-sm text-gray-800">
                      Destination URL <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="hero-image-url"
                      value={ctaLink}
                      onChange={(e) => setCtaLink(e.target.value)}
                      placeholder="/products or /quotes/new"
                      className="bg-white border-gray-300"
                    />
                    <p className="text-xs text-gray-500">
                      Clicking anywhere on the hero banner image will redirect here.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card className="border-gray-200 shadow-none">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-semibold text-gray-900">
                  Link &amp; Display Order
                </CardTitle>
                <p className="text-xs text-gray-500">
                  The entire banner image acts as a hyperlink. Multiple active banners display as a carousel.
                </p>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <Label htmlFor="secondary-url" className="text-sm text-gray-800">
                    Destination URL <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="secondary-url"
                    value={ctaLink}
                    onChange={(e) => setCtaLink(e.target.value)}
                    placeholder="/products?type=passenger-elevators"
                    className="bg-white border-gray-300"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="secondary-order" className="text-sm text-gray-800">
                    Display Order
                  </Label>
                  <Input
                    id="secondary-order"
                    type="number"
                    min={0}
                    value={position}
                    onChange={(e) => setPosition(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="bg-white border-gray-300"
                  />
                  <p className="text-[11px] text-gray-500">Lower numbers appear first.</p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* RIGHT SIDEBAR (4 cols) */}
        <aside className="lg:col-span-4 space-y-5 min-w-0">
          {/* Status Card */}
          <Card className="border-gray-200 shadow-none">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-gray-900">Status</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-gray-50/70 px-3.5 py-3">
                <div>
                  <p className="text-sm font-medium text-gray-900">
                    {isActive ? 'Active' : 'Inactive'}
                  </p>
                  <p className="text-xs text-gray-500">
                    {isActive
                      ? 'Visible on the public homepage'
                      : 'Hidden from the public homepage'}
                  </p>
                </div>
                <Switch
                  checked={isActive}
                  onCheckedChange={setIsActive}
                  aria-label="Toggle banner active status"
                />
              </div>
              {isHero && (
                <p className="text-xs text-gray-500 leading-relaxed">
                  When an active Hero Banner exists, it replaces the default homepage hero. When inactive or deleted, the default hero is shown automatically.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Compact Live Preview */}
          <Card className="border-gray-200 shadow-none overflow-hidden py-0">
            <CardHeader className="px-4 pt-4 pb-2.5">
              <CardTitle className="text-sm font-semibold text-gray-900">
                Storefront Preview
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4 space-y-2.5">
              {(!isHero && displayMode === 'carousel' ? slides[0]?.image_url : imageUrl) ? (
                <div className="space-y-2">
                  <div className="relative w-full aspect-[16/7] rounded-lg overflow-hidden border border-gray-200 bg-gray-900">
                    <Image
                      src={(!isHero && displayMode === 'carousel' ? slides[0]?.image_url : imageUrl) || ''}
                      alt={internalName || 'Preview'}
                      fill
                      sizes="360px"
                      className="object-cover"
                    />
                    {isHero && (title.trim() || subtitle.trim() || (ctaType === 'button' && ctaText.trim())) && (
                      <div className="absolute inset-0 bg-gradient-to-r from-black/65 via-black/35 to-transparent p-3.5 flex flex-col justify-center">
                        {title.trim() && (
                          <p className="text-xs font-semibold text-white line-clamp-1">
                            {title.trim()}
                          </p>
                        )}
                        {subtitle.trim() && (
                          <p className="text-[10px] text-white/85 line-clamp-2 mt-0.5">
                            {subtitle.trim()}
                          </p>
                        )}
                        {ctaType === 'button' && ctaText.trim() && (
                          <span className="mt-2 inline-flex items-center gap-1 self-start rounded bg-[#E85A24] px-2 py-1 text-[10px] font-medium text-white">
                            <span>{ctaText.trim()}</span>
                            <ArrowRight className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  {!isHero && displayMode === 'carousel' && slides.length > 1 && (
                    <div className="flex items-center justify-center gap-1.5">
                      {slides.map((s, idx) => (
                        <span
                          key={s.id || idx}
                          className={`h-1.5 rounded-full ${
                            idx === 0 ? 'w-4 bg-orange-600' : 'w-1.5 bg-gray-300'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="aspect-[16/7] rounded-lg border border-dashed border-gray-200 bg-gray-50 flex flex-col items-center justify-center text-gray-400 gap-1">
                  <ImageIcon className="w-6 h-6" />
                  <span className="text-xs">Upload an image to preview</span>
                </div>
              )}

              <div className="text-xs text-gray-500 flex items-center justify-between pt-1">
                <span>{placementConfig.label}</span>
                <span className="font-mono text-[11px]">{placementConfig.aspectRatio}</span>
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>
    </form>
  )
}
