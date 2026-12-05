"use client"

import { ProductEditor } from "@/modules/admin/product-editor/product-editor"

interface ProductEditFormProps {
  product: any
  applications: any[]
  collections: any[]
  elevatorTypes: any[]
  variants: any[]
  globalShowPrices?: boolean
  hiddenPriceMessage?: string
}

export function ProductEditForm({
  product,
  applications,
  collections,
  elevatorTypes,
  variants,
  globalShowPrices = false,
  hiddenPriceMessage = "Price on request. Contact us for a quotation.",
}: ProductEditFormProps) {
  return (
    <ProductEditor
      mode="edit"
      product={product}
      applications={applications}
      collections={collections}
      elevatorTypes={elevatorTypes}
      variants={variants}
      globalShowPrices={globalShowPrices}
      hiddenPriceMessage={hiddenPriceMessage}
    />
  )
}
