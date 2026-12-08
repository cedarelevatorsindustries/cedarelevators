export type ProductEditorMode = "create" | "edit"

export type ProductStatusValue = "active" | "draft" | "archived"

export interface ProductImageItem {
  id: string
  url: string
  alt: string
  isPrimary: boolean
  public_id?: string
  base64?: string
  sort_order?: number
}

export interface ProductAttributeItem {
  id: string
  key: string
  value: string
}

export interface DraftVariantOptionValue {
  id: string
  name: string
}

export interface DraftVariantOption {
  id: string
  name: string
  values: DraftVariantOptionValue[]
}

export interface DraftProductVariant {
  id: string
  name: string
  price: string
  mrp: string
  stock: string
  active: boolean
  combinations: Record<string, string>
}

export interface ProductEditorFormData {
  // Card 01: Identity
  title: string
  sku: string
  shortDescription: string
  status: ProductStatusValue

  // Card 02: Media
  images: ProductImageItem[]
  thumbnail_url?: string

  // Card 03: Description & Specifications
  description: string
  attributes: ProductAttributeItem[]
  technical_specs: Record<string, any>

  // Card 04: Variants (Create mode matrix)
  variantOptions: DraftVariantOption[]
  variants: DraftProductVariant[]

  // Card 05: Organization
  application_ids: string[]
  category_ids: string[]
  subcategory_ids: string[]
  elevator_type_ids: string[]
  collection_ids: string[]

  // Card 06: Reference Pricing
  price: string
  comparePrice: string

  // Card 07: Inventory
  trackInventory: boolean
  stockQuantity: string
  lowStockThreshold: string
  allowBackorders: boolean

  // Card 08: Storefront & SEO
  showStorefrontPrice: boolean
  metaTitle: string
  metaDescription: string
  urlHandle: string

  // Sidebar Card B: Tags
  tags: string[]
}

export interface ProductEditorValidationErrors {
  title?: string
  shortDescription?: string
  description?: string
  price?: string
  stockQuantity?: string
  lowStockThreshold?: string
  urlHandle?: string
}

export function sanitizeProductSlug(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
}
