import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PRODUCT_UOM_CONFIG,
  applyInventoryOperation,
  convertToBaseUnits,
  createQuoteLineUomSnapshot,
  formatUomQuantity,
  validateOrderQuantity,
  validateUomConfiguration,
  type ProductUomConfig,
} from '../index'

const ELECTRICAL_WIRE_CONFIG: ProductUomConfig = {
  uom_config_status: 'verified',
  measurement_category: 'length',
  base_unit_id: 'm',
  purchase_unit_id: 'coil',
  selling_unit_id: 'm',
  purchase_conversion_factor: 500,
  selling_conversion_factor: 1,
  price_basis_unit_id: 'm',
  quantity_precision: 2,
  minimum_order_quantity: 1,
  quantity_increment: 0.5,
  inventory_tracking_mode: 'packaged_purchase_variable_sale',
  allow_fractional_quantity: true,
  track_inventory: true,
}

const HYDRAULIC_OIL_CONFIG: ProductUomConfig = {
  uom_config_status: 'verified',
  measurement_category: 'volume',
  base_unit_id: 'l',
  purchase_unit_id: 'container',
  selling_unit_id: 'l',
  purchase_conversion_factor: 20,
  selling_conversion_factor: 1,
  price_basis_unit_id: 'l',
  quantity_precision: 2,
  minimum_order_quantity: 1,
  quantity_increment: 0.25,
  inventory_tracking_mode: 'packaged_purchase_variable_sale',
  allow_fractional_quantity: true,
  track_inventory: true,
}

const SPARE_PART_BOX_CONFIG: ProductUomConfig = {
  uom_config_status: 'verified',
  measurement_category: 'count',
  base_unit_id: 'pcs',
  purchase_unit_id: 'box',
  selling_unit_id: 'pcs',
  purchase_conversion_factor: 100,
  selling_conversion_factor: 1,
  price_basis_unit_id: 'pcs',
  quantity_precision: 0,
  minimum_order_quantity: 1,
  quantity_increment: 1,
  inventory_tracking_mode: 'packaged_purchase_variable_sale',
  allow_fractional_quantity: false,
  track_inventory: true,
}

describe('UOM & Inventory Conversion Engine (Phase 3)', () => {
  it('1-4. converts 1 coil (500 m), 2 coils (1,000 m), deducts 125.5 m, leaving 874.5 m', () => {
    expect(convertToBaseUnits(1, 500)).toBe(500)
    expect(convertToBaseUnits(2, 500)).toBe(1000)

    const purchase = applyInventoryOperation({
      currentBaseStock: 0,
      operation: 'purchase',
      transactionQuantity: 2,
      transactionUnitId: 'coil',
      config: ELECTRICAL_WIRE_CONFIG,
    })
    expect(purchase.success).toBe(true)
    expect(purchase.baseQuantityAfter).toBe(1000)

    const sale = applyInventoryOperation({
      currentBaseStock: purchase.baseQuantityAfter,
      operation: 'sale',
      transactionQuantity: 125.5,
      transactionUnitId: 'm',
      config: ELECTRICAL_WIRE_CONFIG,
    })
    expect(sale.success).toBe(true)
    expect(sale.baseQuantityDelta).toBe(-125.5)
    expect(sale.baseQuantityAfter).toBe(874.5)
  })

  it('5-6. converts 20 L container to litres and deducts 5 L leaving 15 L', () => {
    const purchase = applyInventoryOperation({
      currentBaseStock: 0,
      operation: 'purchase',
      transactionQuantity: 1,
      transactionUnitId: 'container',
      config: HYDRAULIC_OIL_CONFIG,
    })
    expect(purchase.success).toBe(true)
    expect(purchase.baseQuantityAfter).toBe(20)

    const sale = applyInventoryOperation({
      currentBaseStock: purchase.baseQuantityAfter,
      operation: 'sale',
      transactionQuantity: 5,
      transactionUnitId: 'l',
      config: HYDRAULIC_OIL_CONFIG,
    })
    expect(sale.success).toBe(true)
    expect(sale.baseQuantityAfter).toBe(15)
  })

  it('7-8. converts 100-piece box to 100 pcs and deducts 25 pcs leaving 75 pcs', () => {
    const purchase = applyInventoryOperation({
      currentBaseStock: 0,
      operation: 'purchase',
      transactionQuantity: 1,
      transactionUnitId: 'box',
      config: SPARE_PART_BOX_CONFIG,
    })
    expect(purchase.success).toBe(true)
    expect(purchase.baseQuantityAfter).toBe(100)

    const sale = applyInventoryOperation({
      currentBaseStock: purchase.baseQuantityAfter,
      operation: 'sale',
      transactionQuantity: 25,
      transactionUnitId: 'pcs',
      config: SPARE_PART_BOX_CONFIG,
    })
    expect(sale.success).toBe(true)
    expect(sale.baseQuantityAfter).toBe(75)
  })

  it('9. validates fractional quantities according to product rules', () => {
    expect(validateOrderQuantity(12.5, ELECTRICAL_WIRE_CONFIG).valid).toBe(true)
    expect(validateOrderQuantity(12.5, SPARE_PART_BOX_CONFIG).valid).toBe(false)
    expect(
      validateOrderQuantity(1.5, {
        ...ELECTRICAL_WIRE_CONFIG,
        inventory_tracking_mode: 'fixed_packaging',
      }).valid
    ).toBe(false)
  })

  it('10. enforces minimum order quantity', () => {
    const res = validateOrderQuantity(2, {
      ...ELECTRICAL_WIRE_CONFIG,
      minimum_order_quantity: 5,
    })
    expect(res.valid).toBe(false)
    expect(res.error).toContain('Minimum order quantity')
  })

  it('11. enforces quantity increment', () => {
    expect(validateOrderQuantity(1.5, ELECTRICAL_WIRE_CONFIG).valid).toBe(true)
    expect(validateOrderQuantity(1.3, { ...ELECTRICAL_WIRE_CONFIG, quantity_precision: 2 }).valid).toBe(false)
  })

  it('12. enforces decimal precision', () => {
    expect(validateOrderQuantity(12.75, { ...HYDRAULIC_OIL_CONFIG, quantity_increment: 0.01 }).valid).toBe(true)
    expect(validateOrderQuantity(12.755, { ...HYDRAULIC_OIL_CONFIG, quantity_increment: 0.001 }).valid).toBe(false)
  })

  it('13. rejects incompatible units across physical categories', () => {
    const badConfig: ProductUomConfig = {
      ...ELECTRICAL_WIRE_CONFIG,
      selling_unit_id: 'kg', // Weight is incompatible with Length
    }
    const validation = validateUomConfiguration(badConfig)
    expect(validation.valid).toBe(false)
    expect(validation.errors.some((e) => e.toLowerCase().includes('incompatible'))).toBe(true)
  })

  it('14. rejects zero and negative conversion factors', () => {
    expect(validateUomConfiguration({ ...ELECTRICAL_WIRE_CONFIG, purchase_conversion_factor: 0 }).valid).toBe(false)
    expect(validateUomConfiguration({ ...ELECTRICAL_WIRE_CONFIG, selling_conversion_factor: -2 }).valid).toBe(false)
    expect(() => convertToBaseUnits(10, 0)).toThrow()
    expect(() => convertToBaseUnits(10, -1)).toThrow()
  })

  it('15. rejects insufficient stock without mutating inventory', () => {
    const res = applyInventoryOperation({
      currentBaseStock: 100,
      operation: 'sale',
      transactionQuantity: 150,
      transactionUnitId: 'm',
      config: ELECTRICAL_WIRE_CONFIG,
    })
    expect(res.success).toBe(false)
    expect(res.baseQuantityAfter).toBe(100)
    expect(res.error).toContain('Insufficient stock')
  })

  it('16. prevents negative stock under sequential/concurrent deductions', () => {
    let stock = 100
    const tx1 = applyInventoryOperation({
      currentBaseStock: stock,
      operation: 'sale',
      transactionQuantity: 60,
      transactionUnitId: 'm',
      config: ELECTRICAL_WIRE_CONFIG,
    })
    expect(tx1.success).toBe(true)
    stock = tx1.baseQuantityAfter

    const tx2 = applyInventoryOperation({
      currentBaseStock: stock,
      operation: 'sale',
      transactionQuantity: 60,
      transactionUnitId: 'm',
      config: ELECTRICAL_WIRE_CONFIG,
    })
    expect(tx2.success).toBe(false)
    expect(stock).toBe(40)
  })

  it('17. enforces idempotency for duplicate transactions', () => {
    const processed = new Set<string>()
    const first = applyInventoryOperation({
      currentBaseStock: 500,
      operation: 'sale',
      transactionQuantity: 50,
      transactionUnitId: 'm',
      config: ELECTRICAL_WIRE_CONFIG,
      idempotencyKey: 'inv-item-001',
      processedIdempotencyKeys: processed,
    })
    expect(first.success).toBe(true)
    expect(first.baseQuantityAfter).toBe(450)

    const duplicate = applyInventoryOperation({
      currentBaseStock: first.baseQuantityAfter,
      operation: 'sale',
      transactionQuantity: 50,
      transactionUnitId: 'm',
      config: ELECTRICAL_WIRE_CONFIG,
      idempotencyKey: 'inv-item-001',
      processedIdempotencyKeys: processed,
    })
    expect(duplicate.success).toBe(true)
    expect(duplicate.duplicate).toBe(true)
    expect(duplicate.baseQuantityAfter).toBe(450)
  })

  it('18-19. preserves historical quotation UOM snapshots even if product config changes later', () => {
    const mutableConfig: ProductUomConfig = { ...ELECTRICAL_WIRE_CONFIG }
    const snapshot = createQuoteLineUomSnapshot(mutableConfig, 125.5, 25, 0)

    expect(snapshot.unit_id).toBe('m')
    expect(snapshot.unit_label).toBe('m')
    expect(snapshot.price_basis_label).toBe('per metre')
    expect(snapshot.line_total).toBe(3137.5)

    // Mutate product config afterwards
    mutableConfig.selling_unit_id = 'coil'
    mutableConfig.selling_conversion_factor = 500
    mutableConfig.price_basis_unit_id = 'coil'

    expect(snapshot.unit_id).toBe('m')
    expect(snapshot.selling_conversion_factor).toBe(1)
    expect(snapshot.price_basis_label).toBe('per metre')
    expect(snapshot.line_total).toBe(3137.5)
  })

  it('20. skips inventory deduction in quotation_only mode', () => {
    const res = applyInventoryOperation({
      currentBaseStock: 0,
      operation: 'sale',
      transactionQuantity: 25,
      transactionUnitId: 'm',
      config: {
        ...ELECTRICAL_WIRE_CONFIG,
        inventory_tracking_mode: 'quotation_only',
      },
    })
    expect(res.success).toBe(true)
    expect(res.skipped).toBe(true)
    expect(res.baseQuantityAfter).toBe(0)
  })

  it('blocks legacy pending_review products from inventory-sensitive operations', () => {
    const legacyPending: ProductUomConfig = {
      ...DEFAULT_PRODUCT_UOM_CONFIG,
      uom_config_status: 'pending_review',
    }
    const res = applyInventoryOperation({
      currentBaseStock: 100,
      operation: 'sale',
      transactionQuantity: 5,
      transactionUnitId: 'pcs',
      config: legacyPending,
    })
    expect(res.success).toBe(false)
    expect(res.error).toContain('pending review')
  })

  it('formats quantities cleanly with canonical unit symbols', () => {
    expect(formatUomQuantity(125.5, 'm', 2)).toBe('125.5 m')
    expect(formatUomQuantity(12.75, 'l', 2)).toBe('12.75 L')
    expect(formatUomQuantity(25, 'pcs', 0)).toBe('25 pcs')
  })
})
