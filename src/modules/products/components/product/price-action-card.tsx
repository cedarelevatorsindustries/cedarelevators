'use client'

import { useState } from 'react'
import { Bookmark, FileText, Loader2, Minus, Plus, ShieldCheck } from 'lucide-react'
import { formatPrice } from '@/lib/utils/pricing-utils'
import { usePriceVisibility } from '@/lib/hooks/use-price-visibility'
import { isStorefrontPriceVisible } from '@/lib/utils/price-visibility'
import { useWishlist } from '@/lib/hooks/use-wishlist'
import { toast } from 'sonner'

export interface ProductSetCardInfo {
    setType: 'bundle' | 'component_set'
    itemCount: number
    onAddSetToQuoteList: (setQuantity: number) => Promise<void> | void
    isAddingSet?: boolean
}

interface PriceActionCardProps {
    userState?: any
    price?: number | null
    mrp?: number | null
    onAddToCart?: (quantity: number) => void
    onRequestQuote?: (quantity: number) => void
    className?: string
    isMobile?: boolean
    actionDisabled?: boolean
    isOutOfStock?: boolean
    productId?: string
    productName?: string
    variantLabel?: string | null
    verificationStatus?: string
    showProductPrice?: boolean
    setInfo?: ProductSetCardInfo
}

export function PriceActionCard({
    price,
    mrp,
    onRequestQuote,
    className = '',
    isMobile = false,
    actionDisabled = false,
    isOutOfStock = false,
    productId,
    productName,
    variantLabel,
    showProductPrice = false,
    setInfo,
}: PriceActionCardProps) {
    const [quantity, setQuantity] = useState(1)
    const { showPrices: globalShowPrices, hiddenMessage } = usePriceVisibility()
    const { isInWishlist, toggleItem } = useWishlist()
    const showPrices = isStorefrontPriceVisible(globalShowPrices, showProductPrice)

    const isSaved = Boolean(productId && isInWishlist(productId))

    const handleToggleQuoteList = async () => {
        if (setInfo) {
            await setInfo.onAddSetToQuoteList(quantity)
            return
        }
        if (!productId) return
        try {
            await toggleItem(productId, productId, 'Product', null, Number(price) || 0)
            toast.success(isSaved ? 'Removed from Quote List' : 'Saved to Quote List')
        } catch {
            toast.error('Unable to update Quote List')
        }
    }

    const handleQuantityChange = (delta: number) => {
        setQuantity(prev => Math.max(1, prev + delta))
    }

    const hasPrice = showPrices && typeof price === 'number' && price > 0

    return (
        <div className={`bg-white rounded-xl shadow-2xs border border-zinc-200/85 overflow-hidden ${className}`}>
            {/* Header Badge */}
            <div className="bg-gradient-to-r from-orange-50 via-amber-50/70 to-orange-50/40 border-b border-orange-200/60 px-4 sm:px-5 py-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                    <ShieldCheck className="w-4 h-4 text-orange-600 shrink-0" />
                    <span className="text-xs sm:text-sm font-semibold text-orange-950 truncate">
                        Commercial Quotation Available
                    </span>
                </div>
                <span className="text-[11px] font-medium text-orange-800 bg-white/80 border border-orange-200/70 px-2.5 py-0.5 rounded-full shrink-0">
                    {setInfo
                        ? setInfo.setType === 'bundle'
                            ? 'Product Bundle'
                            : 'Component Set'
                        : 'Direct B2B Pricing'}
                </span>
            </div>

            <div className="p-4 sm:p-5">
                {/* Pricing Display */}
                <div className="flex flex-col mb-4">
                    {hasPrice && !setInfo ? (
                        <div className="flex items-baseline gap-2.5 flex-wrap">
                            <h2 className="text-zinc-900 text-2xl font-bold tracking-tight">
                                {formatPrice(price)}
                            </h2>
                            <span className="text-xs text-zinc-500 font-medium">
                                (Estimated Base Price excl. taxes & freight)
                            </span>
                        </div>
                    ) : (
                        <div>
                            <h2 className="text-zinc-900 text-xl font-semibold tracking-tight">
                                Price on Request
                            </h2>
                            <p className="text-xs sm:text-sm text-zinc-500 mt-1">
                                {setInfo
                                    ? `Complete ${setInfo.setType === 'bundle' ? 'bundle' : 'component set'} (${setInfo.itemCount} ${setInfo.itemCount === 1 ? 'component' : 'components'} included) — submit for custom quotation.`
                                    : !showPrices
                                        ? hiddenMessage
                                        : 'Customized commercial pricing provided upon quotation submission.'}
                            </p>
                        </div>
                    )}
                </div>

                {/* Quantity Selector */}
                <div className="mb-4">
                    <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                        {setInfo ? 'Set Quantity' : 'Quantity Required'}
                    </label>
                    <div className="flex items-center w-[124px] border border-zinc-200 rounded-lg bg-white shadow-2xs">
                        <button
                            type="button"
                            onClick={() => handleQuantityChange(-1)}
                            className="w-9 h-9 flex items-center justify-center text-zinc-500 hover:text-orange-600 transition-colors hover:bg-zinc-50 rounded-l-lg"
                            aria-label="Decrease quantity"
                        >
                            <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                            type="text"
                            value={quantity}
                            readOnly
                            className="w-full h-9 text-center text-zinc-900 font-medium bg-transparent border-0 focus:ring-0 p-0 text-sm"
                        />
                        <button
                            type="button"
                            onClick={() => handleQuantityChange(1)}
                            className="w-9 h-9 flex items-center justify-center text-zinc-500 hover:text-orange-600 transition-colors hover:bg-zinc-50 rounded-r-lg"
                            aria-label="Increase quantity"
                        >
                            <Plus className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </div>

                {/* Primary Action Buttons */}
                <div className={isMobile ? 'flex flex-col gap-2.5' : 'flex flex-row items-center gap-2.5'}>
                    {setInfo ? (
                        <button
                            type="button"
                            onClick={() => setInfo.onAddSetToQuoteList(quantity)}
                            disabled={actionDisabled || setInfo.isAddingSet}
                            className={`${isMobile ? 'w-full h-11' : 'flex-1 h-10'} px-4 text-xs sm:text-sm font-semibold rounded-lg flex items-center justify-center gap-1.5 whitespace-nowrap transition-all shadow-xs active:scale-[0.99] ${
                                actionDisabled || setInfo.isAddingSet
                                    ? 'bg-zinc-100 text-zinc-400 border border-zinc-200 cursor-not-allowed'
                                    : 'bg-gradient-to-b from-orange-600 to-orange-700 hover:from-orange-700 hover:to-orange-800 text-white shadow-orange-600/15'
                            }`}
                        >
                            {setInfo.isAddingSet ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                                    <span>Adding Set...</span>
                                </>
                            ) : (
                                <>
                                    <Bookmark className="w-4 h-4 shrink-0" />
                                    <span>Add Complete Set to Quote List</span>
                                </>
                            )}
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={() => onRequestQuote?.(quantity)}
                            disabled={actionDisabled || isOutOfStock}
                            className={`${isMobile ? 'w-full h-11' : 'flex-1 h-10'} px-4 text-xs sm:text-sm font-semibold rounded-lg flex items-center justify-center gap-1.5 whitespace-nowrap transition-all shadow-xs active:scale-[0.99] ${
                                actionDisabled || isOutOfStock
                                    ? 'bg-zinc-100 text-zinc-400 border border-zinc-200 cursor-not-allowed'
                                    : 'bg-gradient-to-b from-orange-600 to-orange-700 hover:from-orange-700 hover:to-orange-800 text-white shadow-orange-600/15'
                            }`}
                        >
                            <FileText className="w-4 h-4 shrink-0" />
                            <span>{isOutOfStock ? 'Out of Stock' : 'Request a Quote'}</span>
                        </button>
                    )}

                    {/* Secondary Row on Mobile (WhatsApp + Bookmark side-by-side) / Inline on Desktop */}
                    <div className={isMobile ? 'flex items-center gap-2.5 w-full' : 'contents'}>
                        <a
                            href={`https://wa.me/917871731844?text=${encodeURIComponent(
                                productName
                                    ? `Hi Cedar Elevators, I am interested in inquiring about ${quantity} unit(s) of ${productName}${variantLabel ? ` (${variantLabel})` : ''}.`
                                    : `Hi Cedar Elevators, I am interested in inquiring about ${quantity} unit(s) of this product.`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`${isMobile ? 'flex-1 h-11' : 'h-10'} px-4 text-xs sm:text-sm bg-gradient-to-b from-emerald-50 to-green-50/90 hover:from-emerald-100 hover:to-green-100 border border-emerald-200/80 text-emerald-800 font-semibold rounded-lg flex items-center justify-center gap-1.5 whitespace-nowrap transition-all active:scale-[0.99]`}
                        >
                            <svg
                                viewBox="0 0 24 24"
                                className="w-5 h-5 text-[#25D366]"
                                fill="currentColor"
                                aria-hidden="true"
                            >
                                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
                            </svg>
                            <span>WhatsApp Inquiry</span>
                        </a>

                        {/* Save to Quote List Icon Button */}
                        {!setInfo && productId && (
                            <button
                                type="button"
                                onClick={handleToggleQuoteList}
                                aria-label={isSaved ? 'Remove from Quote List' : 'Save to Quote List'}
                                title={isSaved ? 'Saved in Quote List' : 'Save to Quote List'}
                                className={`${isMobile ? 'h-11 w-11' : 'h-10 w-10'} shrink-0 rounded-lg border flex items-center justify-center transition-all ${
                                    isSaved
                                        ? 'border-orange-300 bg-orange-50 text-orange-700'
                                        : 'border-zinc-200 bg-white text-zinc-600 hover:border-orange-300 hover:text-orange-700 hover:bg-orange-50/60'
                                }`}
                            >
                                <Bookmark
                                    className={`w-4 h-4 ${isSaved ? 'fill-orange-600 text-orange-600' : ''}`}
                                />
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}
