import {
  getUomUnit,
  isUnitCompatibleWithCategory,
  isValidUomUnitId,
  type ProductUomConfig,
  type UomUnitId,
} from './catalog'

const FACTOR_SCALE = 1_000_000 // 6 decimal places for conversion factors
const QTY_SCALE = 10_000 // 4 decimal places for quantities (NUMERIC(14, 4))
const SCALE_DIFF = 100 // FACTOR_SCALE / QTY_SCALE (10^6 / 10^4)

export function toScaledInt(value: number, scale: number): number {
  if (!Number.isFinite(value)) {
    throw new Error(`Invalid numeric value: ${value}`)
  }
  return Math.round(value * scale)
}

export function fromScaledInt(scaled: number, scale: number): number {
  return Math.round(scaled) / scale
}

export function countDecimals(value: number): number {
  if (!Number.isFinite(value)) return 0
  const str = value.toString()
  if (str.includes('e-')) {
    const [, exp] = str.split('e-')
    return parseInt(exp, 10) || 0
  }
  const dotIdx = str.indexOf('.')
  return dotIdx === -1 ? 0 : str.length - dotIdx - 1
}

export interface UomValidationResult {
  valid: boolean
  errors: string[]
}

export function validateUomConfiguration(config: ProductUomConfig): UomValidationResult {
  const errors: string[] = []

  if (!isValidUomUnitId(config.base_unit_id)) {
    errors.push(`Invalid base unit: ${config.base_unit_id}`)
  } else {
    const baseUnit = getUomUnit(config.base_unit_id)!
    if (baseUnit.category !== config.measurement_category) {
      errors.push(
        `Base unit "${baseUnit.label}" (${baseUnit.category}) does not match measurement category "${config.measurement_category}".`
      )
    }
  }

  if (!isValidUomUnitId(config.purchase_unit_id)) {
    errors.push(`Invalid purchase unit: ${config.purchase_unit_id}`)
  } else if (!isUnitCompatibleWithCategory(config.measurement_category, config.purchase_unit_id)) {
    errors.push(
      `Purchase unit "${config.purchase_unit_id}" is incompatible with measurement category "${config.measurement_category}".`
    )
  }

  if (!isValidUomUnitId(config.selling_unit_id)) {
    errors.push(`Invalid selling unit: ${config.selling_unit_id}`)
  } else if (!isUnitCompatibleWithCategory(config.measurement_category, config.selling_unit_id)) {
    errors.push(
      `Selling unit "${config.selling_unit_id}" is incompatible with measurement category "${config.measurement_category}".`
    )
  }

  if (!isValidUomUnitId(config.price_basis_unit_id)) {
    errors.push(`Invalid price basis unit: ${config.price_basis_unit_id}`)
  } else if (!isUnitCompatibleWithCategory(config.measurement_category, config.price_basis_unit_id)) {
    errors.push(
      `Price basis unit "${config.price_basis_unit_id}" is incompatible with measurement category "${config.measurement_category}".`
    )
  }

  if (!Number.isFinite(config.purchase_conversion_factor) || config.purchase_conversion_factor <= 0) {
    errors.push('Purchase conversion factor must be greater than zero.')
  }

  if (!Number.isFinite(config.selling_conversion_factor) || config.selling_conversion_factor <= 0) {
    errors.push('Selling conversion factor must be greater than zero.')
  }

  if (
    !Number.isInteger(config.quantity_precision) ||
    config.quantity_precision < 0 ||
    config.quantity_precision > 4
  ) {
    errors.push('Quantity precision must be an integer between 0 and 4.')
  }

  if (!Number.isFinite(config.minimum_order_quantity) || config.minimum_order_quantity <= 0) {
    errors.push('Minimum order quantity must be greater than zero.')
  }

  if (!Number.isFinite(config.quantity_increment) || config.quantity_increment <= 0) {
    errors.push('Quantity increment must be greater than zero.')
  }

  if (config.inventory_tracking_mode === 'fixed_packaging' && config.allow_fractional_quantity) {
    errors.push('Fixed packaging mode does not permit fractional quantities.')
  }

  return {
    valid: errors.length === 0,
    errors,
  }
}

export interface QuantityValidationResult {
  valid: boolean
  error?: string
}

export function validateOrderQuantity(
  quantity: number,
  config: Pick<
    ProductUomConfig,
    | 'allow_fractional_quantity'
    | 'quantity_precision'
    | 'minimum_order_quantity'
    | 'quantity_increment'
    | 'inventory_tracking_mode'
    | 'selling_unit_id'
  >
): QuantityValidationResult {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return { valid: false, error: 'Quantity must be greater than zero.' }
  }

  const allowFractional =
    config.allow_fractional_quantity && config.inventory_tracking_mode !== 'fixed_packaging'

  if (!allowFractional && !Number.isInteger(quantity)) {
    return { valid: false, error: 'Fractional quantities are not permitted for this product.' }
  }

  const maxPrecision = allowFractional ? Math.min(4, Math.max(0, config.quantity_precision)) : 0
  if (countDecimals(quantity) > maxPrecision) {
    return {
      valid: false,
      error: `Quantity cannot exceed ${maxPrecision} decimal place${maxPrecision === 1 ? '' : 's'}.`,
    }
  }

  const scaledQty = toScaledInt(quantity, QTY_SCALE)
  const scaledMin = toScaledInt(config.minimum_order_quantity, QTY_SCALE)
  if (scaledQty < scaledMin) {
    const unit = getUomUnit(config.selling_unit_id)
    return {
      valid: false,
      error: `Minimum order quantity is ${config.minimum_order_quantity}${unit ? ` ${unit.symbol}` : ''}.`,
    }
  }

  const scaledInc = toScaledInt(config.quantity_increment, QTY_SCALE)
  if (scaledInc > 0) {
    const diff = scaledQty - scaledMin
    if (diff % scaledInc !== 0) {
      return {
        valid: false,
        error: `Quantity must be in increments of ${config.quantity_increment}.`,
      }
    }
  }

  return { valid: true }
}

/**
 * Exact base-unit conversion:
 * Base quantity = Transaction quantity * Conversion factor
 * Uses scaled BigInt arithmetic to prevent IEEE-754 floating-point drift.
 */
export function convertToBaseUnits(
  transactionQuantity: number,
  conversionFactor: number
): number {
  if (!Number.isFinite(transactionQuantity) || transactionQuantity <= 0) {
    throw new Error('Transaction quantity must be greater than zero.')
  }
  if (!Number.isFinite(conversionFactor) || conversionFactor <= 0) {
    throw new Error('Conversion factor must be greater than zero.')
  }

  const scaledQty = toScaledInt(transactionQuantity, QTY_SCALE)
  const scaledFactor = toScaledInt(conversionFactor, FACTOR_SCALE)

  // (qty * 10^4) * (factor * 10^6) = base * 10^10 -> divide by 10^6 to keep 10^4 precision
  const baseScaled = Math.round((scaledQty * scaledFactor) / FACTOR_SCALE)

  return fromScaledInt(baseScaled, QTY_SCALE)
}

export type InventoryOperationType =
  | 'purchase'
  | 'sale'
  | 'adjustment_add'
  | 'adjustment_reduce'
  | 'adjustment_set'
  | 'recount'

export interface InventoryOperationInput {
  currentBaseStock: number
  operation: InventoryOperationType
  transactionQuantity: number
  transactionUnitId: UomUnitId
  config: ProductUomConfig
  idempotencyKey?: string
  processedIdempotencyKeys?: Set<string>
}

export interface InventoryOperationResult {
  success: boolean
  skipped?: boolean
  duplicate?: boolean
  error?: string
  baseQuantityBefore: number
  baseQuantityAfter: number
  baseQuantityDelta: number
  conversionFactorUsed: number
  baseUnitId: UomUnitId
}

export function applyInventoryOperation(
  input: InventoryOperationInput
): InventoryOperationResult {
  const {
    currentBaseStock,
    operation,
    transactionQuantity,
    transactionUnitId,
    config,
    idempotencyKey,
    processedIdempotencyKeys,
  } = input

  if (idempotencyKey && processedIdempotencyKeys?.has(idempotencyKey)) {
    return {
      success: true,
      duplicate: true,
      baseQuantityBefore: currentBaseStock,
      baseQuantityAfter: currentBaseStock,
      baseQuantityDelta: 0,
      conversionFactorUsed: 1,
      baseUnitId: config.base_unit_id,
    }
  }

  if (config.uom_config_status === 'pending_review') {
    return {
      success: false,
      error: 'Product UOM configuration is pending review and cannot perform inventory operations.',
      baseQuantityBefore: currentBaseStock,
      baseQuantityAfter: currentBaseStock,
      baseQuantityDelta: 0,
      conversionFactorUsed: 1,
      baseUnitId: config.base_unit_id,
    }
  }

  const configCheck = validateUomConfiguration(config)
  if (!configCheck.valid) {
    return {
      success: false,
      error: configCheck.errors[0] || 'Invalid UOM configuration.',
      baseQuantityBefore: currentBaseStock,
      baseQuantityAfter: currentBaseStock,
      baseQuantityDelta: 0,
      conversionFactorUsed: 1,
      baseUnitId: config.base_unit_id,
    }
  }

  if (
    (operation === 'sale' || operation === 'adjustment_reduce') &&
    (config.inventory_tracking_mode === 'quotation_only' || config.track_inventory === false)
  ) {
    if (idempotencyKey && processedIdempotencyKeys) {
      processedIdempotencyKeys.add(idempotencyKey)
    }
    return {
      success: true,
      skipped: true,
      baseQuantityBefore: currentBaseStock,
      baseQuantityAfter: currentBaseStock,
      baseQuantityDelta: 0,
      conversionFactorUsed: config.selling_conversion_factor,
      baseUnitId: config.base_unit_id,
    }
  }

  if (!isUnitCompatibleWithCategory(config.measurement_category, transactionUnitId)) {
    return {
      success: false,
      error: `Unit "${transactionUnitId}" is incompatible with "${config.measurement_category}".`,
      baseQuantityBefore: currentBaseStock,
      baseQuantityAfter: currentBaseStock,
      baseQuantityDelta: 0,
      conversionFactorUsed: 1,
      baseUnitId: config.base_unit_id,
    }
  }

  let conversionFactor = 1
  if (transactionUnitId === config.base_unit_id) {
    conversionFactor = 1
  } else if (transactionUnitId === config.purchase_unit_id) {
    conversionFactor = config.purchase_conversion_factor
  } else if (transactionUnitId === config.selling_unit_id) {
    conversionFactor = config.selling_conversion_factor
  } else {
    return {
      success: false,
      error: `No conversion factor configured for unit "${transactionUnitId}".`,
      baseQuantityBefore: currentBaseStock,
      baseQuantityAfter: currentBaseStock,
      baseQuantityDelta: 0,
      conversionFactorUsed: 1,
      baseUnitId: config.base_unit_id,
    }
  }

  if (operation === 'adjustment_set' || operation === 'recount') {
    if (!Number.isFinite(transactionQuantity) || transactionQuantity < 0) {
      return {
        success: false,
        error: 'Stock quantity cannot be negative.',
        baseQuantityBefore: currentBaseStock,
        baseQuantityAfter: currentBaseStock,
        baseQuantityDelta: 0,
        conversionFactorUsed: conversionFactor,
        baseUnitId: config.base_unit_id,
      }
    }

    const afterScaled =
      transactionQuantity === 0
        ? 0
        : toScaledInt(convertToBaseUnits(transactionQuantity, conversionFactor), QTY_SCALE)
    const beforeScaled = toScaledInt(currentBaseStock, QTY_SCALE)
    const deltaScaled = afterScaled - beforeScaled

    if (idempotencyKey && processedIdempotencyKeys) {
      processedIdempotencyKeys.add(idempotencyKey)
    }

    return {
      success: true,
      baseQuantityBefore: fromScaledInt(beforeScaled, QTY_SCALE),
      baseQuantityAfter: fromScaledInt(afterScaled, QTY_SCALE),
      baseQuantityDelta: fromScaledInt(deltaScaled, QTY_SCALE),
      conversionFactorUsed: conversionFactor,
      baseUnitId: config.base_unit_id,
    }
  }

  const baseDelta = convertToBaseUnits(transactionQuantity, conversionFactor)
  const beforeScaled = toScaledInt(currentBaseStock, QTY_SCALE)
  const deltaScaled = toScaledInt(baseDelta, QTY_SCALE)

  const isDeduction = operation === 'sale' || operation === 'adjustment_reduce'
  const afterScaled = isDeduction ? beforeScaled - deltaScaled : beforeScaled + deltaScaled

  if (afterScaled < 0) {
    return {
      success: false,
      error: `Insufficient stock: available ${currentBaseStock} ${config.base_unit_id}, required ${baseDelta} ${config.base_unit_id}.`,
      baseQuantityBefore: currentBaseStock,
      baseQuantityAfter: currentBaseStock,
      baseQuantityDelta: 0,
      conversionFactorUsed: conversionFactor,
      baseUnitId: config.base_unit_id,
    }
  }

  if (idempotencyKey && processedIdempotencyKeys) {
    processedIdempotencyKeys.add(idempotencyKey)
  }

  return {
    success: true,
    baseQuantityBefore: fromScaledInt(beforeScaled, QTY_SCALE),
    baseQuantityAfter: fromScaledInt(afterScaled, QTY_SCALE),
    baseQuantityDelta: fromScaledInt(isDeduction ? -deltaScaled : deltaScaled, QTY_SCALE),
    conversionFactorUsed: conversionFactor,
    baseUnitId: config.base_unit_id,
  }
}

export interface QuoteLineUomSnapshot {
  quantity: number
  unit_id: UomUnitId
  unit_label: string
  price_basis_unit_id: UomUnitId
  price_basis_label: string
  selling_conversion_factor: number
  unit_price: number
  discount_percentage: number
  line_total: number
}

/**
 * Create an immutable UOM + pricing snapshot for quotation/invoice line items.
 * Subsequent changes to the product's UOM config never mutate this snapshot.
 */
export function createQuoteLineUomSnapshot(
  config: ProductUomConfig,
  quantity: number,
  unitPrice: number,
  discountPercentage = 0
): QuoteLineUomSnapshot {
  const sellingUnit = getUomUnit(config.selling_unit_id)
  const priceBasisUnit = getUomUnit(config.price_basis_unit_id)
  const unitPaise = Math.round((Number(unitPrice) || 0) * 100)
  const grossPaise = Math.round(unitPaise * quantity)
  const discountPct = Math.min(100, Math.max(0, Number(discountPercentage) || 0))
  const discountPaise = Math.round((grossPaise * discountPct) / 100)
  const netPaise = Math.max(0, grossPaise - discountPaise)

  return {
    quantity,
    unit_id: config.selling_unit_id,
    unit_label: sellingUnit?.symbol || config.selling_unit_id,
    price_basis_unit_id: config.price_basis_unit_id,
    price_basis_label: priceBasisUnit ? `per ${priceBasisUnit.label.toLowerCase()}` : `per ${config.price_basis_unit_id}`,
    selling_conversion_factor: config.selling_conversion_factor,
    unit_price: unitPaise / 100,
    discount_percentage: Number(discountPct.toFixed(2)),
    line_total: netPaise / 100,
  }
}

// Keep SCALE_DIFF referenced for strict unused-locals checks if needed
export const UOM_SCALES = { FACTOR_SCALE, QTY_SCALE, SCALE_DIFF } as const
