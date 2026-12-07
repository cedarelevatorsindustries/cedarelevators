import { CartProvider } from "@/contexts/cart-context"

export default function CartLayout({ children }: { children: React.ReactNode }) {
  return <CartProvider>{children}</CartProvider>
}
