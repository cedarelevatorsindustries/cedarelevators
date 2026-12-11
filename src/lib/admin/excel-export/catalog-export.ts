import type { Product } from '@/lib/types/products'
import {
  buildProductUrl,
  extractProductImageUrls,
  formatVariantAttributes,
  getCategoryLevelLabel,
  loadCatalogDataset,
} from './catalog-data'
import {
  addFormattedSheet,
  buildExportFilename,
  createCedarWorkbook,
  workbookToBuffer,
} from './workbook-builder'
import type { ExportResult } from './quotes-export'

export interface CatalogExportFilters {
  scope: 'all' | 'filtered'
  category_id?: string
  product_id?: string
  status_mode?: 'all' | 'active_only' | 'include_inactive'
  search?: string
}

function collectDescendantCategoryIds(
  rootId: string,
  categories: Array<{ id: string; parent_id?: string | null }>
): Set<string> {
  const result = new Set<string>([rootId])
  let added = true
  while (added) {
    added = false
    for (const cat of categories) {
      if (cat.parent_id && result.has(cat.parent_id) && !result.has(cat.id)) {
        result.add(cat.id)
        added = true
      }
    }
  }
  return result
}

export async function generateCatalogExportWorkbook(
  filters: CatalogExportFilters
): Promise<ExportResult> {
  const dataset = await loadCatalogDataset()
  const applyFilters = filters.scope === 'filtered'
  const searchLower = applyFilters && filters.search?.trim() ? filters.search.trim().toLowerCase() : ''

  const activeOnly = applyFilters && filters.status_mode === 'active_only'
  const targetCategoryIds =
    applyFilters && filters.category_id && filters.category_id !== 'all'
      ? collectDescendantCategoryIds(filters.category_id, dataset.categories)
      : null

  const filteredCategories = dataset.categories.filter((cat) => {
    if (activeOnly && (!cat.is_active || cat.status !== 'active')) return false
    if (targetCategoryIds && !targetCategoryIds.has(cat.id)) return false
    if (searchLower && !targetCategoryIds && !(applyFilters && filters.product_id && filters.product_id !== 'all')) {
      const matchesCat =
        cat.name.toLowerCase().includes(searchLower) ||
        (cat.description || '').toLowerCase().includes(searchLower)
      // Keep category if it matches search OR if it's linked to a matching product (handled below)
      if (!matchesCat) return true
    }
    return true
  })

  const filteredProducts = dataset.products.filter((product) => {
    if (activeOnly && product.status !== 'active') return false

    if (applyFilters && filters.product_id && filters.product_id !== 'all') {
      if (product.id !== filters.product_id) return false
    }

    if (targetCategoryIds) {
      const catIds = dataset.productCategoryIds.get(product.id)
      const matchesDirect =
        (product.application_id && targetCategoryIds.has(product.application_id)) ||
        (product.category_id && targetCategoryIds.has(product.category_id)) ||
        (product.subcategory_id && targetCategoryIds.has(product.subcategory_id))
      const matchesJunction = catIds ? Array.from(catIds).some((id) => targetCategoryIds.has(id)) : false
      if (!matchesDirect && !matchesJunction) return false
    }

    if (searchLower) {
      const variants = dataset.variantsByProductId.get(product.id) || []
      const matchesProduct =
        product.name.toLowerCase().includes(searchLower) ||
        (product.sku || '').toLowerCase().includes(searchLower) ||
        (product.slug || '').toLowerCase().includes(searchLower)
      const matchesVariant = variants.some(
        (v) =>
          (v.sku || '').toLowerCase().includes(searchLower) ||
          (v.name || '').toLowerCase().includes(searchLower)
      )
      if (!matchesProduct && !matchesVariant) return false
    }

    return true
  })

  if (filteredCategories.length === 0 && filteredProducts.length === 0) {
    return {
      buffer: Buffer.alloc(0),
      filename: buildExportFilename('Cedar_Full_Catalog'),
      recordCount: 0,
    }
  }

  const categoryRows = filteredCategories.map((cat) => {
    const parent = cat.parent_id ? dataset.categoryMap.get(cat.parent_id) : undefined
    return {
      category_id: cat.id,
      category_name: cat.name,
      slug: cat.handle || cat.slug || '',
      level: getCategoryLevelLabel(cat, dataset.categoryMap),
      parent_category_id: cat.parent_id || '',
      parent_category_name: parent?.name || '',
      description: cat.description || '',
      status: cat.status,
      is_active: Boolean(cat.is_active),
      product_count: dataset.productCountByCategoryId.get(cat.id) ?? 0,
      position: cat.categories_card_position ?? cat.rank ?? null,
      updated_at: cat.updated_at,
    }
  })

  const productRows = filteredProducts.map((p) => {
    const names = dataset.productCategoryNames.get(p.id)
    const elevatorTypes = dataset.productElevatorTypes.get(p.id) || []
    const variants = dataset.variantsByProductId.get(p.id) || []
    const featuredFlag = Boolean((p as Product & { is_featured?: boolean }).is_featured)
    const imageUrls = extractProductImageUrls(p)

    return {
      product_id: p.id,
      name: p.name,
      sku: p.sku || '',
      description: p.description || '',
      application: names?.applications.join(', ') || '',
      category: names?.categories.join(', ') || p.category || '',
      subcategory: names?.subcategories.join(', ') || '',
      elevator_types: elevatorTypes.join(', '),
      status: p.status,
      is_featured: featuredFlag,
      price: p.price ?? null,
      currency: 'INR',
      stock_quantity: p.stock_quantity ?? 0,
      variant_count: variants.length,
      image_urls: imageUrls.join('\n'),
      product_url: buildProductUrl(p.slug),
      created_at: p.created_at,
      updated_at: p.updated_at,
    }
  })

  const variantRows: Array<Record<string, unknown>> = []
  for (const p of filteredProducts) {
    const variants = dataset.variantsByProductId.get(p.id) || []
    for (const v of variants) {
      if (activeOnly && v.status !== 'active') continue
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
        image_url: v.image_url || '',
      })
    }
  }

  const activeCategoriesCount = filteredCategories.filter(
    (c) => c.is_active && c.status === 'active'
  ).length
  const activeProductsCount = filteredProducts.filter((p) => p.status === 'active').length
  const productsWithoutVariants = filteredProducts.filter(
    (p) => (dataset.variantsByProductId.get(p.id)?.length ?? 0) === 0
  ).length
  const activeVariantsCount = variantRows.filter((v) => v.variant_status === 'active').length

  const summaryRows = [
    { metric: 'Export Scope', value: applyFilters ? 'Filtered Catalog' : 'Full Catalog', notes: activeOnly ? 'Active records only' : 'Includes active, draft & archived' },
    { metric: 'Generated At (UTC)', value: new Date().toISOString(), notes: 'Server-side export timestamp' },
    { metric: 'Total Categories', value: filteredCategories.length, notes: `${activeCategoriesCount} active` },
    { metric: 'Total Products', value: filteredProducts.length, notes: `${activeProductsCount} active` },
    { metric: 'Products Without Variants', value: productsWithoutVariants, notes: 'Standalone products' },
    { metric: 'Total Product Variants', value: variantRows.length, notes: `${activeVariantsCount} active` },
  ]

  const workbook = createCedarWorkbook()

  addFormattedSheet(workbook, {
    name: 'Categories',
    columns: [
      { key: 'category_id', header: 'Category ID', type: 'id', width: 38 },
      { key: 'category_name', header: 'Category Name', type: 'text', width: 28 },
      { key: 'slug', header: 'Slug / Handle', type: 'text', width: 26 },
      { key: 'level', header: 'Hierarchy Level', type: 'text', width: 16 },
      { key: 'parent_category_id', header: 'Parent Category ID', type: 'id', width: 38 },
      { key: 'parent_category_name', header: 'Parent Category', type: 'text', width: 24 },
      { key: 'description', header: 'Category Description', type: 'text', maxWidth: 46, wrapText: true },
      { key: 'status', header: 'Category Status', type: 'text', width: 16 },
      { key: 'is_active', header: 'Active', type: 'boolean', width: 10 },
      { key: 'product_count', header: 'Linked Products', type: 'integer', width: 15 },
      { key: 'position', header: 'Display Order', type: 'integer', width: 14 },
      { key: 'updated_at', header: 'Last Updated Date', type: 'date', width: 20 },
    ],
    rows: categoryRows,
  })

  addFormattedSheet(workbook, {
    name: 'Products',
    columns: [
      { key: 'product_id', header: 'Product ID', type: 'id', width: 38 },
      { key: 'name', header: 'Product Name', type: 'text', width: 32 },
      { key: 'sku', header: 'Product SKU', type: 'sku', width: 20 },
      { key: 'description', header: 'Product Description', type: 'text', maxWidth: 48, wrapText: true },
      { key: 'application', header: 'Application', type: 'text', width: 22 },
      { key: 'category', header: 'Category', type: 'text', width: 24 },
      { key: 'subcategory', header: 'Subcategory', type: 'text', width: 24 },
      { key: 'elevator_types', header: 'Elevator Types', type: 'text', width: 24 },
      { key: 'status', header: 'Product Status', type: 'text', width: 15 },
      { key: 'is_featured', header: 'Featured Status', type: 'boolean', width: 15 },
      { key: 'price', header: 'Price', type: 'currency', width: 15 },
      { key: 'currency', header: 'Currency', type: 'text', width: 10 },
      { key: 'stock_quantity', header: 'Stock Quantity', type: 'integer', width: 15 },
      { key: 'variant_count', header: 'Variant Count', type: 'integer', width: 14 },
      { key: 'image_urls', header: 'Product Images', type: 'text', maxWidth: 50, wrapText: true },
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
      { key: 'image_url', header: 'Variant Image URL', type: 'text', width: 42 },
    ],
    rows: variantRows,
  })

  addFormattedSheet(workbook, {
    name: 'Catalog Summary',
    columns: [
      { key: 'metric', header: 'Metric', type: 'text', width: 28 },
      { key: 'value', header: 'Value', type: 'text', width: 28 },
      { key: 'notes', header: 'Notes', type: 'text', width: 40 },
    ],
    rows: summaryRows,
  })

  const buffer = await workbookToBuffer(workbook)
  return {
    buffer,
    filename: buildExportFilename('Cedar_Full_Catalog'),
    recordCount: filteredProducts.length + filteredCategories.length,
  }
}
