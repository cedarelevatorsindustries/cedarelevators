import type { Metadata } from "next"
import { CartProvider } from "@/contexts/cart-context"

export const metadata: Metadata = {
  title: "Quote List | Cedar Elevators",
  description: "Review your saved elevator components and proceed to a quotation request.",
}

export default function WishlistLayout({ children }: { children: React.ReactNode }) {
  return <CartProvider>{children}</CartProvider>
}
