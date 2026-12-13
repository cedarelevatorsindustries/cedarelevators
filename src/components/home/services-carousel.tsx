'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { getOptimizedImageUrl } from '@/lib/media/image-url'
import type { CedarService } from '@/lib/data/services'
import {
  getServiceEditorial,
  resolveServiceImage,
} from '@/lib/data/service-content'

interface ServicesCarouselProps {
  services: CedarService[]
}

export function ServicesCarousel({ services }: ServicesCarouselProps) {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({})

  if (!services || services.length === 0) {
    return null
  }

  return (
    <section
      id="services-section"
      aria-labelledby="services-section-heading"
      className="w-full bg-[#EFEDE8] border-t border-zinc-300/60"
    >
      {/* A. Full-Width Clean Editorial Introduction (No Background Image) */}
      <div className="w-full border-b border-zinc-300/70">
        <div className="w-full px-4 sm:px-6 md:px-8 lg:px-12 pt-14 sm:pt-18 lg:pt-20 pb-10 sm:pb-12">
          <div className="max-w-3xl">
            <span className="type-eyebrow inline-block text-[#E85A24] mb-3">
              Cedar Services
            </span>

            <h2
              id="services-section-heading"
              className="type-hero text-zinc-900 tracking-tight text-balance"
            >
              Beyond the Elevator. We Build What Supports It.
            </h2>

            <p className="type-body text-zinc-600 mt-4 max-w-2xl leading-relaxed">
              From shaft preparation to essential electrical and structural work, Cedar provides services that support elevator installation projects.
            </p>
          </div>
        </div>
      </div>

      {/* B. Full-Width Service Row Cards (Image-Present OR Text-Led Fallback) */}
      <div className="w-full px-4 sm:px-6 md:px-8 lg:px-12 py-10 sm:py-14 lg:py-16">
        <ol className="flex flex-col gap-5 sm:gap-6">
          {services.map((service, index) => {
            const editorial = getServiceEditorial(service, index)
            const rawImg = resolveServiceImage(service)
            const imgSrc = rawImg ? getOptimizedImageUrl(rawImg, 'detail') || rawImg : null
            const hasImage = Boolean(imgSrc && !failedImages[service.id])

            return (
              <li key={service.id}>
                <Link
                  href={`/services/${service.slug}`}
                  className={`group relative flex flex-col md:block w-full overflow-hidden rounded-xl border border-zinc-300/80 bg-white shadow-[0_2px_12px_rgba(23,23,23,0.06)] transition-all duration-300 hover:border-zinc-400/70 hover:shadow-[0_8px_24px_rgba(23,23,23,0.10)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85A24]/40 ${
                    hasImage ? 'md:min-h-[260px] lg:min-h-[300px]' : ''
                  }`}
                >
                  {hasImage && imgSrc && (
                    <>
                      {/* Mobile Image (Top, visible without hover) */}
                      <div className="relative md:hidden w-full aspect-[16/10] overflow-hidden bg-zinc-200">
                        <img
                          src={imgSrc}
                          alt={editorial.imageAlt}
                          loading="lazy"
                          decoding="async"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [service.id]: true }))
                          }
                          className="w-full h-full object-cover"
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-white to-transparent"
                        />
                      </div>

                      {/* Desktop Right-Side Image with Seamless Center Gradient Fade */}
                      <div
                        aria-hidden="true"
                        className="hidden md:block absolute inset-y-0 right-0 w-[62%] lg:w-[60%] overflow-hidden"
                      >
                        <img
                          src={imgSrc}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [service.id]: true }))
                          }
                          className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                        />
                        <div
                          className="absolute inset-0"
                          style={{
                            background:
                              'linear-gradient(90deg, #FFFFFF 0%, rgba(255,255,255,0.92) 14%, rgba(255,255,255,0.45) 38%, rgba(255,255,255,0) 62%)',
                          }}
                        />
                      </div>
                    </>
                  )}

                  {/* Content Panel (Full-width text-led when no image) */}
                  <div
                    className={`relative z-10 flex flex-col justify-between p-6 sm:p-8 lg:p-10 gap-8 ${
                      hasImage
                        ? 'md:min-h-[260px] lg:min-h-[300px] md:w-[54%] lg:w-[48%]'
                        : 'md:flex-row md:items-end'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center gap-2.5">
                        <span className="text-xs tabular-nums tracking-wider text-[#E85A24]">
                          {editorial.number}
                        </span>
                        <span className="w-4 h-px bg-zinc-300" aria-hidden="true" />
                        <span className="type-eyebrow text-zinc-500">
                          {editorial.categoryLabel}
                        </span>
                      </div>

                      <h3 className="text-2xl sm:text-3xl lg:text-[2.125rem] tracking-[-0.03em] leading-[1.12] text-zinc-900 group-hover:text-[#E85A24] transition-colors duration-200 max-w-xl">
                        {service.name}
                      </h3>
                    </div>

                    <div className="space-y-4 shrink-0">
                      <p className="type-body-sm text-zinc-600 leading-relaxed max-w-sm">
                        {editorial.listSummary}
                      </p>

                      <div className="inline-flex items-center gap-2 text-sm text-zinc-900 group-hover:text-[#E85A24] transition-colors duration-200">
                        <span className="border-b border-zinc-400/70 group-hover:border-[#E85A24] pb-0.5">
                          View Details
                        </span>
                        <ArrowUpRight className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </div>
                    </div>
                  </div>
                </Link>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}

export default ServicesCarousel
