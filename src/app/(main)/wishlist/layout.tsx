import { CartProvider } from "@/contexts/cart-context"

export default function WishlistLayout({ children }: { children: React.ReactNode }) {
  return <CartProvider>{children}</CartProvider>
}
