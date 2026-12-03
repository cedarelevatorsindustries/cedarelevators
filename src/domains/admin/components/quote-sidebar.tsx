'use client'

import { useMemo, useState } from 'react'
import { Quote, QuoteAuditLog } from '@/types/b2b/quote'
import {
  Download,
  FileText,
  Mail,
  RefreshCw,
  History,
  CheckCircle2,
  AlertCircle,
  Clock,
  FileCheck,
  Calculator,
  Eye,
  MessageSquare,
  ChevronDown,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { format } from 'date-fns'
import { formatINR } from '@/lib/utils/quote-pricing'

interface QuoteSidebarProps {
  quote: Quote
  auditLogs?: QuoteAuditLog[]
  isRetryingNotificationId?: string | null
  onPreviewPdf: () => void
  onDownloadRevisionPdf: (revisionNumber?: number) => void
  onRetryNotification: (notificationId: string) => void
}

const NOTIFICATION_EVENT_LABELS: Record<string, string> = {
  customer_submission_confirmation: 'Submission Confirmation Email',
  admin_new_quote_alert: 'Admin New Quote Alert',
  customer_quote_issued: 'Issued Quotation Email',
  customer_quote_rejected: 'Rejection Notification Email',
}

function getAuditMeta(actionType: string): {
  label: string
  icon: typeof History
} {
  const map: Record<string, { label: string; icon: typeof History }> = {
    created: { label: 'Quotation Received', icon: Clock },
    opened_for_review: { label: 'Moved to Under Review', icon: Eye },
    status_changed: { label: 'Status Updated', icon: History },
    pricing_updated: { label: 'Draft Pricing Saved', icon: Calculator },
    item_pricing_updated: { label: 'Line Item Updated', icon: Calculator },
    internal_note_added: { label: 'Internal Note Added', icon: MessageSquare },
    message_sent: { label: 'Customer Response Updated', icon: MessageSquare },
    pdf_generated: { label: 'Quotation PDF Generated', icon: FileCheck },
    issued: { label: 'Quotation Issued', icon: FileCheck },
    reissued: { label: 'Quotation Reissued', icon: FileCheck },
    rejected: { label: 'Quotation Rejected', icon: AlertCircle },
    expired: { label: 'Quotation Expired', icon: AlertCircle },
    email_sent: { label: 'Email Sent', icon: Mail },
    email_failed: { label: 'Email Delivery Failed', icon: AlertCircle },
    email_attempted: { label: 'Email Attempted', icon: Mail },
    customer_viewed: { label: 'Customer Viewed Quotation', icon: Eye },
    customer_pdf_downloaded: { label: 'Customer Downloaded PDF', icon: Download },
  }
  return map[actionType] || { label: actionType.replace(/_/g, ' '), icon: History }
}

type TimelineItem =
  | {
      kind: 'audit'
      id: string
      timestamp: string
      log: QuoteAuditLog
    }
  | {
      kind: 'notification'
      id: string
      timestamp: string
      notif: NonNullable<Quote['notifications']>[number]
    }

export function QuoteSidebar({
  quote,
  auditLogs = [],
  isRetryingNotificationId,
  onPreviewPdf,
  onDownloadRevisionPdf,
  onRetryNotification,
}: QuoteSidebarProps) {
  const [isTimelineOpen, setIsTimelineOpen] = useState(false)
  const revisions = quote.revisions || []
  const notifications = quote.notifications || []

  // Combine audit events & email delivery records into one chronological timeline
  const timelineItems = useMemo<TimelineItem[]>(() => {
    const combined: TimelineItem[] = [
      ...auditLogs.map((log) => ({
        kind: 'audit' as const,
        id: `audit-${log.id}`,
        timestamp: log.created_at,
        log,
      })),
      ...notifications.map((notif) => ({
        kind: 'notification' as const,
        id: `notif-${notif.id}`,
        timestamp: notif.sent_at || notif.updated_at || notif.created_at,
        notif,
      })),
    ]

    return combined.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    )
  }, [auditLogs, notifications])

  return (
    <div className="space-y-5">
      {/* Documents & Revisions */}
      <section className="bg-white border border-[#EAE8E2] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#F0EDE6] bg-[#FAF9F6]/60 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Download className="w-4 h-4 text-[#E85A24]" />
            <h2 className="text-sm font-medium text-[#171717]">
              Documents &amp; Revisions ({revisions.length})
            </h2>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onPreviewPdf}
            className="h-7 px-2 text-xs text-[#6B6760] hover:text-[#171717]"
          >
            <FileText className="w-3.5 h-3.5 mr-1" />
            Draft PDF
          </Button>
        </div>

        <div className="p-4 sm:p-5 space-y-2.5 text-xs">
          {revisions.length === 0 ? (
            <div className="rounded-lg bg-[#FAF9F6] border border-[#EAE8E2] px-3.5 py-3 text-[#6B6760] leading-relaxed">
              No official quotation PDFs issued yet. Use{' '}
              <strong className="text-[#171717]">Preview Draft PDF</strong> to inspect your draft or{' '}
              <strong className="text-[#171717]">Issue &amp; Send</strong> when ready.
            </div>
          ) : (
            revisions.map((rev, idx) => (
              <div
                key={rev.id}
                className="p-3 bg-[#FAF9F6] border border-[#EAE8E2] rounded-lg flex items-center justify-between gap-2.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-medium text-[#171717] tabular-nums">
                      Revision {rev.revision_number} · {formatINR(rev.grand_total)}
                    </span>
                    {idx === 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-medium">
                        Latest
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#77736D] mt-0.5">
                    Issued {format(new Date(rev.issued_at), 'dd MMM yyyy, hh:mm a')}
                    {rev.valid_until
                      ? ` · Valid till ${format(new Date(rev.valid_until), 'dd MMM yyyy')}`
                      : ''}
                  </p>
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onDownloadRevisionPdf(rev.revision_number)}
                  className="h-8 px-2.5 shrink-0 bg-white border-[#EAE8E2] hover:bg-[#FAF9F6] text-xs"
                >
                  <Download className="w-3.5 h-3.5 mr-1" />
                  PDF
                </Button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Combined Communication & Activity Timeline */}
      <section className="bg-white border border-[#EAE8E2] rounded-xl overflow-hidden">
        <button
          type="button"
          onClick={() => setIsTimelineOpen((prev) => !prev)}
          aria-expanded={isTimelineOpen}
          className="w-full px-4 sm:px-5 py-3.5 border-b border-[#F0EDE6] bg-[#FAF9F6]/60 hover:bg-[#FAF9F6] transition-colors flex items-center justify-between gap-2 text-left"
        >
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#6B6760]" />
            <h2 className="text-sm font-medium text-[#171717]">
              Communication &amp; Activity ({timelineItems.length})
            </h2>
          </div>
          <ChevronDown
            className={`w-4 h-4 text-[#6B6760] transition-transform duration-200 ${
              isTimelineOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {isTimelineOpen && (
          <div className="p-4 sm:p-5 space-y-3 max-h-[460px] overflow-y-auto">
          {timelineItems.length === 0 ? (
            <p className="text-xs text-[#77736D]">No communication or activity recorded yet.</p>
          ) : (
            timelineItems.map((entry) => {
              if (entry.kind === 'notification') {
                const { notif } = entry
                const isSent = notif.status === 'sent'
                const isFailed = notif.status === 'failed'
                return (
                  <div
                    key={entry.id}
                    className="border-l-2 border-[#EAE8E2] pl-3 pb-1 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[#171717] inline-flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-[#E85A24] shrink-0" />
                        {NOTIFICATION_EVENT_LABELS[notif.event_type] ||
                          notif.event_type.replace(/_/g, ' ')}
                      </span>
                      {isSent ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 shrink-0">
                          <CheckCircle2 className="w-3 h-3" /> Sent
                        </span>
                      ) : isFailed ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-red-700 shrink-0">
                          <AlertCircle className="w-3 h-3" /> Failed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 shrink-0">
                          <Clock className="w-3 h-3" /> Pending
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] text-[#57534E] truncate">
                      To: {notif.recipient_email}
                      {notif.attempts > 1 ? ` · ${notif.attempts} attempts` : ''}
                    </p>

                    {notif.last_error && (
                      <p className="text-[11px] text-red-700 bg-red-50 border border-red-100 px-2.5 py-1.5 rounded">
                        {notif.last_error}
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[#8E8B85]">
                        {format(new Date(entry.timestamp), 'dd MMM yyyy, hh:mm a')}
                      </span>
                      {!isSent && (
                        <button
                          type="button"
                          disabled={isRetryingNotificationId === notif.id}
                          onClick={() => onRetryNotification(notif.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#E85A24] hover:underline disabled:opacity-50 cursor-pointer"
                        >
                          <RefreshCw
                            className={`w-3 h-3 ${
                              isRetryingNotificationId === notif.id ? 'animate-spin' : ''
                            }`}
                          />
                          Retry Email
                        </button>
                      )}
                    </div>
                  </div>
                )
              }

              const { log } = entry
              const meta = getAuditMeta(log.action_type)
              const Icon = meta.icon
              return (
                <div
                  key={entry.id}
                  className="border-l-2 border-[#EAE8E2] pl-3 pb-1 text-xs space-y-1"
                >
                  <div className="flex items-center gap-1.5 font-medium text-[#171717]">
                    <Icon className="w-3.5 h-3.5 text-[#77736D] shrink-0" />
                    <span>{meta.label}</span>
                  </div>
                  {log.notes && (
                    <p className="text-[11px] text-[#57534E] leading-relaxed">{log.notes}</p>
                  )}
                  <p className="text-[11px] text-[#8E8B85]">
                    {format(new Date(log.created_at), 'dd MMM yyyy, hh:mm a')}
                    {log.admin_name ? ` · ${log.admin_name}` : ''}
                  </p>
                </div>
              )
            })
          )}
          </div>
        )}
      </section>
    </div>
  )
}
