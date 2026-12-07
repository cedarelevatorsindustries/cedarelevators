'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Banner } from '@/lib/types/banners'

interface ElevatorTypeBannerProps {
  banners: Banner[]
}

function isExternalUrl(url: string): boolean {
  return /^https?:\/\//i.test(url)
}

interface ResolvedSlide {
  key: string
  imageUrl: string
  alt: string
  href: string
}

function BannerSlideItem({ slide, priority }: { slide: ResolvedSlide; priority?: boolean }) {
  const imageNode = (
    <div className="relative w-full aspect-[16/6] sm:aspect-[21/6] min-h-[140px] sm:min-h-[190px] max-h-[340px] overflow-hidden rounded-xl border border-gray-200/80 bg-gray-100">
      <Image
        src={slide.imageUrl}
        alt={slide.alt}
        fill
        priority={priority}
        sizes="(max-width: 1280px) 100vw, 1280px"
        className="object-cover transition-transform duration-500 group-hover:scale-[1.015]"
      />
    </div>
  )

  if (!slide.href) {
    return <div className="block w-full">{imageNode}</div>
  }

  if (isExternalUrl(slide.href)) {
    return (
      <a
        href={slide.href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={slide.alt}
        className="group block w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 rounded-xl"
      >
        {imageNode}
      </a>
    )
  }

  return (
    <Link
      href={slide.href}
      aria-label={slide.alt}
      className="group block w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 rounded-xl"
    >
      {imageNode}
    </Link>
  )
}

export function ElevatorTypeBanner({ banners }: ElevatorTypeBannerProps) {
  // Flatten active banners + any multi-image carousel slides into one ordered list
  const resolvedSlides: ResolvedSlide[] = []
  for (const b of banners || []) {
    if (!b.is_active) continue
    const bannerSlides = Array.isArray(b.slides)
      ? [...b.slides]
          .filter((s) => typeof s?.image_url === 'string' && s.image_url.trim().length > 0)
          .sort((a, c) => (a.sort_order ?? 0) - (c.sort_order ?? 0))
      : []

    if (bannerSlides.length > 0) {
      bannerSlides.forEach((s, idx) => {
        resolvedSlides.push({
          key: `${b.id}-${s.id || idx}`,
          imageUrl: s.image_url.trim(),
          alt: s.image_alt?.trim() || b.image_alt || b.internal_name,
          href: s.link?.trim() || b.cta_link?.trim() || '',
        })
      })
    } else if (typeof b.image_url === 'string' && b.image_url.trim().length > 0) {
      resolvedSlides.push({
        key: b.id,
        imageUrl: b.image_url.trim(),
        alt: b.image_alt || b.internal_name,
        href: b.cta_link?.trim() || '',
      })
    }
  }

  const [activeIndex, setActiveIndex] = useState(0)
  const [isPaused, setIsPaused] = useState(false)

  const total = resolvedSlides.length

  const goNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % total)
  }, [total])

  const goPrev = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + total) % total)
  }, [total])

  useEffect(() => {
    if (total <= 1 || isPaused) return
    const timer = setInterval(goNext, 5000)
    return () => clearInterval(timer)
  }, [total, isPaused, goNext])

  // Do not render any container or blank space when no banners are active
  if (total === 0) {
    return null
  }

  // Single clickable promotional banner
  if (total === 1) {
    return (
      <section
        aria-label="Promotional Banner"
        className="w-full bg-white px-4 sm:px-6 md:px-8 lg:px-12 pt-6 pb-2"
      >
        <div className="max-w-7xl mx-auto">
          <BannerSlideItem slide={resolvedSlides[0]} />
        </div>
      </section>
    )
  }

  // Responsive carousel for multiple banners / slides
  const currentIndex = activeIndex % total

  return (
    <section
      aria-label="Promotional Banners"
      className="w-full bg-white px-4 sm:px-6 md:px-8 lg:px-12 pt-6 pb-2"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
    >
      <div className="max-w-7xl mx-auto">
        <div className="relative">
          <div className="overflow-hidden rounded-xl">
            <div
              className="flex transition-transform duration-500 ease-out"
              style={{ transform: `translateX(-${currentIndex * 100}%)` }}
            >
              {resolvedSlides.map((slide, idx) => (
                <div key={slide.key} className="w-full shrink-0">
                  <BannerSlideItem slide={slide} priority={idx === 0} />
                </div>
              ))}
            </div>
          </div>

          {/* Navigation Arrows */}
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous banner"
            className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-gray-800 shadow-md flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next banner"
            className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-gray-800 shadow-md flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          {/* Pagination Dots */}
          <div className="flex items-center justify-center gap-2 mt-3">
            {resolvedSlides.map((slide, idx) => {
              const isActive = idx === currentIndex
              return (
                <button
                  key={slide.key}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Go to banner ${idx + 1}`}
                  aria-current={isActive ? 'true' : undefined}
                  className={`h-2 rounded-full transition-all ${
                    isActive
                      ? 'w-6 bg-orange-600'
                      : 'w-2 bg-gray-300 hover:bg-gray-400'
                  }`}
                />
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
