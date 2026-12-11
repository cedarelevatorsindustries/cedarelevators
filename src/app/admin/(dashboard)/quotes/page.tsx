'use client'

import { useState, useEffect, useCallback } from 'react'
import { Quote, QuoteStatus } from '@/types/b2b/quote'
import { getAdminQuotes, type QuoteListMetrics } from '@/lib/actions/admin-quotes'
import {
  FileText,
  Search,
  LoaderCircle,
  RefreshCw,
  Copy,
  Check,
  AlertCircle,
  X,
  ArrowUpRight,
  ArrowUpFromLine,
} from 'lucide-react'
import { ExportWorkbookDialog } from '@/components/admin/export/export-workbook-dialog'
import Link from 'next/link'
import { format, formatDistanceToNow } from 'date-fns'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { UnifiedPagination } from '@/components/ui/pagination'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { getStatusConfig, getRequestTypeBadge } from '@/domains/admin/components'
import { formatINR } from '@/lib/utils/quote-pricing'

const EMPTY_METRICS: QuoteListMetrics = {
  total: 0,
  submitted: 0,
  reviewing: 0,
  quoted: 0,
  rejectedOrExpired: 0,
}

export default function AdminQuotesPage() {
  const [quotes, setQuotes] = useState<Quote[]>([])
  const [total, setTotal] = useState(0)
  const [metrics, setMetrics] = useState<QuoteListMetrics>(EMPTY_METRICS)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)

  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [exportOpen, setExportOpen] = useState(false)

  // Tab & Filters
  const [activeTab, setActiveTab] = useState<'product' | 'service'>('product')
  const [statusFilter, setStatusFilter] = useState<QuoteStatus | 'all'>('all')
  const [requestTypeFilter, setRequestTypeFilter] = useState<'all' | 'general' | 'single' | 'bulk'>('all')
  const [dateRange, setDateRange] = useState<'all' | 'today' | 'last_7_days' | 'last_30_days' | 'last_90_days'>('all')
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'highest_total'>('newest')
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')

  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1)
      setDebouncedSearch(searchInput.trim())
    }, 280)
    return () => clearTimeout(t)
  }, [searchInput])

  const loadQuotes = useCallback(async () => {
    setLoadError(null)
    try {
      const result = await getAdminQuotes({
        enquiry_type: activeTab,
        status: statusFilter,
        request_type: activeTab === 'product' ? requestTypeFilter : 'all',
        date_range: dateRange,
        search: debouncedSearch,
        sort: activeTab === 'product' ? sortBy : sortBy === 'highest_total' ? 'newest' : sortBy,
        page,
        pageSize,
      })

      if (result.success) {
        setQuotes(result.quotes || [])
        setTotal(result.total || 0)
        setMetrics(result.metrics || EMPTY_METRICS)
      } else {
        setQuotes([])
        setLoadError(result.error || 'Failed to load quotation requests')
      }
    } catch {
      setQuotes([])
      setLoadError('Unable to reach server while fetching quotation requests.')
    } finally {
      setIsLoading(false)
      setIsRefreshing(false)
    }
  }, [activeTab, statusFilter, requestTypeFilter, dateRange, debouncedSearch, sortBy, page])

  useEffect(() => {
    loadQuotes()
  }, [loadQuotes])

  const handleRefresh = () => {
    setIsRefreshing(true)
    loadQuotes()
  }

  const handleCopyQuoteNumber = (quoteId: string, quoteNumber: string) => {
    navigator.clipboard?.writeText(quoteNumber)
    setCopiedId(quoteId)
    toast.success(`Copied ${quoteNumber}`)
    setTimeout(() => setCopiedId((prev) => (prev === quoteId ? null : prev)), 1800)
  }

  const clearAllFilters = () => {
    setStatusFilter('all')
    setRequestTypeFilter('all')
    setDateRange('all')
    setSortBy('newest')
    setSearchInput('')
    setDebouncedSearch('')
    setPage(1)
  }

  const hasActiveFilters =
    statusFilter !== 'all' ||
    requestTypeFilter !== 'all' ||
    dateRange !== 'all' ||
    debouncedSearch.length > 0

  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  return (
    <div className="space-y-6" data-testid="admin-quotes-page">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-gray-900">
            Quotation Requests
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Review, prepare and manage customer quotation requests.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setExportOpen(true)}
            className="border-gray-300 text-gray-700 hover:bg-gray-50"
          >
            <ArrowUpFromLine className="mr-2 h-4 w-4 text-[#E85A24]" />
            Export
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="border-gray-300 text-gray-700 hover:bg-gray-50"
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Product Quotes | Service Quotes Tab Switcher */}
      <div className="flex items-center justify-between border-b border-gray-200 pb-3">
        <div
          role="tablist"
          aria-label="Quote enquiry categories"
          className="inline-flex rounded-lg border border-gray-200 bg-[#F4F2ED] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'product'}
            onClick={() => {
              if (activeTab === 'product') return
              setActiveTab('product')
              setPage(1)
              setStatusFilter('all')
              setRequestTypeFilter('all')
              setSortBy('newest')
              setSearchInput('')
              setDebouncedSearch('')
            }}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
              activeTab === 'product'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Product Quotes
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'service'}
            onClick={() => {
              if (activeTab === 'service') return
              setActiveTab('service')
              setPage(1)
              setStatusFilter('all')
              setRequestTypeFilter('all')
              setSortBy('newest')
              setSearchInput('')
              setDebouncedSearch('')
            }}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
              activeTab === 'service'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Service Quotes
          </button>
        </div>
      </div>

      {/* Search & Filter Controls */}
      <Card className="border-gray-200 shadow-none py-0">
        <CardContent className="p-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className={`${activeTab === 'service' ? 'md:col-span-6' : 'md:col-span-4'} relative`}>
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                aria-label="Search quotation requests"
                placeholder={
                  activeTab === 'service'
                    ? 'Search reference, service, location, customer, email...'
                    : 'Search quote #, customer, company, email, phone...'
                }
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="w-full h-9 pl-9 pr-8 bg-white border border-gray-300 rounded-lg text-sm text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="md:col-span-2">
              <Select
                value={statusFilter}
                onValueChange={(value) => {
                  setPage(1)
                  setStatusFilter(value as QuoteStatus | 'all')
                }}
              >
                <SelectTrigger aria-label="Filter by status">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="submitted">Submitted</SelectItem>
                  <SelectItem value="reviewing">Under Review</SelectItem>
                  <SelectItem value="quoted">Quoted</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                  <SelectItem value="expired">Expired</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {activeTab === 'product' && (
              <div className="md:col-span-2">
                <Select
                  value={requestTypeFilter}
                  onValueChange={(value) => {
                    setPage(1)
                    setRequestTypeFilter(value as typeof requestTypeFilter)
                  }}
                >
                  <SelectTrigger aria-label="Filter by request type">
                    <SelectValue placeholder="All Request Types" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Request Types</SelectItem>
                    <SelectItem value="general">General Enquiry</SelectItem>
                    <SelectItem value="single">Single Product</SelectItem>
                    <SelectItem value="bulk">Multiple Products</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="md:col-span-2">
              <Select
                value={dateRange}
                onValueChange={(value) => {
                  setPage(1)
                  setDateRange(value as typeof dateRange)
                }}
              >
                <SelectTrigger aria-label="Filter by submission date">
                  <SelectValue placeholder="All Dates" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Dates</SelectItem>
                  <SelectItem value="today">Today</SelectItem>
                  <SelectItem value="last_7_days">Last 7 Days</SelectItem>
                  <SelectItem value="last_30_days">Last 30 Days</SelectItem>
                  <SelectItem value="last_90_days">Last 90 Days</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="md:col-span-2">
              <Select
                value={sortBy}
                onValueChange={(value) => {
                  setPage(1)
                  setSortBy(value as typeof sortBy)
                }}
              >
                <SelectTrigger aria-label="Sort quotations">
                  <SelectValue placeholder="Newest First" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">Newest First</SelectItem>
                  <SelectItem value="oldest">Oldest First</SelectItem>
                  {activeTab === 'product' && (
                    <SelectItem value="highest_total">Highest Total</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>

          {hasActiveFilters && (
            <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
              <span>
                Showing {total} {total === 1 ? 'matching quotation' : 'matching quotations'}
              </span>
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-orange-600 hover:underline font-medium"
              >
                Reset filters
              </button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Main Content */}
      {isLoading ? (
        <div className="bg-white rounded-xl border border-gray-200 p-16 flex flex-col items-center justify-center gap-3 text-gray-500">
          <LoaderCircle className="w-7 h-7 animate-spin text-orange-600" />
          <span className="text-sm">Loading quotation requests...</span>
        </div>
      ) : loadError ? (
        <Card className="border-red-200 shadow-none">
          <CardContent className="p-8 text-center space-y-3">
            <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
            <div>
              <p className="text-sm font-medium text-gray-900">Could not load quotations</p>
              <p className="text-xs text-gray-600 mt-1">{loadError}</p>
            </div>
            <Button size="sm" variant="outline" onClick={loadQuotes}>
              Try Again
            </Button>
          </CardContent>
        </Card>
      ) : quotes.length === 0 ? (
        <Card className="border-gray-200 shadow-none">
          <CardContent className="p-12 text-center space-y-3">
            <FileText className="w-12 h-12 text-gray-300 mx-auto" />
            <h3 className="text-base font-semibold text-gray-900">No quotations found</h3>
            <p className="text-sm text-gray-500 max-w-md mx-auto">
              {hasActiveFilters
                ? 'No quotation requests match your current search or filter criteria.'
                : 'Customer quotation requests will appear here as they are submitted.'}
            </p>
            {hasActiveFilters && (
              <Button size="sm" variant="outline" onClick={clearAllFilters}>
                Clear Filters
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Desktop Table */}
          {activeTab === 'service' ? (
            <Card className="hidden lg:block border-gray-200 shadow-none py-0 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#ECE9E2] border-b border-[#DFDBD2] text-xs text-[#57534E] uppercase tracking-wider">
                    <tr>
                      <th className="text-left px-4 py-3 font-medium">Enquiry Reference</th>
                      <th className="text-left px-4 py-3 font-medium">Customer</th>
                      <th className="text-left px-4 py-3 font-medium">Service Name</th>
                      <th className="text-left px-4 py-3 font-medium">Project Location</th>
                      <th className="text-left px-4 py-3 font-medium">Submission Date</th>
                      <th className="text-left px-4 py-3 font-medium">Status</th>
                      <th className="text-right px-4 py-3 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {quotes.map((quote) => {
                      const statusConfig = getStatusConfig(quote.status)
                      const customerName =
                        quote.requester_name ||
                        quote.guest_name ||
                        quote.company_details?.contact_name ||
                        'Customer'
                      const customerEmail = quote.requester_email || quote.guest_email || '-'
                      const customerPhone =
                        quote.requester_phone ||
                        quote.guest_phone ||
                        quote.company_details?.contact_phone ||
                        null
                      const submittedDate = new Date(quote.created_at)
                      const displayRef = quote.enquiry_reference || quote.quote_number || '—'

                      return (
                        <tr key={quote.id} className="hover:bg-gray-50/70 transition-colors">
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <Link
                                href={`/admin/quotes/${quote.id}`}
                                title={displayRef}
                                className="font-mono font-medium text-gray-900 hover:text-orange-600 transition-colors"
                              >
                                {displayRef}
                              </Link>
                              {displayRef !== '—' && (
                                <button
                                  type="button"
                                  onClick={() => handleCopyQuoteNumber(quote.id, displayRef)}
                                  title="Copy reference"
                                  aria-label={`Copy ${displayRef}`}
                                  className="p-1 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                                >
                                  {copiedId === quote.id ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              )}
                            </div>
                          </td>

                          <td className="px-4 py-3.5">
                            <p className="font-medium text-gray-900">{customerName}</p>
                            <p className="text-xs text-gray-600 truncate max-w-[200px]" title={customerEmail}>
                              {customerEmail}
                            </p>
                            {customerPhone && (
                              <p className="text-xs text-gray-500 mt-0.5 tabular-nums">{customerPhone}</p>
                            )}
                          </td>

                          <td className="px-4 py-3.5">
                            <p className="font-medium text-gray-900">
                              {quote.service_name || 'Infrastructure Service'}
                            </p>
                          </td>

                          <td className="px-4 py-3.5">
                            <p className="text-gray-800">{quote.project_location || '—'}</p>
                          </td>

                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <p className="text-xs font-medium text-gray-800">
                              {format(submittedDate, 'dd MMM yyyy')}
                            </p>
                            <p className="text-[11px] text-gray-500 mt-0.5">
                              {formatDistanceToNow(submittedDate, { addSuffix: true })}
                            </p>
                          </td>

                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs border ${statusConfig.color}`}
                            >
                              {statusConfig.label}
                            </span>
                          </td>

                          <td className="px-4 py-3.5 text-right whitespace-nowrap">
                            <Link
                              href={`/admin/quotes/${quote.id}`}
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
            </Card>
          ) : (
          <Card className="hidden lg:block border-gray-200 shadow-none py-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#ECE9E2] border-b border-[#DFDBD2] text-xs text-[#57534E] uppercase tracking-wider">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium">Quote Number</th>
                    <th className="text-left px-4 py-3 font-medium">Customer</th>
                    <th className="text-left px-4 py-3 font-medium">Contact</th>
                    <th className="text-left px-4 py-3 font-medium">Request</th>
                    <th className="text-center px-3 py-3 font-medium">Items</th>
                    <th className="text-left px-4 py-3 font-medium">Status</th>
                    <th className="text-left px-4 py-3 font-medium">Submitted</th>
                    <th className="text-right px-4 py-3 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {quotes.map((quote) => {
                    const statusConfig = getStatusConfig(quote.status)
                    const itemCount = quote.items?.length || 0
                    const reqBadge = getRequestTypeBadge(quote.request_type, itemCount)
                    const ReqIcon = reqBadge.icon
                    const customerName =
                      quote.requester_name ||
                      quote.guest_name ||
                      quote.company_details?.contact_name ||
                      'Customer'
                    const customerEmail = quote.requester_email || quote.guest_email || '-'
                    const customerPhone =
                      quote.requester_phone ||
                      quote.guest_phone ||
                      quote.company_details?.contact_phone ||
                      null
                    const companyName = quote.company_name || quote.company_details?.company_name || null
                    const submittedDate = new Date(quote.created_at)
                    const displayRef = quote.quote_number || quote.enquiry_reference || '—'

                    return (
                      <tr key={quote.id} className="hover:bg-gray-50/70 transition-colors">
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <Link
                              href={`/admin/quotes/${quote.id}`}
                              title={displayRef}
                              className="font-mono font-medium text-gray-900 hover:text-orange-600 transition-colors"
                            >
                              {displayRef}
                            </Link>
                            {displayRef !== '—' && (
                              <button
                                type="button"
                                onClick={() => handleCopyQuoteNumber(quote.id, displayRef)}
                                title="Copy reference"
                                aria-label={`Copy ${displayRef}`}
                                className="p-1 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                              >
                                {copiedId === quote.id ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                          {quote.quote_number && quote.enquiry_reference && (
                            <p className="text-[11px] font-mono text-gray-500 mt-0.5">
                              Enq: {quote.enquiry_reference}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-3.5">
                          <p className="font-medium text-gray-900">{customerName}</p>
                          {companyName && (
                            <p className="text-xs text-gray-600 mt-0.5">{companyName}</p>
                          )}
                          {quote.customer_reference && (
                            <p className="text-[11px] font-mono text-gray-500 mt-0.5">
                              {quote.customer_reference}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-3.5">
                          <p className="text-gray-800 truncate max-w-[200px]" title={customerEmail}>
                            {customerEmail}
                          </p>
                          {customerPhone && (
                            <p className="text-xs text-gray-500 mt-0.5 tabular-nums">{customerPhone}</p>
                          )}
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs border ${reqBadge.color}`}
                          >
                            <ReqIcon className="w-3 h-3 shrink-0" />
                            <span>{reqBadge.label}</span>
                          </span>
                        </td>

                        <td className="px-3 py-3.5 text-center whitespace-nowrap">
                          <span className="text-gray-900 tabular-nums">{itemCount}</span>
                          {quote.estimated_total && Number(quote.estimated_total) > 0 && (
                            <p className="text-xs text-gray-500 tabular-nums mt-0.5">
                              {formatINR(quote.estimated_total)}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs border ${statusConfig.color}`}
                          >
                            {statusConfig.label}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <p className="text-xs font-medium text-gray-800">
                            {format(submittedDate, 'dd MMM yyyy')}
                          </p>
                          <p className="text-[11px] text-gray-500 mt-0.5">
                            {formatDistanceToNow(submittedDate, { addSuffix: true })}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <Link
                            href={`/admin/quotes/${quote.id}`}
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
          </Card>
          )}

          {/* Tablet & Mobile Structured Cards */}
          <div className="lg:hidden space-y-3">
            {quotes.map((quote) => {
              const statusConfig = getStatusConfig(quote.status)
              const itemCount = quote.items?.length || 0
              const reqBadge = getRequestTypeBadge(quote.request_type, itemCount)
              const ReqIcon = reqBadge.icon
              const customerName =
                quote.requester_name ||
                quote.guest_name ||
                quote.company_details?.contact_name ||
                'Customer'
              const customerEmail = quote.requester_email || quote.guest_email || '-'
              const customerPhone =
                quote.requester_phone ||
                quote.guest_phone ||
                quote.company_details?.contact_phone ||
                null
              const companyName = quote.company_name || quote.company_details?.company_name || null
              const submittedDate = new Date(quote.created_at)
              const displayRef =
                activeTab === 'service'
                  ? quote.enquiry_reference || quote.quote_number || '—'
                  : quote.quote_number || quote.enquiry_reference || '—'

              return (
                <Card key={quote.id} className="border-gray-200 shadow-none">
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Link
                          href={`/admin/quotes/${quote.id}`}
                          className="font-mono text-sm font-medium text-gray-900 hover:text-orange-600 truncate"
                        >
                          {displayRef}
                        </Link>
                        {displayRef !== '—' && (
                          <button
                            type="button"
                            onClick={() => handleCopyQuoteNumber(quote.id, displayRef)}
                            aria-label={`Copy ${displayRef}`}
                            className="p-1 text-gray-400 hover:text-gray-700"
                          >
                            {copiedId === quote.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs border shrink-0 ${statusConfig.color}`}
                      >
                        {statusConfig.label}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                      <div>
                        <p className="font-medium text-gray-900">{customerName}</p>
                        {companyName && <p className="text-xs text-gray-600">{companyName}</p>}
                      </div>
                      <div className="text-xs text-gray-600 sm:text-right">
                        <p className="truncate">{customerEmail}</p>
                        {customerPhone && <p className="tabular-nums mt-0.5">{customerPhone}</p>}
                      </div>
                    </div>

                    {activeTab === 'service' ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100 text-xs text-gray-600">
                        <div className="space-y-0.5">
                          <p className="font-medium text-gray-900">
                            {quote.service_name || 'Infrastructure Service'}
                          </p>
                          <p className="text-gray-600">{quote.project_location || '—'}</p>
                        </div>
                        <span>{format(submittedDate, 'dd MMM yyyy')}</span>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100 text-xs text-gray-600">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border ${reqBadge.color}`}
                          >
                            <ReqIcon className="w-3 h-3" />
                            <span>{reqBadge.label}</span>
                          </span>
                          <span>
                            {itemCount} {itemCount === 1 ? 'item' : 'items'}
                          </span>
                          {quote.estimated_total && Number(quote.estimated_total) > 0 && (
                            <span className="font-medium text-gray-900 tabular-nums">
                              · {formatINR(quote.estimated_total)}
                            </span>
                          )}
                        </div>
                        <span>{format(submittedDate, 'dd MMM yyyy')}</span>
                      </div>
                    )}

                    <Link
                      href={`/admin/quotes/${quote.id}`}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-xs font-medium text-gray-800 transition-colors"
                    >
                      <span>{activeTab === 'service' ? 'View Enquiry' : 'View Quotation'}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </CardContent>
                </Card>
              )
            })}
          </div>

          {/* Pagination */}
          <UnifiedPagination
            variant="admin"
            currentPage={page}
            totalPages={totalPages}
            totalItems={total}
            itemsPerPage={pageSize}
            itemLabel="quotations"
            onPageChange={setPage}
            onItemsPerPageChange={(nextSize) => {
              setPageSize(nextSize)
              setPage(1)
            }}
            className="rounded-xl border border-gray-200"
          />
        </>
      )}

      <ExportWorkbookDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        module="quotes"
        hasActivePageFilters={hasActiveFilters}
        quotesFilters={{
          enquiry_type: activeTab,
          status: statusFilter,
          request_type: activeTab === 'product' ? requestTypeFilter : 'all',
          date_range: dateRange,
          search: debouncedSearch,
        }}
      />
    </div>
  )
}
