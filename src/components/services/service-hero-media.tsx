'use client'

import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

export interface ServiceHeroImage {
  src: string
  alt: string
}

interface ServiceHeroMediaProps {
  images: ServiceHeroImage[]
  children: React.ReactNode
}

/**
 * Full-width Service Detail Page hero.
 * - With 1 image: renders a clean full-bleed editorial image hero.
 * - With multiple images: enables prev/next carousel controls & slide dots.
 * - With 0 images (or failed load): switches to an intentional typography-led
 *   hero with no empty image container or broken icon.
 */
export function ServiceHeroMedia({ images, children }: ServiceHeroMediaProps) {
  const [activeIndex, setActiveIndex] = useState(0)
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({})

  const validImages = images.filter((img) => img.src && !failedSrcs[img.src])
  const hasImage = validImages.length > 0
  const hasMultiple = validImages.length > 1
  const currentIndex = activeIndex >= validImages.length ? 0 : activeIndex

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + validImages.length) % validImages.length)
  }

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % validImages.length)
  }

  if (!hasImage) {
    return (
      <section className="relative w-full bg-[#141414] border-b border-zinc-800 pt-28 sm:pt-36 pb-14 sm:pb-20">
        <div className="relative z-10 w-full px-4 sm:px-8 md:px-10 lg:px-12">
          {children}
        </div>
      </section>
    )
  }

  return (
    <section className="relative w-full min-h-[82svh] sm:min-h-[88svh] lg:min-h-[92svh] flex flex-col justify-end overflow-hidden bg-zinc-950">
      {/* Full-width background image or carousel slides */}
      <div className="absolute inset-0 w-full h-full">
        {validImages.map((image, idx) => {
          const isActive = idx === currentIndex
          return (
            <img
              key={`${image.src}-${idx}`}
              src={image.src}
              alt={image.alt}
              aria-hidden={!isActive}
              loading={idx === 0 ? 'eager' : 'lazy'}
              decoding="async"
              onError={() =>
                setFailedSrcs((prev) => ({ ...prev, [image.src]: true }))
              }
              className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-700 ease-in-out ${
                isActive ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            />
          )
        })}
      </div>

      {/* Controlled dark overlays for foreground legibility */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/30"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/25 to-transparent"
      />

      {/* Carousel controls — only shown when multiple valid images exist */}
      {hasMultiple && (
        <>
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous service image"
            className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full border border-white/30 bg-black/35 hover:bg-black/60 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next service image"
            className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full border border-white/30 bg-black/35 hover:bg-black/60 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          <div
            className="absolute bottom-6 right-4 sm:right-8 lg:right-12 z-20 flex items-center gap-2"
            role="tablist"
            aria-label="Service hero slides"
          >
            {validImages.map((img, idx) => {
              const active = idx === currentIndex
              return (
                <button
                  key={`dot-${img.src}-${idx}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`View image ${idx + 1} of ${validImages.length}`}
                  onClick={() => setActiveIndex(idx)}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    active ? 'w-7 bg-[#E85A24]' : 'w-2.5 bg-white/45 hover:bg-white/75'
                  }`}
                />
              )
            })}
          </div>
        </>
      )}

      {/* Hero foreground content — anchored bottom-left */}
      <div className="relative z-10 w-full px-4 sm:px-8 md:px-10 lg:px-12 pt-28 sm:pt-32 pb-8 sm:pb-10 lg:pb-12">
        {children}
      </div>
    </section>
  )
}
