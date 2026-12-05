export type StockStatusCode = 'not_tracked' | 'out_of_stock' | 'low_stock' | 'in_stock'

export interface StockStatusInput {
  trackInventory?: boolean | null
  quantity?: number | null
  lowStockThreshold?: number | null
}

export interface StockStatusResult {
  status: StockStatusCode
  label: 'Not Tracked' | 'Out of Stock' | 'Low Stock' | 'In Stock'
  isTracked: boolean
  quantity: number | null
  threshold: number
  badgeClassName: string
  dotClassName: string
}

export const DEFAULT_LOW_STOCK_THRESHOLD = 5

/**
 * Shared stock-status calculation used across PLP, PDP, and Admin Quotation Detail.
 *
 * Rules:
 * - trackInventory === false -> Not Tracked (never represented as verified 0 stock)
 * - quantity <= 0 -> Out of Stock
 * - 0 < quantity <= threshold -> Low Stock (handles threshold = 0 correctly)
 * - quantity > threshold -> In Stock
 */
export function calculateStockStatus({
  trackInventory,
  quantity,
  lowStockThreshold,
}: StockStatusInput): StockStatusResult {
  const isTracked = trackInventory !== false
  const parsedThreshold =
    typeof lowStockThreshold === 'number' && Number.isFinite(lowStockThreshold)
      ? Math.max(0, Math.floor(lowStockThreshold))
      : DEFAULT_LOW_STOCK_THRESHOLD

  if (!isTracked) {
    return {
      status: 'not_tracked',
      label: 'Not Tracked',
      isTracked: false,
      quantity: null,
      threshold: parsedThreshold,
      badgeClassName: 'bg-gray-100 text-gray-600 border-gray-200',
      dotClassName: 'bg-gray-400',
    }
  }

  const safeQty =
    typeof quantity === 'number' && Number.isFinite(quantity)
      ? Math.max(0, Math.floor(quantity))
      : 0

  if (safeQty === 0) {
    return {
      status: 'out_of_stock',
      label: 'Out of Stock',
      isTracked: true,
      quantity: 0,
      threshold: parsedThreshold,
      badgeClassName: 'bg-red-50 text-red-700 border-red-200',
      dotClassName: 'bg-red-500',
    }
  }

  if (safeQty <= parsedThreshold) {
    return {
      status: 'low_stock',
      label: 'Low Stock',
      isTracked: true,
      quantity: safeQty,
      threshold: parsedThreshold,
      badgeClassName: 'bg-amber-50 text-amber-700 border-amber-200',
      dotClassName: 'bg-amber-500',
    }
  }

  return {
    status: 'in_stock',
    label: 'In Stock',
    isTracked: true,
    quantity: safeQty,
    threshold: parsedThreshold,
    badgeClassName: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClassName: 'bg-emerald-500',
  }
}
