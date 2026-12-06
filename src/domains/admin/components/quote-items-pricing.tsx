'use client'

import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { QuoteItem } from '@/types/b2b/quote'
import {
  Package,
  AlertTriangle,
  Plus,
  Trash2,
  Copy,
  Check,
  ChevronDown,
  Search,
  X,
  FileEdit,
  ShoppingBag,
} from 'lucide-react'
import { toast } from 'sonner'
import { Skeleton } from '@/components/ui/skeleton'
import {
  searchCatalogueProductsForQuote,
  type CatalogueProductSearchResult,
} from '@/lib/actions/admin-quotes'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { CalculatedQuoteSummary, formatINR } from '@/lib/utils/quote-pricing'
import { calculateStockStatus } from '@/lib/utils/stock-status'

interface TaxConfigSummary {
  gst_enabled: boolean
  default_gst_percentage: number
  store_gstin?: string | null
  store_state?: string | null
  use_cgst_sgst_igst?: boolean
}

interface QuoteItemsPricingProps {
  items: QuoteItem[]
  submittedQuantities?: Record<string, number>
  canEditPricing: boolean
  calculatedTotals: CalculatedQuoteSummary
  taxConfig?: TaxConfigSummary
  taxEnabled: boolean
  taxRate: number
  overallDiscountType: 'fixed' | 'percentage'
  overallDiscountValue: number
  customGeneralAmount: number
  termsAndConditions: string
  onTaxToggle: (enabled: boolean) => void
  onTaxRateChange: (rate: number) => void
  onOverallDiscountChange: (type: 'fixed' | 'percentage', value: number) => void
  onCustomGeneralAmountChange: (amount: number) => void
  onTermsChange: (terms: string) => void
  onItemChange: (
    itemId: string,
    field: 'unit_price' | 'discount_percentage' | 'quantity' | 'product_name' | 'unit',
    value: number | string
  ) => void
  onAddManualItem: () => void
  onAddCatalogItem?: (
    product: CatalogueProductSearchResult,
    variant?: CatalogueProductSearchResult['variants'][number] | null
  ) => void
  onRemoveManualItem: (itemId: string) => void
}

function isManualLineItem(item: QuoteItem): boolean {
  return (
    item.product_id === null ||
    item.id.startsWith('manual-') ||
    Boolean((item.specifications as any)?.is_manual)
  )
}

function getItemUnit(item: QuoteItem): string {
  const unit = (item.specifications as any)?.unit
  return typeof unit === 'string' && unit.trim() ? unit.trim() : 'Unit'
}

function getNonRedundantSpecs(item: QuoteItem): Array<[string, unknown]> {
  if (!item.specifications || typeof item.specifications !== 'object') return []
  const variantNorm = (item.variant_title || '').trim().toLowerCase()
  return Object.entries(item.specifications)
    .filter(([k, v]) => {
      if (k === 'is_manual' || k === 'unit' || k === 'added_by_admin') return false
      if (v === null || v === undefined || String(v).trim() === '') return false
      if (variantNorm) {
        const valNorm = String(v).trim().toLowerCase()
        if (valNorm === variantNorm || variantNorm.includes(valNorm)) return false
      }
      return true
    })
    .slice(0, 3)
}

function getStockHeatmapStyle(
  isTracked: boolean,
  quantity: number | null,
  threshold: number
): { textClass: string; dotClass: string } {
  if (!isTracked || quantity === null) {
    return { textClass: 'text-emerald-700', dotClass: 'bg-emerald-500' }
  }
  if (quantity <= threshold) {
    return { textClass: 'text-red-600', dotClass: 'bg-red-500' }
  }
  const averageCeiling = Math.max(threshold * 3, 25)
  if (quantity <= averageCeiling) {
    return { textClass: 'text-amber-600', dotClass: 'bg-amber-500' }
  }
  return { textClass: 'text-emerald-700', dotClass: 'bg-emerald-500' }
}

export function QuoteItemsPricing({
  items,
  submittedQuantities = {},
  canEditPricing,
  calculatedTotals,
  taxConfig,
  taxEnabled,
  taxRate,
  overallDiscountType,
  overallDiscountValue,
  customGeneralAmount,
  termsAndConditions,
  onTaxToggle,
  onTaxRateChange,
  onOverallDiscountChange,
  onCustomGeneralAmountChange,
  onTermsChange,
  onItemChange,
  onAddManualItem,
  onAddCatalogItem,
  onRemoveManualItem,
}: QuoteItemsPricingProps) {
  const [copiedItemId, setCopiedItemId] = useState<string | null>(null)
  const [showAddMenu, setShowAddMenu] = useState(false)
  const addMenuRef = useRef<HTMLDivElement>(null)

  // Catalogue picker modal state
  const [showCatalogModal, setShowCatalogModal] = useState(false)
  const [catalogSearch, setCatalogSearch] = useState('')
  const [catalogResults, setCatalogResults] = useState<CatalogueProductSearchResult[]>([])
  const [isSearchingCatalog, setIsSearchingCatalog] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<CatalogueProductSearchResult | null>(null)
  const [selectedVariantId, setSelectedVariantId] = useState<string>('')

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (addMenuRef.current && !addMenuRef.current.contains(e.target as Node)) {
        setShowAddMenu(false)
      }
    }
    if (showAddMenu) {
      document.addEventListener('mousedown', handleOutside)
    }
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [showAddMenu])

  useEffect(() => {
    if (!showCatalogModal) return
    let active = true
    const timer = setTimeout(async () => {
      setIsSearchingCatalog(true)
      try {
        const res = await searchCatalogueProductsForQuote(catalogSearch)
        if (active && res.success && res.products) {
          setCatalogResults(res.products)
        }
      } finally {
        if (active) setIsSearchingCatalog(false)
      }
    }, 200)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [showCatalogModal, catalogSearch])

  const handleOpenCatalogPicker = () => {
    setShowAddMenu(false)
    setCatalogSearch('')
    setSelectedProduct(null)
    setSelectedVariantId('')
    setShowCatalogModal(true)
  }

  const handleConfirmCatalogAdd = (
    product: CatalogueProductSearchResult,
    variant?: CatalogueProductSearchResult['variants'][number] | null
  ) => {
    onAddCatalogItem?.(product, variant || null)
    setShowCatalogModal(false)
    setSelectedProduct(null)
    setSelectedVariantId('')
    toast.success(`Added ${product.name}${variant ? ` (${variant.name})` : ''}`)
  }
  const taxSettingsMissing = !taxConfig
  const taxRateInvalid = taxEnabled && (!Number.isFinite(taxRate) || taxRate <= 0)
  const itemDiscountSum = calculatedTotals.items.reduce(
    (sum, i) => sum + (Number(i.discount_amount) || 0),
    0
  )

  const handleCopySku = async (e: React.MouseEvent, sku: string, itemId: string) => {
    e.stopPropagation()
    try {
      await navigator.clipboard.writeText(sku)
      setCopiedItemId(itemId)
      toast.success('SKU copied to clipboard', { description: sku })
      setTimeout(() => {
        setCopiedItemId((prev) => (prev === itemId ? null : prev))
      }, 1800)
    } catch {
      toast.error('Failed to copy SKU')
    }
  }

  return (
    <section className="bg-white border border-[#EAE8E2] rounded-xl overflow-hidden">
      {/* Section Header */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-[#F0EDE6] bg-[#FAF9F6]/60 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Package className="w-4 h-4 text-[#E85A24]" />
          <h2 className="text-sm font-medium text-[#171717]">
            Products &amp; Commercial Pricing
          </h2>
        </div>

        {canEditPricing && (
          <div className="relative" ref={addMenuRef}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowAddMenu((prev) => !prev)}
              className="h-8 px-3 text-xs border-[#D6D3CD] bg-white hover:bg-[#FAF9F6] text-[#171717] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 mr-1 text-[#E85A24]" />
              Add Line Item
              <ChevronDown className="w-3.5 h-3.5 ml-1 text-[#6B6760]" />
            </Button>

            {showAddMenu && (
              <div className="absolute right-0 mt-1.5 w-48 rounded-lg border border-[#EAE8E2] bg-white shadow-lg py-1 z-30">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddMenu(false)
                    onAddManualItem()
                  }}
                  className="w-full px-3 py-2 text-left text-xs text-[#171717] hover:bg-[#FAF9F6] flex items-center gap-2 cursor-pointer"
                >
                  <FileEdit className="w-3.5 h-3.5 text-[#E85A24]" />
                  <div>
                    <p className="font-medium">Manual Item</p>
                    <p className="text-[10.5px] text-[#77736D]">Custom non-website item</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={handleOpenCatalogPicker}
                  className="w-full px-3 py-2 text-left text-xs text-[#171717] hover:bg-[#FAF9F6] flex items-center gap-2 cursor-pointer border-t border-[#F0EDE6]"
                >
                  <ShoppingBag className="w-3.5 h-3.5 text-[#E85A24]" />
                  <div>
                    <p className="font-medium">Catalogue Product</p>
                    <p className="text-[10.5px] text-[#77736D]">Search site products &amp; variants</p>
                  </div>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="p-4 sm:p-5 space-y-6">
        {items.length > 0 ? (
          <div className="space-y-3">
            {items.map((item, idx) => {
              const calc = calculatedTotals.items[idx]
              const isManual = isManualLineItem(item)
              const itemUnit = getItemUnit(item)
              const origQty = submittedQuantities[item.id] ?? item.quantity
              const qtyModified = !isManual && origQty !== item.quantity
              const sku = item.variant_sku || item.product_sku || ''
              const isCopied = copiedItemId === item.id
              const specsEntries = !isManual ? getNonRedundantSpecs(item) : []
              const stockInfo =
                !isManual && item.product_id && item.inventory_reference
                  ? calculateStockStatus({
                      trackInventory: item.inventory_reference.track_inventory,
                      quantity: item.inventory_reference.quantity,
                      lowStockThreshold: item.inventory_reference.low_stock_threshold,
                    })
                  : null
              const stockThreshold =
                item.inventory_reference?.low_stock_threshold ?? 5
              const stockHeatmap = stockInfo
                ? getStockHeatmapStyle(
                    stockInfo.isTracked,
                    stockInfo.quantity,
                    stockThreshold
                  )
                : null

              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-[#EAE8E2] bg-white overflow-hidden transition-colors hover:border-[#DCD8CF]"
                >
                  {/* Row 1: Product Identity & Information */}
                  <div className="p-3.5 sm:px-4 sm:py-3.5 flex items-start gap-3.5">
                    {!isManual && (
                      item.product_thumbnail ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.product_thumbnail}
                          alt={item.product_name}
                          className="w-12 h-12 rounded-lg border border-[#EAE8E2] object-cover shrink-0 bg-[#FAF9F6]"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] flex items-center justify-center shrink-0">
                          <Package className="w-5 h-5 text-[#8E8B85]" />
                        </div>
                      )
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap min-w-0">
                          {isManual ? (
                            <>
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10.5px] font-medium bg-orange-50 text-[#C2410C] border border-orange-200/80 shrink-0">
                                Manual Item
                              </span>
                              {canEditPricing ? (
                                <input
                                  type="text"
                                  value={item.product_name}
                                  onChange={(e) =>
                                    onItemChange(item.id, 'product_name', e.target.value)
                                  }
                                  placeholder="Enter item or service description..."
                                  className="w-full sm:w-80 h-8 px-2.5 border border-[#EAE8E2] rounded-md text-xs font-medium text-[#171717] bg-white focus:outline-none focus:border-[#E85A24]"
                                />
                              ) : (
                                <p className="text-sm font-semibold text-[#171717] truncate">
                                  {item.product_name}
                                </p>
                              )}
                            </>
                          ) : (
                            <>
                              <p className="text-sm font-semibold text-[#171717] leading-snug">
                                {item.product_name}
                              </p>
                              {item.variant_title && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#F4F3EF] text-[#3F3D39] border border-[#E5E2DA]">
                                  {item.variant_title}
                                </span>
                              )}
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10.5px] font-medium bg-[#FAF9F6] text-[#6B6760] border border-[#EAE8E2]">
                                Catalogue
                              </span>
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {!isManual && (
                            <div className="text-right pt-0.5">
                              {stockInfo && stockHeatmap ? (
                                <span
                                  className={`inline-flex items-center gap-1.5 text-xs font-medium tabular-nums ${stockHeatmap.textClass}`}
                                >
                                  <span
                                    className={`w-2 h-2 rounded-full shrink-0 ${stockHeatmap.dotClass}`}
                                  />
                                  {stockInfo.isTracked
                                    ? `${stockInfo.label} (${stockInfo.quantity})`
                                    : stockInfo.label}
                                </span>
                              ) : item.product_id && item.inventory_reference === null ? (
                                <span className="text-[11px] text-[#A09B94] italic">
                                  Record unavailable
                                </span>
                              ) : null}
                            </div>
                          )}

                          {(isManual ||
                            item.id.startsWith('catalog-') ||
                            Boolean((item.specifications as any)?.added_by_admin)) &&
                            canEditPricing && (
                              <button
                                type="button"
                                onClick={() => onRemoveManualItem(item.id)}
                                title="Remove line item"
                                aria-label="Remove line item"
                                className="p-1.5 rounded-md text-[#8E8B85] hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                        </div>
                      </div>

                      {/* Secondary Metadata: SKU with Copy + Non-redundant Specs */}
                      {!isManual && (sku || specsEntries.length > 0) && (
                        <div className="mt-1.5 flex items-center gap-x-3 gap-y-1.5 flex-wrap">
                          {sku && (
                            <div className="inline-flex items-center gap-1.5 text-xs text-[#6B6760]">
                              <span className="font-mono text-[11.5px]">SKU: {sku}</span>
                              <button
                                type="button"
                                onClick={(e) => handleCopySku(e, sku, item.id)}
                                title={isCopied ? 'Copied!' : 'Copy SKU'}
                                aria-label={`Copy SKU ${sku}`}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10.5px] font-medium text-[#6B6760] hover:text-[#171717] hover:bg-[#F4F3EF] transition-colors cursor-pointer"
                              >
                                {isCopied ? (
                                  <>
                                    <Check className="w-3 h-3 text-emerald-600" />
                                    <span className="text-emerald-700">Copied</span>
                                  </>
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                              </button>
                            </div>
                          )}

                          {specsEntries.length > 0 && (
                            <span className="text-[11px] text-[#77736D]">
                              {specsEntries.map(([k, v]) => `${k}: ${String(v)}`).join(' · ')}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Row 2: Commercial Details (5 aligned columns) */}
                  <div className="px-3.5 sm:px-4 py-2.5 bg-[#FAF9F6]/70 border-t border-[#F0EDE6]">
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-12 gap-3 items-end">
                      {/* 1. Quantity */}
                      <div className="md:col-span-2">
                        <label className="block text-[10.5px] font-medium uppercase tracking-wider text-[#77736D] mb-1">
                          Quantity
                        </label>
                        {canEditPricing ? (
                          <input
                            type="number"
                            min={1}
                            max={10000}
                            value={item.quantity}
                            onChange={(e) =>
                              onItemChange(
                                item.id,
                                'quantity',
                                Math.min(10000, Math.max(1, Number(e.target.value) || 1))
                              )
                            }
                            className="w-full h-8 px-2.5 border border-[#EAE8E2] rounded-md text-xs font-medium text-[#171717] tabular-nums bg-white focus:outline-none focus:border-[#E85A24]"
                          />
                        ) : (
                          <div className="h-8 flex items-center text-xs font-medium text-[#171717] tabular-nums">
                            {item.quantity}
                          </div>
                        )}
                        {qtyModified && (
                          <p className="text-[10px] text-amber-700 mt-0.5 whitespace-nowrap">
                            Requested: {origQty}
                          </p>
                        )}
                      </div>

                      {/* 2. Unit */}
                      <div className="md:col-span-2">
                        <label className="block text-[10.5px] font-medium uppercase tracking-wider text-[#77736D] mb-1">
                          Unit
                        </label>
                        {isManual && canEditPricing ? (
                          <input
                            type="text"
                            value={itemUnit}
                            onChange={(e) => onItemChange(item.id, 'unit', e.target.value)}
                            placeholder="Unit"
                            className="w-full h-8 px-2.5 border border-[#EAE8E2] rounded-md text-xs text-[#171717] bg-white focus:outline-none focus:border-[#E85A24]"
                          />
                        ) : (
                          <div className="h-8 flex items-center text-xs text-[#57534E] font-medium">
                            {itemUnit}
                          </div>
                        )}
                      </div>

                      {/* 3. Unit Price (₹) */}
                      <div className="md:col-span-3">
                        <label className="block text-[10.5px] font-medium uppercase tracking-wider text-[#77736D] mb-1">
                          Unit Price (₹)
                        </label>
                        {canEditPricing ? (
                          <div className="relative">
                            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-[#8E8B85] pointer-events-none">
                              ₹
                            </span>
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={item.unit_price ?? ''}
                              onChange={(e) =>
                                onItemChange(
                                  item.id,
                                  'unit_price',
                                  Math.max(0, Number(e.target.value) || 0)
                                )
                              }
                              className="w-full h-8 pl-6 pr-2.5 text-right border border-[#EAE8E2] focus:border-[#E85A24] rounded-md text-xs font-medium text-[#171717] tabular-nums bg-white outline-none"
                              placeholder="0.00"
                            />
                          </div>
                        ) : (
                          <div className="h-8 flex items-center text-xs font-medium text-[#171717] tabular-nums">
                            {item.unit_price ? formatINR(item.unit_price) : 'Not priced'}
                          </div>
                        )}
                      </div>

                      {/* 4. Discount (%) */}
                      <div className="md:col-span-2">
                        <label className="block text-[10.5px] font-medium uppercase tracking-wider text-[#77736D] mb-1">
                          Discount (%)
                        </label>
                        {canEditPricing ? (
                          <div className="relative">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step="0.5"
                              value={item.discount_percentage ?? 0}
                              onChange={(e) =>
                                onItemChange(
                                  item.id,
                                  'discount_percentage',
                                  Math.min(100, Math.max(0, Number(e.target.value) || 0))
                                )
                              }
                              className="w-full h-8 pl-2.5 pr-6 text-right border border-[#EAE8E2] rounded-md text-xs font-medium text-[#171717] tabular-nums bg-white focus:outline-none focus:border-[#E85A24]"
                            />
                            <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#8E8B85] pointer-events-none">
                              %
                            </span>
                          </div>
                        ) : (
                          <div className="h-8 flex items-center text-xs font-medium text-[#171717] tabular-nums">
                            {item.discount_percentage || 0}%
                          </div>
                        )}
                      </div>

                      {/* 5. Line Total */}
                      <div className="col-span-2 sm:col-span-3 md:col-span-3 text-right">
                        <label className="block text-[10.5px] font-medium uppercase tracking-wider text-[#77736D] mb-1">
                          Line Total
                        </label>
                        <div className="h-8 flex items-center justify-end text-sm font-semibold text-[#171717] tabular-nums whitespace-nowrap">
                          {calc && calc.net_amount > 0 ? formatINR(calc.net_amount) : '-'}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <div className="bg-[#FAF9F6] border border-[#EAE8E2] rounded-xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <p className="text-xs sm:text-sm font-medium text-[#171717]">
                  General Enquiry Commercial Pricing
                </p>
                <p className="text-xs text-[#6B6760] mt-0.5">
                  Enter a package amount directly or click <strong>Add Line Item</strong> above for itemized billing.
                </p>
              </div>
            </div>
            <div className="max-w-xs">
              <label className="block text-xs text-[#57534E] mb-1">
                Quoted Amount (₹ Excl. GST)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                disabled={!canEditPricing}
                value={customGeneralAmount || ''}
                onChange={(e) =>
                  onCustomGeneralAmountChange(Math.max(0, Number(e.target.value) || 0))
                }
                className="w-full h-9 px-3 border border-[#EAE8E2] rounded-lg text-sm bg-white tabular-nums focus:outline-none focus:border-[#E85A24]"
                placeholder="Enter quoted amount"
              />
            </div>
          </div>
        )}

        {/* Commercial Configuration & Financial Summary */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-5 border-t border-[#F0EDE6]">
          {/* Left: Overall Discount, Tax Config & Terms */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium text-[#6B6760] uppercase tracking-wider">
                Overall Quotation Discount
              </label>
              <div className="flex gap-2">
                <div className="w-[140px]">
                  <Select
                    value={overallDiscountType}
                    disabled={!canEditPricing}
                    onValueChange={(value) =>
                      onOverallDiscountChange(
                        value as 'fixed' | 'percentage',
                        overallDiscountValue
                      )
                    }
                  >
                    <SelectTrigger disabled={!canEditPricing} className="text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="fixed">Fixed (₹)</SelectItem>
                      <SelectItem value="percentage">Percentage (%)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  disabled={!canEditPricing}
                  value={overallDiscountValue || 0}
                  onChange={(e) =>
                    onOverallDiscountChange(
                      overallDiscountType,
                      Math.max(0, Number(e.target.value) || 0)
                    )
                  }
                  className="flex-1 h-9 px-3 border border-[#EAE8E2] rounded-lg text-xs bg-white tabular-nums focus:outline-none focus:border-[#E85A24]"
                />
              </div>
            </div>

            {/* Configuration-Driven GST Panel */}
            <div className="p-3.5 bg-[#FAF9F6] rounded-lg border border-[#EAE8E2] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center space-x-2">
                  <Switch
                    id="gst-toggle"
                    checked={taxEnabled}
                    onCheckedChange={onTaxToggle}
                    disabled={!canEditPricing}
                  />
                  <Label htmlFor="gst-toggle" className="text-xs font-medium text-[#171717]">
                    Apply GST
                  </Label>
                </div>

                {taxEnabled && (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.5"
                      disabled={!canEditPricing}
                      value={taxRate || ''}
                      placeholder="0"
                      onChange={(e) =>
                        onTaxRateChange(Math.min(100, Math.max(0, Number(e.target.value) || 0)))
                      }
                      className="w-16 h-8 px-2 text-right border border-[#EAE8E2] rounded text-xs bg-white tabular-nums focus:outline-none focus:border-[#E85A24]"
                    />
                    <span className="text-xs text-[#6B6760]">%</span>
                  </div>
                )}
              </div>

              {taxSettingsMissing ? (
                <p className="text-[11px] text-amber-800 flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
                  <span>
                    Tax Settings not configured.{' '}
                    <Link href="/admin/settings/tax" className="underline">
                      Configure Tax Settings
                    </Link>
                  </span>
                </p>
              ) : (
                <p className="text-[11px] text-[#77736D]">
                  Store GST default: {taxConfig.default_gst_percentage}%
                  {taxConfig.store_state ? ` · State: ${taxConfig.store_state}` : ''}
                  {taxConfig.use_cgst_sgst_igst ? ' · CGST/SGST/IGST' : ''}
                </p>
              )}

              {taxRateInvalid && (
                <p className="text-[11px] text-red-700">
                  Enter a valid GST rate (&gt; 0%) when GST is enabled.
                </p>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#6B6760] uppercase tracking-wider mb-1.5">
                Terms &amp; Conditions (Shown on PDF)
              </label>
              <textarea
                rows={4}
                disabled={!canEditPricing}
                value={termsAndConditions}
                onChange={(e) => onTermsChange(e.target.value)}
                placeholder="Delivery timeline, warranty conditions, freight charges, payment terms..."
                className="w-full px-3 py-2 border border-[#EAE8E2] rounded-lg text-xs resize-y bg-white focus:outline-none focus:border-[#E85A24]"
              />
            </div>
          </div>

          {/* Right: Financial Summary */}
          <div className="bg-[#FAF9F6] rounded-xl border border-[#EAE8E2] p-4 sm:p-5 flex flex-col justify-between space-y-3">
            <div className="space-y-2.5 text-xs sm:text-[13px]">
              <p className="text-[11px] font-medium text-[#77736D] uppercase tracking-wider">
                Pricing Summary
              </p>

              <div className="flex justify-between">
                <span className="text-[#6B6760]">Gross Subtotal</span>
                <span className="font-medium text-[#171717] tabular-nums">
                  {formatINR(calculatedTotals.subtotal)}
                </span>
              </div>

              {itemDiscountSum > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Item Discounts</span>
                  <span className="font-medium tabular-nums">- {formatINR(itemDiscountSum)}</span>
                </div>
              )}

              {calculatedTotals.discount_total - itemDiscountSum > 0.009 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Overall Discount</span>
                  <span className="font-medium tabular-nums">
                    - {formatINR(calculatedTotals.discount_total - itemDiscountSum)}
                  </span>
                </div>
              )}

              <div className="flex justify-between">
                <span className="text-[#6B6760]">Taxable Amount</span>
                <span className="font-medium text-[#171717] tabular-nums">
                  {formatINR(calculatedTotals.taxable_amount)}
                </span>
              </div>

              {taxEnabled && (
                <div className="flex justify-between">
                  <span className="text-[#6B6760]">GST ({calculatedTotals.tax_rate}%)</span>
                  <span className="font-medium text-[#171717] tabular-nums">
                    {formatINR(calculatedTotals.tax_total)}
                  </span>
                </div>
              )}

              <div className="pt-3 border-t border-[#DCD8CE] flex justify-between items-baseline">
                <span className="font-semibold text-sm text-[#171717]">Grand Total (INR)</span>
                <span className="font-semibold text-xl text-[#E85A24] tabular-nums">
                  {formatINR(calculatedTotals.grand_total)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Catalogue Product & Variant Picker Modal */}
      {showCatalogModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[100] p-4">
            <div className="w-full max-w-lg rounded-xl border border-[#EAE8E2] bg-white shadow-xl overflow-visible">
            <div className="px-4 py-3.5 border-b border-[#F0EDE6] bg-[#FAF9F6]/60 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[#171717]">
                  Add Catalogue Product
                </h3>
                <p className="text-[11px] text-[#6B6760]">
                  Search website products and choose a variant to add to this quote
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCatalogModal(false)}
                className="p-1.5 rounded-md text-[#6B6760] hover:text-[#171717] hover:bg-[#F0EDE6] cursor-pointer"
                aria-label="Close product picker"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              {/* Search Box */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8E8B85] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={catalogSearch}
                  onChange={(e) => {
                    setCatalogSearch(e.target.value)
                    setSelectedProduct(null)
                    setSelectedVariantId('')
                  }}
                  placeholder="Search product name or SKU..."
                  className="w-full h-9 pl-8 pr-3 border border-[#EAE8E2] rounded-lg text-xs text-[#171717] focus:outline-none focus:border-[#E85A24]"
                />
              </div>

              {/* Variant selection step if a product with variants is selected */}
              {selectedProduct ? (
                <div className="rounded-lg border border-[#EAE8E2] bg-[#FAF9F6]/60 p-3.5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {selectedProduct.thumbnail ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={selectedProduct.thumbnail}
                          alt={selectedProduct.name}
                          className="w-10 h-10 rounded-md border border-[#EAE8E2] object-cover shrink-0 bg-white"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-md border border-[#EAE8E2] bg-white flex items-center justify-center shrink-0">
                          <Package className="w-4 h-4 text-[#8E8B85]" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#171717] truncate">
                          {selectedProduct.name}
                        </p>
                        {selectedProduct.sku && (
                          <p className="text-[11px] font-mono text-[#77736D]">
                            SKU: {selectedProduct.sku}
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedProduct(null)
                        setSelectedVariantId('')
                      }}
                      className="text-[11px] text-[#E85A24] hover:underline shrink-0 cursor-pointer"
                    >
                      Change
                    </button>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[#6B6760] mb-1">
                      Select Variant *
                    </label>
                    <Select
                      value={selectedVariantId}
                      onValueChange={setSelectedVariantId}
                    >
                      <SelectTrigger className="w-full h-9 text-xs bg-white border-[#EAE8E2]">
                        <SelectValue placeholder="Choose a variant..." />
                      </SelectTrigger>
                      <SelectContent className="z-[110]">
                        {selectedProduct.variants.map((v) => (
                          <SelectItem key={v.id} value={v.id} className="text-xs">
                            {v.name} — {formatINR(v.price)}
                            {selectedProduct.track_inventory
                              ? ` (${v.inventory_quantity} in stock)`
                              : ''}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedProduct(null)
                        setSelectedVariantId('')
                      }}
                      className="h-8 text-xs"
                    >
                      Back
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={!selectedVariantId}
                      onClick={() => {
                        const v = selectedProduct.variants.find(
                          (vr) => vr.id === selectedVariantId
                        )
                        if (v) handleConfirmCatalogAdd(selectedProduct, v)
                      }}
                      className="h-8 text-xs bg-[#E85A24] hover:bg-[#D14D1B] text-white cursor-pointer"
                    >
                      Add to Quote
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="max-h-72 overflow-y-auto divide-y divide-[#F0EDE6] border border-[#EAE8E2] rounded-lg">
                  {isSearchingCatalog ? (
                    <div className="divide-y divide-[#F0EDE6]" aria-busy="true" aria-label="Searching products">
                      {Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="px-3 py-2.5 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 flex-1">
                            <Skeleton className="w-9 h-9 rounded-md bg-[#F0EDE6] shrink-0" />
                            <div className="space-y-1.5 flex-1">
                              <Skeleton className="h-3.5 w-44 bg-[#EAE8E2]" />
                              <Skeleton className="h-3 w-28 bg-[#F0EDE6]" />
                            </div>
                          </div>
                          <Skeleton className="h-4 w-14 bg-[#EAE8E2]" />
                        </div>
                      ))}
                    </div>
                  ) : catalogResults.length === 0 ? (
                    <div className="py-8 text-center text-xs text-[#77736D]">
                      No matching active products found.
                    </div>
                  ) : (
                    catalogResults.map((prod) => (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => {
                          if (prod.variants.length > 0) {
                            setSelectedProduct(prod)
                            setSelectedVariantId(prod.variants[0].id)
                          } else {
                            handleConfirmCatalogAdd(prod, null)
                          }
                        }}
                        className="w-full px-3 py-2.5 text-left hover:bg-[#FAF9F6] flex items-center justify-between gap-3 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {prod.thumbnail ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={prod.thumbnail}
                              alt={prod.name}
                              className="w-9 h-9 rounded-md border border-[#EAE8E2] object-cover shrink-0 bg-[#FAF9F6]"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-md border border-[#EAE8E2] bg-[#FAF9F6] flex items-center justify-center shrink-0">
                              <Package className="w-4 h-4 text-[#8E8B85]" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-[#171717] truncate">
                              {prod.name}
                            </p>
                            <p className="text-[11px] text-[#77736D] truncate">
                              {prod.sku ? `SKU: ${prod.sku}` : 'No SKU'}
                              {prod.variants.length > 0
                                ? ` · ${prod.variants.length} variant${prod.variants.length > 1 ? 's' : ''}`
                                : ''}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-semibold text-[#171717] tabular-nums shrink-0">
                          {prod.variants.length > 0 ? 'Choose' : formatINR(prod.price)}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>,
          document.body
        )}
    </section>
  )
}
