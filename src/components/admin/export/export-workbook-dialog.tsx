'use client'

import { useEffect, useState } from 'react'
import { AlertCircle, ArrowUpFromLine, Download, LoaderCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'

export type ExportModuleType = 'quotes' | 'products' | 'catalog'

export interface ExportOptionItem {
  id: string
  label: string
}

export interface QuotesInitialFilters {
  enquiry_type?: 'all' | 'product' | 'service'
  status?: string
  request_type?: 'all' | 'general' | 'single' | 'bulk'
  date_range?: 'all' | 'today' | 'last_7_days' | 'last_30_days' | 'last_90_days' | 'custom'
  search?: string
}

export interface ProductsInitialFilters {
  status?: string
  category_id?: string
  application_id?: string
  is_featured?: 'all' | 'featured' | 'non_featured'
  search?: string
}

export interface CatalogInitialFilters {
  category_id?: string
  status_mode?: 'all' | 'active_only' | 'include_inactive'
  search?: string
}

interface ExportWorkbookDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  module: ExportModuleType
  hasActivePageFilters?: boolean
  quotesFilters?: QuotesInitialFilters
  productsFilters?: ProductsInitialFilters
  catalogFilters?: CatalogInitialFilters
  categoryOptions?: ExportOptionItem[]
  applicationOptions?: ExportOptionItem[]
}

const MODULE_META: Record<
  ExportModuleType,
  {
    title: string
    description: string
    endpoint: string
    sheetsLabel: string
    fallbackPrefix: string
  }
> = {
  quotes: {
    title: 'Export Quotations (.xlsx)',
    description: 'Download a formatted Excel workbook with quotation summaries and linked line items.',
    endpoint: '/api/admin/export/quotes',
    sheetsLabel: '2 sheets: Quotes Summary, Quote Line Items',
    fallbackPrefix: 'Cedar_Quotes',
  },
  products: {
    title: 'Export Products (.xlsx)',
    description: 'Download a formatted Excel workbook of parent products and their variants.',
    endpoint: '/api/admin/export/products',
    sheetsLabel: '2 sheets: Products, Product Variants',
    fallbackPrefix: 'Cedar_Products',
  },
  catalog: {
    title: 'Export Complete Catalog (.xlsx)',
    description: 'Download the full category-to-product-to-variant catalogue workbook.',
    endpoint: '/api/admin/export/catalog',
    sheetsLabel: '4 sheets: Categories, Products, Product Variants, Catalog Summary',
    fallbackPrefix: 'Cedar_Full_Catalog',
  },
}

function parseFilenameFromHeader(header: string | null, fallbackPrefix: string): string {
  if (header) {
    const match = header.match(/filename\*?=(?:UTF-8''|")?([^";\n]+)"?/i)
    if (match?.[1]) {
      return decodeURIComponent(match[1].trim())
    }
  }
  const datePart = new Date().toISOString().split('T')[0]
  return `${fallbackPrefix}_${datePart}.xlsx`
}

export function ExportWorkbookDialog({
  open,
  onOpenChange,
  module,
  hasActivePageFilters = false,
  quotesFilters,
  productsFilters,
  catalogFilters,
  categoryOptions = [],
  applicationOptions = [],
}: ExportWorkbookDialogProps) {
  const meta = MODULE_META[module]

  const [scope, setScope] = useState<'all' | 'filtered'>(hasActivePageFilters ? 'filtered' : 'all')
  const [isExporting, setIsExporting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  // Quotes state
  const [qEnquiryType, setQEnquiryType] = useState<'all' | 'product' | 'service'>('all')
  const [qStatus, setQStatus] = useState<string>('all')
  const [qDateRange, setQDateRange] = useState<string>('all')
  const [qDateFrom, setQDateFrom] = useState<string>('')
  const [qDateTo, setQDateTo] = useState<string>('')
  const [qSearch, setQSearch] = useState<string>('')

  // Products state
  const [pStatus, setPStatus] = useState<string>('all')
  const [pCategoryId, setPCategoryId] = useState<string>('all')
  const [pApplicationId, setPApplicationId] = useState<string>('all')
  const [pFeatured, setPFeatured] = useState<'all' | 'featured' | 'non_featured'>('all')
  const [pSearch, setPSearch] = useState<string>('')

  // Catalog state
  const [cStatusMode, setCStatusMode] = useState<'include_inactive' | 'active_only'>('include_inactive')
  const [cCategoryId, setCCategoryId] = useState<string>('all')
  const [cSearch, setCSearch] = useState<string>('')

  useEffect(() => {
    if (!open) return
    setErrorMessage(null)
    setScope(hasActivePageFilters ? 'filtered' : 'all')

    if (module === 'quotes') {
      setQEnquiryType(quotesFilters?.enquiry_type || 'all')
      setQStatus(quotesFilters?.status || 'all')
      setQDateRange(quotesFilters?.date_range || 'all')
      setQDateFrom('')
      setQDateTo('')
      setQSearch(quotesFilters?.search || '')
    } else if (module === 'products') {
      setPStatus(productsFilters?.status || 'all')
      setPCategoryId(productsFilters?.category_id || 'all')
      setPApplicationId(productsFilters?.application_id || 'all')
      setPFeatured(productsFilters?.is_featured || 'all')
      setPSearch(productsFilters?.search || '')
    } else {
      setCStatusMode(
        catalogFilters?.status_mode === 'active_only' ? 'active_only' : 'include_inactive'
      )
      setCCategoryId(catalogFilters?.category_id || 'all')
      setCSearch(catalogFilters?.search || '')
    }
  }, [open, module, hasActivePageFilters, quotesFilters, productsFilters, catalogFilters])

  const handleExport = async () => {
    setErrorMessage(null)

    if (module === 'quotes' && scope === 'filtered' && qDateRange === 'custom') {
      if (qDateFrom && qDateTo && qDateFrom > qDateTo) {
        setErrorMessage('Start date cannot be after end date.')
        return
      }
    }

    setIsExporting(true)
    try {
      const payload =
        module === 'quotes'
          ? {
              scope,
              enquiry_type: qEnquiryType,
              status: qStatus,
              request_type: quotesFilters?.request_type || 'all',
              date_range: qDateRange,
              date_from: qDateRange === 'custom' ? qDateFrom || undefined : undefined,
              date_to: qDateRange === 'custom' ? qDateTo || undefined : undefined,
              search: qSearch,
            }
          : module === 'products'
          ? {
              scope,
              status: pStatus,
              category_id: pCategoryId,
              application_id: pApplicationId,
              is_featured: pFeatured,
              search: pSearch,
            }
          : {
              scope,
              category_id: cCategoryId,
              status_mode: cStatusMode,
              search: cSearch,
            }

      const response = await fetch(meta.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}))
        const msg =
          errJson?.error ||
          (response.status === 401 || response.status === 403
            ? 'You do not have permission to export this data.'
            : response.status === 404
            ? 'No matching records found to export.'
            : 'Failed to generate Excel export.')
        setErrorMessage(msg)
        toast.error(msg)
        return
      }

      const blob = await response.blob()
      if (!blob || blob.size === 0) {
        const msg = 'Generated workbook was empty.'
        setErrorMessage(msg)
        toast.error(msg)
        return
      }

      const filename = parseFilenameFromHeader(
        response.headers.get('Content-Disposition'),
        meta.fallbackPrefix
      )
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)

      toast.success(`Exported ${filename}`)
      onOpenChange(false)
    } catch {
      const msg = 'Network error while generating the Excel workbook. Please try again.'
      setErrorMessage(msg)
      toast.error(msg)
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !isExporting && onOpenChange(next)}>
      <DialogContent className="sm:max-w-[520px] border-[#EAE8E2] bg-white">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FFF4EE] text-[#E85A24]">
              <ArrowUpFromLine className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-semibold text-[#171717]">
                {meta.title}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#77736D] mt-0.5">
                {meta.description}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Scope Selector */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#171717]">Export Scope</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setScope('all')}
                className={cn(
                  'flex flex-col items-start rounded-lg border p-3 text-left transition-colors cursor-pointer',
                  scope === 'all'
                    ? 'border-[#E85A24] bg-[#FFF8F5]'
                    : 'border-[#EAE8E2] bg-white hover:bg-[#FAF9F6]'
                )}
              >
                <span className="text-xs font-semibold text-[#171717]">Export All</span>
                <span className="text-[11px] text-[#77736D] mt-0.5">
                  All records in this module
                </span>
              </button>
              <button
                type="button"
                onClick={() => setScope('filtered')}
                className={cn(
                  'flex flex-col items-start rounded-lg border p-3 text-left transition-colors cursor-pointer',
                  scope === 'filtered'
                    ? 'border-[#E85A24] bg-[#FFF8F5]'
                    : 'border-[#EAE8E2] bg-white hover:bg-[#FAF9F6]'
                )}
              >
                <span className="text-xs font-semibold text-[#171717]">Export Filtered</span>
                <span className="text-[11px] text-[#77736D] mt-0.5">
                  {hasActivePageFilters ? 'Uses current page filters' : 'Customize export filters'}
                </span>
              </button>
            </div>
          </div>

          {/* Module-specific Filters */}
          {scope === 'filtered' && module === 'quotes' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] p-3">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#5A5651]">Enquiry Type</label>
                <Select
                  value={qEnquiryType}
                  onValueChange={(v) => setQEnquiryType(v as 'all' | 'product' | 'service')}
                >
                  <SelectTrigger className="h-8 bg-white text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Quotations</SelectItem>
                    <SelectItem value="product">Product Quotes</SelectItem>
                    <SelectItem value="service">Service Quotes</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#5A5651]">Quotation Status</label>
                <Select value={qStatus} onValueChange={setQStatus}>
                  <SelectTrigger className="h-8 bg-white text-xs">
                    <SelectValue />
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

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#5A5651]">Date Range</label>
                <Select value={qDateRange} onValueChange={setQDateRange}>
                  <SelectTrigger className="h-8 bg-white text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Time</SelectItem>
                    <SelectItem value="today">Today</SelectItem>
                    <SelectItem value="last_7_days">Last 7 Days</SelectItem>
                    <SelectItem value="last_30_days">Last 30 Days</SelectItem>
                    <SelectItem value="last_90_days">Last 90 Days</SelectItem>
                    <SelectItem value="custom">Custom Date Range</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#5A5651]">
                  Customer / Reference
                </label>
                <input
                  type="text"
                  value={qSearch}
                  onChange={(e) => setQSearch(e.target.value)}
                  placeholder="Quote #, customer, email..."
                  className="h-8 w-full rounded-md border border-gray-200 bg-white px-2.5 text-xs text-gray-900 placeholder:text-gray-400 focus:border-[#E85A24] focus:outline-none"
                />
              </div>

              {qDateRange === 'custom' && (
                <>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-[#5A5651]">From Date</label>
                    <input
                      type="date"
                      value={qDateFrom}
                      onChange={(e) => setQDateFrom(e.target.value)}
                      className="h-8 w-full rounded-md border border-gray-200 bg-white px-2.5 text-xs text-gray-900 focus:border-[#E85A24] focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-[#5A5651]">To Date</label>
                    <input
                      type="date"
                      value={qDateTo}
                      onChange={(e) => setQDateTo(e.target.value)}
                      className="h-8 w-full rounded-md border border-gray-200 bg-white px-2.5 text-xs text-gray-900 focus:border-[#E85A24] focus:outline-none"
                    />
                  </div>
                </>
              )}
            </div>
          )}

          {scope === 'filtered' && module === 'products' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] p-3">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#5A5651]">Availability</label>
                <Select value={pStatus} onValueChange={setPStatus}>
                  <SelectTrigger className="h-8 bg-white text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="archived">Inactive</SelectItem>
                    <SelectItem value="draft">Draft</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#5A5651]">Featured Status</label>
                <Select
                  value={pFeatured}
                  onValueChange={(v) => setPFeatured(v as 'all' | 'featured' | 'non_featured')}
                >
                  <SelectTrigger className="h-8 bg-white text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Products</SelectItem>
                    <SelectItem value="featured">Featured Only</SelectItem>
                    <SelectItem value="non_featured">Non-Featured Only</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#5A5651]">Category</label>
                <Select value={pCategoryId} onValueChange={setPCategoryId}>
                  <SelectTrigger className="h-8 bg-white text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {categoryOptions.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#5A5651]">Application</label>
                <Select value={pApplicationId} onValueChange={setPApplicationId}>
                  <SelectTrigger className="h-8 bg-white text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Applications</SelectItem>
                    {applicationOptions.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label className="text-[11px] font-medium text-[#5A5651]">
                  Product Name or SKU
                </label>
                <input
                  type="text"
                  value={pSearch}
                  onChange={(e) => setPSearch(e.target.value)}
                  placeholder="Filter by product name, SKU or handle..."
                  className="h-8 w-full rounded-md border border-gray-200 bg-white px-2.5 text-xs text-gray-900 placeholder:text-gray-400 focus:border-[#E85A24] focus:outline-none"
                />
              </div>
            </div>
          )}

          {scope === 'filtered' && module === 'catalog' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] p-3">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#5A5651]">Product Status</label>
                <Select
                  value={cStatusMode}
                  onValueChange={(v) =>
                    setCStatusMode(v as 'include_inactive' | 'active_only')
                  }
                >
                  <SelectTrigger className="h-8 bg-white text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="include_inactive">Include Inactive Products</SelectItem>
                    <SelectItem value="active_only">Active Products Only</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#5A5651]">Category</label>
                <Select value={cCategoryId} onValueChange={setCCategoryId}>
                  <SelectTrigger className="h-8 bg-white text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {categoryOptions.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label className="text-[11px] font-medium text-[#5A5651]">
                  Specific Product / SKU (Optional)
                </label>
                <input
                  type="text"
                  value={cSearch}
                  onChange={(e) => setCSearch(e.target.value)}
                  placeholder="Filter by product name or SKU..."
                  className="h-8 w-full rounded-md border border-gray-200 bg-white px-2.5 text-xs text-gray-900 placeholder:text-gray-400 focus:border-[#E85A24] focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* Workbook structure info */}
          <div className="rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] px-3 py-2 text-[11px] text-[#5A5651]">
            <span className="font-medium text-[#171717]">Workbook structure:</span>{' '}
            {meta.sheetsLabel}
          </div>

          {errorMessage && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={isExporting}
            className="h-9 border-[#EAE8E2] text-xs"
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleExport}
            disabled={isExporting}
            className="h-9 bg-gradient-to-r from-[#F97316] to-[#E85A24] hover:from-[#EA580C] hover:to-[#D14D1B] text-white text-xs font-medium border-0"
          >
            {isExporting ? (
              <>
                <LoaderCircle className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                Generating Excel...
              </>
            ) : (
              <>
                <Download className="mr-1.5 h-3.5 w-3.5" />
                Export .xlsx
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
