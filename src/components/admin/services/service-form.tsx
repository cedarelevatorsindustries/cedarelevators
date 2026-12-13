'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpRight,
  Edit,
  Globe,
  ImageIcon,
  Loader2,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  createAdminService,
  deleteAdminService,
  updateAdminService,
} from '@/lib/actions/admin-services'
import type {
  CedarService,
  ServiceFaqRecord,
  ServiceGalleryRecord,
} from '@/lib/data/services'
import { getOptimizedImageUrl } from '@/lib/media/image-url'
import { ServiceImageUploader } from './service-image-uploader'
import { ServiceGalleryUploader } from './service-gallery-uploader'

function previewSlugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 96)
}

interface ServiceFormProps {
  mode: 'create' | 'edit'
  initialService?: CedarService
}

export function ServiceForm({ mode, initialService }: ServiceFormProps) {
  const router = useRouter()
  const [isEditing, setIsEditing] = useState(mode === 'create')
  const [saving, setSaving] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const [name, setName] = useState(initialService?.name ?? '')
  const [shortDescription, setShortDescription] = useState(
    initialService?.short_description ?? ''
  )
  const [fullDescription, setFullDescription] = useState(
    initialService?.full_description ?? ''
  )
  const [imageUrl, setImageUrl] = useState(initialService?.image_url ?? '')
  const [galleryImages, setGalleryImages] = useState<ServiceGalleryRecord[]>(
    initialService?.gallery_images ?? []
  )
  const [scopeItems, setScopeItems] = useState<string[]>(
    initialService?.scope_items ?? []
  )
  const [faqs, setFaqs] = useState<ServiceFaqRecord[]>(
    initialService?.faqs ?? []
  )
  const [displayOrder, setDisplayOrder] = useState<number>(
    initialService?.display_order ?? 1
  )
  const [isActive, setIsActive] = useState<boolean>(
    initialService?.is_active ?? true
  )
  const [isDirty, setIsDirty] = useState(false)

  const markDirty = () => {
    if (!isDirty) setIsDirty(true)
  }

  const resetToInitial = () => {
    if (!initialService) return
    setName(initialService.name)
    setShortDescription(initialService.short_description)
    setFullDescription(initialService.full_description)
    setImageUrl(initialService.image_url)
    setGalleryImages(initialService.gallery_images)
    setScopeItems(initialService.scope_items)
    setFaqs(initialService.faqs)
    setDisplayOrder(initialService.display_order)
    setIsActive(initialService.is_active)
    setIsDirty(false)
    setIsEditing(false)
  }

  useEffect(() => {
    if (!isDirty || !isEditing) return
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [isDirty, isEditing])

  const urlSlugPreview = useMemo(() => {
    if (mode === 'edit' && initialService?.slug) {
      return initialService.slug
    }
    return previewSlugify(name) || 'your-service-name'
  }, [mode, initialService?.slug, name])

  const addScopeItem = () => {
    markDirty()
    setScopeItems((prev) => [...prev, ''])
  }
  const updateScopeItem = (index: number, value: string) => {
    markDirty()
    setScopeItems((prev) => prev.map((item, idx) => (idx === index ? value : item)))
  }
  const removeScopeItem = (index: number) => {
    markDirty()
    setScopeItems((prev) => prev.filter((_, idx) => idx !== index))
  }
  const moveScopeItem = (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= scopeItems.length) return
    markDirty()
    setScopeItems((prev) => {
      const next = [...prev]
      const [moved] = next.splice(index, 1)
      next.splice(target, 0, moved)
      return next
    })
  }

  const addFaq = () => {
    markDirty()
    setFaqs((prev) => [...prev, { question: '', answer: '' }])
  }
  const updateFaq = (index: number, field: 'question' | 'answer', value: string) => {
    markDirty()
    setFaqs((prev) =>
      prev.map((faq, idx) => (idx === index ? { ...faq, [field]: value } : faq))
    )
  }
  const removeFaq = (index: number) => {
    markDirty()
    setFaqs((prev) => prev.filter((_, idx) => idx !== index))
  }
  const moveFaq = (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= faqs.length) return
    markDirty()
    setFaqs((prev) => {
      const next = [...prev]
      const [moved] = next.splice(index, 1)
      next.splice(target, 0, moved)
      return next
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (saving) return

    if (!name.trim()) {
      toast.error('Service name is required.')
      return
    }
    if (!shortDescription.trim()) {
      toast.error('Short description is required.')
      return
    }
    if (!fullDescription.trim()) {
      toast.error('Full description is required.')
      return
    }
    if (scopeItems.some((s) => !s.trim())) {
      toast.error('Please fill in or remove empty Scope of Work items.')
      return
    }
    if (faqs.some((f) => !f.question.trim() || !f.answer.trim())) {
      toast.error('Each FAQ must include both a question and an answer.')
      return
    }

    setSaving(true)
    const payload = {
      name: name.trim(),
      short_description: shortDescription.trim(),
      full_description: fullDescription.trim(),
      scope_items: scopeItems.map((s) => s.trim()),
      image_url: imageUrl.trim(),
      gallery_images: galleryImages,
      faqs: faqs.map((f) => ({
        question: f.question.trim(),
        answer: f.answer.trim(),
      })),
      display_order: Number(displayOrder) || 0,
      is_active: isActive,
    }

    const res =
      mode === 'create'
        ? await createAdminService(payload)
        : await updateAdminService(initialService!.id, payload)

    setSaving(false)

    if (!res.success) {
      toast.error(res.error || 'Failed to save service')
      return
    }

    setIsDirty(false)
    toast.success(mode === 'create' ? 'Service created' : 'Changes saved')
    if (mode === 'create' && res.service) {
      router.push(`/admin/services/${res.service.id}`)
    } else {
      setIsEditing(false)
      router.refresh()
    }
  }

  const handleConfirmDelete = async () => {
    if (!initialService) return
    setDeleting(true)
    const res = await deleteAdminService(initialService.id)
    setDeleting(false)
    if (!res.success) {
      toast.error(res.error || 'Failed to delete service')
      setDeleteDialogOpen(false)
      return
    }
    setIsDirty(false)
    setDeleteDialogOpen(false)
    toast.success('Service deleted')
    router.push('/admin/services')
  }

  const viewImageSrc = imageUrl
    ? getOptimizedImageUrl(imageUrl, 'detail') || imageUrl
    : ''

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pb-28">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <Link
            href="/admin/services"
            className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-900 mb-1.5 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Services</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-gray-900 truncate">
              {mode === 'create' ? 'New Service' : name}
            </h1>
            {mode === 'edit' && (
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  isActive
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                    : 'bg-gray-100 text-gray-600 border border-gray-200'
                }`}
              >
                {isActive ? 'Active' : 'Hidden'}
              </span>
            )}
          </div>
          <p className="text-sm text-gray-500 mt-0.5">
            {mode === 'create'
              ? 'Create a new service for the homepage showcase and Service Detail Page.'
              : isEditing
                ? 'Editing service content displayed on the storefront.'
                : 'Overview of the content displayed on this Service Detail Page.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {mode === 'edit' && initialService && (
            <>
              <Link
                href={`/services/${initialService.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 px-3 py-2 text-xs sm:text-sm font-medium text-gray-700 transition-colors"
              >
                <span>Live Page</span>
                <ArrowUpRight className="w-4 h-4" />
              </Link>

              <Button
                type="button"
                variant="outline"
                onClick={() => setDeleteDialogOpen(true)}
                className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
              >
                <Trash2 className="w-4 h-4 mr-1.5" />
                <span>Delete</span>
              </Button>
            </>
          )}

          {!isEditing ? (
            <Button
              type="button"
              onClick={() => setIsEditing(true)}
              className="bg-[#E85A24] hover:bg-[#D14C1A] text-white"
            >
              <Edit className="w-4 h-4 mr-1.5" />
              <span>Edit</span>
            </Button>
          ) : (
            <>
              {mode === 'edit' && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={resetToInitial}
                  disabled={saving}
                >
                  <X className="w-4 h-4 mr-1.5" />
                  <span>Cancel</span>
                </Button>
              )}
              <Button
                type="submit"
                disabled={saving}
                className="bg-[#E85A24] hover:bg-[#D14C1A] text-white"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                ) : (
                  <Save className="w-4 h-4 mr-1.5" />
                )}
                <span>{mode === 'create' ? 'Create Service' : 'Save Changes'}</span>
              </Button>
            </>
          )}
        </div>
      </div>

      {/* 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column */}
        <div className="lg:col-span-8 space-y-6">
          {/* SECTION 01 — Basic Information */}
          <section className="rounded-xl border border-gray-200 bg-white p-5 sm:p-6 space-y-4 shadow-2xs">
            <div>
              <span className="text-[11px] uppercase tracking-wider text-[#E85A24]">
                Section 01
              </span>
              <h2 className="text-base font-medium text-gray-900 mt-0.5">
                Basic Information
              </h2>
            </div>

            {isEditing ? (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="service-name">Service Name *</Label>
                  <Input
                    id="service-name"
                    value={name}
                    onChange={(e) => {
                      markDirty()
                      setName(e.target.value)
                    }}
                    placeholder="e.g. Lift Shaft Civil Work & Entrance"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="service-short-desc">Short Description *</Label>
                  <textarea
                    id="service-short-desc"
                    rows={2}
                    value={shortDescription}
                    onChange={(e) => {
                      markDirty()
                      setShortDescription(e.target.value)
                    }}
                    placeholder="Concise summary shown on the homepage Services showcase and Service Detail Page hero."
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-gray-900 outline-none focus-visible:ring-2 focus-visible:ring-[#E85A24]/30"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="service-full-desc">Full Description *</Label>
                  <textarea
                    id="service-full-desc"
                    rows={5}
                    value={fullDescription}
                    onChange={(e) => {
                      markDirty()
                      setFullDescription(e.target.value)
                    }}
                    placeholder="Detailed overview shown in the Understanding the Service section. Separate paragraphs with a blank line."
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-gray-900 leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-[#E85A24]/30"
                    required
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <p className="text-xs text-gray-500">Short Description</p>
                  <p className="text-sm text-gray-900 mt-1 leading-relaxed">
                    {shortDescription || '—'}
                  </p>
                </div>
                <div className="pt-3 border-t border-gray-100">
                  <p className="text-xs text-gray-500">Full Description</p>
                  <p className="text-sm text-gray-800 mt-1 leading-relaxed whitespace-pre-line">
                    {fullDescription || '—'}
                  </p>
                </div>
              </div>
            )}
          </section>

          {/* SECTION 02 — Scope of Work */}
          <section className="rounded-xl border border-gray-200 bg-white p-5 sm:p-6 space-y-4 shadow-2xs">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-[11px] uppercase tracking-wider text-[#E85A24]">
                  Section 02
                </span>
                <h2 className="text-base font-medium text-gray-900 mt-0.5">
                  Scope of Work
                </h2>
              </div>
              {isEditing && (
                <Button type="button" variant="outline" size="sm" onClick={addScopeItem}>
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  <span>Add Item</span>
                </Button>
              )}
            </div>

            {scopeItems.length === 0 ? (
              <p className="text-xs text-gray-500 rounded-lg border border-dashed border-gray-200 bg-gray-50/70 px-4 py-5 text-center">
                No scope items added.
              </p>
            ) : isEditing ? (
              <div className="space-y-2.5">
                {scopeItems.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="w-7 text-xs tabular-nums text-[#E85A24] text-center shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <Input
                      value={item}
                      onChange={(e) => updateScopeItem(idx, e.target.value)}
                      placeholder={`Describe scope item ${idx + 1}`}
                      className="flex-1"
                    />
                    <button
                      type="button"
                      onClick={() => moveScopeItem(idx, -1)}
                      disabled={idx === 0}
                      aria-label="Move item up"
                      className="p-2 rounded-md border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveScopeItem(idx, 1)}
                      disabled={idx === scopeItems.length - 1}
                      aria-label="Move item down"
                      className="p-2 rounded-md border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeScopeItem(idx)}
                      aria-label="Delete item"
                      className="p-2 rounded-md border border-gray-200 text-gray-400 hover:text-red-600 hover:bg-red-50 hover:border-red-200 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <ol className="divide-y divide-gray-100">
                {scopeItems.map((item, idx) => (
                  <li key={idx} className="flex items-baseline gap-3 py-2.5 text-sm text-gray-800">
                    <span className="text-xs tabular-nums text-[#E85A24] shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>

          {/* SECTION 03 — Service Gallery (Optional) */}
          <section className="rounded-xl border border-gray-200 bg-white p-5 sm:p-6 space-y-4 shadow-2xs">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] uppercase tracking-wider text-[#E85A24]">
                  Section 03
                </span>
                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-600">
                  Optional
                </span>
              </div>
              <h2 className="text-base font-medium text-gray-900 mt-0.5">
                Service Gallery
              </h2>
            </div>

            {isEditing ? (
              <ServiceGalleryUploader
                images={galleryImages}
                entitySlug={mode === 'edit' ? initialService?.slug : previewSlugify(name)}
                assetName={name}
                disabled={saving}
                onChange={(next) => {
                  markDirty()
                  setGalleryImages(next)
                }}
              />
            ) : galleryImages.length === 0 ? (
              <p className="text-xs text-gray-500 rounded-lg border border-dashed border-gray-200 bg-gray-50/70 px-4 py-5 text-center">
                No gallery images added.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {galleryImages.map((img, idx) => (
                  <div
                    key={`${img.url}-${idx}`}
                    className="aspect-[4/3] overflow-hidden rounded-lg border border-gray-200 bg-gray-100"
                  >
                    <img
                      src={getOptimizedImageUrl(img.url, 'card') || img.url}
                      alt={img.alt || `${name} gallery image ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* SECTION 04 — Frequently Asked Questions (Optional) */}
          <section className="rounded-xl border border-gray-200 bg-white p-5 sm:p-6 space-y-4 shadow-2xs">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] uppercase tracking-wider text-[#E85A24]">
                    Section 04
                  </span>
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-600">
                    Optional
                  </span>
                </div>
                <h2 className="text-base font-medium text-gray-900 mt-0.5">
                  Frequently Asked Questions
                </h2>
              </div>
              {isEditing && (
                <Button type="button" variant="outline" size="sm" onClick={addFaq}>
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  <span>Add FAQ</span>
                </Button>
              )}
            </div>

            {faqs.length === 0 ? (
              <p className="text-xs text-gray-500 rounded-lg border border-dashed border-gray-200 bg-gray-50/70 px-4 py-5 text-center">
                No FAQs added.
              </p>
            ) : isEditing ? (
              <div className="space-y-3">
                {faqs.map((faq, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-gray-200 bg-gray-50/50 p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs tabular-nums text-[#E85A24] font-medium">
                        FAQ {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveFaq(idx, -1)}
                          disabled={idx === 0}
                          aria-label="Move FAQ up"
                          className="p-1.5 rounded border border-gray-200 bg-white text-gray-500 hover:bg-gray-50 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveFaq(idx, 1)}
                          disabled={idx === faqs.length - 1}
                          aria-label="Move FAQ down"
                          className="p-1.5 rounded border border-gray-200 bg-white text-gray-500 hover:bg-gray-50 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeFaq(idx)}
                          aria-label="Remove FAQ"
                          className="p-1.5 rounded border border-gray-200 bg-white text-gray-400 hover:text-red-600 hover:bg-red-50 hover:border-red-200 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <Input
                      value={faq.question}
                      onChange={(e) => updateFaq(idx, 'question', e.target.value)}
                      placeholder="Question"
                      className="bg-white"
                    />
                    <textarea
                      rows={2}
                      value={faq.answer}
                      onChange={(e) => updateFaq(idx, 'answer', e.target.value)}
                      placeholder="Answer"
                      className="w-full rounded-md border border-input bg-white px-3 py-2 text-sm text-gray-900 outline-none focus-visible:ring-2 focus-visible:ring-[#E85A24]/30"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {faqs.map((faq, idx) => (
                  <div key={idx} className="py-3 space-y-1">
                    <p className="text-sm font-medium text-gray-900">{faq.question}</p>
                    <p className="text-xs text-gray-600 leading-relaxed">{faq.answer}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Sidebar */}
        <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-6">
          {/* Visibility & Order */}
          <div className="rounded-xl border border-gray-200 bg-white p-5 space-y-4 shadow-2xs">
            <h2 className="text-base font-medium text-gray-900">
              Visibility &amp; Publishing
            </h2>

            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm text-gray-900">Visible on storefront</p>
                <p className="text-xs text-gray-500">
                  Hidden services won&apos;t appear publicly.
                </p>
              </div>
              <Switch
                checked={isActive}
                disabled={!isEditing}
                onCheckedChange={(checked) => {
                  markDirty()
                  setIsActive(checked)
                }}
                aria-label="Toggle service visibility"
              />
            </div>

            <div className="space-y-1.5 pt-3 border-t border-gray-100">
              <Label htmlFor="service-order">Display Order</Label>
              {isEditing ? (
                <Input
                  id="service-order"
                  type="number"
                  min={0}
                  value={displayOrder}
                  onChange={(e) => {
                    markDirty()
                    setDisplayOrder(Number(e.target.value))
                  }}
                />
              ) : (
                <p className="text-sm tabular-nums text-gray-900">
                  {String(displayOrder).padStart(2, '0')}
                </p>
              )}
            </div>
          </div>

          {/* Primary Service Image */}
          <div className="rounded-xl border border-gray-200 bg-white p-5 space-y-3 shadow-2xs">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-medium text-gray-900">
                Primary Service Image
              </h2>
              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-600">
                Optional
              </span>
            </div>

            {isEditing ? (
              <ServiceImageUploader
                value={imageUrl}
                entitySlug={mode === 'edit' ? initialService?.slug : previewSlugify(name)}
                assetName={name}
                disabled={saving}
                onChange={(nextUrl) => {
                  markDirty()
                  setImageUrl(nextUrl)
                }}
              />
            ) : (
              <div className="aspect-video w-full overflow-hidden rounded-lg border border-gray-200 bg-gray-100 flex items-center justify-center">
                {viewImageSrc ? (
                  <img
                    src={viewImageSrc}
                    alt={name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ImageIcon className="w-6 h-6 text-gray-400" aria-hidden="true" />
                )}
              </div>
            )}
          </div>

          {/* URL Preview */}
          <div className="rounded-xl border border-gray-200 bg-white p-5 space-y-2 shadow-2xs">
            <div className="flex items-center gap-1.5 text-sm font-medium text-gray-900">
              <Globe className="w-4 h-4 text-gray-400" />
              <span>URL Preview</span>
            </div>
            <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-mono text-gray-700 break-all">
              /services/{urlSlugPreview}
            </div>
          </div>
        </aside>
      </div>

      {/* Styled Delete Confirmation Dialog */}
      <AlertDialog
        open={deleteDialogOpen}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteDialogOpen(false)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Service</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete{' '}
              <span className="font-medium text-gray-900">
                &ldquo;{initialService?.name}&rdquo;
              </span>
              ? This will remove it from the storefront Services section. Services linked to existing customer enquiries cannot be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                void handleConfirmDelete()
              }}
              disabled={deleting}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {deleting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                  <span>Deleting…</span>
                </>
              ) : (
                'Delete Service'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  )
}
