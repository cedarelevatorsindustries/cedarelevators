import { Suspense } from "react"
import { getStoreSettings } from "@/lib/services/settings"
import { ProductEditor } from "@/modules/admin/product-editor/product-editor"

export default async function CreateProductPage() {
  const storeSettings = await getStoreSettings().catch(() => null)
  const globalShowPrices = storeSettings?.data?.show_product_prices ?? false
  const hiddenPriceMessage =
    storeSettings?.data?.hidden_price_message ||
    "Price on request. Contact us for a quotation."

  return (
    <div className="max-w-7xl mx-auto">
      <Suspense fallback={<div className="h-96 rounded-xl bg-white/60 animate-pulse" />}>
        <ProductEditor
          mode="create"
          globalShowPrices={globalShowPrices}
          hiddenPriceMessage={hiddenPriceMessage}
        />
      </Suspense>
    </div>
  )
}
