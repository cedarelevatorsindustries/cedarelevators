import { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  Phone,
  MessageSquare,
} from 'lucide-react'
import { getActiveServices, getServiceBySlug } from '@/lib/data/services'
import { getOptimizedImageUrl } from '@/lib/media/image-url'
import { getCanonicalUrl } from '@/lib/config/urls'

export const revalidate = 3600

interface ServiceDetailPageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: ServiceDetailPageProps): Promise<Metadata> {
  const { slug } = await params
  const service = await getServiceBySlug(slug)

  if (!service) {
    return {
      title: 'Service Not Found | Cedar Elevators',
    }
  }

  const canonicalUrl = getCanonicalUrl(`/services/${service.slug}`)
  return {
    title: `${service.name} | Cedar Elevators Services`,
    description: service.short_description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: `${service.name} | Cedar Elevators`,
      description: service.short_description,
      url: canonicalUrl,
      images: service.image_url ? [service.image_url] : [],
      type: 'website',
    },
  }
}

export default async function ServiceDetailPage({ params }: ServiceDetailPageProps) {
  const { slug } = await params

  const [service, allServices] = await Promise.all([
    getServiceBySlug(slug),
    getActiveServices(),
  ])

  if (!service) {
    notFound()
  }

  const relatedServices = allServices.filter((s) => s.id !== service.id)
  const mainImage = getOptimizedImageUrl(service.image_url, 'detail') || service.image_url
  const quoteHref = `/quotes/new?type=service&service=${encodeURIComponent(service.slug)}`

  return (
    <div className="w-full bg-white min-h-screen pt-24 sm:pt-28 pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 lg:px-12">
        {/* Breadcrumb: Home / Service Name */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs sm:text-sm text-zinc-500 mb-6">
          <Link href="/" className="hover:text-zinc-900 transition-colors">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          <span className="text-zinc-900 font-medium truncate">{service.name}</span>
        </nav>

        {/* Main 2-Column Service Detail Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left: Service Image */}
          <div className="lg:col-span-6">
            <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden border border-zinc-200 bg-zinc-100 shadow-xs">
              <img
                src={mainImage}
                alt={service.name}
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          {/* Right: Service Details + Dual CTAs */}
          <div className="lg:col-span-6 space-y-6">
            <div>
              <span className="type-eyebrow inline-block text-[#E85A24] mb-2">
                Cedar Infrastructure Service
              </span>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight text-zinc-900 leading-tight">
                {service.name}
              </h1>
              <p className="mt-3 text-sm sm:text-base text-zinc-600 leading-relaxed">
                {service.short_description}
              </p>
            </div>

            {/* Primary Actions: Request a Quote & Contact Cedar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <Link
                href={quoteHref}
                className="inline-flex items-center justify-center gap-2 bg-[#E85A24] hover:bg-[#D14C1A] text-white font-medium text-sm px-6 py-3 rounded-xl shadow-sm transition-colors"
                data-testid="service-request-quote-cta"
              >
                <span>Request a Quote</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <Link
                href="/contact"
                className="inline-flex items-center justify-center gap-2 border border-zinc-300 bg-white hover:bg-zinc-50 text-zinc-900 font-medium text-sm px-6 py-3 rounded-xl transition-colors"
                data-testid="service-contact-cedar-cta"
              >
                <Phone className="w-4 h-4 text-[#E85A24]" />
                <span>Contact Cedar</span>
              </Link>
            </div>

            {/* Direct Quick Contact Links (reusing existing Contact Cedar channels) */}
            <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-600 pt-1">
              <a
                href="tel:+917871731844"
                className="inline-flex items-center gap-1.5 hover:text-[#E85A24] transition-colors"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>+91 7871731844</span>
              </a>
              <span className="text-zinc-300">|</span>
              <a
                href="https://wa.me/917871731844"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 hover:text-emerald-700 transition-colors"
              >
                <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                <span>WhatsApp Engineering Desk</span>
              </a>
            </div>

            {/* Full Description */}
            <div className="pt-5 border-t border-zinc-200 space-y-3">
              <h2 className="text-base font-semibold text-zinc-900">Service Overview</h2>
              <p className="text-sm text-zinc-600 leading-relaxed">
                {service.full_description}
              </p>
            </div>

            {/* Scope & Deliverables */}
            {service.scope_items.length > 0 && (
              <div className="pt-5 border-t border-zinc-200 space-y-3">
                <h2 className="text-base font-semibold text-zinc-900">Scope &amp; Deliverables</h2>
                <ul className="space-y-2.5">
                  {service.scope_items.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-sm text-zinc-700">
                      <CheckCircle2 className="w-4 h-4 text-[#E85A24] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Related Services */}
        {relatedServices.length > 0 && (
          <section className="mt-16 pt-10 border-t border-zinc-200">
            <div className="flex items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="text-xl font-semibold text-zinc-900">Other Infrastructure Services</h2>
                <p className="text-xs sm:text-sm text-zinc-600 mt-1">
                  Explore complementary elevator shaft preparation services from Cedar Elevators.
                </p>
              </div>
              <Link
                href="/#services-section"
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 hover:text-zinc-900"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Home</span>
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {relatedServices.map((rel) => {
                const relImg = getOptimizedImageUrl(rel.image_url, 'card') || rel.image_url
                return (
                  <Link
                    key={rel.id}
                    href={`/services/${rel.slug}`}
                    className="group rounded-xl border border-zinc-200 bg-white overflow-hidden hover:border-orange-300 hover:shadow-sm transition-all flex flex-col"
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden bg-zinc-100">
                      <img
                        src={relImg}
                        alt={rel.name}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-zinc-900 group-hover:text-[#E85A24] transition-colors">
                          {rel.name}
                        </h3>
                        <p className="text-xs text-zinc-600 mt-1 line-clamp-2">
                          {rel.short_description}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#E85A24] pt-1">
                        <span>View Details</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </Link>
                )
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}

