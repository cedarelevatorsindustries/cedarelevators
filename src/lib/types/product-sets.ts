export type ProductSetType = 'bundle' | 'component_set'
export type ProductSetStatus = 'active' | 'inactive'

export interface ProductSet {
  id: string
  name: string
  slug: string
  sku?: string | null
  set_type: ProductSetType
  description: string | null
  image_url: string | null
  status: ProductSetStatus
  created_at: string
  updated_at: string
}

export interface ProductSetItemProduct {
  id: string
  name: string
  slug: string
  sku: string | null
  thumbnail_url: string | null
  price: number | null
  compare_at_price: number | null
  status: string
  variants?: Array<{
    id: string
    name: string | null
    variant_title?: string | null
    sku: string | null
    price: number | null
  }>
}

export interface ProductSetItem {
  id?: string
  product_set_id?: string
  product_id: string
  quantity: number
  display_order: number
  product?: ProductSetItemProduct | null
}

export interface ProductSetWithItems extends ProductSet {
  items: ProductSetItem[]
  item_count?: number
}

export interface ProductSetFormData {
  name: string
  slug: string
  sku?: string
  set_type: ProductSetType
  description?: string
  image_url?: string
  status: ProductSetStatus
  items: Array<{
    product_id: string
    quantity: number
    display_order: number
  }>
}
