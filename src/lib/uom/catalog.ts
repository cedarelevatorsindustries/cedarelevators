export type MeasurementCategory =
  | 'count'
  | 'length'
  | 'weight'
  | 'volume'
  | 'area'
  | 'packaging'

export type UomUnitId =
  | 'pcs'
  | 'set'
  | 'pair'
  | 'box'
  | 'm'
  | 'mm'
  | 'ft'
  | 'in'
  | 'g'
  | 'kg'
  | 't'
  | 'ml'
  | 'l'
  | 'm2'
  | 'ft2'
  | 'roll'
  | 'coil'
  | 'bundle'
  | 'pack'
  | 'container'

export type InventoryTrackingMode =
  | 'variable_measurement'
  | 'fixed_packaging'
  | 'packaged_purchase_variable_sale'
  | 'quotation_only'

export type UomConfigStatus = 'pending_review' | 'verified'

export interface UomUnitDefinition {
  id: UomUnitId
  category: MeasurementCategory
  symbol: string
  label: string
  pluralLabel: string
  allowsFractional: boolean
}

export interface ProductUomConfig {
  uom_config_status: UomConfigStatus
  measurement_category: MeasurementCategory
  base_unit_id: UomUnitId
  purchase_unit_id: UomUnitId
  selling_unit_id: UomUnitId
  purchase_conversion_factor: number
  selling_conversion_factor: number
  price_basis_unit_id: UomUnitId
  quantity_precision: number
  minimum_order_quantity: number
  quantity_increment: number
  inventory_tracking_mode: InventoryTrackingMode
  allow_fractional_quantity: boolean
  track_inventory?: boolean
}

export const UOM_UNITS: Record<UomUnitId, UomUnitDefinition> = {
  // Count
  pcs: { id: 'pcs', category: 'count', symbol: 'pcs', label: 'Piece', pluralLabel: 'Pieces', allowsFractional: false },
  set: { id: 'set', category: 'count', symbol: 'set', label: 'Set', pluralLabel: 'Sets', allowsFractional: false },
  pair: { id: 'pair', category: 'count', symbol: 'pair', label: 'Pair', pluralLabel: 'Pairs', allowsFractional: false },
  box: { id: 'box', category: 'count', symbol: 'box', label: 'Box', pluralLabel: 'Boxes', allowsFractional: false },
  // Length
  m: { id: 'm', category: 'length', symbol: 'm', label: 'Metre', pluralLabel: 'Metres', allowsFractional: true },
  mm: { id: 'mm', category: 'length', symbol: 'mm', label: 'Millimetre', pluralLabel: 'Millimetres', allowsFractional: true },
  ft: { id: 'ft', category: 'length', symbol: 'ft', label: 'Foot', pluralLabel: 'Feet', allowsFractional: true },
  in: { id: 'in', category: 'length', symbol: 'in', label: 'Inch', pluralLabel: 'Inches', allowsFractional: true },
  // Weight
  g: { id: 'g', category: 'weight', symbol: 'g', label: 'Gram', pluralLabel: 'Grams', allowsFractional: true },
  kg: { id: 'kg', category: 'weight', symbol: 'kg', label: 'Kilogram', pluralLabel: 'Kilograms', allowsFractional: true },
  t: { id: 't', category: 'weight', symbol: 't', label: 'Tonne', pluralLabel: 'Tonnes', allowsFractional: true },
  // Volume
  ml: { id: 'ml', category: 'volume', symbol: 'ml', label: 'Millilitre', pluralLabel: 'Millilitres', allowsFractional: true },
  l: { id: 'l', category: 'volume', symbol: 'L', label: 'Litre', pluralLabel: 'Litres', allowsFractional: true },
  // Area
  m2: { id: 'm2', category: 'area', symbol: 'm²', label: 'Square metre', pluralLabel: 'Square metres', allowsFractional: true },
  ft2: { id: 'ft2', category: 'area', symbol: 'ft²', label: 'Square foot', pluralLabel: 'Square feet', allowsFractional: true },
  // Packaging
  roll: { id: 'roll', category: 'packaging', symbol: 'roll', label: 'Roll', pluralLabel: 'Rolls', allowsFractional: false },
  coil: { id: 'coil', category: 'packaging', symbol: 'coil', label: 'Coil', pluralLabel: 'Coils', allowsFractional: false },
  bundle: { id: 'bundle', category: 'packaging', symbol: 'bundle', label: 'Bundle', pluralLabel: 'Bundles', allowsFractional: false },
  pack: { id: 'pack', category: 'packaging', symbol: 'pack', label: 'Pack', pluralLabel: 'Packs', allowsFractional: false },
  container: { id: 'container', category: 'packaging', symbol: 'container', label: 'Container', pluralLabel: 'Containers', allowsFractional: false },
}

export const PACKAGING_OR_CONTAINER_UNITS = new Set<UomUnitId>([
  'roll',
  'coil',
  'bundle',
  'pack',
  'container',
  'box',
  'set',
  'pair',
])

export const DEFAULT_PRODUCT_UOM_CONFIG: ProductUomConfig = {
  uom_config_status: 'verified',
  measurement_category: 'count',
  base_unit_id: 'pcs',
  purchase_unit_id: 'pcs',
  selling_unit_id: 'pcs',
  purchase_conversion_factor: 1,
  selling_conversion_factor: 1,
  price_basis_unit_id: 'pcs',
  quantity_precision: 0,
  minimum_order_quantity: 1,
  quantity_increment: 1,
  inventory_tracking_mode: 'variable_measurement',
  allow_fractional_quantity: false,
  track_inventory: true,
}

export function isValidUomUnitId(id: string): id is UomUnitId {
  return Object.prototype.hasOwnProperty.call(UOM_UNITS, id)
}

export function getUomUnit(id: string | null | undefined): UomUnitDefinition | null {
  if (!id || !isValidUomUnitId(id)) return null
  return UOM_UNITS[id]
}

export function getUnitsForCategory(category: MeasurementCategory): UomUnitDefinition[] {
  return Object.values(UOM_UNITS).filter((u) => u.category === category)
}

/**
 * Checks whether a purchase or selling unit is compatible with the product's
 * measurement category and base unit.
 * - Same physical category (e.g. length -> m, mm, ft) is compatible.
 * - Packaging/container units (coil, roll, box, container, etc.) are compatible
 *   with any category when converted via an explicit conversion factor.
 * - Incompatible physical dimensions (e.g. length vs weight, volume vs count) are rejected.
 */
export function isUnitCompatibleWithCategory(
  measurementCategory: MeasurementCategory,
  unitId: string
): boolean {
  const unit = getUomUnit(unitId)
  if (!unit) return false
  if (unit.category === measurementCategory) return true
  if (PACKAGING_OR_CONTAINER_UNITS.has(unit.id)) return true
  return false
}

export function formatUomQuantity(
  quantity: number,
  unitId: string | null | undefined,
  precision = 2
): string {
  const unit = getUomUnit(unitId)
  const safeQty = Number.isFinite(quantity) ? quantity : 0
  const clampedPrecision = Math.min(4, Math.max(0, Math.floor(precision)))
  const formatted =
    clampedPrecision === 0
      ? Math.round(safeQty).toLocaleString('en-IN')
      : safeQty.toLocaleString('en-IN', {
          minimumFractionDigits: 0,
          maximumFractionDigits: clampedPrecision,
        })
  return unit ? `${formatted} ${unit.symbol}` : formatted
}
