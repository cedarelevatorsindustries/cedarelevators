'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react'

export interface ExpandableServiceItem {
  id: string
  slug: string
  name: string
  number: string
  categoryLabel: string
  summary: string
  image: string | null
  imageAlt: string
}

interface OtherServicesExpandableProps {
  items: ExpandableServiceItem[]
}

/**
 * Horizontal hover-expand accordion gallery for "Other Cedar Services".
 * Hovering or focusing a panel smoothly expands it while siblings compress.
 * Services without a primary image (or if an image fails to load) render
 * an intentional dark editorial text-led card with no blank container.
 */
export function OtherServicesExpandable({ items }: OtherServicesExpandableProps) {
  const [activeIndex, setActiveIndex] = useState(0)
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({})

  if (!items || items.length === 0) {
    return null
  }

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + items.length) % items.length)
  }

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % items.length)
  }

  return (
    <section className="w-full bg-white py-14 sm:py-20 border-b border-zinc-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 lg:px-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 sm:mb-10">
          <div className="max-w-2xl space-y-2">
            <span className="type-eyebrow text-[#E85A24] block">
              Other Cedar Services
            </span>
            <h2 className="type-section text-zinc-900">
              Explore complementary lift shaft engineering services.
            </h2>
          </div>

          {items.length > 1 && (
            <div className="hidden md:flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous service"
                className="w-9 h-9 border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 hover:border-zinc-300 text-zinc-700 flex items-center justify-center rounded-md transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next service"
                className="w-9 h-9 border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 hover:border-zinc-300 text-zinc-700 flex items-center justify-center rounded-md transition-colors cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Desktop / Tablet: Hover-Expand Horizontal Gallery */}
        <div className="hidden md:flex gap-3 lg:gap-4 h-[420px] lg:h-[460px] w-full">
          {items.map((item, idx) => {
            const isExpanded = idx === activeIndex
            const hasImage = Boolean(item.image && !failedImages[item.id])

            return (
              <Link
                key={item.id}
                href={`/services/${item.slug}`}
                onMouseEnter={() => setActiveIndex(idx)}
                onFocus={() => setActiveIndex(idx)}
                className={`group relative overflow-hidden rounded-xl flex items-end min-w-0 transition-[flex] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85A24] ${
                  hasImage
                    ? 'bg-zinc-900'
                    : 'bg-[#18181B] border border-zinc-800'
                } ${isExpanded ? 'flex-[3.2]' : 'flex-[1]'}`}
              >
                {hasImage && item.image && (
                  <>
                    <img
                      src={item.image}
                      alt={item.imageAlt}
                      loading="lazy"
                      decoding="async"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                      }
                      className={`absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out ${
                        isExpanded ? 'scale-[1.03]' : 'scale-100'
                      }`}
                    />
                    <div
                      aria-hidden="true"
                      className={`absolute inset-0 transition-opacity duration-500 bg-gradient-to-t from-black/85 via-black/35 to-black/10 ${
                        isExpanded ? 'opacity-100' : 'opacity-80'
                      }`}
                    />
                  </>
                )}

                <div className="relative z-10 w-full p-5 lg:p-6 text-white">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xs tabular-nums tracking-wider text-[#E85A24]">
                      {item.number}
                    </span>
                    {isExpanded && (
                      <span className="type-eyebrow text-zinc-300 truncate">
                        {item.categoryLabel}
                      </span>
                    )}
                  </div>

                  <h3
                    className={`tracking-[-0.02em] leading-[1.2] text-white transition-all duration-300 ${
                      isExpanded ? 'text-xl lg:text-2xl' : 'text-sm lg:text-base line-clamp-2'
                    }`}
                  >
                    {item.name}
                  </h3>

                  <div
                    className={`overflow-hidden transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isExpanded ? 'max-h-32 opacity-100 mt-2.5' : 'max-h-0 opacity-0 mt-0'
                    }`}
                  >
                    <p className="text-sm text-zinc-200/90 leading-relaxed max-w-md line-clamp-2">
                      {item.summary}
                    </p>
                    <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-white mt-3 border-b border-white/50 pb-0.5">
                      <span>View Details</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </Link>
            )
          })}
        </div>

        {/* Mobile: Vertical Stack (No Hover Dependency) */}
        <div className="grid grid-cols-1 gap-4 md:hidden">
          {items.map((item) => {
            const hasImage = Boolean(item.image && !failedImages[item.id])

            return (
              <Link
                key={item.id}
                href={`/services/${item.slug}`}
                className={`group relative w-full overflow-hidden rounded-xl flex items-end ${
                  hasImage
                    ? 'aspect-[16/10] bg-zinc-900'
                    : 'bg-[#18181B] border border-zinc-800'
                }`}
              >
                {hasImage && item.image && (
                  <>
                    <img
                      src={item.image}
                      alt={item.imageAlt}
                      loading="lazy"
                      decoding="async"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                      }
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent"
                    />
                  </>
                )}
                <div className="relative z-10 w-full p-5 text-white space-y-1.5">
                  <span className="text-xs tabular-nums tracking-wider text-[#E85A24] block">
                    {item.number}
                  </span>
                  <h3 className="text-lg leading-snug text-white">
                    {item.name}
                  </h3>
                  <p className="text-xs text-zinc-200/90 line-clamp-2">
                    {item.summary}
                  </p>
                  <span className="inline-flex items-center gap-1 text-xs text-white pt-1">
                    <span>View Details</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            )
          })}
        </div>
      </div>
    </section>
  )
}
