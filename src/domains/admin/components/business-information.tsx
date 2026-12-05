'use client'

import { Quote } from '@/types/b2b/quote'
import { Building2, User, Paperclip, Download } from 'lucide-react'
import { format } from 'date-fns'

interface BusinessInformationProps {
  quote: Quote
}

function ValueOrEmpty({ value, mono = false }: { value?: string | null; mono?: boolean }) {
  if (!value || !value.trim()) {
    return <span className="text-[#9B9790] font-normal">Not provided</span>
  }
  return <span className={mono ? 'font-mono text-[#171717]' : 'text-[#171717]'}>{value}</span>
}

export function BusinessInformation({ quote }: BusinessInformationProps) {
  const customerName =
    quote.requester_name ||
    quote.guest_name ||
    quote.company_details?.contact_name ||
    null
  const customerEmail = quote.requester_email || quote.guest_email || null
  const customerPhone =
    quote.requester_phone ||
    quote.guest_phone ||
    quote.company_details?.contact_phone ||
    null
  const companyName = quote.company_name || quote.company_details?.company_name || null
  const gstNumber = quote.gst_number || quote.company_details?.gst_number || null
  const attachments = quote.attachments || []

  return (
    <section className="bg-white border border-[#EAE8E2] rounded-xl overflow-hidden">
      <div className="px-4 sm:px-5 py-3.5 border-b border-[#F0EDE6] bg-[#FAF9F6]/60 flex items-center gap-2">
        {companyName ? (
          <Building2 className="w-4 h-4 text-[#E85A24]" />
        ) : (
          <User className="w-4 h-4 text-[#6B6760]" />
        )}
        <h2 className="text-sm font-medium text-[#171717]">
          Customer &amp; Project Information
        </h2>
      </div>

      <div className="p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5 text-xs sm:text-[13px]">
          <div>
            <p className="text-[11px] text-[#77736D] mb-0.5">Customer Name</p>
            <p className="font-medium">
              <ValueOrEmpty value={customerName} />
            </p>
          </div>

          <div>
            <p className="text-[11px] text-[#77736D] mb-0.5">Customer Reference</p>
            <p className="font-medium">
              <ValueOrEmpty value={quote.customer_reference} mono />
            </p>
          </div>

          <div>
            <p className="text-[11px] text-[#77736D] mb-0.5">Email Address</p>
            <p className="font-medium break-all">
              <ValueOrEmpty value={customerEmail} />
            </p>
          </div>

          <div>
            <p className="text-[11px] text-[#77736D] mb-0.5">Phone Number</p>
            <p className="font-medium tabular-nums">
              <ValueOrEmpty value={customerPhone} />
            </p>
          </div>

          <div>
            <p className="text-[11px] text-[#77736D] mb-0.5">Company / Organization</p>
            <p className="font-medium">
              <ValueOrEmpty value={companyName} />
            </p>
          </div>

          <div>
            <p className="text-[11px] text-[#77736D] mb-0.5">GST Number</p>
            <p className="font-medium">
              <ValueOrEmpty value={gstNumber} mono />
            </p>
          </div>

          <div>
            <p className="text-[11px] text-[#77736D] mb-0.5">Submission Date</p>
            <p className="font-medium text-[#171717]">
              {format(new Date(quote.created_at), 'dd MMM yyyy, hh:mm a')}
            </p>
          </div>

          <div>
            <p className="text-[11px] text-[#77736D] mb-0.5">Project Name</p>
            <p className="font-medium">
              <ValueOrEmpty value={quote.project_name} />
            </p>
          </div>

          <div>
            <p className="text-[11px] text-[#77736D] mb-0.5">Project Location</p>
            <p className="font-medium">
              <ValueOrEmpty value={quote.project_location} />
            </p>
          </div>
        </div>

        <div className="pt-3.5 border-t border-[#F0EDE6]">
          <p className="text-[11px] text-[#77736D] mb-1.5">
            Customer Message / Requirements
          </p>
          {quote.notes && quote.notes.trim() ? (
            <div className="bg-[#FAF9F6] border border-[#EAE8E2] rounded-lg px-3.5 py-2.5 text-xs sm:text-[13px] text-[#171717] whitespace-pre-wrap leading-relaxed">
              {quote.notes}
            </div>
          ) : (
            <p className="text-xs text-[#9B9790]">Not provided</p>
          )}
        </div>

        {attachments.length > 0 && (
          <div className="pt-3.5 border-t border-[#F0EDE6] space-y-2">
            <p className="text-[11px] text-[#77736D] flex items-center gap-1.5">
              <Paperclip className="w-3.5 h-3.5" />
              Customer Attachments ({attachments.length})
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {attachments.map((attachment) => (
                <a
                  key={attachment.id}
                  href={attachment.file_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2.5 px-3 py-2 bg-[#FAF9F6] border border-[#EAE8E2] rounded-lg hover:bg-[#F2EFE9] transition-colors text-xs"
                >
                  <Download className="w-3.5 h-3.5 text-[#6B6760] shrink-0" />
                  <span className="flex-1 text-[#171717] truncate">
                    {attachment.file_name}
                  </span>
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
