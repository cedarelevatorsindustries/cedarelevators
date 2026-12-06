'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'
import {
  Quote,
  QuoteInvoice,
  QuotePaymentMethod,
  StockCheckPreviewItem,
} from '@/types/b2b/quote'
import {
  getQuoteInvoiceDetails,
  previewQuoteInvoice,
  issueQuoteInvoice,
  recordQuoteInvoicePayment,
  previewDealCompletionStock,
  completeQuoteInvoiceDeal,
  sendQuoteInvoiceToCustomer,
  type InvoicePreviewData,
} from '@/lib/actions/admin-quotes'
import { isIssuedQuoteStatus } from '@/lib/quote-state-machine'
import { formatINR } from '@/lib/utils/quote-pricing'
import {
  format,
  parseISO,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  addMonths,
  subMonths,
  isSameMonth,
  isSameDay,
  isToday,
} from 'date-fns'
import { toast } from 'sonner'
import {
  Receipt,
  FileText,
  Download,
  IndianRupee,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  X,
  PackageCheck,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Send,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface DealFulfilmentCardProps {
  quote: Quote
  onDealUpdated?: () => Promise<void> | void
  onInvoiceLoaded?: (invoice: QuoteInvoice | null) => void
}

function getInvoiceBadge(status?: string) {
  if (status === 'issued') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200'
  }
  if (status === 'cancelled') {
    return 'bg-red-50 text-red-700 border-red-200'
  }
  return 'bg-[#FAF9F6] text-[#6B6760] border-[#EAE8E2]'
}

function getPaymentBadge(status?: string) {
  switch (status) {
    case 'paid':
      return { label: 'Paid', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
    case 'partially_paid':
      return { label: 'Partially Paid', cls: 'bg-amber-50 text-amber-700 border-amber-200' }
    case 'overpaid':
      return { label: 'Overpaid', cls: 'bg-red-50 text-red-700 border-red-200' }
    case 'unpaid':
      return { label: 'Unpaid', cls: 'bg-[#FAF9F6] text-[#6B6760] border-[#EAE8E2]' }
    default:
      return { label: 'Not applicable', cls: 'bg-[#FAF9F6] text-[#8E8B85] border-[#EAE8E2]' }
  }
}

function getFulfilmentBadge(status?: string) {
  if (status === 'completed') {
    return { label: 'Completed', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
  }
  return { label: 'Pending', cls: 'bg-[#FAF9F6] text-[#6B6760] border-[#EAE8E2]' }
}

function CedarDatePicker({
  value,
  onChange,
}: {
  value: string
  onChange: (isoDate: string) => void
}) {
  const [open, setOpen] = useState(false)
  const parsedValue = value ? parseISO(value) : new Date()
  const [viewMonth, setViewMonth] = useState<Date>(() => startOfMonth(parsedValue))
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  const monthStart = startOfMonth(viewMonth)
  const monthEnd = endOfMonth(monthStart)
  const calStart = startOfWeek(monthStart)
  const calEnd = endOfWeek(monthEnd)
  const days = eachDayOfInterval({ start: calStart, end: calEnd })

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => {
          setViewMonth(startOfMonth(parsedValue))
          setOpen((prev) => !prev)
        }}
        className="w-full h-9 px-2.5 border border-[#EAE8E2] hover:border-[#D6D3CD] rounded-md text-xs bg-white text-[#171717] flex items-center justify-between focus:outline-none focus:border-[#E85A24] cursor-pointer"
      >
        <span>{format(parsedValue, 'dd MMM yyyy')}</span>
        <CalendarIcon className="w-3.5 h-3.5 text-[#E85A24]" />
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-1.5 z-[120] w-64 rounded-xl border border-[#EAE8E2] bg-white shadow-xl p-3">
          <div className="flex items-center justify-between mb-2.5">
            <button
              type="button"
              onClick={() => setViewMonth((m) => subMonths(m, 1))}
              className="p-1 rounded-md text-[#6B6760] hover:text-[#171717] hover:bg-[#FAF9F6] cursor-pointer"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-semibold text-[#171717]">
              {format(viewMonth, 'MMMM yyyy')}
            </span>
            <button
              type="button"
              onClick={() => setViewMonth((m) => addMonths(m, 1))}
              className="p-1 rounded-md text-[#6B6760] hover:text-[#171717] hover:bg-[#FAF9F6] cursor-pointer"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-0.5 text-center mb-1">
            {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
              <span key={d} className="text-[10px] font-medium text-[#8E8B85] py-1">
                {d}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-0.5 text-center">
            {days.map((day) => {
              const inMonth = isSameMonth(day, monthStart)
              const selected = isSameDay(day, parsedValue)
              const today = isToday(day)
              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  onClick={() => {
                    onChange(format(day, 'yyyy-MM-dd'))
                    setOpen(false)
                  }}
                  className={`h-7 w-full rounded-md text-[11px] tabular-nums transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#E85A24] text-white font-semibold'
                      : today
                        ? 'border border-[#E85A24]/50 text-[#E85A24] font-medium hover:bg-[#FFF4EE]'
                        : inMonth
                          ? 'text-[#171717] hover:bg-[#FAF9F6]'
                          : 'text-[#B8B4AC] hover:bg-[#FAF9F6]'
                  }`}
                >
                  {format(day, 'd')}
                </button>
              )
            })}
          </div>

          <div className="mt-2 pt-2 border-t border-[#F0EDE6] flex justify-end">
            <button
              type="button"
              onClick={() => {
                const now = new Date()
                onChange(format(now, 'yyyy-MM-dd'))
                setViewMonth(startOfMonth(now))
                setOpen(false)
              }}
              className="px-2 py-1 rounded text-[11px] font-medium text-[#E85A24] hover:bg-[#FFF4EE] cursor-pointer"
            >
              Today
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export function DealFulfilmentCard({
  quote,
  onDealUpdated,
  onInvoiceLoaded,
}: DealFulfilmentCardProps) {
  const [invoice, setInvoice] = useState<QuoteInvoice | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  // Generate / Review Invoice Modal
  const [showInvoiceModal, setShowInvoiceModal] = useState(false)
  const [invoicePreview, setInvoicePreview] = useState<InvoicePreviewData | null>(null)
  const [invoiceNotes, setInvoiceNotes] = useState('')
  const [isLoadingPreview, setIsLoadingPreview] = useState(false)
  const [isIssuingInvoice, setIsIssuingInvoice] = useState(false)

  // Record Payment Modal
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [paymentMethod, setPaymentMethod] = useState<QuotePaymentMethod>('Bank Transfer')
  const [paymentRef, setPaymentRef] = useState('')
  const [paymentNote, setPaymentNote] = useState('')
  const [paymentIdempotencyKey, setPaymentIdempotencyKey] = useState('')
  const [isRecordingPayment, setIsRecordingPayment] = useState(false)

  // Complete Deal & Stock Check Modal
  const [showCompleteModal, setShowCompleteModal] = useState(false)
  const [stockItems, setStockItems] = useState<StockCheckPreviewItem[]>([])
  const [allStockSufficient, setAllStockSufficient] = useState(true)
  const [isCheckingStock, setIsCheckingStock] = useState(false)
  const [isCompletingDeal, setIsCompletingDeal] = useState(false)
  const [isSendingInvoice, setIsSendingInvoice] = useState(false)

  const isQuoteFinalized = isIssuedQuoteStatus(quote.status)

  const loadInvoice = useCallback(async () => {
    setIsLoading(true)
    try {
      const res = await getQuoteInvoiceDetails(quote.id)
      if (res.success) {
        setInvoice(res.invoice)
        onInvoiceLoaded?.(res.invoice)
      }
    } finally {
      setIsLoading(false)
    }
  }, [quote.id, onInvoiceLoaded])

  useEffect(() => {
    loadInvoice()
  }, [loadInvoice])

  const handleOpenInvoiceReview = async () => {
    setShowInvoiceModal(true)
    setIsLoadingPreview(true)
    try {
      const res = await previewQuoteInvoice(quote.id)
      if (res.success && res.preview) {
        setInvoicePreview(res.preview)
      } else {
        toast.error(res.error || 'Failed to prepare invoice preview')
        setShowInvoiceModal(false)
      }
    } finally {
      setIsLoadingPreview(false)
    }
  }

  const handleIssueInvoice = async () => {
    if (isIssuingInvoice) return
    setIsIssuingInvoice(true)
    try {
      const res = await issueQuoteInvoice(quote.id, invoiceNotes)
      if (res.success && res.invoice) {
        setInvoice(res.invoice)
        onInvoiceLoaded?.(res.invoice)
        setShowInvoiceModal(false)
        setInvoiceNotes('')
        toast.success(`Invoice ${res.invoice.invoice_number} issued`)
        await onDealUpdated?.()
      } else {
        toast.error(res.error || 'Failed to issue invoice')
      }
    } finally {
      setIsIssuingInvoice(false)
    }
  }

  const handleOpenPaymentModal = () => {
    const suggested =
      invoice && invoice.outstanding_amount > 0 ? String(invoice.outstanding_amount) : ''
    setPaymentAmount(suggested)
    setPaymentDate(new Date().toISOString().slice(0, 10))
    setPaymentMethod('Bank Transfer')
    setPaymentRef('')
    setPaymentNote('')
    setPaymentIdempotencyKey(
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `pay-${Date.now()}-${Math.random().toString(36).slice(2)}`
    )
    setShowPaymentModal(true)
  }

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!invoice || isRecordingPayment) return

    const amount = Number(paymentAmount)
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error('Enter a valid payment amount greater than zero.')
      return
    }

    setIsRecordingPayment(true)
    try {
      const res = await recordQuoteInvoicePayment({
        invoiceId: invoice.id,
        amountReceived: amount,
        paymentDate,
        paymentMethod,
        referenceId: paymentRef,
        internalNote: paymentNote,
        idempotencyKey: paymentIdempotencyKey,
      })

      if (res.success && res.invoice) {
        setInvoice(res.invoice)
        onInvoiceLoaded?.(res.invoice)
        setShowPaymentModal(false)
        toast.success(
          res.duplicate ? 'Payment already recorded' : 'Payment recorded successfully'
        )
        await onDealUpdated?.()
      } else {
        toast.error(res.error || 'Failed to record payment')
      }
    } finally {
      setIsRecordingPayment(false)
    }
  }

  const handleOpenCompleteModal = async () => {
    if (!invoice) return
    setShowCompleteModal(true)
    setIsCheckingStock(true)
    try {
      const res = await previewDealCompletionStock(invoice.id)
      if (res.success && res.items) {
        setStockItems(res.items)
        setAllStockSufficient(Boolean(res.allSufficient))
      } else {
        toast.error(res.error || 'Failed to check product stock')
        setShowCompleteModal(false)
      }
    } finally {
      setIsCheckingStock(false)
    }
  }

  const handleConfirmComplete = async () => {
    if (!invoice || isCompletingDeal || !allStockSufficient) return
    setIsCompletingDeal(true)
    try {
      const res = await completeQuoteInvoiceDeal(invoice.id)
      if (res.success && res.invoice) {
        setInvoice(res.invoice)
        onInvoiceLoaded?.(res.invoice)
        setShowCompleteModal(false)
        toast.success('Deal marked as completed and inventory deducted')
        await onDealUpdated?.()
      } else if (res.insufficientStock) {
        setAllStockSufficient(false)
        toast.error(res.error || 'Insufficient stock for one or more products')
        await handleOpenCompleteModal()
      } else {
        toast.error(res.error || 'Failed to complete deal')
      }
    } finally {
      setIsCompletingDeal(false)
    }
  }

  const handleSendInvoiceToCustomer = async () => {
    if (!invoice || isSendingInvoice) return
    setIsSendingInvoice(true)
    try {
      const res = await sendQuoteInvoiceToCustomer(invoice.id)
      if (res.success) {
        toast.success(`Invoice sent to ${res.sentTo || 'customer'}`)
        await onDealUpdated?.()
      } else {
        toast.error(res.error || 'Failed to send invoice')
      }
    } finally {
      setIsSendingInvoice(false)
    }
  }

  const paymentBadge = getPaymentBadge(invoice ? invoice.payment_status : undefined)
  const fulfilmentBadge = getFulfilmentBadge(invoice?.fulfilment_status)

  return (
    <>
      <section
        className="bg-white border border-[#EAE8E2] rounded-xl overflow-hidden"
        data-testid="deal-fulfilment-card"
      >
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#F0EDE6] bg-[#FAF9F6]/60 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-[#E85A24]" />
            <h2 className="text-sm font-medium text-[#171717]">Deal &amp; Fulfilment</h2>
          </div>
          {invoice && (
            <span className="text-[11px] font-mono text-[#6B6760]">
              {invoice.invoice_number}
            </span>
          )}
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {isLoading ? (
            <div className="space-y-3 py-1" aria-busy="true" aria-label="Loading fulfilment status">
              <div className="space-y-2">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <Skeleton className="h-3.5 w-16 bg-[#F0EDE6]" />
                    <Skeleton className="h-5 w-24 rounded-full bg-[#EAE8E2]" />
                  </div>
                ))}
              </div>
              <Skeleton className="h-9 w-full rounded-md bg-[#F0EDE6]" />
            </div>
          ) : !invoice ? (
            /* State A (Not finalized) & State B (Finalized, eligible for invoicing) */
            <div className="space-y-3.5">
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#6B6760]">Invoice</span>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${getInvoiceBadge()}`}
                  >
                    Not Generated
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#6B6760]">Payment</span>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${paymentBadge.cls}`}
                  >
                    {paymentBadge.label}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#6B6760]">Fulfilment</span>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${fulfilmentBadge.cls}`}
                  >
                    {fulfilmentBadge.label}
                  </span>
                </div>
              </div>

              {isQuoteFinalized ? (
                <Button
                  type="button"
                  onClick={handleOpenInvoiceReview}
                  className="w-full h-9 bg-[#E85A24] hover:bg-[#D14D1B] text-white text-xs font-medium cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 mr-1.5" />
                  Generate Invoice
                </Button>
              ) : (
                <p className="text-[11px] text-[#8E8B85] bg-[#FAF9F6] border border-[#EAE8E2] rounded-lg px-3 py-2">
                  Finalize and issue the quotation before generating an invoice.
                </p>
              )}
            </div>
          ) : (
            /* State C: Invoice Issued */
            <div className="space-y-4">
              {/* Status Badges Row */}
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#6B6760]">Invoice</span>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border capitalize ${getInvoiceBadge(
                      invoice.status
                    )}`}
                  >
                    {invoice.status}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#6B6760]">Payment</span>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${paymentBadge.cls}`}
                  >
                    {paymentBadge.label}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#6B6760]">Fulfilment</span>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${fulfilmentBadge.cls}`}
                  >
                    {fulfilmentBadge.label}
                  </span>
                </div>
              </div>

              {/* Financial Summary */}
              <div className="rounded-lg bg-[#FAF9F6] border border-[#EAE8E2] p-3 space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-[#6B6760]">
                  <span>Invoice Date</span>
                  <span className="text-[#171717] font-medium">
                    {format(new Date(invoice.invoice_date || invoice.issued_at), 'dd MMM yyyy')}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#6B6760]">
                  <span>Invoice Total</span>
                  <span className="text-[#171717] font-semibold tabular-nums">
                    {formatINR(invoice.grand_total)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#6B6760]">
                  <span>Amount Paid</span>
                  <span className="text-emerald-700 font-medium tabular-nums">
                    {formatINR(invoice.amount_paid)}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1.5 border-t border-[#EAE8E2]">
                  <span className="font-medium text-[#171717]">
                    {invoice.outstanding_amount < 0 ? 'Overpaid Amount' : 'Outstanding'}
                  </span>
                  <span
                    className={`font-semibold tabular-nums ${
                      invoice.outstanding_amount < 0
                        ? 'text-red-600'
                        : invoice.outstanding_amount === 0
                        ? 'text-emerald-700'
                        : 'text-[#E85A24]'
                    }`}
                  >
                    {formatINR(Math.abs(invoice.outstanding_amount))}
                  </span>
                </div>
              </div>

              {invoice.payment_status === 'overpaid' && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>Recorded payments exceed invoice total. Please review.</span>
                </div>
              )}

              {invoice.fulfilment_status === 'completed' && invoice.completed_at && (
                <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[11px] text-emerald-800">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-600" />
                  <div>
                    <p className="font-medium">
                      Completed on {format(new Date(invoice.completed_at), 'dd MMM yyyy, hh:mm a')}
                    </p>
                    {invoice.completed_by_name && (
                      <p className="text-emerald-700/90">By {invoice.completed_by_name}</p>
                    )}
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="space-y-2">
                {(() => {
                  const canRecordPayment =
                    invoice.status === 'issued' && invoice.outstanding_amount > 0
                  return (
                    <div className={canRecordPayment ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-1'}>
                      <a
                        href={`/api/admin/quotes/${quote.id}/invoice/pdf`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-md border border-[#D6D3CD] bg-white hover:bg-[#FAF9F6] text-xs font-medium text-[#171717] transition-colors"
                      >
                        <Download className="w-3.5 h-3.5 text-[#E85A24]" />
                        Invoice PDF
                      </a>

                      {canRecordPayment && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleOpenPaymentModal}
                          className="h-8 px-3 text-xs border-[#D6D3CD] bg-white hover:bg-[#FAF9F6] text-[#171717] cursor-pointer"
                        >
                          <IndianRupee className="w-3.5 h-3.5 mr-1 text-[#E85A24]" />
                          Record Payment
                        </Button>
                      )}
                    </div>
                  )
                })()}

                {invoice.status === 'issued' && invoice.fulfilment_status === 'pending' && (
                  <Button
                    type="button"
                    onClick={handleOpenCompleteModal}
                    className="w-full h-9 bg-[#E85A24] hover:bg-[#D14D1B] text-white text-xs font-medium cursor-pointer"
                  >
                    <PackageCheck className="w-3.5 h-3.5 mr-1.5" />
                    Mark as Completed
                  </Button>
                )}

                {invoice.status === 'issued' && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleSendInvoiceToCustomer}
                    disabled={isSendingInvoice}
                    className="w-full h-8 text-xs border-[#D6D3CD] bg-white hover:bg-[#FAF9F6] text-[#171717] cursor-pointer"
                  >
                    {isSendingInvoice ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                        Sending Invoice...
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5 mr-1.5 text-[#E85A24]" />
                        Send Invoice to Customer
                      </>
                    )}
                  </Button>
                )}
              </div>

              {/* Recorded Payments History */}
              {invoice.payments && invoice.payments.length > 0 && (
                <div className="pt-2 border-t border-[#F0EDE6] space-y-2">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#77736D]">
                    Payment History ({invoice.payments.length})
                  </p>
                  <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                    {invoice.payments.map((pay) => (
                      <div
                        key={pay.id}
                        className="rounded-lg border border-[#EAE8E2] bg-white px-2.5 py-2 text-[11px]"
                      >
                        <div className="flex items-center justify-between font-medium text-[#171717]">
                          <span>{formatINR(pay.amount_received)}</span>
                          <span className="text-[#6B6760]">{pay.payment_method}</span>
                        </div>
                        <div className="flex items-center justify-between text-[#77736D] mt-0.5">
                          <span>{format(new Date(pay.payment_date), 'dd MMM yyyy')}</span>
                          {pay.reference_id && (
                            <span className="font-mono truncate max-w-[120px]">
                              {pay.reference_id}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Modal 1: Invoice Preview & Issue */}
      {showInvoiceModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[100] p-4">
          <Card className="w-full max-w-2xl bg-white border-[#EAE8E2] max-h-[90vh] overflow-y-auto py-5">
            <CardContent className="px-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#F0EDE6] pb-3">
                <div>
                  <h3 className="text-base font-semibold text-[#171717]">
                    Review &amp; Issue Invoice
                  </h3>
                  <p className="text-xs text-[#6B6760]">
                    From Quotation {quote.quote_number}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowInvoiceModal(false)}
                  disabled={isIssuingInvoice}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>

              {isLoadingPreview || !invoicePreview ? (
                <div className="space-y-4 py-2" aria-busy="true" aria-label="Preparing invoice preview">
                  <div className="grid sm:grid-cols-2 gap-3 rounded-lg bg-[#FAF9F6] border border-[#EAE8E2] p-3">
                    <div className="space-y-2">
                      <Skeleton className="h-3 w-16 bg-[#EAE8E2]" />
                      <Skeleton className="h-4 w-36 bg-[#EAE8E2]" />
                      <Skeleton className="h-3 w-28 bg-[#F0EDE6]" />
                    </div>
                    <div className="space-y-2">
                      <Skeleton className="h-3 w-16 bg-[#EAE8E2]" />
                      <Skeleton className="h-4 w-40 bg-[#EAE8E2]" />
                      <Skeleton className="h-3 w-28 bg-[#F0EDE6]" />
                    </div>
                  </div>
                  <div className="border border-[#EAE8E2] rounded-lg p-3 space-y-2.5">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="flex items-center justify-between gap-4">
                        <Skeleton className="h-4 w-48 bg-[#F0EDE6]" />
                        <Skeleton className="h-4 w-20 bg-[#EAE8E2]" />
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-end">
                    <Skeleton className="h-6 w-44 bg-[#EAE8E2]" />
                  </div>
                </div>
              ) : (
                <div className="space-y-4 text-xs">
                  {invoicePreview.missingCompanyFields.length > 0 && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-800 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        Missing store settings: {invoicePreview.missingCompanyFields.join(', ')}.
                      </span>
                    </div>
                  )}

                  <div className="grid sm:grid-cols-2 gap-3 rounded-lg bg-[#FAF9F6] border border-[#EAE8E2] p-3">
                    <div>
                      <p className="text-[10.5px] uppercase tracking-wider text-[#77736D] font-medium">
                        Bill To
                      </p>
                      <p className="font-semibold text-[#171717] mt-0.5">
                        {invoicePreview.customer.companyName || invoicePreview.customer.name}
                      </p>
                      {invoicePreview.customer.companyName && (
                        <p className="text-[#6B6760]">{invoicePreview.customer.name}</p>
                      )}
                      {invoicePreview.customer.phone && (
                        <p className="text-[#6B6760]">{invoicePreview.customer.phone}</p>
                      )}
                      {invoicePreview.customer.gstNumber && (
                        <p className="text-[#6B6760]">GSTIN: {invoicePreview.customer.gstNumber}</p>
                      )}
                    </div>
                    <div>
                      <p className="text-[10.5px] uppercase tracking-wider text-[#77736D] font-medium">
                        From
                      </p>
                      <p className="font-semibold text-[#171717] mt-0.5">
                        {invoicePreview.company.name}
                      </p>
                      {invoicePreview.company.gstin && (
                        <p className="text-[#6B6760]">GSTIN: {invoicePreview.company.gstin}</p>
                      )}
                      {invoicePreview.company.phone && (
                        <p className="text-[#6B6760]">{invoicePreview.company.phone}</p>
                      )}
                    </div>
                  </div>

                  <div className="border border-[#EAE8E2] rounded-lg overflow-hidden">
                    <table className="w-full text-xs">
                      <thead className="bg-[#FAF9F6] border-b border-[#EAE8E2] text-[10.5px] uppercase text-[#6B6760]">
                        <tr>
                          <th className="text-left px-3 py-2 font-medium">Item</th>
                          <th className="text-right px-2.5 py-2 font-medium">Qty</th>
                          <th className="text-right px-2.5 py-2 font-medium">Rate</th>
                          <th className="text-right px-3 py-2 font-medium">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0EDE6]">
                        {invoicePreview.items.map((it, i) => (
                          <tr key={i}>
                            <td className="px-3 py-2">
                              <p className="font-medium text-[#171717]">{it.productName}</p>
                              {it.variantTitle && (
                                <p className="text-[11px] text-[#77736D]">{it.variantTitle}</p>
                              )}
                            </td>
                            <td className="px-2.5 py-2 text-right tabular-nums">
                              {it.quantity} {it.unit}
                            </td>
                            <td className="px-2.5 py-2 text-right tabular-nums">
                              {formatINR(it.unitPrice)}
                            </td>
                            <td className="px-3 py-2 text-right font-medium tabular-nums">
                              {formatINR(it.lineTotal)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex justify-end">
                    <div className="w-60 space-y-1 text-xs">
                      <div className="flex justify-between text-[#6B6760]">
                        <span>Subtotal</span>
                        <span className="tabular-nums">{formatINR(invoicePreview.subtotal)}</span>
                      </div>
                      {invoicePreview.discountTotal > 0 && (
                        <div className="flex justify-between text-[#6B6760]">
                          <span>Discount</span>
                          <span className="tabular-nums">
                            - {formatINR(invoicePreview.discountTotal)}
                          </span>
                        </div>
                      )}
                      {invoicePreview.taxEnabled && (
                        <div className="flex justify-between text-[#6B6760]">
                          <span>GST ({invoicePreview.taxRate}%)</span>
                          <span className="tabular-nums">{formatINR(invoicePreview.taxTotal)}</span>
                        </div>
                      )}
                      <div className="flex justify-between pt-1.5 border-t border-[#EAE8E2] font-semibold text-sm text-[#171717]">
                        <span>Invoice Total</span>
                        <span className="text-[#E85A24] tabular-nums">
                          {formatINR(invoicePreview.grandTotal)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[#6B6760] mb-1">
                      Invoice Note (optional)
                    </label>
                    <textarea
                      rows={2}
                      value={invoiceNotes}
                      onChange={(e) => setInvoiceNotes(e.target.value)}
                      placeholder="Optional billing or dispatch note..."
                      className="w-full px-3 py-2 border border-[#EAE8E2] rounded-lg text-xs focus:outline-none focus:border-[#E85A24]"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F0EDE6]">
                    <a
                      href={`/api/admin/quotes/${quote.id}/invoice/pdf?preview=1`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md border border-[#D6D3CD] bg-white hover:bg-[#FAF9F6] text-xs font-medium text-[#171717]"
                    >
                      <FileText className="w-3.5 h-3.5 text-[#E85A24]" />
                      Preview Invoice
                    </a>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setShowInvoiceModal(false)}
                        disabled={isIssuingInvoice}
                        className="h-9 text-xs"
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        onClick={handleIssueInvoice}
                        disabled={isIssuingInvoice}
                        className="h-9 bg-[#E85A24] hover:bg-[#D14D1B] text-white text-xs font-medium cursor-pointer"
                      >
                        {isIssuingInvoice ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                            Issuing...
                          </>
                        ) : (
                          'Issue Invoice'
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>,
          document.body
        )}

      {/* Modal 2: Record Payment */}
      {showPaymentModal &&
        invoice &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[100] p-4">
          <Card className="w-full max-w-md bg-white border-[#EAE8E2] py-5">
            <CardContent className="px-5">
              <div className="flex items-center justify-between border-b border-[#F0EDE6] pb-3 mb-4">
                <div>
                  <h3 className="text-base font-semibold text-[#171717]">Record Payment</h3>
                  <p className="text-xs text-[#6B6760]">
                    {invoice.invoice_number} · Outstanding:{' '}
                    {formatINR(Math.max(0, invoice.outstanding_amount))}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowPaymentModal(false)}
                  disabled={isRecordingPayment}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>

              <form onSubmit={handleSubmitPayment} className="space-y-3.5 text-xs">
                <div>
                  <label className="block font-medium text-[#171717] mb-1">
                    Amount Received (₹) *
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full h-9 px-3 border border-[#EAE8E2] rounded-md text-xs tabular-nums focus:outline-none focus:border-[#E85A24]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-[#171717] mb-1">
                      Payment Date *
                    </label>
                    <CedarDatePicker value={paymentDate} onChange={setPaymentDate} />
                  </div>
                  <div>
                    <label className="block font-medium text-[#171717] mb-1">
                      Payment Method *
                    </label>
                    <Select
                      value={paymentMethod}
                      onValueChange={(v) => setPaymentMethod(v as QuotePaymentMethod)}
                    >
                      <SelectTrigger className="w-full h-9 text-xs bg-white border-[#EAE8E2] focus:border-[#E85A24]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="z-[120]">
                        <SelectItem value="UPI" className="text-xs">UPI</SelectItem>
                        <SelectItem value="Bank Transfer" className="text-xs">Bank Transfer</SelectItem>
                        <SelectItem value="Cash" className="text-xs">Cash</SelectItem>
                        <SelectItem value="Cheque" className="text-xs">Cheque</SelectItem>
                        <SelectItem value="Other" className="text-xs">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <label className="block font-medium text-[#171717] mb-1">
                    Transaction / Reference ID (optional)
                  </label>
                  <input
                    type="text"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder="UTR, Cheque No, or Reference"
                    className="w-full h-9 px-3 border border-[#EAE8E2] rounded-md text-xs focus:outline-none focus:border-[#E85A24]"
                  />
                </div>

                <div>
                  <label className="block font-medium text-[#171717] mb-1">
                    Internal Note (optional)
                  </label>
                  <textarea
                    rows={2}
                    value={paymentNote}
                    onChange={(e) => setPaymentNote(e.target.value)}
                    placeholder="Manual payment verification note..."
                    className="w-full px-3 py-2 border border-[#EAE8E2] rounded-md text-xs focus:outline-none focus:border-[#E85A24]"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-[#F0EDE6]">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowPaymentModal(false)}
                    disabled={isRecordingPayment}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={isRecordingPayment}
                    className="bg-[#E85A24] hover:bg-[#D14D1B] text-white text-xs font-medium cursor-pointer"
                  >
                    {isRecordingPayment ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      'Save Payment'
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>,
          document.body
        )}

      {/* Modal 3: Mark as Completed & Inventory Deduction Confirmation */}
      {showCompleteModal &&
        invoice &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[100] p-4">
          <Card className="w-full max-w-lg bg-white border-[#EAE8E2] py-5">
            <CardContent className="px-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#F0EDE6] pb-3">
                <div>
                  <h3 className="text-base font-semibold text-[#171717]">
                    Confirm Deal Completion
                  </h3>
                  <p className="text-xs text-[#6B6760]">
                    Review inventory deduction for {invoice.invoice_number}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowCompleteModal(false)}
                  disabled={isCompletingDeal}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>

              {isCheckingStock ? (
                <div className="space-y-3 py-2" aria-busy="true" aria-label="Checking product inventory">
                  <div className="border border-[#EAE8E2] rounded-lg p-3 space-y-2.5">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="grid grid-cols-4 gap-3 items-center">
                        <Skeleton className="col-span-2 h-4 w-full bg-[#F0EDE6]" />
                        <Skeleton className="h-4 w-full bg-[#EAE8E2]" />
                        <Skeleton className="h-4 w-full bg-[#EAE8E2]" />
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-3 text-xs">
                  {invoice.outstanding_amount > 0 && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-800">
                      Note: This invoice still has an outstanding balance of{' '}
                      <span className="font-semibold">{formatINR(invoice.outstanding_amount)}</span>.
                    </div>
                  )}

                  {!allStockSufficient && (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-red-800 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                      <div>
                        <p className="font-semibold">Insufficient Stock</p>
                        <p className="mt-0.5">
                          Stock must be updated for the highlighted products before completing this deal. No inventory has been deducted.
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="border border-[#EAE8E2] rounded-lg overflow-hidden">
                    <table className="w-full text-xs">
                      <thead className="bg-[#FAF9F6] border-b border-[#EAE8E2] text-[10.5px] uppercase text-[#6B6760]">
                        <tr>
                          <th className="text-left px-3 py-2 font-medium">Product</th>
                          <th className="text-right px-2.5 py-2 font-medium">Available</th>
                          <th className="text-right px-2.5 py-2 font-medium">Required</th>
                          <th className="text-right px-3 py-2 font-medium">Remaining</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0EDE6]">
                        {stockItems.map((it, idx) => (
                          <tr
                            key={idx}
                            className={!it.sufficient ? 'bg-red-50/60' : undefined}
                          >
                            <td className="px-3 py-2">
                              <p className="font-medium text-[#171717]">{it.product_name}</p>
                              {it.variant_title && (
                                <p className="text-[11px] text-[#77736D]">{it.variant_title}</p>
                              )}
                              {!it.track_inventory && (
                                <p className="text-[10.5px] text-[#8E8B85]">Not tracked</p>
                              )}
                            </td>
                            <td className="px-2.5 py-2 text-right tabular-nums">
                              {it.track_inventory ? it.available : '—'}
                            </td>
                            <td className="px-2.5 py-2 text-right tabular-nums">{it.required}</td>
                            <td
                              className={`px-3 py-2 text-right font-semibold tabular-nums ${
                                !it.sufficient ? 'text-red-600' : 'text-emerald-700'
                              }`}
                            >
                              {it.track_inventory ? it.remaining : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t border-[#F0EDE6]">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setShowCompleteModal(false)}
                      disabled={isCompletingDeal}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      onClick={handleConfirmComplete}
                      disabled={!allStockSufficient || isCompletingDeal}
                      className="bg-[#E85A24] hover:bg-[#D14D1B] text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                    >
                      {isCompletingDeal ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                          Completing...
                        </>
                      ) : (
                        'Confirm Completion'
                      )}
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>,
          document.body
        )}
    </>
  )
}
