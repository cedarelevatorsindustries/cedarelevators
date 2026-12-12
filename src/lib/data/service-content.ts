import type { CedarService } from '@/lib/data/services'

export interface ServiceFaqItem {
  question: string
  answer: string
}

export interface ServiceGalleryImage {
  src: string
  alt: string
  caption?: string
}

export interface ServiceAdvantageItem {
  title: string
  description: string
}

export interface ServiceEditorialConfig {
  /** Display index such as "01" */
  number: string
  /** Short category label shown above the service title */
  categoryLabel: string
  /** Concise editorial summary used in the homepage showcase row */
  listSummary: string
  /** Industrial photograph path for the homepage row and Service Detail Page hero */
  editorialImage: string
  /** Descriptive alt text for the editorial photograph */
  imageAlt: string
  /** Optional real Cedar project gallery photographs (hidden when empty) */
  galleryImages: ServiceGalleryImage[]
  /** Verified FAQs scoped to this service */
  faqs: ServiceFaqItem[]
}

export const SERVICES_HERO_IMAGE = '/images/services/services-hero-shaft.jpg'

/**
 * Verified advantages grounded in Cedar Elevators' existing brand messaging.
 * Do not add unverified certifications, project counts, timelines, or guarantees here.
 */
export const VERIFIED_SERVICE_ADVANTAGES: ServiceAdvantageItem[] = [
  {
    title: 'Engineering-Grade Standards',
    description: 'Attention to shaft tolerances, component fitment, and quality-focused site work.',
  },
  {
    title: 'Component & Service Alignment',
    description: 'Coordinated alongside Cedar’s elevator components and spare parts catalogue.',
  },
  {
    title: 'Clear Quotation Assistance',
    description: 'Project-based enquiry support to discuss scope, shaft details, and requirements.',
  },
  {
    title: 'Direct Engineering Desk',
    description: 'Reach the Cedar team directly via quotation form, phone, or WhatsApp.',
  },
]

const SHARED_QUOTATION_FAQS: ServiceFaqItem[] = [
  {
    question: 'What information is required for a quotation?',
    answer:
      'Share your project location, building type, shaft status or available dimensions, and a brief note on the work you need. You can also mention whether you already have elevator OEM drawings.',
  },
  {
    question: 'Can Cedar discuss project-specific requirements?',
    answer:
      'Yes. Use the Request a Quote form to describe your site requirements, or contact our team directly by phone or WhatsApp to discuss the scope before submitting.',
  },
  {
    question: 'How can I contact the Cedar team?',
    answer:
      'You can reach Cedar Elevators through the Contact page, by calling +91 7871731844, emailing contact@cedarelevators.in, or messaging us on WhatsApp during business hours (Monday to Saturday, 9:30 AM – 7:00 PM).',
  },
]

const SERVICE_EDITORIAL_MAP: Record<string, ServiceEditorialConfig> = {
  'lift-shaft-civil-work-and-entrance': {
    number: '01',
    categoryLabel: 'Civil & Entrance Preparation',
    listSummary: 'RCC shaft alignment, pit preparation, and landing entrance finishing.',
    editorialImage: '/images/services/service-civil-work.jpg',
    imageAlt: 'Reinforced concrete lift shaft landing entrance under preparation',
    galleryImages: [],
    faqs: [
      {
        question: 'What details should I provide about my lift shaft for civil work?',
        answer:
          'Share the number of floors/stops, approximate shaft opening dimensions, pit depth status, and whether the building is new construction or an existing structure.',
      },
      ...SHARED_QUOTATION_FAQS,
    ],
  },
  'lift-shaft-waterproofing-and-whitewash': {
    number: '02',
    categoryLabel: 'Surface Protection & Finishing',
    listSummary: 'Pit waterproofing, seepage treatment, and bright interior shaft whitewash.',
    editorialImage: '/images/services/service-waterproofing.jpg',
    imageAlt: 'Waterproofed and whitewashed concrete elevator shaft interior',
    galleryImages: [],
    faqs: [
      {
        question: 'What details help when enquiring about shaft waterproofing?',
        answer:
          'Let us know whether the shaft has active water seepage or dampness, the pit dimensions, the approximate shaft height or number of stops, and whether the lift is already installed or pending installation.',
      },
      ...SHARED_QUOTATION_FAQS,
    ],
  },
  'lift-shaft-electrical-and-earthing': {
    number: '03',
    categoryLabel: 'Power, Lighting & Earthing',
    listSummary: 'Dedicated supply routing, shaft lighting, pit safety switches, and earthing.',
    editorialImage: '/images/services/service-electrical.jpg',
    imageAlt: 'Industrial electrical conduits, bulkhead lighting, and earthing panel inside a lift shaft',
    galleryImages: [],
    faqs: [
      {
        question: 'What information is helpful for an electrical and earthing enquiry?',
        answer:
          'Include the building location, number of stops, whether a main power supply point is available near the machine room or top floor, and any OEM electrical requirement notes if you have them.',
      },
      ...SHARED_QUOTATION_FAQS,
    ],
  },
  'lift-shaft-steel-structure-work': {
    number: '04',
    categoryLabel: 'Structural Steel Framing',
    listSummary: 'Self-supporting steel shaft fabrication, bracing, and bracket supports.',
    editorialImage: '/images/services/service-steel-structure.jpg',
    imageAlt: 'Structural steel elevator shaft framework with cross-bracing erected inside a building core',
    galleryImages: [],
    faqs: [
      {
        question: 'What details should I share for a steel structure enquiry?',
        answer:
          'Provide the building type, total travel height or number of floors, available footprint dimensions, and whether the steel structure is for an indoor core or an exterior/facade installation.',
      },
      ...SHARED_QUOTATION_FAQS,
    ],
  },
}

/**
 * Returns editorial presentation metadata for a given Cedar service,
 * falling back cleanly if a new service is added later in the database.
 */
export function getServiceEditorial(service: CedarService, index = 0): ServiceEditorialConfig {
  const mapped = SERVICE_EDITORIAL_MAP[service.slug]
  if (mapped) return mapped

  return {
    number: String(index + 1).padStart(2, '0'),
    categoryLabel: 'Cedar Infrastructure Service',
    listSummary: service.short_description,
    editorialImage: service.image_url,
    imageAlt: service.name,
    galleryImages: [],
    faqs: [
      {
        question: 'What details should I provide about my lift shaft?',
        answer:
          'Share your building type, number of stops, approximate shaft dimensions, and current site status so our team can review your requirement.',
      },
      ...SHARED_QUOTATION_FAQS,
    ],
  }
}

/**
 * Resolves the best display image for a service, preferring the curated
 * industrial photography over legacy placeholder illustration paths.
 */
export function resolveServiceImage(service: CedarService): string {
  const mapped = SERVICE_EDITORIAL_MAP[service.slug]
  if (mapped?.editorialImage) {
    return mapped.editorialImage
  }
  return service.image_url
}
