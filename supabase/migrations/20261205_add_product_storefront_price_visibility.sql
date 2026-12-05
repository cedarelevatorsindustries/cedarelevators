-- Add product-level storefront price visibility toggle (Phase 1)
-- Non-destructive default: false (prices are hidden by default unless explicitly turned ON)
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS show_storefront_price BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN public.products.show_storefront_price IS
  'Controls whether this product price is visible on the public storefront when global show_product_prices is ON.';
