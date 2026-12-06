'use client'

import { useState, useEffect, use, useMemo, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Quote, QuoteItem, QuoteAuditLog, QuoteInvoice } from '@/types/b2b/quote'
import {
  getAdminQuoteById,
  getQuoteAuditLog,
  updateQuoteStatus,
  saveQuoteCommercialPricing,
  issueQuotation,
  rejectQuote,
  retryQuoteNotification,
  addAdminNote,
  type CatalogueProductSearchResult,
} from '@/lib/actions/admin-quotes'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { X, Loader2, FileText } from 'lucide-react'
import { format, addDays } from 'date-fns'
import { calculateQuoteTotals, formatINR } from '@/lib/utils/quote-pricing'
import { canIssueQuoteStatus } from '@/lib/quote-state-machine'

import {
  QuoteHeader,
  BusinessInformation,
  QuoteItemsPricing,
  DealFulfilmentCard,
  DecisionPanel,
  QuoteSidebar,
  getStatusConfig,
} from '../../../../../domains/admin/components'
import type { DraftSaveStatus } from '../../../../../domains/admin/components/quote-header'

interface AdminQuoteDetailProps {
  params: Promise<{ id: string }>
}

interface TaxConfigState {
  gst_enabled: boolean
  default_gst_percentage: number
  store_gstin?: string | null
  store_state?: string | null
  use_cgst_sgst_igst?: boolean
}

interface StoreConfigState {
  store_name: string
  gst_number?: string | null
  support_email?: string | null
  support_phone?: string | null
  default_quote_validity_days?: number | null
  quote_terms_and_conditions?: string | null
}

export default function AdminQuoteDetailPage({ params }: AdminQuoteDetailProps) {
  const { id } = use(params)
  const router = useRouter()

  const [quote, setQuote] = useState<Quote | null>(null)
  const [activeInvoice, setActiveInvoice] = useState<QuoteInvoice | null>(null)
  const [auditLogs, setAuditLogs] = useState<QuoteAuditLog[]>([])
  const [taxConfig, setTaxConfig] = useState<TaxConfigState | undefined>(undefined)
  const [storeConfig, setStoreConfig] = useState<StoreConfigState | undefined>(undefined)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [saveStatus, setSaveStatus] = useState<DraftSaveStatus>('idle')
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null)
  const [saveErrorMessage, setSaveErrorMessage] = useState<string | null>(null)
  const [isRetryingNotifId, setIsRetryingNotifId] = useState<string | null>(null)

  const [editedItems, setEditedItems] = useState<QuoteItem[]>([])
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)

  // Commercial settings driven by store & tax configuration
  const [taxEnabled, setTaxEnabled] = useState(false)
  const [taxRate, setTaxRate] = useState(0)
  const [overallDiscountType, setOverallDiscountType] = useState<'fixed' | 'percentage'>('fixed')
  const [overallDiscountValue, setOverallDiscountValue] = useState(0)
  const [customGeneralAmount, setCustomGeneralAmount] = useState(0)
  const [termsAndConditions, setTermsAndConditions] = useState('')
  const [validUntilDays, setValidUntilDays] = useState(30)
  const [adminResponseMessage, setAdminResponseMessage] = useState('')
  const [adminInternalNotes, setAdminInternalNotes] = useState('')

  // Confirmation Modals
  const [showIssueModal, setShowIssueModal] = useState(false)
  const [showRejectModal, setShowRejectModal] = useState(false)
  const [rejectReason, setRejectReason] = useState('')

  const saveInFlightRef = useRef(false)

  const loadQuote = useCallback(async () => {
    try {
      const [result, auditResult] = await Promise.all([
        getAdminQuoteById(id),
        getQuoteAuditLog(id),
      ])

      if (result.success && result.quote) {
        const q = result.quote
        setQuote(q)
        setTaxConfig(result.taxConfig)
        setStoreConfig(result.storeConfig)
        setEditedItems(q.items || [])
        setAdminResponseMessage(q.admin_response_message || '')
        setAdminInternalNotes(q.admin_internal_notes || '')
        setTermsAndConditions(
          q.terms_and_conditions || result.storeConfig?.quote_terms_and_conditions || ''
        )
        setValidUntilDays(result.storeConfig?.default_quote_validity_days || 30)

        const resolvedTaxEnabled =
          q.tax_enabled !== undefined && q.tax_enabled !== null
            ? Boolean(q.tax_enabled)
            : Boolean(result.taxConfig?.gst_enabled)

        const resolvedTaxRate =
          Number(q.tax_rate) > 0
            ? Number(q.tax_rate)
            : Number(result.taxConfig?.default_gst_percentage || 0)

        setTaxEnabled(resolvedTaxEnabled)
        setTaxRate(resolvedTaxRate)
        setOverallDiscountType((q.overall_discount_type as 'fixed' | 'percentage') || 'fixed')
        setOverallDiscountValue(Number(q.overall_discount_value || 0))
        if ((q.items || []).length === 0) {
          setCustomGeneralAmount(Number(q.subtotal || 0))
        }

        setHasUnsavedChanges(false)
      } else {
        toast.error('Quotation not found')
        router.push('/admin/quotes')
      }

      if (auditResult.success && auditResult.logs) {
        setAuditLogs(auditResult.logs)
      }
    } catch (error) {
      console.error('Error loading quote:', error)
      toast.error('Failed to load quotation')
    } finally {
      setIsLoading(false)
    }
  }, [id, router])

  useEffect(() => {
    loadQuote()
  }, [loadQuote])

  const submittedQuantities = useMemo(() => {
    const origMap: Record<string, number> = {}
    for (const item of quote?.items || []) {
      origMap[item.id] = item.quantity
    }
    const chronological = [...auditLogs].reverse()
    for (const log of chronological) {
      const changes = (log.metadata as any)?.qty_changes
      if (Array.isArray(changes)) {
        for (const ch of changes) {
          if (ch?.item_id && typeof ch?.previous_quantity === 'number') {
            if (origMap[ch.item_id] === (quote?.items || []).find((i) => i.id === ch.item_id)?.quantity) {
              origMap[ch.item_id] = ch.previous_quantity
            }
          }
        }
      }
    }
    return origMap
  }, [quote?.items, auditLogs])

  const configWarnings = useMemo(() => {
    const warnings: string[] = []
    if (!storeConfig || !storeConfig.store_name) {
      warnings.push('Company profile is missing in Admin Store Settings.')
    }
    if (!taxConfig) {
      warnings.push('Tax settings are not configured in Admin Tax Settings.')
    }
    const effectiveGstin = taxConfig?.store_gstin || storeConfig?.gst_number
    if (taxEnabled && !effectiveGstin) {
      warnings.push('Store GSTIN is not configured in Tax/Store Settings.')
    }
    if (taxEnabled && (!Number.isFinite(taxRate) || taxRate <= 0)) {
      warnings.push('GST rate must be greater than 0% when GST is enabled.')
    }
    return warnings
  }, [storeConfig, taxConfig, taxEnabled, taxRate])

  const calculatedTotals = useMemo(() => {
    const inputs =
      editedItems.length > 0
        ? editedItems.map((i) => ({
            id: i.id,
            quantity: Number(i.quantity) || 1,
            unit_price: Number(i.unit_price) || 0,
            discount_percentage: Number(i.discount_percentage) || 0,
          }))
        : customGeneralAmount > 0
          ? [{ quantity: 1, unit_price: customGeneralAmount, discount_percentage: 0 }]
          : []

    return calculateQuoteTotals({
      items: inputs,
      overallDiscountType,
      overallDiscountValue,
      taxEnabled,
      taxRate,
    })
  }, [editedItems, customGeneralAmount, overallDiscountType, overallDiscountValue, taxEnabled, taxRate])

  const isDealClosed = Boolean(activeInvoice && activeInvoice.fulfilment_status === 'completed')
  const isTerminal = ['rejected', 'converted', 'expired'].includes(quote?.status || '') || isDealClosed
  const canEditPricing = !isTerminal
  const canReview = !isDealClosed && ['submitted', 'pending'].includes(quote?.status || '')
  const canIssue = !isDealClosed && canIssueQuoteStatus(quote?.status)
  const isReissue =
    (quote?.current_revision || 0) > 0 || quote?.status === 'quoted' || quote?.status === 'approved'

  const persistDraft = useCallback(
    async (mode: 'manual' | 'auto') => {
      if (!quote || saveInFlightRef.current || !canEditPricing) return

      // Avoid autosaving invalid GST or blank newly-added manual item descriptions
      if (taxEnabled && (!Number.isFinite(taxRate) || taxRate <= 0)) {
        if (mode === 'manual') {
          toast.error('GST rate must be greater than 0% when GST is enabled.')
        }
        return
      }
      const hasBlankManualItem = editedItems.some(
        (i) => (i.product_id === null || i.id.startsWith('manual-')) && !i.product_name.trim()
      )
      if (mode === 'auto' && hasBlankManualItem) {
        return
      }

      saveInFlightRef.current = true
      if (mode === 'manual') setIsSaving(true)
      setSaveStatus('saving')
      setSaveErrorMessage(null)

      try {
        const result = await saveQuoteCommercialPricing(quote.id, {
          items: editedItems.map((i) => ({
            id: i.id,
            quantity: i.quantity,
            unit_price: Number(i.unit_price) || 0,
            discount_percentage: Number(i.discount_percentage) || 0,
            product_name: i.product_name,
            unit: (i.specifications as any)?.unit,
            is_manual: i.product_id === null || i.id.startsWith('manual-'),
            product_id: i.product_id,
            variant_id: i.variant_id,
            product_sku: i.product_sku,
            product_thumbnail: i.product_thumbnail,
            variant_title: i.variant_title,
            variant_sku: i.variant_sku,
          })),
          overallDiscountType,
          overallDiscountValue,
          taxEnabled,
          taxRate,
          termsAndConditions,
          customerMessage: adminResponseMessage,
          internalNotes: adminInternalNotes,
          customAmountForGeneralEnquiry: customGeneralAmount,
        })

        if (result.success) {
          setHasUnsavedChanges(false)
          setSaveStatus('saved')
          setLastSavedAt(new Date())
          if (mode === 'manual') {
            toast.success('Draft pricing saved')
          }
          await loadQuote()
        } else {
          setSaveStatus('error')
          setSaveErrorMessage(result.error || 'Failed to save draft')
          if (mode === 'manual') {
            toast.error(result.error || 'Failed to save pricing')
          }
        }
      } catch {
        setSaveStatus('error')
        setSaveErrorMessage('Network error while saving draft')
        if (mode === 'manual') {
          toast.error('Failed to save pricing')
        }
      } finally {
        saveInFlightRef.current = false
        if (mode === 'manual') setIsSaving(false)
      }
    },
    [
      quote,
      canEditPricing,
      taxEnabled,
      taxRate,
      editedItems,
      overallDiscountType,
      overallDiscountValue,
      termsAndConditions,
      adminResponseMessage,
      adminInternalNotes,
      customGeneralAmount,
      loadQuote,
    ]
  )

  // Debounced autosave (1.8s after edits settle)
  useEffect(() => {
    if (!hasUnsavedChanges || !canEditPricing || isLoading) return
    const timer = setTimeout(() => {
      void persistDraft('auto')
    }, 1800)
    return () => clearTimeout(timer)
  }, [hasUnsavedChanges, canEditPricing, isLoading, persistDraft])

  const handleStartReview = async () => {
    if (!quote) return
    setIsSaving(true)
    const result = await updateQuoteStatus(quote.id, 'reviewing')
    setIsSaving(false)
    if (result.success) {
      toast.success('Quotation moved to Under Review')
      await loadQuote()
    } else {
      toast.error(result.error || 'Failed to update status')
    }
  }

  const handleItemChange = (
    itemId: string,
    field: 'unit_price' | 'discount_percentage' | 'quantity' | 'product_name' | 'unit',
    value: number | string
  ) => {
    setHasUnsavedChanges(true)
    setEditedItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item
        if (field === 'unit') {
          return {
            ...item,
            specifications: {
              ...(item.specifications || {}),
              is_manual: true,
              unit: String(value),
            },
          }
        }
        return { ...item, [field]: value }
      })
    )
  }

  const handleAddManualItem = () => {
    if (!quote) return
    setHasUnsavedChanges(true)
    const newItem: QuoteItem = {
      id: `manual-${Date.now()}`,
      quote_id: quote.id,
      product_id: null,
      variant_id: null,
      product_name: '',
      product_sku: null,
      product_thumbnail: null,
      variant_title: null,
      variant_sku: null,
      specifications: { is_manual: true, unit: 'Unit' },
      quantity: 1,
      unit_price: 0,
      discount_percentage: 0,
      total_price: 0,
      bulk_pricing_requested: false,
      created_at: new Date().toISOString(),
    }
    setEditedItems((prev) => [...prev, newItem])
  }

  const handleAddCatalogItem = (
    product: CatalogueProductSearchResult,
    variant?: CatalogueProductSearchResult['variants'][number] | null
  ) => {
    if (!quote) return
    setHasUnsavedChanges(true)
    const unitPrice = variant ? variant.price : product.price
    const stockQty = product.track_inventory
      ? variant
        ? variant.inventory_quantity
        : product.stock_quantity
      : null

    const newItem: QuoteItem = {
      id: `catalog-${Date.now()}`,
      quote_id: quote.id,
      product_id: product.id,
      variant_id: variant?.id || null,
      product_name: product.name,
      product_sku: product.sku,
      product_thumbnail: variant?.image_url || product.thumbnail,
      variant_title: variant?.name || null,
      variant_sku: variant?.sku || null,
      specifications: { unit: 'Unit', added_by_admin: true },
      quantity: 1,
      unit_price: unitPrice,
      discount_percentage: 0,
      total_price: unitPrice,
      bulk_pricing_requested: false,
      created_at: new Date().toISOString(),
      inventory_reference: {
        track_inventory: product.track_inventory,
        quantity: stockQty,
        low_stock_threshold: product.low_stock_threshold,
      },
    }
    setEditedItems((prev) => [...prev, newItem])
  }

  const handleRemoveManualItem = (itemId: string) => {
    setHasUnsavedChanges(true)
    setEditedItems((prev) => prev.filter((item) => item.id !== itemId))
  }

  const handleAddTimestampedInternalNote = async (noteText: string) => {
    if (!quote) return
    const result = await addAdminNote(quote.id, noteText, true)
    if (result.success) {
      toast.success('Internal note added')
      await loadQuote()
    } else {
      toast.error(result.error || 'Failed to save note')
    }
  }

  const handlePreviewPdf = () => {
    if (!quote) return
    if (hasUnsavedChanges) {
      toast.info('Save draft pricing first so the preview reflects your latest edits.')
      return
    }
    window.open(`/api/admin/quotes/${quote.id}/pdf?preview=1`, '_blank', 'noopener,noreferrer')
  }

  const handleDownloadRevisionPdf = (revisionNumber?: number) => {
    if (!quote) return
    const q = revisionNumber ? `?revision=${revisionNumber}` : ''
    window.open(`/api/admin/quotes/${quote.id}/pdf${q}`, '_blank', 'noopener,noreferrer')
  }

  const handleOpenIssueModal = () => {
    if (!quote) return
    if (hasUnsavedChanges) {
      toast.error('Save your draft pricing changes before issuing this quotation.')
      return
    }
    const recipientEmail = (quote.requester_email || quote.guest_email || '').trim()
    if (!recipientEmail) {
      toast.error('Customer email address is required before issuing a quotation.')
      return
    }
    if (editedItems.length > 0) {
      const missingNameItem = editedItems.find((i) => !i.product_name.trim())
      if (missingNameItem) {
        toast.error('Enter a description for every line item before issuing.')
        return
      }
      const missingPriceItem = editedItems.find((i) => !i.unit_price || Number(i.unit_price) <= 0)
      if (missingPriceItem) {
        toast.error(`Enter unit price (> 0) for "${missingPriceItem.product_name}" and save draft.`)
        return
      }
    } else if (calculatedTotals.grand_total <= 0) {
      toast.error('Enter a valid quoted amount (> 0) for this general enquiry and save draft.')
      return
    }
    if (configWarnings.length > 0) {
      toast.error(configWarnings[0])
      return
    }
    setShowIssueModal(true)
  }

  const handleIssueConfirmed = async () => {
    if (!quote || isSaving) return
    setIsSaving(true)
    try {
      const result = await issueQuotation(quote.id, {
        validUntilDays,
        termsAndConditions,
        customerMessage: adminResponseMessage,
        internalNotes: adminInternalNotes,
        taxEnabled,
        taxRate,
        overallDiscountType,
        overallDiscountValue,
        notifyCustomer: true,
        customAmountForGeneralEnquiry: customGeneralAmount,
      })

      if (result.success) {
        toast.success(`Quotation Revision ${result.revisionNumber} issued and sent to customer.`)
        setShowIssueModal(false)
        await loadQuote()
      } else {
        toast.error(result.error || 'Failed to issue quotation')
      }
    } finally {
      setIsSaving(false)
    }
  }

  const handleReject = async () => {
    if (!quote) return
    if (!rejectReason || rejectReason.trim().length < 3) {
      toast.error('Please enter a rejection reason (at least 3 characters).')
      return
    }
    setIsSaving(true)
    try {
      const result = await rejectQuote(quote.id, rejectReason.trim(), true)
      if (result.success) {
        toast.success('Quotation rejected and customer notified.')
        setShowRejectModal(false)
        setRejectReason('')
        await loadQuote()
      } else {
        toast.error(result.error || 'Failed to reject quotation')
      }
    } finally {
      setIsSaving(false)
    }
  }

  const handleRetryNotification = async (notificationId: string) => {
    if (!quote) return
    setIsRetryingNotifId(notificationId)
    try {
      const result = await retryQuoteNotification(quote.id, notificationId)
      if (result.success) {
        toast.success('Email notification sent.')
      } else {
        toast.error(result.error || 'Email retry failed')
      }
      await loadQuote()
    } finally {
      setIsRetryingNotifId(null)
    }
  }

  if (isLoading || !quote) {
    return (
      <div className="space-y-5 pb-12" aria-busy="true" aria-label="Loading quotation">
        {/* Header & Pipeline Skeleton */}
        <div className="bg-white border border-[#EAE8E2] rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between">
            <Skeleton className="h-4 w-32 bg-[#F0EDE6]" />
            <Skeleton className="h-3.5 w-44 bg-[#F0EDE6]" />
          </div>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Skeleton className="h-6 w-48 bg-[#EAE8E2]" />
                <Skeleton className="h-5 w-16 rounded-full bg-[#F0EDE6]" />
                <Skeleton className="h-5 w-24 rounded-md bg-[#F0EDE6]" />
              </div>
              <Skeleton className="h-3.5 w-72 bg-[#F0EDE6]" />
            </div>
            <div className="flex items-center gap-2">
              <Skeleton className="h-9 w-28 rounded-md bg-[#F0EDE6]" />
              <Skeleton className="h-9 w-24 rounded-md bg-[#F0EDE6]" />
              <Skeleton className="h-9 w-32 rounded-md bg-[#EAE8E2]" />
            </div>
          </div>
          <div className="pt-3.5 border-t border-[#F0EDE6]">
            <div className="mx-auto max-w-5xl grid grid-cols-7 gap-2">
              {Array.from({ length: 7 }).map((_, i) => (
                <div key={i} className="flex flex-col items-center gap-1.5">
                  <Skeleton className="w-8 h-8 rounded-full bg-[#F0EDE6]" />
                  <Skeleton className="h-3 w-12 bg-[#F0EDE6]" />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 2-Column Workspace Skeleton */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-8 space-y-5">
            <div className="bg-white border border-[#EAE8E2] rounded-xl p-5 space-y-4">
              <Skeleton className="h-4 w-48 bg-[#EAE8E2]" />
              <div className="grid sm:grid-cols-2 gap-4">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="space-y-1.5">
                    <Skeleton className="h-3 w-24 bg-[#F0EDE6]" />
                    <Skeleton className="h-4 w-40 bg-[#EAE8E2]" />
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#EAE8E2] rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <Skeleton className="h-4 w-52 bg-[#EAE8E2]" />
                <Skeleton className="h-8 w-28 rounded-md bg-[#F0EDE6]" />
              </div>
              {Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className="rounded-xl border border-[#EAE8E2] overflow-hidden">
                  <div className="p-4 flex items-center gap-3.5">
                    <Skeleton className="w-12 h-12 rounded-lg bg-[#F0EDE6] shrink-0" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-48 bg-[#EAE8E2]" />
                      <Skeleton className="h-3 w-36 bg-[#F0EDE6]" />
                    </div>
                  </div>
                  <div className="px-4 py-3 bg-[#FAF9F6] border-t border-[#F0EDE6] grid grid-cols-5 gap-3">
                    {Array.from({ length: 5 }).map((__, j) => (
                      <Skeleton key={j} className="h-8 w-full bg-[#EAE8E2]" />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="xl:col-span-4 space-y-5">
            <div className="bg-white border border-[#EAE8E2] rounded-xl p-5 space-y-3">
              <Skeleton className="h-4 w-36 bg-[#EAE8E2]" />
              <Skeleton className="h-4 w-full bg-[#F0EDE6]" />
              <Skeleton className="h-4 w-full bg-[#F0EDE6]" />
              <Skeleton className="h-9 w-full rounded-md bg-[#EAE8E2]" />
            </div>
            <div className="bg-white border border-[#EAE8E2] rounded-xl p-5 space-y-3">
              <Skeleton className="h-4 w-44 bg-[#EAE8E2]" />
              <Skeleton className="h-24 w-full rounded-lg bg-[#F0EDE6]" />
            </div>
          </div>
        </div>
      </div>
    )
  }

  const statusConfig = getStatusConfig(quote.status)
  const customerName =
    quote.requester_name || quote.guest_name || quote.company_details?.contact_name || 'Customer'
  const companyName = quote.company_name || quote.company_details?.company_name || null
  const customerEmail = quote.requester_email || quote.guest_email || ''
  const projectedValidUntil = addDays(new Date(), validUntilDays)

  return (
    <div className="space-y-5 pb-12" data-testid="admin-quote-detail">
      <QuoteHeader
        quote={quote}
        invoice={activeInvoice}
        statusConfig={statusConfig}
        isSaving={isSaving}
        saveStatus={saveStatus}
        lastSavedAt={lastSavedAt}
        saveErrorMessage={saveErrorMessage}
        canEditPricing={canEditPricing}
        canReview={canReview}
        canIssue={canIssue}
        isReissue={isReissue}
        hasUnsavedChanges={hasUnsavedChanges}
        onStartReview={handleStartReview}
        onSaveDraft={() => void persistDraft('manual')}
        onPreviewPdf={handlePreviewPdf}
        onIssueClick={handleOpenIssueModal}
      />

      {/* Balanced 2-Column Workspace (~65% Left / ~35% Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8 space-y-5">
          <BusinessInformation quote={quote} />

          <QuoteItemsPricing
            items={editedItems}
            submittedQuantities={submittedQuantities}
            canEditPricing={canEditPricing}
            calculatedTotals={calculatedTotals}
            taxConfig={taxConfig}
            taxEnabled={taxEnabled}
            taxRate={taxRate}
            overallDiscountType={overallDiscountType}
            overallDiscountValue={overallDiscountValue}
            customGeneralAmount={customGeneralAmount}
            termsAndConditions={termsAndConditions}
            onTaxToggle={(val) => {
              setHasUnsavedChanges(true)
              setTaxEnabled(val)
            }}
            onTaxRateChange={(val) => {
              setHasUnsavedChanges(true)
              setTaxRate(val)
            }}
            onOverallDiscountChange={(t, v) => {
              setHasUnsavedChanges(true)
              setOverallDiscountType(t)
              setOverallDiscountValue(v)
            }}
            onCustomGeneralAmountChange={(val) => {
              setHasUnsavedChanges(true)
              setCustomGeneralAmount(val)
            }}
            onTermsChange={(val) => {
              setHasUnsavedChanges(true)
              setTermsAndConditions(val)
            }}
            onItemChange={handleItemChange}
            onAddManualItem={handleAddManualItem}
            onAddCatalogItem={handleAddCatalogItem}
            onRemoveManualItem={handleRemoveManualItem}
          />
        </div>

        <div className="xl:col-span-4 space-y-5">
          <DealFulfilmentCard
            quote={quote}
            onDealUpdated={loadQuote}
            onInvoiceLoaded={setActiveInvoice}
          />

          <DecisionPanel
            canEditPricing={canEditPricing}
            isSaving={isSaving}
            validUntilDays={validUntilDays}
            adminResponseMessage={adminResponseMessage}
            adminInternalNotes={adminInternalNotes}
            adminResponses={quote.admin_responses || []}
            configWarnings={configWarnings}
            onValidUntilDaysChange={setValidUntilDays}
            onResponseMessageChange={(v) => {
              setHasUnsavedChanges(true)
              setAdminResponseMessage(v)
            }}
            onInternalNotesChange={(v) => {
              setHasUnsavedChanges(true)
              setAdminInternalNotes(v)
            }}
            onAddTimestampedInternalNote={handleAddTimestampedInternalNote}
            onReject={() => setShowRejectModal(true)}
          />

          <QuoteSidebar
            quote={quote}
            auditLogs={auditLogs}
            isRetryingNotificationId={isRetryingNotifId}
            onPreviewPdf={handlePreviewPdf}
            onDownloadRevisionPdf={handleDownloadRevisionPdf}
            onRetryNotification={handleRetryNotification}
          />
        </div>
      </div>

      {/* Confirm Issue Quotation Modal */}
      {showIssueModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[100] p-4">
            <Card className="w-full max-w-lg bg-white border-[#EAE8E2] py-5">
              <CardContent className="px-5 space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-base font-semibold text-[#171717]">
                  {isReissue
                    ? `Confirm Reissue (Revision ${(quote.current_revision || 1) + 1})`
                    : 'Confirm Issue & Send Quotation'}
                </h3>
                <Button variant="ghost" size="sm" onClick={() => setShowIssueModal(false)}>
                  <X className="w-4 h-4" />
                </Button>
              </div>

              <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                This will generate and verify the official quotation PDF, store an immutable revision snapshot, mark the quotation as <strong>Quoted</strong>, and email the customer.
              </p>

              <div className="bg-[#FAF9F6] border border-[#EAE8E2] rounded-xl p-4 text-xs sm:text-sm text-[#57534E] space-y-2">
                <div className="flex justify-between gap-2">
                  <span className="text-[#77736D]">Quotation Number</span>
                  <span className="font-mono font-medium text-[#171717]">#{quote.quote_number}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#77736D]">Customer</span>
                  <span className="font-medium text-[#171717] text-right">
                    {customerName}
                    {companyName ? ` (${companyName})` : ''}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#77736D]">Email Destination</span>
                  <span className="font-medium text-[#171717] text-right break-all">
                    {customerEmail}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#77736D]">Valid Until</span>
                  <span className="font-medium text-[#171717]">
                    {format(projectedValidUntil, 'dd MMM yyyy')} ({validUntilDays} days)
                  </span>
                </div>
                <div className="pt-2 border-t border-[#EAE8E2] flex justify-between gap-2 items-baseline">
                  <span className="font-medium text-[#171717]">Grand Total</span>
                  <span className="text-base font-semibold text-[#E85A24] tabular-nums">
                    {formatINR(calculatedTotals.grand_total)}
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handlePreviewPdf}
                  disabled={isSaving}
                  className="border-[#D6D3CD]"
                >
                  <FileText className="w-4 h-4 mr-1.5" />
                  Preview Draft PDF
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowIssueModal(false)}
                  disabled={isSaving}
                  className="sm:ml-auto border-[#D6D3CD]"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={handleIssueConfirmed}
                  disabled={isSaving}
                  className="bg-[#E85A24] hover:bg-[#D14E1B] text-white"
                >
                  {isSaving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                  {isSaving ? 'Issuing Quotation...' : 'Confirm & Issue'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>,
          document.body
        )}

      {/* Reject Modal */}
      {showRejectModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[100] p-4">
            <Card className="w-full max-w-md bg-white border-[#EAE8E2] py-5">
              <CardContent className="px-5 space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-base font-semibold text-[#171717]">Reject Quotation Request</h3>
                <Button variant="ghost" size="sm" onClick={() => setShowRejectModal(false)}>
                  <X className="w-4 h-4" />
                </Button>
              </div>
              <p className="text-xs text-[#6B6760]">
                Provide a clear reason for declining this request. This explanation will be included in the customer update.
              </p>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Enter rejection reason..."
                rows={4}
                className="w-full px-3 py-2 border border-[#EAE8E2] rounded-lg focus:ring-2 focus:ring-red-500/20 focus:border-red-500 resize-none text-sm outline-none"
              />
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  onClick={() => setShowRejectModal(false)}
                  disabled={isSaving}
                  className="flex-1 border-[#D6D3CD]"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleReject}
                  disabled={isSaving}
                  className="flex-1 bg-red-600 hover:bg-red-700 text-white"
                >
                  {isSaving ? 'Rejecting...' : 'Confirm Reject'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>,
          document.body
        )}
    </div>
  )
}
