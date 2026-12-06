'use client'

import { useState } from 'react'
import { Quote, QuoteInvoice } from '@/types/b2b/quote'
import {
  ArrowLeft,
  Calendar,
  Eye,
  FileText,
  Loader2,
  Send,
  Save,
  Copy,
  Check,
  Inbox,
  Calculator,
  FileCheck,
  Receipt,
  IndianRupee,
  PackageCheck,
  XCircle,
  AlertCircle,
} from 'lucide-react'
import { format } from 'date-fns'
import Link from 'next/link'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { getRequestTypeBadge } from './quote-helpers'
import { cn } from '@/lib/utils'

export type DraftSaveStatus = 'idle' | 'saving' | 'saved' | 'error'

interface QuoteHeaderProps {
  quote: Quote
  invoice?: QuoteInvoice | null
  statusConfig: { color: string; icon: any; label: string }
  isSaving: boolean
  saveStatus?: DraftSaveStatus
  lastSavedAt?: Date | null
  saveErrorMessage?: string | null
  canEditPricing: boolean
  canReview: boolean
  canIssue: boolean
  isReissue: boolean
  hasUnsavedChanges: boolean
  onStartReview: () => void
  onSaveDraft: () => void
  onPreviewPdf: () => void
  onIssueClick: () => void
}

export function QuoteHeader({
  quote,
  invoice,
  statusConfig,
  isSaving,
  saveStatus = 'idle',
  lastSavedAt,
  saveErrorMessage,
  canEditPricing,
  canReview,
  canIssue,
  isReissue,
  hasUnsavedChanges,
  onStartReview,
  onSaveDraft,
  onPreviewPdf,
  onIssueClick,
}: QuoteHeaderProps) {
  const [copied, setCopied] = useState(false)
  const StatusIcon = statusConfig.icon
  const itemCount = quote.items?.length || 0
  const reqBadge = getRequestTypeBadge(quote.request_type, itemCount)
  const ReqIcon = reqBadge.icon

  const customerName =
    quote.requester_name ||
    quote.guest_name ||
    quote.company_details?.contact_name ||
    'Customer'

  const hasIssuedRevision = (quote.current_revision || 0) > 0
  const hasSavedPricing =
    Number(quote.estimated_total || 0) > 0 &&
    ['reviewing', 'quoted', 'approved', 'converted'].includes(quote.status)

  const displayRef = quote.quote_number || quote.enquiry_reference || '—'

  const handleCopy = () => {
    if (displayRef === '—') return
    navigator.clipboard?.writeText(displayRef)
    setCopied(true)
    toast.success(`Copied ${displayRef}`)
    setTimeout(() => setCopied(false), 1800)
  }

  const isSubmittedStage = ['submitted', 'pending'].includes(quote.status)
  const isReviewStage = quote.status === 'reviewing'
  const isQuotedStage = ['quoted', 'approved', 'converted'].includes(quote.status)
  const isRejected = quote.status === 'rejected'
  const isExpired = quote.status === 'expired'

  const isInvoiced = Boolean(invoice && invoice.status === 'issued')
  const isPaid = Boolean(
    isInvoiced &&
      (invoice?.payment_status === 'paid' || invoice?.payment_status === 'overpaid')
  )
  const isPartiallyPaid = Boolean(
    isInvoiced && invoice?.payment_status === 'partially_paid'
  )
  const isCompleted = Boolean(isInvoiced && invoice?.fulfilment_status === 'completed')
  const isDealClosed = isCompleted

  const stages = [
    {
      label: 'Received',
      icon: Inbox,
      state: isSubmittedStage ? ('current' as const) : ('done' as const),
    },
    {
      label: 'Under Review',
      icon: Eye,
      state:
        isReviewStage && !hasSavedPricing
          ? ('current' as const)
          : isReviewStage || isQuotedStage
            ? ('done' as const)
            : ('pending' as const),
    },
    {
      label: 'Pricing Prepared',
      icon: Calculator,
      state:
        isReviewStage && hasSavedPricing
          ? ('current' as const)
          : isQuotedStage
            ? ('done' as const)
            : ('pending' as const),
    },
    {
      label: 'Quoted',
      icon: FileCheck,
      state: isQuotedStage ? ('done' as const) : ('pending' as const),
    },
    {
      label: 'Invoiced',
      icon: Receipt,
      state: isInvoiced
        ? ('done' as const)
        : isQuotedStage
          ? ('current' as const)
          : ('pending' as const),
    },
    {
      label: isPartiallyPaid ? 'Partial Paid' : 'Paid',
      icon: IndianRupee,
      state: isPaid
        ? ('done' as const)
        : isInvoiced
          ? ('current' as const)
          : ('pending' as const),
    },
    {
      label: 'Completed',
      icon: PackageCheck,
      state: isCompleted
        ? ('done' as const)
        : isPaid
          ? ('current' as const)
          : ('pending' as const),
    },
  ]

  // Progressive connector fill percentage across the 6 segments between 7 nodes
  const completedSegments = stages.slice(0, 6).filter((s) => s.state === 'done').length
  const progressPercent = (completedSegments / 6) * 100

  return (
    <header className="bg-white border border-[#EAE8E2] rounded-xl p-4 sm:p-5 space-y-4">
      {/* Top Meta Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <Link
          href="/admin/quotes"
          className="inline-flex items-center gap-1.5 text-[#6B6760] hover:text-[#171717] font-medium transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Quotations</span>
        </Link>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#77736D]">
          {saveStatus === 'saving' && (
            <span className="inline-flex items-center gap-1 text-[#6B6760]">
              <Loader2 className="w-3 h-3 animate-spin" />
              Saving draft...
            </span>
          )}
          {saveStatus === 'error' && (
            <span className="inline-flex items-center gap-1 text-red-600 font-medium">
              <AlertCircle className="w-3 h-3" />
              {saveErrorMessage || 'Autosave failed'}
            </span>
          )}
          {saveStatus !== 'saving' && saveStatus !== 'error' && hasUnsavedChanges && (
            <span className="text-amber-700 font-medium">Unsaved changes</span>
          )}
          {saveStatus === 'saved' && !hasUnsavedChanges && lastSavedAt && (
            <span className="text-emerald-700 font-medium">
              Draft saved at {format(lastSavedAt, 'hh:mm a')}
            </span>
          )}
          <span>
            Last updated {format(new Date(quote.updated_at || quote.created_at), 'dd MMM yyyy, hh:mm a')}
          </span>
        </div>
      </div>

      {/* Title, Identity & Action Hierarchy */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg sm:text-xl font-semibold text-[#171717] font-mono tracking-tight">
              #{displayRef}
            </h1>
            {quote.quote_number && quote.enquiry_reference && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-medium bg-[#FAF9F6] text-[#6B6760] border border-[#EAE8E2]">
                Enq: {quote.enquiry_reference}
              </span>
            )}
            <button
              type="button"
              onClick={handleCopy}
              title="Copy quotation reference"
              aria-label="Copy quotation reference"
              className="p-1.5 rounded-md border border-[#EAE8E2] text-[#6B6760] hover:text-[#171717] hover:bg-[#FAF9F6] transition-colors cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>

            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${statusConfig.color}`}
            >
              <StatusIcon className="w-3 h-3" />
              {statusConfig.label}
            </span>

            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border ${reqBadge.color}`}
            >
              <ReqIcon className="w-3 h-3" />
              {reqBadge.label}
            </span>

            {hasIssuedRevision && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#171717] text-white">
                Rev {quote.current_revision}
              </span>
            )}

            {isDealClosed && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                <PackageCheck className="w-3 h-3" />
                Deal Closed
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6B6760]">
            <span className="font-medium text-[#171717]">{customerName}</span>
            {quote.customer_reference && (
              <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[#FAF9F6] border border-[#EAE8E2] text-[#4A4640]">
                {quote.customer_reference}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[#8E8B85]" />
              Submitted {format(new Date(quote.created_at), 'dd MMM yyyy, hh:mm a')}
            </span>
            {quote.valid_until && (
              <span>Valid until {format(new Date(quote.valid_until), 'dd MMM yyyy')}</span>
            )}
          </div>
        </div>

        {/* Action Hierarchy */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isDealClosed && invoice ? (
            <a
              href={`/api/admin/quotes/${quote.id}/invoice/pdf`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md border border-[#D6D3CD] bg-white hover:bg-[#FAF9F6] text-xs font-medium text-[#171717] transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-[#E85A24]" />
              Download Invoice PDF
            </a>
          ) : (
            <>
              {canReview && (
                <Button
                  type="button"
                  onClick={onStartReview}
                  disabled={isSaving}
                  size="sm"
                  variant="outline"
                  className="border-[#D6D3CD] bg-white text-[#171717] hover:bg-[#FAF9F6] h-9 text-xs"
                >
                  <Eye className="w-3.5 h-3.5 mr-1.5" />
                  Start Review
                </Button>
              )}

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onPreviewPdf}
                disabled={isSaving}
                className="text-[#57534E] hover:text-[#171717] hover:bg-[#FAF9F6] h-9 text-xs"
              >
                <FileText className="w-3.5 h-3.5 mr-1.5" />
                Preview Draft PDF
              </Button>

              {canEditPricing && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onSaveDraft}
                  disabled={isSaving || !hasUnsavedChanges}
                  className="border-[#D6D3CD] bg-white text-[#171717] hover:bg-[#FAF9F6] h-9 text-xs"
                >
                  {isSaving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  ) : (
                    <Save className="w-3.5 h-3.5 mr-1.5" />
                  )}
                  Save Draft
                </Button>
              )}

              {canIssue && (
                <Button
                  type="button"
                  size="sm"
                  onClick={onIssueClick}
                  disabled={isSaving || hasUnsavedChanges}
                  className="bg-[#E85A24] hover:bg-[#D14E1B] text-white h-9 text-xs shadow-none"
                >
                  <Send className="w-3.5 h-3.5 mr-1.5" />
                  {isReissue
                    ? `Reissue Rev ${(quote.current_revision || 1) + 1}`
                    : 'Issue & Send Quotation'}
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {/* 4-Stage Connected Horizontal Progress Indicator */}
      <div className="pt-3.5 border-t border-[#F0EDE6]">
        {isRejected ? (
          <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2 flex items-center gap-2 text-xs text-red-800">
            <XCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>
              <strong>Request Rejected</strong>
              {quote.rejected_reason ? ` - ${quote.rejected_reason}` : ''}
            </span>
          </div>
        ) : isExpired ? (
          <div className="rounded-lg bg-[#F5F4F0] border border-[#EAE8E2] px-3.5 py-2 flex items-center gap-2 text-xs text-[#57534E]">
            <AlertCircle className="w-4 h-4 text-[#77736D] shrink-0" />
            <span>
              <strong>Quotation Expired</strong> - validity period elapsed
              {quote.valid_until ? ` on ${format(new Date(quote.valid_until), 'dd MMM yyyy')}` : ''}.
            </span>
          </div>
        ) : (
          <div className="relative mx-auto max-w-5xl px-1 sm:px-4 pt-1 pb-0.5">
            {/* Background & Progressive Orange Connector Line */}
            <div
              aria-hidden="true"
              className="absolute left-[7.14%] right-[7.14%] top-[18px] sm:top-[22px] h-[2px] bg-[#E5E7EB] rounded-full overflow-hidden"
            >
              <div
                className="h-full bg-[#E85A24] transition-all duration-300 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <div className="relative grid grid-cols-7 gap-1 sm:gap-2">
              {stages.map((stage) => {
                const Icon = stage.icon
                const isDone = stage.state === 'done'
                const isCurrent = stage.state === 'current'
                return (
                  <div
                    key={stage.label}
                    className="flex flex-col items-center text-center min-w-0"
                  >
                    <div
                      className={cn(
                        'w-7 h-7 sm:w-9 sm:h-9 rounded-full flex items-center justify-center border transition-all duration-200 relative z-10',
                        isDone
                          ? 'bg-gradient-to-br from-[#FB923C] via-[#E85A24] to-[#C2410C] border-transparent text-white shadow-sm'
                          : isCurrent
                            ? 'bg-gradient-to-br from-[#FFF7ED] to-[#FFEDD5] border-[#E85A24] text-[#E85A24] ring-4 ring-[#FFF4EE]'
                            : 'bg-[#F5F4F0] border-[#E5E7EB] text-[#9CA3AF]'
                      )}
                    >
                      <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={2} />
                    </div>
                    <span
                      className={cn(
                        'mt-1.5 text-[10px] sm:text-xs leading-tight truncate max-w-full px-0.5',
                        isDone || isCurrent
                          ? 'font-medium text-[#171717]'
                          : 'font-normal text-[#8E8B85]'
                      )}
                    >
                      {stage.label}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </header>
  )
}
