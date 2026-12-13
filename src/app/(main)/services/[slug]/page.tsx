import { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowRight, Phone } from 'lucide-react'
import { getActiveServices, getServiceBySlug } from '@/lib/data/services'
import {
  VERIFIED_SERVICE_ADVANTAGES,
  getServiceEditorial,
  resolveServiceImage,
} from '@/lib/data/service-content'
import { getOptimizedImageUrl } from '@/lib/media/image-url'
import { getCanonicalUrl } from '@/lib/config/urls'
import { CEDAR_CONTACT } from '@/lib/config/contact'
import { ServiceFaqAccordion } from '@/components/services/service-faq-accordion'
import { ServiceProjectGallery } from '@/components/services/service-project-gallery'
import {
  ServiceHeroMedia,
  type ServiceHeroImage,
} from '@/components/services/service-hero-media'
import {
  OtherServicesExpandable,
  type ExpandableServiceItem,
} from '@/components/services/other-services-expandable'

export const revalidate = 3600

interface ServiceDetailPageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({
  params,
}: ServiceDetailPageProps): Promise<Metadata> {
  const { slug } = await params
  const service = await getServiceBySlug(slug)

  if (!service) {
    return {
      title: 'Service Not Found | Cedar Elevators',
    }
  }

  const canonicalUrl = getCanonicalUrl(`/services/${service.slug}`)
  const imageUrl = resolveServiceImage(service)

  return {
    title: `${service.name} | Cedar Elevators Services`,
    description: service.short_description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: `${service.name} | Cedar Elevators`,
      description: service.short_description,
      url: canonicalUrl,
      images: imageUrl ? [imageUrl] : [],
      type: 'website',
    },
  }
}

export default async function ServiceDetailPage({
  params,
}: ServiceDetailPageProps) {
  const { slug } = await params

  const [service, allServices] = await Promise.all([
    getServiceBySlug(slug),
    getActiveServices(),
  ])

  if (!service) {
    notFound()
  }

  const serviceIndex = Math.max(
    0,
    allServices.findIndex((s) => s.id === service.id)
  )
  const editorial = getServiceEditorial(service, serviceIndex)
  const relatedServices = allServices
    .map((s, idx) => ({ service: s, idx }))
    .filter(({ service: s }) => s.id !== service.id)

  const rawImage = resolveServiceImage(service)
  const mainImage = rawImage ? getOptimizedImageUrl(rawImage, 'detail') || rawImage : null
  const quoteHref = `/quotes/new?type=service&service=${encodeURIComponent(service.slug)}`

  // Hero shows ONLY the primary service image (or typography-led fallback if missing)
  const heroImages: ServiceHeroImage[] = mainImage
    ? [{ src: mainImage, alt: editorial.imageAlt }]
    : []

  // Gallery is completely independent from the primary image; hidden when empty
  const galleryImages = service.gallery_images.map((img, idx) => ({
    src: getOptimizedImageUrl(img.url, 'gallery') || img.url,
    alt: img.alt || `${service.name} gallery image ${idx + 1}`,
    caption: img.caption,
  }))

  // Readable paragraphs for Full Description
  const overviewParagraphs = service.full_description
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)

  // Valid FAQs from Admin CMS (hidden when empty)
  const faqs = service.faqs

  const otherServiceItems: ExpandableServiceItem[] = relatedServices.map(
    ({ service: rel, idx }) => {
      const relEditorial = getServiceEditorial(rel, idx)
      const relRawImage = resolveServiceImage(rel)
      return {
        id: rel.id,
        slug: rel.slug,
        name: rel.name,
        number: relEditorial.number,
        categoryLabel: relEditorial.categoryLabel,
        summary: relEditorial.listSummary,
        image: relRawImage ? getOptimizedImageUrl(relRawImage, 'card') || relRawImage : null,
        imageAlt: relEditorial.imageAlt,
      }
    }
  )

  return (
    <div className="w-full bg-white min-h-screen">
      {/* SECTION 01 — SERVICE HERO (IMAGE-LED OR TYPOGRAPHY-LED FALLBACK) */}
      <ServiceHeroMedia images={heroImages}>
        <div className="max-w-2xl space-y-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="text-xs tabular-nums tracking-wider text-[#E85A24]">
                {editorial.number}
              </span>
              <span className="w-5 h-px bg-[#E85A24]" aria-hidden="true" />
              <span className="type-eyebrow text-[#E85A24]">
                {editorial.categoryLabel}
              </span>
            </div>

            <h1 className="type-hero text-white tracking-tight text-balance">
              {service.name}
            </h1>

            <p className="type-body text-zinc-200 leading-relaxed max-w-xl">
              {service.short_description}
            </p>
          </div>

          <div className="flex flex-row items-center gap-2.5 sm:gap-3 pt-1 w-full sm:w-auto">
            <Link
              href={quoteHref}
              className="type-button flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 sm:gap-2 bg-[#E85A24] hover:bg-[#D14C1A] text-white px-4 sm:px-6 py-2.5 sm:py-3 rounded-lg transition-colors min-h-[44px] whitespace-nowrap text-xs sm:text-sm"
              data-testid="service-request-quote-cta"
            >
              <span>Request a Quote</span>
              <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            </Link>

            <Link
              href="/contact"
              className="type-button flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 border border-white/35 bg-white/10 hover:bg-white/20 text-white px-4 sm:px-6 py-2.5 sm:py-3 rounded-lg transition-colors min-h-[44px] whitespace-nowrap backdrop-blur-xs text-xs sm:text-sm"
              data-testid="service-contact-cedar-cta"
            >
              <span>Contact Cedar</span>
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 border-t border-white/20 text-xs sm:text-sm text-zinc-200">
            <a
              href={CEDAR_CONTACT.phoneHref}
              className="inline-flex items-center gap-1.5 hover:text-[#E85A24] transition-colors"
            >
              <Phone className="w-3.5 h-3.5 text-zinc-300" />
              <span>{CEDAR_CONTACT.phoneDisplay}</span>
            </a>
            <a
              href={CEDAR_CONTACT.whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 hover:text-emerald-300 transition-colors"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 640 640"
                aria-hidden="true"
                className="w-4 h-4 fill-[#25D366] shrink-0"
              >
                <path d="M476.9 161.1C435 119.1 379.2 96 319.9 96C197.5 96 97.9 195.6 97.9 318C97.9 357.1 108.1 395.3 127.5 429L96 544L213.7 513.1C246.1 530.8 282.6 540.1 319.8 540.1L319.9 540.1C442.2 540.1 544 440.5 544 318.1C544 258.8 518.8 203.1 476.9 161.1zM319.9 502.7C286.7 502.7 254.2 493.8 225.9 477L219.2 473L149.4 491.3L168 423.2L163.6 416.2C145.1 386.8 135.4 352.9 135.4 318C135.4 216.3 218.2 133.5 320 133.5C369.3 133.5 415.6 152.7 450.4 187.6C485.2 222.5 506.6 268.8 506.5 318.1C506.5 419.9 421.6 502.7 319.9 502.7zM421.1 364.5C415.6 361.7 388.3 348.3 383.2 346.5C378.1 344.6 374.4 343.7 370.7 349.3C367 354.9 356.4 367.3 353.1 371.1C349.9 374.8 346.6 375.3 341.1 372.5C308.5 356.2 287.1 343.4 265.6 306.5C259.9 296.7 271.3 297.4 281.9 276.2C283.7 272.5 282.8 269.3 281.4 266.5C280 263.7 268.9 236.4 264.3 225.3C259.8 214.5 255.2 216 251.8 215.8C248.6 215.6 244.9 215.6 241.2 215.6C237.5 215.6 231.5 217 226.4 222.5C221.3 228.1 207 241.5 207 268.8C207 296.1 226.9 322.5 229.6 326.2C232.4 329.9 268.7 385.9 324.4 410C359.6 425.2 373.4 426.5 391 423.9C401.7 422.3 423.8 410.5 428.4 397.5C433 384.5 433 373.4 431.6 371.1C430.3 368.6 426.6 367.2 421.1 364.5z" />
              </svg>
              <span>WhatsApp Cedar</span>
            </a>
          </div>
        </div>
      </ServiceHeroMedia>

      {/* SECTION 02 — UNDERSTANDING THE SERVICE */}
      <section className="w-full bg-white py-14 sm:py-20 border-b border-zinc-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 lg:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-start">
            <div className="lg:col-span-4 space-y-2">
              <span className="type-eyebrow text-[#E85A24] block">Overview</span>
              <h2 className="type-section text-zinc-900">
                Understanding the Service
              </h2>
            </div>

            <div className="lg:col-span-8 space-y-4">
              {overviewParagraphs.map((paragraph, idx) => (
                <p
                  key={idx}
                  className="text-base sm:text-lg text-zinc-700 leading-[1.7] max-w-3xl"
                >
                  {paragraph}
                </p>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 03 — SCOPE OF WORK (HIDDEN WHEN EMPTY) */}
      {service.scope_items.length > 0 && (
        <section className="w-full bg-white py-14 sm:py-20 border-b border-zinc-200/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 lg:px-12">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-zinc-200">
              <div className="space-y-2 max-w-2xl">
                <span className="type-eyebrow text-[#E85A24] block">Scope of Work</span>
                <h2 className="type-section text-zinc-900">
                  What This Service Covers
                </h2>
              </div>
              <span className="type-eyebrow text-zinc-500 tabular-nums">
                {String(service.scope_items.length).padStart(2, '0')} Key Activities
              </span>
            </div>

            <ol className="divide-y divide-zinc-200 border-b border-zinc-200">
              {service.scope_items.map((item, idx) => (
                <li
                  key={`${idx}-${item}`}
                  className="grid grid-cols-12 gap-4 items-baseline py-5 sm:py-6"
                >
                  <span className="col-span-2 sm:col-span-1 text-sm tabular-nums tracking-wider text-[#E85A24]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <p className="col-span-10 sm:col-span-11 text-base sm:text-lg text-zinc-800 leading-relaxed max-w-3xl">
                    {item}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {/* SECTION 04 — SERVICE GALLERY (HIDDEN WHEN EMPTY) */}
      {galleryImages.length > 0 && (
        <section className="w-full bg-[#F8F7F4] py-14 sm:py-20 border-b border-zinc-200/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 lg:px-12">
            <div className="space-y-2 mb-8 sm:mb-10 max-w-2xl">
              <span className="type-eyebrow text-[#E85A24] block">Gallery</span>
              <h2 className="type-section text-zinc-900">Service Gallery</h2>
            </div>

            <ServiceProjectGallery
              images={galleryImages}
              serviceName={service.name}
            />
          </div>
        </section>
      )}

      {/* SECTION 05 — WHY WORK WITH CEDAR (SHARED COMPANY-WIDE SECTION) */}
      <section className="w-full bg-[#F8F7F4] py-14 sm:py-20 border-b border-zinc-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 lg:px-12">
          <div className="space-y-2 mb-10 max-w-2xl">
            <span className="type-eyebrow text-[#E85A24] block">Cedar Approach</span>
            <h2 className="type-section text-zinc-900">
              Why Work With Cedar
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-zinc-300/80">
            {VERIFIED_SERVICE_ADVANTAGES.map((item, idx) => (
              <div
                key={item.title}
                className="py-6 sm:py-8 sm:pr-8 lg:px-6 lg:first:pl-0 lg:last:pr-0 border-b lg:border-b-0 lg:border-r lg:last:border-r-0 border-zinc-300/80 space-y-2"
              >
                <span className="text-xs tabular-nums tracking-wider text-zinc-400 block">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <h3 className="text-lg tracking-[-0.015em] text-zinc-900">
                  {item.title}
                </h3>
                <p className="type-body-sm text-zinc-600 leading-relaxed">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 06 — SERVICE FAQs (HIDDEN WHEN EMPTY) */}
      {faqs.length > 0 && (
        <section className="w-full bg-white py-14 sm:py-20 border-b border-zinc-200/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 lg:px-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
              <div className="lg:col-span-4 space-y-2">
                <span className="type-eyebrow text-[#E85A24] block">FAQ</span>
                <h2 className="type-section text-zinc-900">
                  Frequently Asked Questions
                </h2>
                <p className="type-body-sm text-zinc-600 pt-1">
                  Common questions about {service.name.toLowerCase()}.
                </p>
              </div>

              <div className="lg:col-span-8">
                <ServiceFaqAccordion items={faqs} />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* SECTION 08 — RELATED SERVICES (HIDDEN WHEN EMPTY) */}
      {otherServiceItems.length > 0 && (
        <OtherServicesExpandable items={otherServiceItems} />
      )}

      {/* SECTION 07 — FINAL ENQUIRY CTA */}
      <section className="w-full bg-black text-white py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 lg:px-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
            <div className="max-w-2xl space-y-3">
              <span className="type-eyebrow text-[#E85A24] block">
                Start an Enquiry
              </span>
              <h2 className="type-hero text-white tracking-tight">
                Planning Your Next Elevator Project?
              </h2>
              <p className="type-body text-zinc-300 leading-relaxed">
                Share your project requirements with Cedar. Our team can discuss the service and quotation requirements with you.
              </p>
            </div>

            <div className="flex flex-row items-center gap-2.5 sm:gap-3 shrink-0 w-full sm:w-auto">
              <Link
                href={quoteHref}
                className="type-button flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 sm:gap-2 bg-[#E85A24] hover:bg-[#D14C1A] text-white px-4 sm:px-6 py-2.5 sm:py-3 rounded-lg transition-colors min-h-[44px] whitespace-nowrap text-xs sm:text-sm"
              >
                <span>Request a Quote</span>
                <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              </Link>

              <Link
                href="/contact"
                className="type-button flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/15 text-white border border-white/25 hover:border-white/40 px-4 sm:px-6 py-2.5 sm:py-3 rounded-lg transition-colors min-h-[44px] whitespace-nowrap text-xs sm:text-sm"
              >
                <span>Contact Cedar</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
