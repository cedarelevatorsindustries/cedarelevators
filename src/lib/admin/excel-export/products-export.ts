import type { Product, ProductStatus } from '@/lib/types/products'
import {
  buildProductUrl,
  formatVariantAttributes,
  loadCatalogDataset,
} from './catalog-data'
import {
  addFormattedSheet,
  buildExportFilename,
  createCedarWorkbook,
  workbookToBuffer,
} from './workbook-builder'
import type { ExportResult } from './quotes-export'

export interface ProductsExportFilters {
  scope: 'all' | 'filtered'
  status?: ProductStatus | 'all'
  category_id?: string
  application_id?: string
  is_featured?: 'all' | 'featured' | 'non_featured'
  search?: string
}

export async function generateProductsExportWorkbook(
  filters: ProductsExportFilters
): Promise<ExportResult> {
  const dataset = await loadCatalogDataset()
  const applyFilters = filters.scope === 'filtered'
  const searchLower = applyFilters && filters.search?.trim() ? filters.search.trim().toLowerCase() : ''

  const filteredProducts = dataset.products.filter((product) => {
    if (!applyFilters) return true

    if (filters.status && filters.status !== 'all' && product.status !== filters.status) {
      return false
    }

    const catIds = dataset.productCategoryIds.get(product.id)
    if (filters.category_id && filters.category_id !== 'all') {
      const matchesCat =
        product.category_id === filters.category_id ||
        product.subcategory_id === filters.category_id ||
        product.category === filters.category_id ||
        Boolean(catIds?.has(filters.category_id))
      if (!matchesCat) return false
    }

    if (filters.application_id && filters.application_id !== 'all') {
      const matchesApp =
        product.application_id === filters.application_id ||
        Boolean(catIds?.has(filters.application_id))
      if (!matchesApp) return false
    }

    const featuredFlag = Boolean((product as Product & { is_featured?: boolean }).is_featured)
    if (filters.is_featured === 'featured' && !featuredFlag) return false
    if (filters.is_featured === 'non_featured' && featuredFlag) return false

    if (searchLower) {
      const variants = dataset.variantsByProductId.get(product.id) || []
      const matchesProduct =
        product.name.toLowerCase().includes(searchLower) ||
        (product.slug || '').toLowerCase().includes(searchLower) ||
        (product.sku || '').toLowerCase().includes(searchLower)
      const matchesVariant = variants.some((v) =>
        (v.sku || '').toLowerCase().includes(searchLower) ||
        (v.name || '').toLowerCase().includes(searchLower)
      )
      if (!matchesProduct && !matchesVariant) return false
    }

    return true
  })

  if (filteredProducts.length === 0) {
    return {
      buffer: Buffer.alloc(0),
      filename: buildExportFilename('Cedar_Products'),
      recordCount: 0,
    }
  }

  const productRows = filteredProducts.map((p) => {
    const names = dataset.productCategoryNames.get(p.id)
    const elevatorTypes = dataset.productElevatorTypes.get(p.id) || []
    const variants = dataset.variantsByProductId.get(p.id) || []
    const featuredFlag = Boolean((p as Product & { is_featured?: boolean }).is_featured)

    return {
      product_id: p.id,
      name: p.name,
      slug: p.slug,
      description: p.description || '',
      short_description: p.short_description || '',
      sku: p.sku || '',
      barcode: p.barcode || '',
      application: names?.applications.join(', ') || '',
      category: names?.categories.join(', ') || p.category || '',
      subcategory: names?.subcategories.join(', ') || '',
      elevator_types: elevatorTypes.join(', '),
      status: p.status,
      is_featured: featuredFlag,
      price: p.price ?? null,
      compare_at_price: p.compare_at_price ?? null,
      cost_per_item: p.cost_per_item ?? null,
      currency: 'INR',
      taxable: Boolean(p.taxable),
      stock_quantity: p.stock_quantity ?? 0,
      track_inventory: Boolean(p.track_inventory),
      variant_count: variants.length,
      product_url: buildProductUrl(p.slug),
      created_at: p.created_at,
      updated_at: p.updated_at,
    }
  })

  const variantRows: Array<Record<string, unknown>> = []
  for (const p of filteredProducts) {
    const variants = dataset.variantsByProductId.get(p.id) || []
    for (const v of variants) {
      variantRows.push({
        variant_id: v.id,
        parent_product_id: p.id,
        parent_product_name: p.name,
        parent_product_sku: p.sku || '',
        variant_name: v.name,
        variant_sku: v.sku || '',
        variant_attributes: formatVariantAttributes(v),
        variant_status: v.status,
        inventory_quantity: v.inventory_quantity ?? 0,
        price: v.price ?? null,
        compare_at_price: v.compare_at_price ?? null,
        barcode: v.barcode || '',
        weight: v.weight ?? null,
      })
    }
  }

  const workbook = createCedarWorkbook()

  addFormattedSheet(workbook, {
    name: 'Products',
    columns: [
      { key: 'product_id', header: 'Product ID', type: 'id', width: 38 },
      { key: 'name', header: 'Product Name', type: 'text', width: 32 },
      { key: 'slug', header: 'Handle / Slug', type: 'text', width: 28 },
      { key: 'sku', header: 'Product SKU', type: 'sku', width: 20 },
      { key: 'barcode', header: 'Barcode', type: 'sku', width: 18 },
      { key: 'application', header: 'Application', type: 'text', width: 22 },
      { key: 'category', header: 'Category', type: 'text', width: 24 },
      { key: 'subcategory', header: 'Subcategory', type: 'text', width: 24 },
      { key: 'elevator_types', header: 'Elevator Types', type: 'text', width: 24 },
      { key: 'status', header: 'Availability / Status', type: 'text', width: 18 },
      { key: 'is_featured', header: 'Featured Status', type: 'boolean', width: 16 },
      { key: 'price', header: 'Price', type: 'currency', width: 15 },
      { key: 'compare_at_price', header: 'Compare At Price', type: 'currency', width: 16 },
      { key: 'cost_per_item', header: 'Cost Per Item', type: 'currency', width: 15 },
      { key: 'currency', header: 'Currency', type: 'text', width: 10 },
      { key: 'taxable', header: 'Taxable', type: 'boolean', width: 10 },
      { key: 'stock_quantity', header: 'Stock Quantity', type: 'integer', width: 15 },
      { key: 'track_inventory', header: 'Track Inventory', type: 'boolean', width: 15 },
      { key: 'variant_count', header: 'Variant Count', type: 'integer', width: 14 },
      { key: 'short_description', header: 'Short Description', type: 'text', maxWidth: 44, wrapText: true },
      { key: 'description', header: 'Product Description', type: 'text', maxWidth: 48, wrapText: true },
      { key: 'product_url', header: 'Product URL', type: 'text', width: 40 },
      { key: 'created_at', header: 'Creation Date', type: 'date', width: 20 },
      { key: 'updated_at', header: 'Last Updated Date', type: 'date', width: 20 },
    ],
    rows: productRows,
  })

  addFormattedSheet(workbook, {
    name: 'Product Variants',
    columns: [
      { key: 'variant_id', header: 'Variant ID', type: 'id', width: 38 },
      { key: 'parent_product_id', header: 'Parent Product ID', type: 'id', width: 38 },
      { key: 'parent_product_name', header: 'Parent Product Name', type: 'text', width: 32 },
      { key: 'parent_product_sku', header: 'Parent Product SKU', type: 'sku', width: 20 },
      { key: 'variant_name', header: 'Variant Name', type: 'text', width: 28 },
      { key: 'variant_sku', header: 'Variant SKU', type: 'sku', width: 20 },
      { key: 'variant_attributes', header: 'Variant Attributes', type: 'text', width: 32 },
      { key: 'variant_status', header: 'Variant Availability', type: 'text', width: 18 },
      { key: 'inventory_quantity', header: 'Inventory Quantity', type: 'integer', width: 16 },
      { key: 'price', header: 'Variant Price', type: 'currency', width: 15 },
      { key: 'compare_at_price', header: 'Compare At Price', type: 'currency', width: 16 },
      { key: 'barcode', header: 'Barcode', type: 'sku', width: 18 },
      { key: 'weight', header: 'Weight', type: 'number', width: 12 },
    ],
    rows: variantRows,
  })

  const buffer = await workbookToBuffer(workbook)
  return {
    buffer,
    filename: buildExportFilename('Cedar_Products'),
    recordCount: filteredProducts.length,
  }
}
