'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { format, formatDistanceToNow } from 'date-fns'
import {
  ArrowLeft,
  ArrowUpRight,
  Mail,
  Phone,
  MessageCircle,
  MapPin,
  Building2,
  FileText,
  IndianRupee,
  CheckCircle2,
  Clock,
  Receipt,
  LoaderCircle,
  AlertCircle,
} from 'lucide-react'
import {
  getAdminCustomerDetail,
  type CustomerDetailData,
} from '@/lib/actions/admin-customers'
import { getStatusConfig } from '@/domains/admin/components'
import { formatINR } from '@/lib/utils/quote-pricing'
import { DashboardMetricCard } from '@/components/admin/dashboard/dashboard-metric-card'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

function formatWhatsAppUrl(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  const normalized = digits.length === 10 ? `91${digits}` : digits
  return `https://wa.me/${normalized}`
}

function getPaymentStatusBadge(status: string): { label: string; className: string } {
  switch (status) {
    case 'paid':
      return {
        label: 'Paid',
        className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      }
    case 'partially_paid':
      return {
        label: 'Partially Paid',
        className: 'bg-amber-50 text-amber-800 border-amber-200',
      }
    case 'overpaid':
      return {
        label: 'Overpaid',
        className: 'bg-blue-50 text-blue-800 border-blue-200',
      }
    default:
      return {
        label: 'Unpaid',
        className: 'bg-gray-100 text-gray-700 border-gray-200',
      }
  }
}

export default function AdminCustomerDetailPage() {
  const params = useParams()
  const router = useRouter()
  const customerId = String(params.id || '')

  const [detail, setDetail] = useState<CustomerDetailData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadDetail = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const result = await getAdminCustomerDetail(customerId)
      if (result.success && result.data) {
        setDetail(result.data)
      } else {
        setDetail(null)
        setError(result.error || 'Customer not found.')
      }
    } catch {
      setDetail(null)
      setError('Unable to load customer details right now.')
    } finally {
      setIsLoading(false)
    }
  }, [customerId])

  useEffect(() => {
    if (customerId) {
      loadDetail()
    }
  }, [customerId, loadDetail])

  if (isLoading) {
    return (
      <div className="space-y-6" data-testid="customer-detail-loading">
        <Link
          href="/admin/customers"
          className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Customers</span>
        </Link>
        <Card className="border-gray-200 shadow-none">
          <CardContent className="py-20 flex flex-col items-center justify-center text-gray-500 gap-3">
            <LoaderCircle className="w-7 h-7 animate-spin text-orange-600" />
            <p className="text-sm">Loading customer details...</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (error || !detail) {
    return (
      <div className="space-y-6" data-testid="customer-detail-error">
        <Link
          href="/admin/customers"
          className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Customers</span>
        </Link>
        <Card className="border-red-200 bg-red-50/40 shadow-none">
          <CardContent className="py-14 flex flex-col items-center justify-center text-center gap-3">
            <AlertCircle className="w-7 h-7 text-red-600" />
            <p className="text-sm font-medium text-red-900">
              {error || 'Customer not found'}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => router.push('/admin/customers')}
              className="mt-1 bg-white"
            >
              Return to Customers
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const { customer, metrics, quotations, invoices } = detail
  const lastActivityDate = new Date(metrics.lastActivityAt)
  const firstEnquiryDate = new Date(customer.firstEnquiryAt)
  const cleanPhone = customer.phone?.replace(/\s+/g, '') || null

  return (
    <div className="space-y-6 pb-8" data-testid="admin-customer-detail-page">
      {/* Back Navigation */}
      <div>
        <Link
          href="/admin/customers"
          className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Customers</span>
        </Link>
      </div>

      {/* A. Customer Header */}
      <Card className="border-gray-200 shadow-none">
        <CardContent className="p-5 sm:p-6">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
            <div className="space-y-2.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-semibold tracking-tight text-gray-900">
                  {customer.name}
                </h1>
                {customer.customerReference && (
                  <Badge
                    variant="secondary"
                    className="font-mono text-xs bg-gray-100 text-gray-700 border border-gray-200"
                  >
                    {customer.customerReference}
                  </Badge>
                )}
              </div>

              {customer.companyName && (
                <p className="text-sm font-medium text-gray-700 flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-gray-400 shrink-0" />
                  <span>{customer.companyName}</span>
                </p>
              )}

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-sm text-gray-600">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="w-4 h-4 text-gray-400 shrink-0" />
                  <span>{customer.email}</span>
                </span>

                {customer.phone && (
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Phone className="w-4 h-4 text-gray-400 shrink-0" />
                    <span>{customer.phone}</span>
                  </span>
                )}

                {customer.location && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-gray-400 shrink-0" />
                    <span>{customer.location}</span>
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 pt-1 text-xs text-gray-500">
                <span>First enquiry: {format(firstEnquiryDate, 'dd MMM yyyy')}</span>
                {customer.gstNumber && (
                  <span className="font-mono">GSTIN: {customer.gstNumber}</span>
                )}
              </div>
            </div>

            {/* Simple Contact Actions */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {customer.email && (
                <a
                  href={`mailto:${customer.email}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-xs font-medium text-gray-800 transition-colors"
                >
                  <Mail className="w-3.5 h-3.5 text-gray-500" />
                  <span>Email</span>
                </a>
              )}

              {cleanPhone && (
                <a
                  href={`tel:${cleanPhone}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-xs font-medium text-gray-800 transition-colors"
                >
                  <Phone className="w-3.5 h-3.5 text-gray-500" />
                  <span>Call</span>
                </a>
              )}

              {customer.phone && (
                <a
                  href={formatWhatsAppUrl(customer.phone)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/70 text-xs font-medium text-emerald-800 transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                  <span>WhatsApp</span>
                </a>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* B. Customer Metrics (4 Meaningful Metrics using DashboardMetricCard) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <DashboardMetricCard
          label="Total Quotations"
          value={metrics.totalQuotations.toLocaleString('en-IN')}
          icon={FileText}
          accent
          subtitle="Submitted enquiries & quotes"
        />
        <DashboardMetricCard
          label="Total Quoted Value"
          value={metrics.totalQuotedValue > 0 ? formatINR(metrics.totalQuotedValue) : '—'}
          icon={IndianRupee}
          sentiment="neutral"
          subtitle="Issued quotations only"
        />
        <DashboardMetricCard
          label="Completed Deals"
          value={metrics.completedDeals.toLocaleString('en-IN')}
          icon={CheckCircle2}
          sentiment={metrics.completedDeals > 0 ? 'positive' : 'neutral'}
          subtitle="Fulfilled & completed"
        />
        <DashboardMetricCard
          label="Last Activity"
          value={format(lastActivityDate, 'dd MMM yyyy')}
          icon={Clock}
          sentiment="neutral"
          subtitle={formatDistanceToNow(lastActivityDate, { addSuffix: true })}
        />
      </div>

      {/* C. Quotation History (Primary Section, Newest First) */}
      <Card className="border-gray-200 shadow-none py-0 overflow-hidden">
        <CardHeader className="px-5 py-4 border-b border-gray-100 bg-white">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold text-gray-900">
              Quotation History
            </CardTitle>
            <span className="text-xs text-gray-500 tabular-nums">
              {quotations.length} {quotations.length === 1 ? 'record' : 'records'}
            </span>
          </div>
        </CardHeader>

        {quotations.length === 0 ? (
          <CardContent className="p-12 text-center space-y-2">
            <FileText className="w-10 h-10 text-gray-300 mx-auto" />
            <p className="text-sm font-medium text-gray-900">No quotations yet</p>
            <p className="text-xs text-gray-500">
              Quotations submitted by this customer will appear here.
            </p>
          </CardContent>
        ) : (
          <>
            {/* Desktop Table — matches Quotes page warm stone header */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#ECE9E2] border-b border-[#DFDBD2] text-xs text-[#57534E] uppercase tracking-wider">
                  <tr>
                    <th className="text-left px-5 py-3 font-medium">Quote Reference</th>
                    <th className="text-left px-4 py-3 font-medium">Date</th>
                    <th className="text-center px-4 py-3 font-medium">Items</th>
                    <th className="text-left px-4 py-3 font-medium">Status</th>
                    <th className="text-right px-4 py-3 font-medium">Amount</th>
                    <th className="text-right px-5 py-3 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {quotations.map((q) => {
                    const statusConfig = getStatusConfig(q.status)
                    const submittedAt = new Date(q.createdAt)

                    return (
                      <tr
                        key={q.id}
                        onClick={() => router.push(`/admin/quotes/${q.id}`)}
                        className="hover:bg-gray-50/70 transition-colors cursor-pointer"
                      >
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <span className="font-mono text-sm font-medium text-gray-900">
                            {q.reference}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap text-xs text-gray-700">
                          {format(submittedAt, 'dd MMM yyyy')}
                        </td>
                        <td className="px-4 py-3.5 text-center whitespace-nowrap text-xs text-gray-800 tabular-nums">
                          {q.itemsCount === 0 ? 'General' : q.itemsCount}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs border ${statusConfig.color}`}
                          >
                            {statusConfig.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap tabular-nums">
                          {q.issuedAmount !== null ? (
                            <span className="font-medium text-gray-900">
                              {formatINR(q.issuedAmount)}
                            </span>
                          ) : (
                            <span className="text-gray-400">—</span>
                          )}
                        </td>
                        <td
                          className="px-5 py-3.5 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Link
                            href={`/admin/quotes/${q.id}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-xs font-medium text-gray-800 transition-colors"
                          >
                            <span>View</span>
                            <ArrowUpRight className="w-3.5 h-3.5 text-gray-500" />
                          </Link>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile List */}
            <div className="md:hidden divide-y divide-gray-100">
              {quotations.map((q) => {
                const statusConfig = getStatusConfig(q.status)
                const submittedAt = new Date(q.createdAt)
                return (
                  <Link
                    key={q.id}
                    href={`/admin/quotes/${q.id}`}
                    className="block p-4 hover:bg-orange-50/30 transition-colors space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-medium text-gray-900">
                        {q.reference}
                      </span>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs border ${statusConfig.color}`}
                      >
                        {statusConfig.label}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-gray-600">
                      <span>
                        {format(submittedAt, 'dd MMM yyyy')} ·{' '}
                        {q.itemsCount === 0
                          ? 'General Enquiry'
                          : `${q.itemsCount} ${q.itemsCount === 1 ? 'item' : 'items'}`}
                      </span>
                      <span className="font-medium text-gray-900 tabular-nums">
                        {q.issuedAmount !== null ? formatINR(q.issuedAmount) : '—'}
                      </span>
                    </div>
                  </Link>
                )
              })}
            </div>
          </>
        )}
      </Card>

      {/* D. Invoice and Payment Information (Only rendered when linked invoices exist) */}
      {invoices.length > 0 && (
        <Card className="border-gray-200 shadow-none py-0 overflow-hidden">
          <CardHeader className="px-5 py-4 border-b border-gray-100 bg-white">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold text-gray-900 flex items-center gap-2">
                <Receipt className="w-4 h-4 text-orange-600" />
                <span>Invoices &amp; Payments</span>
              </CardTitle>
              <span className="text-xs text-gray-500 tabular-nums">
                {invoices.length} {invoices.length === 1 ? 'invoice' : 'invoices'}
              </span>
            </div>
          </CardHeader>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#ECE9E2] border-b border-[#DFDBD2] text-xs text-[#57534E] uppercase tracking-wider">
                <tr>
                  <th className="text-left px-5 py-3 font-medium">Invoice</th>
                  <th className="text-left px-4 py-3 font-medium">Quotation</th>
                  <th className="text-left px-4 py-3 font-medium">Date</th>
                  <th className="text-right px-4 py-3 font-medium">Total</th>
                  <th className="text-right px-4 py-3 font-medium">Paid</th>
                  <th className="text-left px-4 py-3 font-medium">Payment Status</th>
                  <th className="text-right px-5 py-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {invoices.map((inv) => {
                  const payBadge = getPaymentStatusBadge(inv.paymentStatus)
                  return (
                    <tr
                      key={inv.id}
                      onClick={() => router.push(`/admin/quotes/${inv.quoteId}`)}
                      className="hover:bg-gray-50/70 transition-colors cursor-pointer"
                    >
                      <td className="px-5 py-3.5 whitespace-nowrap font-mono text-xs font-medium text-gray-900">
                        {inv.invoiceNumber}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap font-mono text-xs text-gray-600">
                        {inv.quoteReference}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-xs text-gray-700">
                        {format(new Date(inv.invoiceDate), 'dd MMM yyyy')}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap font-medium text-gray-900 tabular-nums">
                        {formatINR(inv.grandTotal)}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap text-xs text-gray-700 tabular-nums">
                        {formatINR(inv.amountPaid)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs border ${payBadge.className}`}
                        >
                          {payBadge.label}
                        </span>
                      </td>
                      <td
                        className="px-5 py-3.5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Link
                          href={`/admin/quotes/${inv.quoteId}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-xs font-medium text-gray-800 transition-colors"
                        >
                          <span>View Quote</span>
                          <ArrowUpRight className="w-3.5 h-3.5 text-gray-500" />
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  )
}
