/**
 * Shared helpers for global + product-level storefront price visibility precedence.
 * Global `store_settings.show_product_prices` is the master switch;
 * `product.show_storefront_price` controls per-product visibility when global is ON.
 */
export function isStorefrontPriceVisible(
  globalShowPrices: boolean,
  productShowPrice?: boolean | null
): boolean {
  return Boolean(globalShowPrices) && productShowPrice === true
}

export function redactHiddenProductPrices<T extends Record<string, any>>(
  product: T,
  globalShowPrices: boolean
): T {
  if (isStorefrontPriceVisible(globalShowPrices, product?.show_storefront_price)) {
    return product
  }

  const redacted: Record<string, any> = {
    ...product,
    price: null,
    compare_at_price: null,
  }

  if (Array.isArray(product.variants)) {
    redacted.variants = product.variants.map((v: any) => ({
      ...v,
      price: null,
      compare_at_price: null,
    }))
  }

  if (Array.isArray(product.product_variants)) {
    redacted.product_variants = product.product_variants.map((v: any) => ({
      ...v,
      price: null,
      compare_at_price: null,
    }))
  }

  return redacted as T
}
