'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { format, formatDistanceToNow } from 'date-fns'
import {
  Search,
  RefreshCw,
  Users,
  AlertCircle,
  LoaderCircle,
  ArrowUpRight,
  X,
  Building2,
  Mail,
  Phone,
} from 'lucide-react'
import {
  getAdminCustomersDirectory,
  type CustomerDirectoryRow,
} from '@/lib/actions/admin-customers'
import { getStatusConfig } from '@/domains/admin/components'
import { formatINR } from '@/lib/utils/quote-pricing'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { UnifiedPagination } from '@/components/ui/pagination'

export default function AdminCustomersPage() {
  const router = useRouter()
  const [customers, setCustomers] = useState<CustomerDirectoryRow[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)

  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1)
      setDebouncedSearch(searchInput.trim())
    }, 280)
    return () => clearTimeout(timer)
  }, [searchInput])

  const loadCustomers = useCallback(async () => {
    setLoadError(null)
    try {
      const result = await getAdminCustomersDirectory({
        search: debouncedSearch,
        page,
        pageSize,
      })

      if (result.success) {
        setCustomers(result.customers || [])
        setTotal(result.total || 0)
      } else {
        setCustomers([])
        setTotal(0)
        setLoadError(result.error || 'Failed to load customers.')
      }
    } catch {
      setCustomers([])
      setTotal(0)
      setLoadError('Unable to reach server while fetching customers.')
    } finally {
      setIsLoading(false)
      setIsRefreshing(false)
    }
  }, [debouncedSearch, page, pageSize])

  useEffect(() => {
    loadCustomers()
  }, [loadCustomers])

  const handleRefresh = () => {
    setIsRefreshing(true)
    loadCustomers()
  }

  const clearSearch = () => {
    setSearchInput('')
    setDebouncedSearch('')
    setPage(1)
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  return (
    <div className="space-y-6" data-testid="admin-customers-page">
      {/* Page Header — matches Quotes page */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-gray-900">
            Customers
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Manage customers and view their quotation history.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="border-gray-300 text-gray-700 hover:bg-gray-50 self-start sm:self-auto"
        >
          <RefreshCw className={`mr-2 h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Filter & Utility Bar — matches Quotes page design system */}
      <Card className="border-gray-200 shadow-none py-0">
        <CardContent className="p-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              <input
                type="text"
                aria-label="Search customers"
                placeholder="Search customer, company, email, or phone..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="w-full h-9 pl-9 pr-8 bg-white border border-gray-300 rounded-lg text-sm text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={clearSearch}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {!isLoading && !loadError && (
              <div className="flex items-center gap-3 text-xs text-gray-500 shrink-0">
                <span className="tabular-nums">
                  {total} {total === 1 ? 'customer' : 'customers'}
                </span>
                {debouncedSearch && (
                  <button
                    type="button"
                    onClick={clearSearch}
                    className="text-orange-600 hover:underline font-medium"
                  >
                    Reset search
                  </button>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Main Content */}
      {isLoading ? (
        <div className="bg-white rounded-xl border border-gray-200 p-16 flex flex-col items-center justify-center gap-3 text-gray-500">
          <LoaderCircle className="w-7 h-7 animate-spin text-orange-600" />
          <span className="text-sm">Loading customers...</span>
        </div>
      ) : loadError ? (
        <Card className="border-red-200 shadow-none">
          <CardContent className="p-8 text-center space-y-3">
            <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
            <div>
              <p className="text-sm font-medium text-gray-900">Could not load customers</p>
              <p className="text-xs text-gray-600 mt-1">{loadError}</p>
            </div>
            <Button size="sm" variant="outline" onClick={handleRefresh}>
              Try Again
            </Button>
          </CardContent>
        </Card>
      ) : customers.length === 0 ? (
        /* Proper Empty State — matches Quotes page design system */
        <Card className="border-gray-200 shadow-none">
          <CardContent className="p-12 text-center space-y-3">
            <Users className="w-12 h-12 text-gray-300 mx-auto" />
            <h3 className="text-base font-semibold text-gray-900">
              {debouncedSearch ? 'No customers found' : 'No customers yet'}
            </h3>
            <p className="text-sm text-gray-500 max-w-md mx-auto">
              {debouncedSearch
                ? `No customer records match "${debouncedSearch}". Try searching by name, company, email, or phone number.`
                : 'Customers are created automatically when quotation requests are submitted. Once a quotation arrives, their profile and history will appear here.'}
            </p>
            <div className="pt-1 flex items-center justify-center gap-2">
              {debouncedSearch ? (
                <Button size="sm" variant="outline" onClick={clearSearch}>
                  Clear Search
                </Button>
              ) : (
                <Link
                  href="/admin/quotes"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-xs font-medium text-gray-800 transition-colors"
                >
                  <span>View Quotations</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-gray-500" />
                </Link>
              )}
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Desktop Table — matches Quotes page warm stone header & spacing */}
          <Card className="hidden lg:block border-gray-200 shadow-none py-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#ECE9E2] border-b border-[#DFDBD2] text-xs text-[#57534E] uppercase tracking-wider">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium">Customer</th>
                    <th className="text-left px-4 py-3 font-medium">Contact</th>
                    <th className="text-center px-3 py-3 font-medium">Quotations</th>
                    <th className="text-right px-4 py-3 font-medium">Quoted Value</th>
                    <th className="text-left px-4 py-3 font-medium">Last Activity</th>
                    <th className="text-left px-4 py-3 font-medium">Latest Status</th>
                    <th className="text-right px-4 py-3 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {customers.map((customer) => {
                    const statusConfig = customer.latestStatus
                      ? getStatusConfig(customer.latestStatus)
                      : null
                    const lastDate = new Date(customer.lastActivityAt)

                    return (
                      <tr
                        key={customer.id}
                        onClick={() => router.push(`/admin/customers/${customer.id}`)}
                        className="hover:bg-gray-50/70 transition-colors cursor-pointer"
                      >
                        <td className="px-4 py-3.5 max-w-[240px]">
                          <p className="font-medium text-gray-900 truncate">
                            {customer.name}
                          </p>
                          {customer.companyName && (
                            <p className="text-xs text-gray-500 truncate mt-0.5 flex items-center gap-1">
                              <Building2 className="w-3 h-3 shrink-0 text-gray-400" />
                              <span className="truncate">{customer.companyName}</span>
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-3.5 max-w-[230px]">
                          <p className="text-xs text-gray-800 truncate">{customer.email}</p>
                          {customer.phone && (
                            <p className="text-xs text-gray-500 mt-0.5 tabular-nums">
                              {customer.phone}
                            </p>
                          )}
                        </td>

                        <td className="px-3 py-3.5 text-center whitespace-nowrap">
                          <span className="text-gray-900 font-medium tabular-nums">
                            {customer.quotationsCount}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          {customer.quotedValue > 0 ? (
                            <span className="font-medium text-gray-900 tabular-nums">
                              {formatINR(customer.quotedValue)}
                            </span>
                          ) : (
                            <span className="text-gray-400">—</span>
                          )}
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <p className="text-xs font-medium text-gray-800">
                            {format(lastDate, 'dd MMM yyyy')}
                          </p>
                          <p className="text-[11px] text-gray-500 mt-0.5">
                            {formatDistanceToNow(lastDate, { addSuffix: true })}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          {statusConfig ? (
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs border ${statusConfig.color}`}
                            >
                              {statusConfig.label}
                            </span>
                          ) : (
                            <span className="text-xs text-gray-400">—</span>
                          )}
                        </td>

                        <td
                          className="px-4 py-3.5 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Link
                            href={`/admin/customers/${customer.id}`}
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

          {/* Tablet & Mobile Structured Cards */}
          <div className="lg:hidden space-y-3">
            {customers.map((customer) => {
              const statusConfig = customer.latestStatus
                ? getStatusConfig(customer.latestStatus)
                : null
              const lastDate = new Date(customer.lastActivityAt)

              return (
                <Card
                  key={customer.id}
                  onClick={() => router.push(`/admin/customers/${customer.id}`)}
                  className="border-gray-200 shadow-none hover:border-orange-200 transition-colors cursor-pointer"
                >
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-900 truncate">
                          {customer.name}
                        </p>
                        {customer.companyName && (
                          <p className="text-xs text-gray-500 truncate mt-0.5">
                            {customer.companyName}
                          </p>
                        )}
                      </div>
                      {statusConfig && (
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs border shrink-0 ${statusConfig.color}`}
                        >
                          {statusConfig.label}
                        </span>
                      )}
                    </div>

                    <div className="space-y-1 text-xs text-gray-600">
                      <p className="flex items-center gap-1.5 truncate">
                        <Mail className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                        <span className="truncate">{customer.email}</span>
                      </p>
                      {customer.phone && (
                        <p className="flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                          <span>{customer.phone}</span>
                        </p>
                      )}
                    </div>

                    <div className="pt-2.5 border-t border-gray-100 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-4">
                        <div>
                          <span className="text-gray-500">Quotes: </span>
                          <span className="font-medium text-gray-900 tabular-nums">
                            {customer.quotationsCount}
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-500">Quoted: </span>
                          <span className="font-medium text-gray-900 tabular-nums">
                            {customer.quotedValue > 0 ? formatINR(customer.quotedValue) : '—'}
                          </span>
                        </div>
                      </div>
                      <span className="text-[11px] text-gray-500">
                        {format(lastDate, 'dd MMM yyyy')}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>

          {/* Pagination */}
          {total > pageSize && (
            <UnifiedPagination
              currentPage={page}
              totalPages={totalPages}
              totalItems={total}
              itemsPerPage={pageSize}
              onPageChange={setPage}
              onItemsPerPageChange={(nextSize) => {
                setPageSize(nextSize)
                setPage(1)
              }}
            />
          )}
        </>
      )}
    </div>
  )
}
