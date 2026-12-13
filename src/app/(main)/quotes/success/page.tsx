'use client'

import React, { Suspense, useSyncExternalStore } from 'react'
import { useSearchParams } from 'next/navigation'
import QuoteConfirmationPage from '@/modules/checkout/components/quote-confirmation-page'
import {
  readLastQuoteSuccess,
  formatIndiaDateTime,
} from '@/modules/quote/components/shared/quote-confirmation-storage'

const emptySubscribe = () => () => {}

function QuoteSuccessContent() {
  const searchParams = useSearchParams()
  const queryQuoteNumber = searchParams.get('quoteNumber')?.trim() || null

  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )

  if (!isClient) {
    return (
      <div className="min-h-screen bg-[#FAFAF9] pt-24 pb-16 px-4">
        <div className="max-w-3xl mx-auto h-64 rounded-2xl bg-white border border-gray-200 animate-pulse" />
      </div>
    )
  }

  // Only trust the verified session record saved upon a real quote submission.
  // Arbitrary URL parameters (e.g. ?quoteNumber=FAKE-123&itemsCount=99) are ignored.
  const stored = readLastQuoteSuccess(queryQuoteNumber)
  if (!stored) {
    return (
      <QuoteConfirmationPage
        hasContext={false}
        quoteNumber={null}
        submittedDateTime={null}
        requestTypeLabel="Quotation Request"
        itemsCount={0}
        customerEmail={null}
        emailStatus="sent"
      />
    )
  }

  const effectiveItemsCount = typeof stored.itemsCount === 'number' ? stored.itemsCount : 0
  const effectiveRequestType = stored.requestType || 'general'
  const requestTypeLabel =
    effectiveRequestType === 'service'
      ? stored.serviceName
        ? `Service Enquiry — ${stored.serviceName}`
        : 'Service Enquiry'
      : effectiveRequestType === 'bulk' || effectiveItemsCount >= 2
        ? 'Multi-Product Quotation'
        : effectiveRequestType === 'single' || effectiveItemsCount === 1
          ? 'Single-Product Quotation'
          : 'General Enquiry'

  const submittedDateTime = stored.submittedAt
    ? formatIndiaDateTime(stored.submittedAt)
    : null

  const emailStatus: 'sent' | 'failed' = stored.emailStatus === 'failed' ? 'failed' : 'sent'

  return (
    <QuoteConfirmationPage
      hasContext={true}
      quoteNumber={stored.quoteNumber}
      submittedDateTime={submittedDateTime}
      requestTypeLabel={requestTypeLabel}
      itemsCount={effectiveItemsCount}
      customerEmail={stored.customerEmail || null}
      emailStatus={emailStatus}
    />
  )
}

export default function QuoteSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAFAF9] pt-24 pb-16 px-4">
          <div className="max-w-3xl mx-auto h-64 rounded-2xl bg-white border border-gray-200 animate-pulse" />
        </div>
      }
    >
      <QuoteSuccessContent />
    </Suspense>
  )
}
