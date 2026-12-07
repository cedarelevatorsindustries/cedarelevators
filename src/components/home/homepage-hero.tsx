'use client'

import Link from 'next/link'
import Image from 'next/image'
import { ArrowRight } from 'lucide-react'
import { CompactHero } from './compact-hero'
import type { Banner } from '@/lib/types/banners'

interface HomepageHeroProps {
  heroBanner?: Banner | null
}

function isExternalUrl(url: string): boolean {
  return /^https?:\/\//i.test(url)
}

export function HomepageHero({ heroBanner }: HomepageHeroProps) {
  // Fallback to default hero whenever no active Hero Banner is configured
  if (!heroBanner || !heroBanner.is_active || !heroBanner.image_url?.trim()) {
    return <CompactHero />
  }

  const heading = heroBanner.title?.trim() || ''
  const description = heroBanner.subtitle?.trim() || ''
  const ctaType = heroBanner.cta_type || 'none'
  const ctaLabel = heroBanner.cta_text?.trim() || ''
  const destinationUrl = heroBanner.cta_link?.trim() || ''

  const showDirectButton = ctaType === 'button' && Boolean(ctaLabel) && Boolean(destinationUrl)
  const isWholeImageClickable = ctaType === 'image' && Boolean(destinationUrl)
  const hasOverlayContent = Boolean(heading || description || showDirectButton)

  const bannerInner = (
    <div className="relative w-full aspect-[16/8] sm:aspect-[21/7] lg:aspect-[28/9] min-h-[200px] sm:min-h-[260px] max-h-[420px] overflow-hidden bg-gray-900">
      <Image
        src={heroBanner.image_url}
        alt={heroBanner.image_alt || heading || heroBanner.internal_name}
        fill
        priority
        sizes="100vw"
        className={`object-cover ${
          isWholeImageClickable
            ? 'transition-transform duration-500 group-hover:scale-[1.015]'
            : ''
        }`}
      />

      {hasOverlayContent && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/70 via-black/40 to-transparent"
          />
          <div className="absolute inset-0 flex items-center">
            <div className="w-full px-4 sm:px-6 md:px-8 lg:px-12">
              <div className="max-w-7xl mx-auto">
                <div className="max-w-2xl space-y-3 sm:space-y-4">
                  {heading && (
                    <h1 className="type-hero text-white drop-shadow-xs">{heading}</h1>
                  )}
                  {description && (
                    <p className="type-body text-white/90 max-w-xl drop-shadow-xs">
                      {description}
                    </p>
                  )}
                  {showDirectButton &&
                    (isExternalUrl(destinationUrl) ? (
                      <a
                        href={destinationUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="type-button group inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-orange-600 hover:bg-orange-500 active:bg-orange-700 text-white rounded-lg shadow-sm transition-all duration-150 min-h-[42px]"
                      >
                        <span>{ctaLabel}</span>
                        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                      </a>
                    ) : (
                      <Link
                        href={destinationUrl}
                        className="type-button group inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-orange-600 hover:bg-orange-500 active:bg-orange-700 text-white rounded-lg shadow-sm transition-all duration-150 min-h-[42px]"
                      >
                        <span>{ctaLabel}</span>
                        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                      </Link>
                    ))}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )

  return (
    <section
      aria-label={heading || heroBanner.internal_name || 'Promotional Hero Banner'}
      className="w-full pt-[72px] sm:pt-[76px] bg-white"
    >
      {isWholeImageClickable ? (
        isExternalUrl(destinationUrl) ? (
          <a
            href={destinationUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group block w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
          >
            {bannerInner}
          </a>
        ) : (
          <Link
            href={destinationUrl}
            className="group block w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
          >
            {bannerInner}
          </Link>
        )
      ) : (
        bannerInner
      )}
    </section>
  )
}
