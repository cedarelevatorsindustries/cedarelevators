'use client'

import { PriceActionCard, type ProductSetCardInfo } from '@/modules/products/components/product/price-action-card'
import { getUserPricingState } from '@/lib/utils/pricing-utils'
import { useUser } from '@/lib/auth/client'

interface PricingBlockSectionProps {
  price?: number | null
  originalPrice?: number | null
  onAddToCart?: (quantity: number) => void
  onRequestQuote?: (quantity: number) => void
  className?: string
  isMobile?: boolean
  actionDisabled?: boolean
  isOutOfStock?: boolean
  productId?: string
  productName?: string
  variantLabel?: string | null
  showProductPrice?: boolean
  setInfo?: ProductSetCardInfo
}

export default function PricingBlockSection({
  price,
  originalPrice,
  onAddToCart,
  onRequestQuote,
  className = '',
  isMobile = false,
  actionDisabled = false,
  isOutOfStock = false,
  productId,
  productName,
  variantLabel,
  showProductPrice = false,
  setInfo
}: PricingBlockSectionProps) {
  const { user } = useUser()
  const userState = getUserPricingState(user)

  // Get verification status from user object
  const verificationStatus = user?.business?.verification_status === 'verified' ? 'approved' :
    user?.business?.verification_status === 'pending' ? 'pending' :
      user?.business?.verification_status === 'rejected' ? 'rejected' : 'incomplete'

  return (
    <PriceActionCard
      userState={userState}
      price={price}
      mrp={originalPrice}
      onAddToCart={onAddToCart}
      onRequestQuote={onRequestQuote}
      className={className}
      isMobile={isMobile}
      actionDisabled={actionDisabled}
      isOutOfStock={isOutOfStock}
      productId={productId}
      productName={productName}
      variantLabel={variantLabel}
      verificationStatus={verificationStatus}
      showProductPrice={showProductPrice}
      setInfo={setInfo}
    />
  )
}
