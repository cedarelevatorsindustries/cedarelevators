'use client'

import { useRef } from 'react'
import Link from 'next/link'
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { getOptimizedImageUrl } from '@/lib/media/image-url'
import type { CedarService } from '@/lib/data/services'

interface ServicesCarouselProps {
  services: CedarService[]
}

export function ServicesCarousel({ services }: ServicesCarouselProps) {
  const scrollRef = useRef<HTMLDivElement>(null)

  if (!services || services.length === 0) {
    return null
  }

  const scrollByCard = (direction: 'prev' | 'next') => {
    const el = scrollRef.current
    if (!el) return
    const step = Math.max(300, Math.round(el.clientWidth * 0.65))
    el.scrollBy({
      left: direction === 'next' ? step : -step,
      behavior: 'smooth',
    })
  }

  return (
    <section
      id="services-section"
      aria-labelledby="services-section-heading"
      className="w-full py-10 sm:py-14 bg-white border-t border-zinc-100"
    >
      <div className="w-full px-3 sm:px-4 md:px-6 lg:px-8">
        {/* Header + Desktop Carousel Navigation Controls */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 sm:mb-8">
          <div className="max-w-2xl">
            <span className="type-eyebrow inline-block text-orange-700 mb-1.5">
              Cedar Services
            </span>
            <h2 id="services-section-heading" className="type-section text-zinc-900">
              Complete Elevator Infrastructure Services
            </h2>
            <p className="type-body-sm text-zinc-600 mt-1.5">
              Discover Cedar&apos;s elevator shaft, civil, electrical and structural service solutions.
            </p>
          </div>

          <div className="hidden md:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => scrollByCard('prev')}
              aria-label="Previous services"
              className="w-9 h-9 rounded-full border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCard('next')}
              aria-label="Next services"
              className="w-9 h-9 rounded-full border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Horizontal Carousel: Multiple Cards Visible on Desktop, Horizontal Swipe on Mobile */}
        <div
          ref={scrollRef}
          className="flex gap-4 sm:gap-5 overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar pb-2 -mx-3 px-3 sm:mx-0 sm:px-0"
        >
          {services.map((service) => {
            const imgSrc = getOptimizedImageUrl(service.image_url, 'card') || service.image_url
            return (
              <Link
                key={service.id}
                href={`/services/${service.slug}`}
                className="group relative flex-shrink-0 snap-start w-[78vw] sm:w-[320px] md:w-[calc((100%-2.5rem)/3)] lg:w-[calc((100%-3.75rem)/3.5)] min-w-[260px] rounded-xl border border-zinc-200/80 bg-white overflow-hidden shadow-2xs hover:border-orange-300 hover:shadow-md transition-all duration-200 flex flex-col"
              >
                {/* Consistent 4:3 Image Aspect Ratio */}
                <div className="relative w-full aspect-[4/3] overflow-hidden bg-zinc-100">
                  <img
                    src={imgSrc}
                    alt={service.name}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent opacity-60 group-hover:opacity-40 transition-opacity" />
                </div>

                {/* Card Content */}
                <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <h3 className="text-base sm:text-lg font-semibold tracking-tight text-zinc-900 group-hover:text-[#E85A24] transition-colors line-clamp-2">
                      {service.name}
                    </h3>
                    <p className="text-xs sm:text-sm text-zinc-600 mt-1.5 leading-relaxed line-clamp-2">
                      {service.short_description}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-zinc-100 flex items-center justify-between text-xs font-medium text-[#C2410C]">
                    <span>View Details</span>
                    <span className="w-7 h-7 rounded-full bg-orange-50 group-hover:bg-[#E85A24] text-[#E85A24] group-hover:text-white flex items-center justify-center transition-colors">
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      </div>
    </section>
  )
}

export default ServicesCarousel
