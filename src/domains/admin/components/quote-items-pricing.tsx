'use client'

import Link from 'next/link'
import { QuoteItem } from '@/types/b2b/quote'
import { Package, AlertTriangle, Plus, Trash2 } from 'lucide-react'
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
  onRemoveManualItem,
}: QuoteItemsPricingProps) {
  const taxSettingsMissing = !taxConfig
  const taxRateInvalid = taxEnabled && (!Number.isFinite(taxRate) || taxRate <= 0)
  const itemDiscountSum = calculatedTotals.items.reduce(
    (sum, i) => sum + (Number(i.discount_amount) || 0),
    0
  )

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
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onAddManualItem}
            className="h-8 px-3 text-xs border-[#D6D3CD] bg-white hover:bg-[#FAF9F6] text-[#171717]"
          >
            <Plus className="w-3.5 h-3.5 mr-1 text-[#E85A24]" />
            Add Line Item
          </Button>
        )}
      </div>

      <div className="p-4 sm:p-5 space-y-6">
        {items.length > 0 ? (
          <>
            {/* Desktop Line Items Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs sm:text-[13px]">
                <thead className="bg-[#FAF9F6] border-b border-[#EAE8E2] text-[11px] text-[#6B6760] uppercase tracking-wider">
                  <tr>
                    <th className="text-left px-3 py-2.5 font-medium">Item &amp; Details</th>
                    <th className="text-center px-2.5 py-2.5 font-medium">Qty / Unit</th>
                    <th className="text-right px-2.5 py-2.5 font-medium">Unit Price (₹)</th>
                    <th className="text-right px-2.5 py-2.5 font-medium">Disc (%)</th>
                    <th className="text-right px-3 py-2.5 font-medium">Line Total</th>
                    {canEditPricing && <th className="w-9 px-1" />}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EDE6]">
                  {items.map((item, idx) => {
                    const calc = calculatedTotals.items[idx]
                    const isManual = isManualLineItem(item)
                    const itemUnit = getItemUnit(item)
                    const origQty = submittedQuantities[item.id] ?? item.quantity
                    const qtyModified = !isManual && origQty !== item.quantity
                    const specsEntries =
                      !isManual && item.specifications && typeof item.specifications === 'object'
                        ? Object.entries(item.specifications)
                          .filter(([k]) => k !== 'is_manual' && k !== 'unit')
                          .slice(0, 3)
                        : []

                    return (
                      <tr key={item.id} className="hover:bg-[#FAF9F6]/60 align-top">
                        <td className="px-3 py-3">
                          {isManual ? (
                            <div className="space-y-1.5">
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-orange-50 text-[#C2410C] border border-orange-200/80">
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
                                  className="w-full h-8 px-2.5 border border-[#EAE8E2] rounded-md text-xs text-[#171717] bg-white focus:outline-none focus:border-[#E85A24]"
                                />
                              ) : (
                                <p className="font-medium text-[#171717]">{item.product_name}</p>
                              )}
                            </div>
                          ) : (
                            <div className="flex items-start gap-2.5">
                              {item.product_thumbnail ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={item.product_thumbnail}
                                  alt={item.product_name}
                                  className="w-9 h-9 rounded-md border border-[#EAE8E2] object-cover shrink-0"
                                />
                              ) : (
                                <div className="w-9 h-9 rounded-md border border-[#EAE8E2] bg-[#FAF9F6] flex items-center justify-center shrink-0">
                                  <Package className="w-4 h-4 text-[#8E8B85]" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <p className="font-medium text-[#171717]">{item.product_name}</p>
                                  <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#FAF9F6] text-[#6B6760] border border-[#EAE8E2]">
                                    Catalogue
                                  </span>
                                </div>
                                {item.variant_title && (
                                  <p className="text-[11px] text-[#6B6760] mt-0.5">
                                    Variant: {item.variant_title}
                                  </p>
                                )}
                                {(item.variant_sku || item.product_sku) && (
                                  <p className="text-[11px] font-mono text-[#77736D] mt-0.5">
                                    SKU: {item.variant_sku || item.product_sku}
                                  </p>
                                )}
                                {item.product_id && item.inventory_reference && (() => {
                                  const stockInfo = calculateStockStatus({
                                    trackInventory: item.inventory_reference.track_inventory,
                                    quantity: item.inventory_reference.quantity,
                                    lowStockThreshold: item.inventory_reference.low_stock_threshold,
                                  })
                                  return (
                                    <div className="mt-1">
                                      <span
                                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10.5px] font-medium border tabular-nums ${stockInfo.badgeClassName}`}
                                      >
                                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${stockInfo.dotClassName}`} />
                                        {stockInfo.isTracked
                                          ? `${stockInfo.label} (${stockInfo.quantity})`
                                          : stockInfo.label}
                                      </span>
                                    </div>
                                  )
                                })()}
                                {item.product_id && item.inventory_reference === null && (
                                  <p className="text-[10.5px] text-[#A09B94] italic mt-1">
                                    Product record unavailable
                                  </p>
                                )}
                                {specsEntries.length > 0 && (
                                  <p className="text-[11px] text-[#77736D] mt-0.5">
                                    {specsEntries.map(([k, v]) => `${k}: ${String(v)}`).join(' · ')}
                                  </p>
                                )}
                              </div>
                            </div>
                          )}
                        </td>

                        <td className="px-2.5 py-3 text-center">
                          <div className="inline-flex items-center gap-1.5">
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
                                className="w-14 h-8 px-1.5 text-center border border-[#EAE8E2] rounded-md text-xs tabular-nums bg-white focus:outline-none focus:border-[#E85A24]"
                              />
                            ) : (
                              <span className="font-medium tabular-nums">{item.quantity}</span>
                            )}

                            {isManual && canEditPricing ? (
                              <input
                                type="text"
                                value={itemUnit}
                                onChange={(e) => onItemChange(item.id, 'unit', e.target.value)}
                                placeholder="Unit"
                                className="w-16 h-8 px-2 border border-[#EAE8E2] rounded-md text-xs bg-white focus:outline-none focus:border-[#E85A24]"
                              />
                            ) : (
                              <span className="text-[11px] text-[#77736D]">{itemUnit}</span>
                            )}
                          </div>
                          {qtyModified && (
                            <p className="text-[10px] text-amber-700 mt-1 whitespace-nowrap">
                              Requested: {origQty}
                            </p>
                          )}
                        </td>

                        <td className="px-2.5 py-3 text-right">
                          {canEditPricing ? (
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
                              className="w-28 h-8 px-2.5 text-right border border-[#EAE8E2] focus:border-[#E85A24] rounded-md text-xs tabular-nums bg-white outline-none"
                              placeholder="0.00"
                            />
                          ) : (
                            <span className="font-medium text-[#171717] tabular-nums">
                              {item.unit_price ? formatINR(item.unit_price) : 'Not priced'}
                            </span>
                          )}
                        </td>

                        <td className="px-2.5 py-3 text-right">
                          {canEditPricing ? (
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
                              className="w-16 h-8 px-2 text-right border border-[#EAE8E2] rounded-md text-xs tabular-nums bg-white focus:outline-none focus:border-[#E85A24]"
                            />
                          ) : (
                            <span className="tabular-nums">{item.discount_percentage || 0}%</span>
                          )}
                        </td>

                        <td className="px-3 py-3 text-right font-medium text-[#171717] tabular-nums whitespace-nowrap">
                          {calc && calc.net_amount > 0 ? formatINR(calc.net_amount) : '-'}
                        </td>

                        {canEditPricing && (
                          <td className="px-1 py-3 text-right">
                            {isManual && (
                              <button
                                type="button"
                                onClick={() => onRemoveManualItem(item.id)}
                                title="Remove manual line item"
                                aria-label="Remove manual line item"
                                className="p-1.5 rounded-md text-[#8E8B85] hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Pricing Cards */}
            <div className="md:hidden space-y-3">
              {items.map((item, idx) => {
                const calc = calculatedTotals.items[idx]
                const isManual = isManualLineItem(item)
                const itemUnit = getItemUnit(item)
                const origQty = submittedQuantities[item.id] ?? item.quantity
                const qtyModified = !isManual && origQty !== item.quantity

                return (
                  <div
                    key={item.id}
                    className="rounded-lg border border-[#EAE8E2] bg-[#FAF9F6]/40 p-3.5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 flex-1 space-y-1">
                        <span
                          className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-medium border ${isManual
                              ? 'bg-orange-50 text-[#C2410C] border-orange-200/80'
                              : 'bg-white text-[#6B6760] border-[#EAE8E2]'
                            }`}
                        >
                          {isManual ? 'Manual Item' : 'Catalogue'}
                        </span>
                        {isManual && canEditPricing ? (
                          <input
                            type="text"
                            value={item.product_name}
                            onChange={(e) =>
                              onItemChange(item.id, 'product_name', e.target.value)
                            }
                            placeholder="Item description..."
                            className="w-full h-8 px-2.5 border border-[#EAE8E2] rounded-md text-xs bg-white"
                          />
                        ) : (
                          <p className="text-xs font-medium text-[#171717]">
                            {item.product_name}
                          </p>
                        )}
                        {(item.variant_sku || item.product_sku) && (
                          <p className="text-[11px] font-mono text-[#77736D]">
                            SKU: {item.variant_sku || item.product_sku}
                          </p>
                        )}
                      </div>

                      {isManual && canEditPricing && (
                        <button
                          type="button"
                          onClick={() => onRemoveManualItem(item.id)}
                          className="p-1.5 rounded-md text-red-600 hover:bg-red-50 shrink-0"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <label className="block text-[11px] text-[#77736D] mb-1">
                          Qty ({itemUnit})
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
                            className="w-full h-8 px-2 border border-[#EAE8E2] rounded-md text-xs tabular-nums bg-white"
                          />
                        ) : (
                          <p className="font-medium text-[#171717]">{item.quantity}</p>
                        )}
                        {qtyModified && (
                          <p className="text-[10px] text-amber-700 mt-0.5">Req: {origQty}</p>
                        )}
                      </div>

                      <div>
                        <label className="block text-[11px] text-[#77736D] mb-1">Unit (₹)</label>
                        {canEditPricing ? (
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
                            placeholder="0.00"
                            className="w-full h-8 px-2 border border-[#EAE8E2] rounded-md text-xs tabular-nums bg-white"
                          />
                        ) : (
                          <p className="font-medium text-[#171717]">
                            {item.unit_price ? formatINR(item.unit_price) : '-'}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="block text-[11px] text-[#77736D] mb-1">Disc (%)</label>
                        {canEditPricing ? (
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
                            className="w-full h-8 px-2 border border-[#EAE8E2] rounded-md text-xs tabular-nums bg-white"
                          />
                        ) : (
                          <p className="font-medium text-[#171717]">
                            {item.discount_percentage || 0}%
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#EAE8E2] text-xs">
                      <span className="text-[#6B6760]">Line Total</span>
                      <span className="font-semibold text-[#171717] tabular-nums">
                        {calc && calc.net_amount > 0 ? formatINR(calc.net_amount) : '-'}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </>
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
    </section>
  )
}
