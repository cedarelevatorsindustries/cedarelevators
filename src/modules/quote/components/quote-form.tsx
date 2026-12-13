'use client'

import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react'
import { useForm, type FieldErrors } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, Loader2, ArrowRight, CheckCircle2, ShieldCheck, Lock, Wrench } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import type { CedarService } from '@/lib/data/services'
import { getOptimizedImageUrl } from '@/lib/media/image-url'
import { resolveServiceImage } from '@/lib/data/service-content'
import { useWishlist } from '@/lib/hooks/use-wishlist'
import {
  isValidGstin,
  unifiedQuoteSchema,
  type QuoteVerificationDocument,
  type UnifiedQuoteValues,
} from '../forms/quote-schema'
import { FileUpload, type UploadedFile } from '@/components/common/file-upload'
import { QuoteItemsInput, type InitialQuoteItemMeta } from './quote-items-input'
import { QuotationPageShell, QuotationPageHeader } from './shared/quotation-page-shell'
import { QuotationSection } from './shared/quotation-section'
import { saveLastQuoteSuccess } from './shared/quote-confirmation-storage'
import {
  readQuoteDraft,
  saveQuoteDraft,
  clearQuoteDraft,
} from './shared/quote-draft-storage'

export type PrefilledQuoteItem = InitialQuoteItemMeta

interface QuoteFormProps {
  initialItems?: PrefilledQuoteItem[]
  fromQuoteList?: boolean
  sourceKey?: string
  initialService?: CedarService | null
}

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `idem_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}

export function QuoteForm({
  initialItems = [],
  fromQuoteList = false,
  sourceKey,
  initialService = null,
}: QuoteFormProps) {
  const isServiceEnquiry = Boolean(initialService)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [resolvedItemMeta, setResolvedItemMeta] = useState<InitialQuoteItemMeta[]>(initialItems)
  const { clearWishlist } = useWishlist()
  const router = useRouter()
  const idempotencyKeyRef = useRef<string>(generateIdempotencyKey())
  const hasHydratedDraftRef = useRef<boolean>(false)
  const itemsModifiedRef = useRef<boolean>(false)
  const itemMetaSnapshotRef = useRef<InitialQuoteItemMeta[]>(initialItems)

  const computedSourceKey = useMemo(
    () =>
      sourceKey ||
      (fromQuoteList
        ? `from=quote-list:${initialItems.map((i) => `${i.product_id}:${i.variant_id || ''}:${i.quantity}`).join(',')}`
        : initialItems.length > 0
          ? initialItems.map((i) => `${i.product_id}:${i.variant_id || ''}:${i.quantity}`).join(',')
          : 'empty'),
    [sourceKey, fromQuoteList, initialItems]
  )

  const form = useForm<UnifiedQuoteValues>({
    resolver: zodResolver(unifiedQuoteSchema) as any,
    shouldFocusError: true,
    defaultValues: {
      enquiry_type: isServiceEnquiry ? 'service' : 'product',
      service_id: initialService?.id || '',
      service_name: initialService?.name || '',
      service_slug: initialService?.slug || '',
      project_requirements: '',
      items:
        !isServiceEnquiry && initialItems.length > 0
          ? initialItems.map((i) => ({
            product_id: i.product_id,
            variant_id: i.variant_id || '',
            quantity: i.quantity || 1,
          }))
          : [],
      name: '',
      email: '',
      phone: '',
      company_name: '',
      gst_number: '',
      verification_documents: [],
      project_name: '',
      project_location: '',
      notes: '',
      hp_website: '',
      idempotency_key: idempotencyKeyRef.current,
    },
  })

  const {
    register,
    control,
    handleSubmit,
    setValue,
    getValues,
    reset,
    setError,
    clearErrors,
    setFocus,
    watch,
    formState: { errors },
  } = form

  const persistDraftSnapshot = useCallback(
    (values: {
      name?: unknown
      email?: unknown
      phone?: unknown
      company_name?: unknown
      gst_number?: unknown
      verification_documents?: unknown
      project_name?: unknown
      project_location?: unknown
      notes?: unknown
      items?: unknown
    }) => {
      const normalizedItems = Array.isArray(values.items)
        ? values.items
          .filter(
            (item): item is { product_id: string; variant_id?: unknown; quantity?: unknown } =>
              Boolean(item && typeof item === 'object' && typeof (item as any).product_id === 'string')
          )
          .map((item) => ({
            product_id: item.product_id.trim(),
            variant_id: typeof item.variant_id === 'string' ? item.variant_id.trim() : '',
            quantity: Math.max(1, Math.min(10000, Number(item.quantity) || 1)),
          }))
        : []

      const normalizedDocs = Array.isArray(values.verification_documents)
        ? values.verification_documents
          .filter(
            (doc): doc is QuoteVerificationDocument =>
              Boolean(
                doc &&
                  typeof doc === 'object' &&
                  typeof (doc as any).name === 'string' &&
                  typeof (doc as any).url === 'string' &&
                  (doc as any).url.startsWith('supabase://')
              )
          )
          .slice(0, 2)
        : []

      saveQuoteDraft({
        version: 1,
        sourceKey: computedSourceKey,
        itemsModified: itemsModifiedRef.current,
        name: typeof values.name === 'string' ? values.name : '',
        email: typeof values.email === 'string' ? values.email : '',
        phone: typeof values.phone === 'string' ? values.phone : '',
        company_name: typeof values.company_name === 'string' ? values.company_name : '',
        gst_number: typeof values.gst_number === 'string' ? values.gst_number : '',
        verification_documents: normalizedDocs,
        project_name: typeof values.project_name === 'string' ? values.project_name : '',
        project_location: typeof values.project_location === 'string' ? values.project_location : '',
        notes: typeof values.notes === 'string' ? values.notes : '',
        items: normalizedItems,
        itemMeta: itemMetaSnapshotRef.current,
        updatedAt: new Date().toISOString(),
      })
    },
    [computedSourceKey]
  )

  const handleItemMetaUpdate = useCallback(
    (meta: InitialQuoteItemMeta[]) => {
      itemMetaSnapshotRef.current = meta
      if (hasHydratedDraftRef.current) {
        persistDraftSnapshot(getValues())
      }
    },
    [getValues, persistDraftSnapshot]
  )

  const handleItemsUserChange = useCallback(() => {
    itemsModifiedRef.current = true
  }, [])

  // Restore tab-scoped draft from sessionStorage on mount (vanishes when tab closes, survives refreshes)
  useEffect(() => {
    const draft = readQuoteDraft()
    if (draft) {
      if (isServiceEnquiry && initialService) {
        reset({
          enquiry_type: 'service',
          service_id: initialService.id,
          service_name: initialService.name,
          service_slug: initialService.slug,
          project_requirements: '',
          items: [],
          name: draft.name,
          email: draft.email,
          phone: draft.phone,
          company_name: draft.company_name,
          gst_number: '',
          verification_documents: [],
          project_name: draft.project_name,
          project_location: draft.project_location,
          notes: draft.notes,
          hp_website: '',
          idempotency_key: idempotencyKeyRef.current,
        })
      } else {
        const metaMap = new Map<string, InitialQuoteItemMeta>()
        for (const m of draft.itemMeta) {
          if (m?.product_id) metaMap.set(m.product_id, m)
        }
        for (const m of initialItems) {
          if (m?.product_id) metaMap.set(m.product_id, m)
        }

        let nextItems: Array<{ product_id: string; variant_id?: string; quantity: number }> = []
        let nextItemsModified = draft.itemsModified

        if (initialItems.length === 0 || draft.sourceKey === computedSourceKey) {
          nextItems = draft.items
        } else if (!draft.itemsModified) {
          nextItems = initialItems.map((i) => ({
            product_id: i.product_id,
            variant_id: i.variant_id || '',
            quantity: i.quantity || 1,
          }))
          nextItemsModified = false
        } else {
          nextItems = [...draft.items]
          for (const incoming of initialItems) {
            const incomingVar = incoming.variant_id || ''
            const exists = nextItems.some(
              (existing) =>
                existing.product_id === incoming.product_id &&
                (existing.variant_id || '') === incomingVar
            )
            if (!exists) {
              nextItems.push({
                product_id: incoming.product_id,
                variant_id: incomingVar,
                quantity: incoming.quantity || 1,
              })
            }
          }
          nextItemsModified = true
        }

        const nextMeta = Array.from(metaMap.values())
        itemsModifiedRef.current = nextItemsModified
        itemMetaSnapshotRef.current = nextMeta
        setResolvedItemMeta(nextMeta)

        reset({
          enquiry_type: 'product',
          service_id: '',
          service_name: '',
          service_slug: '',
          project_requirements: '',
          items: nextItems,
          name: draft.name,
          email: draft.email,
          phone: draft.phone,
          company_name: draft.company_name,
          gst_number: draft.gst_number,
          verification_documents: draft.verification_documents || [],
          project_name: draft.project_name,
          project_location: draft.project_location,
          notes: draft.notes,
          hp_website: '',
          idempotency_key: idempotencyKeyRef.current,
        })
      }
    }

    hasHydratedDraftRef.current = true
    persistDraftSnapshot(getValues())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Persist every typed field or item update in sessionStorage across refreshes
  useEffect(() => {
    const subscription = watch((values) => {
      if (!hasHydratedDraftRef.current) return
      persistDraftSnapshot(values)
    })
    return () => subscription.unsubscribe()
  }, [watch, persistDraftSnapshot])

  const watchedItems = watch('items') || []
  const watchedNotes = watch('notes') || ''
  const watchedGstin = (watch('gst_number') || '').trim().toUpperCase()
  const rawVerificationDocs = watch('verification_documents')
  const watchedVerificationDocs = useMemo(
    () => rawVerificationDocs || [],
    [rawVerificationDocs]
  )

  const hasValidGstin = watchedGstin.length > 0 && isValidGstin(watchedGstin)
  const hasVerificationDocs = watchedVerificationDocs.length > 0
  const isBusinessVerified = hasValidGstin || hasVerificationDocs

  const verificationUploadValue: UploadedFile[] = useMemo(
    () =>
      watchedVerificationDocs.map((doc) => ({
        name: doc.name,
        url: doc.url,
        size: doc.size ?? 0,
        mimeType: doc.mimeType,
        publicId: doc.storagePath,
      })),
    [watchedVerificationDocs]
  )

  const handleVerificationDocsChange = useCallback(
    (uploadedFiles: UploadedFile[]) => {
      const mapped: QuoteVerificationDocument[] = uploadedFiles.map((f) => ({
        name: f.name,
        url: f.url,
        size: f.size,
        mimeType: f.mimeType,
        storagePath: f.publicId,
      }))
      setValue('verification_documents', mapped, { shouldDirty: true, shouldValidate: true })
      if (mapped.length > 0) {
        clearErrors('verification_documents')
      }
    },
    [setValue, clearErrors]
  )

  useEffect(() => {
    if (isBusinessVerified && errors.verification_documents) {
      clearErrors('verification_documents')
    }
  }, [isBusinessVerified, errors.verification_documents, clearErrors])

  const distinctProductCount = useMemo(() => {
    const ids = new Set(
      watchedItems
        .map((i: any) => (typeof i?.product_id === 'string' ? i.product_id.trim() : ''))
        .filter(Boolean)
    )
    return ids.size
  }, [watchedItems])

  const requestMode: 'general' | 'single' | 'bulk' =
    distinctProductCount >= 2 ? 'bulk' : distinctProductCount === 1 ? 'single' : 'general'

  const isCompanyRequired = requestMode === 'bulk'

  // Clear stale company validation error immediately if items drop below 2 distinct products
  useEffect(() => {
    if (!isCompanyRequired && errors.company_name) {
      clearErrors('company_name')
    }
  }, [isCompanyRequired, errors.company_name, clearErrors])

  const onInvalidSubmit = (fieldErrors: FieldErrors<UnifiedQuoteValues>) => {
    const firstKey = Object.keys(fieldErrors)[0] as keyof UnifiedQuoteValues | undefined
    if (firstKey && firstKey !== 'items') {
      const targetKey = firstKey === 'verification_documents' ? 'gst_number' : firstKey
      try {
        setFocus(targetKey)
      } catch {
        // Ignore if non-focusable
      }
    }
  }

  const onSubmit = async (data: UnifiedQuoteValues) => {
    if (isSubmitting) return
    setIsSubmitting(true)
    setSubmitError(null)

    try {
      const validItems = (data.items || [])
        .filter((item) => item && typeof item.product_id === 'string' && item.product_id.trim() !== '')
        .map((item) => ({
          product_id: item.product_id.trim(),
          variant_id: item.variant_id && item.variant_id.trim() !== '' ? item.variant_id.trim() : null,
          quantity: Math.max(1, Number(item.quantity) || 1),
        }))

      const payload = {
        enquiry_type: isServiceEnquiry ? ('service' as const) : ('product' as const),
        service_id: initialService?.id || '',
        service_name: initialService?.name || '',
        service_slug: initialService?.slug || '',
        project_requirements: isServiceEnquiry ? data.project_requirements?.trim() || '' : '',
        name: data.name.trim(),
        email: data.email.trim().toLowerCase(),
        phone: data.phone.trim(),
        company_name: data.company_name?.trim() || '',
        gst_number: isServiceEnquiry
          ? ''
          : data.gst_number?.trim()
            ? data.gst_number.trim().toUpperCase()
            : '',
        verification_documents: isServiceEnquiry
          ? []
          : (data.verification_documents || []).map((doc) => ({
              name: doc.name,
              url: doc.url,
              size: doc.size,
              mimeType: doc.mimeType,
              storagePath: doc.storagePath,
            })),
        project_name: data.project_name?.trim() || '',
        project_location: data.project_location?.trim() || '',
        notes: data.notes?.trim() || '',
        items: isServiceEnquiry ? [] : validItems,
        hp_website: data.hp_website || '',
        idempotency_key: idempotencyKeyRef.current,
      }

      const controller = new AbortController()
      const timeoutHandle = setTimeout(() => controller.abort(), 25000)

      let response: Response
      try {
        response = await fetch('/api/quotes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal,
        })
      } finally {
        clearTimeout(timeoutHandle)
      }

      const contentType = response.headers.get('content-type') || ''
      if (!contentType.includes('application/json')) {
        idempotencyKeyRef.current = generateIdempotencyKey()
        const unexpectedMsg =
          response.status >= 500
            ? 'Our quotation server encountered a temporary error. Please retry in a moment.'
            : `Unexpected server response (HTTP ${response.status}). Please retry.`
        setSubmitError(unexpectedMsg)
        toast.error(unexpectedMsg)
        return
      }

      const result = await response.json()

      if (!response.ok || !result.success) {
        idempotencyKeyRef.current = generateIdempotencyKey()

        // Map returned field validation errors back to inline inputs cleanly
        if (result.details && typeof result.details === 'object') {
          const entries = Object.entries(result.details)
          for (const [field, messages] of entries) {
            const firstMsg = Array.isArray(messages) ? messages[0] : String(messages)
            if (firstMsg && field in payload) {
              setError(field as keyof UnifiedQuoteValues, { message: firstMsg })
            }
          }
          const firstField = entries[0]?.[0] as keyof UnifiedQuoteValues | undefined
          if (firstField && firstField !== 'items') {
            try {
              setFocus(firstField)
            } catch {
              // Ignore focus failures
            }
          }
        }

        const safeErrorMsg =
          result.error || 'Please check the highlighted details and submit again.'
        setSubmitError(safeErrorMsg)
        toast.error(safeErrorMsg)
        return
      }

      const quoteNumber = result.referenceNumber || result.quoteNumber || result.enquiryReference || result.quoteId
      const resolvedItemsCount =
        typeof result.itemsCount === 'number' ? result.itemsCount : validItems.length
      const resolvedRequestType = (
        isServiceEnquiry ? 'service' : result.requestType || requestMode
      ) as 'general' | 'single' | 'bulk' | 'service'
      const emailStatus = result.emailStatus === 'failed' ? 'failed' : 'sent'
      const submittedAt = result.submittedAt || new Date().toISOString()

      saveLastQuoteSuccess({
        quoteNumber,
        itemsCount: resolvedItemsCount,
        requestType: resolvedRequestType,
        serviceName: isServiceEnquiry ? initialService?.name || null : null,
        customerEmail: payload.email,
        customerName: payload.name,
        companyName: payload.company_name || null,
        submittedAt,
        emailStatus,
      })

      if (!isServiceEnquiry && fromQuoteList) {
        try {
          await clearWishlist()
        } catch {
          // Do not block confirmation navigation if clearing Quote List fails
        }
      }

      clearQuoteDraft()

      router.push(
        `/quotes/success?quoteNumber=${encodeURIComponent(
          quoteNumber
        )}&itemsCount=${resolvedItemsCount}&requestType=${encodeURIComponent(
          resolvedRequestType
        )}&emailStatus=${emailStatus}`
      )
    } catch (err: any) {
      const msg =
        err?.name === 'AbortError'
          ? 'Request timed out while waiting for the server. Your details are preserved - please retry.'
          : 'Network connectivity problem - unable to reach the server. Your details are preserved - please retry.'
      setSubmitError(msg)
      toast.error(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  const productSectionSummary =
    distinctProductCount === 0
      ? 'General Enquiry'
      : distinctProductCount === 1
        ? '1 Product'
        : `${distinctProductCount} Products`

  return (
    <QuotationPageShell>
      <QuotationPageHeader
        eyebrow="Cedar Quotation Desk"
        title={isServiceEnquiry ? 'Request a Service Quote' : 'Request a Quotation'}
        description={
          isServiceEnquiry
            ? 'Share your project location and technical requirements for Cedar’s elevator infrastructure service team.'
            : 'Tell us what you need and our team will prepare a formal quotation.'
        }
        actions={
          <Link
            href="/quotes/track"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-sm text-gray-700 hover:text-gray-900 transition-colors"
          >
            <span>Track Existing Quotes</span>
            <ArrowRight className="w-4 h-4 text-gray-400" />
          </Link>
        }
        reassurance={
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-gray-200/80 bg-white px-4 py-2.5 text-xs sm:text-sm text-gray-600">
            <span className="inline-flex items-center gap-1.5 text-gray-800">
              <CheckCircle2 className="w-4 h-4 text-orange-600 shrink-0" />
              <span>No registration required</span>
            </span>
            <span className="text-gray-300 hidden sm:inline">|</span>
            <span>
              {isServiceEnquiry && initialService
                ? `Service enquiry preselected: ${initialService.name}`
                : 'Submit specific products or leave items empty for a general elevator project enquiry.'}
            </span>
            {!isServiceEnquiry && fromQuoteList && initialItems.length > 0 && (
              <>
                <span className="text-gray-300 hidden sm:inline">|</span>
                <span className="text-orange-700">
                  Loaded {initialItems.length}{' '}
                  {initialItems.length === 1 ? 'item' : 'items'} from Quote List
                </span>
              </>
            )}
          </div>
        }
      />

      <form
        id="cedar-quote-form"
        onSubmit={handleSubmit(onSubmit, onInvalidSubmit)}
        noValidate
        className="space-y-6"
      >
        {/* Hidden Honeypot */}
        <div className="hidden" aria-hidden="true" style={{ display: 'none' }}>
          <label htmlFor="hp_website">Website</label>
          <input
            id="hp_website"
            type="text"
            {...register('hp_website')}
            tabIndex={-1}
            autoComplete="off"
          />
        </div>

        {/* Section 1: Selected Service (Service Mode) OR Products (Product Mode) */}
        {isServiceEnquiry && initialService ? (
          <QuotationSection
            stepNumber="01"
            title="Selected Service"
            description="This service is preselected for your enquiry and cannot be changed here."
            rightSlot={
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-orange-50 text-orange-700 text-xs font-medium border border-orange-200/70">
                <Lock className="w-3 h-3" />
                <span>Service Enquiry</span>
              </span>
            }
          >
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-xl border border-gray-200 bg-gray-50/70 p-4">
              <div className="relative w-full sm:w-28 aspect-[4/3] rounded-lg overflow-hidden bg-gray-100 border border-gray-200 shrink-0 flex items-center justify-center">
                {resolveServiceImage(initialService) ? (
                  <img
                    src={getOptimizedImageUrl(resolveServiceImage(initialService), 'card') || undefined}
                    alt={initialService.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Wrench className="w-6 h-6 text-gray-400" aria-hidden="true" />
                )}
              </div>
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-orange-700">
                  <Wrench className="w-3.5 h-3.5" />
                  <span>Cedar Infrastructure Service</span>
                </div>
                <h3 className="text-base font-semibold text-gray-900">{initialService.name}</h3>
                <p className="text-sm text-gray-600 leading-relaxed line-clamp-2">
                  {initialService.short_description}
                </p>
              </div>
              <div className="shrink-0">
                <Link
                  href={`/services/${initialService.slug}`}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-700 hover:text-orange-700 transition-colors"
                >
                  <span>View Scope</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </QuotationSection>
        ) : (
          <QuotationSection
            stepNumber="01"
            title="Products"
            description="Optional - add components from our catalog or proceed directly to a general enquiry."
            rightSlot={
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-gray-100 text-xs text-gray-700">
                {productSectionSummary}
              </span>
            }
          >
            <QuoteItemsInput
              control={control}
              errors={errors}
              initialItems={resolvedItemMeta}
              setValue={setValue}
              watch={watch}
              onItemsUserChange={handleItemsUserChange}
              onItemMetaUpdate={handleItemMetaUpdate}
            />
          </QuotationSection>
        )}

        {/* Section 2: Your Information */}
        <QuotationSection
          stepNumber="02"
          title="Your Information"
          description="We will send confirmation and quotation updates to this contact email."
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            <div>
              <label htmlFor="quote-name" className="block text-sm text-gray-800 mb-1.5">
                Full Name <span className="text-red-500">*</span>
              </label>
              <input
                id="quote-name"
                type="text"
                autoComplete="name"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'quote-name-error' : undefined}
                {...register('name')}
                className={`w-full min-h-[44px] px-3.5 py-2.5 bg-white border rounded-lg text-sm text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none transition-colors ${errors.name ? 'border-red-400' : 'border-gray-300'
                  }`}
                placeholder="e.g. Rajesh Kumar"
              />
              {errors.name && (
                <p id="quote-name-error" role="alert" className="text-red-600 text-xs mt-1.5 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errors.name.message}</span>
                </p>
              )}
            </div>

            <div>
              <label htmlFor="quote-phone" className="block text-sm text-gray-800 mb-1.5">
                Phone Number <span className="text-red-500">*</span>
              </label>
              <input
                id="quote-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={errors.phone ? 'quote-phone-error' : 'quote-phone-hint'}
                {...register('phone')}
                className={`w-full min-h-[44px] px-3.5 py-2.5 bg-white border rounded-lg text-sm text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none transition-colors ${errors.phone ? 'border-red-400' : 'border-gray-300'
                  }`}
                placeholder="+91 98765 43210"
              />
              {errors.phone ? (
                <p id="quote-phone-error" role="alert" className="text-red-600 text-xs mt-1.5 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errors.phone.message}</span>
                </p>
              ) : (
                <p id="quote-phone-hint" className="text-xs text-gray-500 mt-1">
                  Include country code (e.g. +91 for India or international).
                </p>
              )}
            </div>

            <div>
              <label htmlFor="quote-email" className="block text-sm text-gray-800 mb-1.5">
                Email Address <span className="text-red-500">*</span>
              </label>
              <input
                id="quote-email"
                type="email"
                autoComplete="email"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'quote-email-error' : undefined}
                {...register('email')}
                className={`w-full min-h-[44px] px-3.5 py-2.5 bg-white border rounded-lg text-sm text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none transition-colors ${errors.email ? 'border-red-400' : 'border-gray-300'
                  }`}
                placeholder="name@company.com"
              />
              {errors.email && (
                <p id="quote-email-error" role="alert" className="text-red-600 text-xs mt-1.5 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errors.email.message}</span>
                </p>
              )}
            </div>

            <div>
              <label htmlFor="quote-company" className="block text-sm text-gray-800 mb-1.5">
                Company / Organization{' '}
                {isCompanyRequired ? (
                  <span className="text-red-500">*</span>
                ) : (
                  <span className="text-gray-600 text-xs">(Optional)</span>
                )}
              </label>
              <input
                id="quote-company"
                type="text"
                autoComplete="organization"
                aria-required={isCompanyRequired}
                aria-invalid={Boolean(errors.company_name)}
                aria-describedby={
                  errors.company_name
                    ? 'quote-company-error'
                    : isCompanyRequired
                      ? 'quote-company-hint'
                      : undefined
                }
                {...register('company_name')}
                className={`w-full min-h-[44px] px-3.5 py-2.5 bg-white border rounded-lg text-sm text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none transition-colors ${errors.company_name ? 'border-red-400' : 'border-gray-300'
                  }`}
                placeholder="e.g. Apex Elevators Pvt Ltd"
              />
              {errors.company_name ? (
                <p id="quote-company-error" role="alert" className="text-red-600 text-xs mt-1.5 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errors.company_name.message}</span>
                </p>
              ) : isCompanyRequired ? (
                <p id="quote-company-hint" className="text-xs text-orange-700 mt-1">
                  Required when requesting 2 or more products.
                </p>
              ) : null}
            </div>
          </div>

          {/* Business Verification Block (GSTIN or Document Upload, or Both) - Product Quotes only */}
          {!isServiceEnquiry && (
          <div className="mt-8 pt-6 border-t border-gray-100">
            <div
              className={`rounded-xl border p-6 sm:p-8 lg:p-9 transition-colors ${
                errors.verification_documents
                  ? 'bg-red-50/40 border-red-300'
                  : isBusinessVerified
                    ? 'bg-emerald-50/40 border-emerald-200'
                    : 'bg-gray-50/70 border-gray-200'
              }`}
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
                {/* Left Column: Title, Description & Illustration */}
                <div className="lg:col-span-5 flex flex-col justify-between gap-6 lg:pr-8 lg:border-r lg:border-gray-200/70">
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-orange-600 shrink-0" />
                        <span>Business Verification</span>
                      </h3>
                      {isBusinessVerified ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            {hasValidGstin && hasVerificationDocs
                              ? 'GSTIN & Document'
                              : hasValidGstin
                                ? 'GSTIN Added'
                                : 'Document Added'}
                          </span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-800 text-xs font-medium">
                          Required
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-gray-600 leading-relaxed">
                      Enter your GSTIN, upload a visiting card or business document, or provide both.
                    </p>
                  </div>

                  <div className="relative w-full max-w-[210px] h-40 mx-auto lg:mx-0 mt-1">
                    <Image
                      src="/images/verification/verification_illustration.webp"
                      alt="Business Verification"
                      fill
                      sizes="210px"
                      className="object-contain"
                    />
                  </div>
                </div>

                {/* Right Column: Two Verification Fields Stacked One by One */}
                <div className="lg:col-span-7 space-y-5">
                  {/* Option 1: GSTIN */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <label
                        htmlFor="quote-gstin"
                        className="block text-sm font-medium text-gray-800"
                      >
                        GSTIN Number
                      </label>
                      {hasValidGstin && (
                        <span className="inline-flex items-center gap-1 text-xs text-emerald-700 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Valid
                        </span>
                      )}
                    </div>
                    <input
                      id="quote-gstin"
                      type="text"
                      maxLength={15}
                      aria-invalid={Boolean(errors.gst_number)}
                      aria-describedby={errors.gst_number ? 'quote-gstin-error' : 'quote-gstin-hint'}
                      {...register('gst_number')}
                      className={`w-full min-h-[44px] px-3.5 py-2.5 bg-white border rounded-lg text-sm text-gray-900 placeholder:text-gray-400 uppercase font-mono focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none transition-colors ${
                        errors.gst_number ? 'border-red-400' : 'border-gray-300'
                      }`}
                      placeholder="33ABCDE1234F1Z5"
                    />
                    {errors.gst_number ? (
                      <p
                        id="quote-gstin-error"
                        role="alert"
                        className="text-red-600 text-xs mt-1.5 flex items-center gap-1"
                      >
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{errors.gst_number.message}</span>
                      </p>
                    ) : (
                      <p id="quote-gstin-hint" className="text-xs text-gray-500 mt-1.5">
                        15-character GSTIN
                      </p>
                    )}
                  </div>

                  {/* OR / BOTH Divider */}
                  <div className="flex items-center gap-3 py-0.5">
                    <div className="h-px flex-1 bg-gray-200" />
                    <span className="text-[11px] font-medium uppercase tracking-wider text-gray-500 bg-white border border-gray-200 px-3 py-0.5 rounded-full">
                      Or / Both
                    </span>
                    <div className="h-px flex-1 bg-gray-200" />
                  </div>

                  {/* Option 2: Visiting Card / Business Document Upload */}
                  <div>
                    <span className="block text-sm font-medium text-gray-800 mb-2">
                      Business Document
                    </span>
                    <FileUpload
                      compact
                      maxFiles={2}
                      maxSizeBytes={10 * 1024 * 1024}
                      acceptedTypes={[
                        'application/pdf',
                        'image/jpeg',
                        'image/jpg',
                        'image/png',
                        'image/webp',
                      ]}
                      value={verificationUploadValue}
                      onFilesChange={handleVerificationDocsChange}
                      helperText="Visiting card, tax invoice, or license (PDF, JPG, PNG • max 10MB)"
                    />
                  </div>
                </div>
              </div>

              {errors.verification_documents && (
                <p
                  id="quote-verification-error"
                  role="alert"
                  className="text-red-600 text-xs mt-5 pt-4 border-t border-red-200/70 flex items-center gap-1.5"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errors.verification_documents.message as string}</span>
                </p>
              )}
            </div>
          </div>
          )}
        </QuotationSection>

        {/* Section 3: Project Information */}
        <QuotationSection
          stepNumber="03"
          title="Project Information"
          description={
            isServiceEnquiry
              ? 'Tell us where the site is located and what infrastructure work is required.'
              : 'Optional project context helps us tailor technical compatibility and dispatch details.'
          }
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            <div>
              <label htmlFor="quote-project-name" className="block text-sm text-gray-800 mb-1.5">
                Project Name <span className="text-gray-600 text-xs">(Optional)</span>
              </label>
              <input
                id="quote-project-name"
                type="text"
                {...register('project_name')}
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-sm text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none transition-colors"
                placeholder="e.g. Green Park Tower Modernization"
              />
            </div>

            <div>
              <label htmlFor="quote-project-location" className="block text-sm text-gray-800 mb-1.5">
                Project Location{' '}
                {isServiceEnquiry ? (
                  <span className="text-red-500">*</span>
                ) : (
                  <span className="text-gray-600 text-xs">(Optional)</span>
                )}
              </label>
              <input
                id="quote-project-location"
                type="text"
                aria-required={isServiceEnquiry}
                aria-invalid={Boolean(errors.project_location)}
                aria-describedby={errors.project_location ? 'quote-project-location-error' : undefined}
                {...register('project_location')}
                className={`w-full min-h-[44px] px-3.5 py-2.5 bg-white border rounded-lg text-sm text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none transition-colors ${
                  errors.project_location ? 'border-red-400' : 'border-gray-300'
                }`}
                placeholder="e.g. Chennai, Tamil Nadu"
              />
              {errors.project_location && (
                <p
                  id="quote-project-location-error"
                  role="alert"
                  className="text-red-600 text-xs mt-1.5 flex items-center gap-1"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errors.project_location.message}</span>
                </p>
              )}
            </div>
          </div>

          {isServiceEnquiry && (
            <div className="mt-5">
              <label
                htmlFor="quote-project-requirements"
                className="block text-sm text-gray-800 mb-1.5"
              >
                Project Requirements <span className="text-red-500">*</span>
              </label>
              <textarea
                id="quote-project-requirements"
                aria-required={true}
                aria-invalid={Boolean(errors.project_requirements)}
                aria-describedby={
                  errors.project_requirements ? 'quote-project-requirements-error' : undefined
                }
                {...register('project_requirements')}
                rows={4}
                maxLength={1500}
                className={`w-full px-3.5 py-3 bg-white border rounded-lg text-sm text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none resize-y transition-colors ${
                  errors.project_requirements ? 'border-red-400' : 'border-gray-300'
                }`}
                placeholder="Describe shaft dimensions, number of floors/stops, current site status, or specific civil/electrical/structural work needed..."
              />
              {errors.project_requirements && (
                <p
                  id="quote-project-requirements-error"
                  role="alert"
                  className="text-red-600 text-xs mt-1.5 flex items-center gap-1"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errors.project_requirements.message}</span>
                </p>
              )}
            </div>
          )}
        </QuotationSection>

        {/* Section 4: Additional Requirements / Message */}
        <QuotationSection
          stepNumber="04"
          title={isServiceEnquiry ? 'Additional Message' : 'Additional Requirements'}
          description={
            isServiceEnquiry
              ? 'Optional — share preferred site visit timing, access notes, or any questions for our engineering team.'
              : 'Share technical parameters, floor count, shaft dimensions, delivery schedule, or any questions.'
          }
          rightSlot={
            <span className="text-xs text-gray-500 tabular-nums">
              {watchedNotes.length} / 1,000
            </span>
          }
        >
          <textarea
            id="quote-notes"
            aria-label="Additional Notes"
            aria-invalid={Boolean(errors.notes)}
            aria-describedby={errors.notes ? 'quote-notes-error' : undefined}
            {...register('notes')}
            rows={4}
            maxLength={1000}
            className={`w-full px-3.5 py-3 bg-white border rounded-lg text-sm text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none resize-y transition-colors ${errors.notes ? 'border-red-400' : 'border-gray-300'
              }`}
            placeholder="Share shaft specifications, floor count, capacity/speed requirements, delivery schedule, or general questions..."
          />
          {errors.notes && (
            <p id="quote-notes-error" role="alert" className="text-red-600 text-xs mt-1.5 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{errors.notes.message}</span>
            </p>
          )}
        </QuotationSection>

        {submitError && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3"
          >
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm text-red-900">Unable to Submit Request</p>
              <p className="text-sm text-red-700 mt-0.5">{submitError}</p>
            </div>
          </div>
        )}

        {/* Desktop Submit Bar */}
        <div className="hidden md:flex items-center justify-between gap-4 pt-2">
          <p className="text-xs text-gray-500 max-w-md">
            You will receive an email confirmation with your quotation reference number and a link to check status anytime.
          </p>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-7 py-3 bg-orange-700 hover:bg-orange-800 text-white rounded-lg text-sm transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 shrink-0"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Submitting Request...</span>
              </>
            ) : (
              <>
                <span>{isServiceEnquiry ? 'Submit Service Enquiry' : 'Submit Quote Request'}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>

        {/* Mobile Sticky Submit Bar */}
        <div className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-gray-200 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 px-5 bg-orange-700 hover:bg-orange-800 text-white rounded-lg text-sm transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Submitting Request...</span>
              </>
            ) : (
              <>
                <span>{isServiceEnquiry ? 'Submit Service Enquiry' : 'Submit Quote Request'}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </form>
    </QuotationPageShell>
  )
}
