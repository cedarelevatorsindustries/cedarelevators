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
  /** Descriptive alt text for the service photograph */
  imageAlt: string
}

/**
 * Shared company-wide advantages grounded in Cedar Elevators' existing messaging.
 * Reused across all Service Detail Pages (not duplicated per service record).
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

const SERVICE_LABEL_MAP: Record<string, { categoryLabel: string; imageAlt: string }> = {
  'lift-shaft-civil-work-and-entrance': {
    categoryLabel: 'Civil & Entrance Preparation',
    imageAlt: 'Reinforced concrete lift shaft landing entrance under preparation',
  },
  'lift-shaft-waterproofing-and-whitewash': {
    categoryLabel: 'Surface Protection & Finishing',
    imageAlt: 'Waterproofed and whitewashed concrete elevator shaft interior',
  },
  'lift-shaft-electrical-and-earthing': {
    categoryLabel: 'Power, Lighting & Earthing',
    imageAlt: 'Industrial electrical conduits, bulkhead lighting, and earthing panel inside a lift shaft',
  },
  'lift-shaft-steel-structure-work': {
    categoryLabel: 'Structural Steel Framing',
    imageAlt: 'Structural steel elevator shaft framework with cross-bracing erected inside a building core',
  },
}

/**
 * Returns editorial presentation metadata for a given Cedar service,
 * falling back cleanly if a new service is added via Admin.
 */
export function getServiceEditorial(service: CedarService, index = 0): ServiceEditorialConfig {
  const mapped = SERVICE_LABEL_MAP[service.slug]
  const displayNum = String(service.display_order > 0 ? service.display_order : index + 1).padStart(2, '0')

  return {
    number: displayNum,
    categoryLabel: mapped?.categoryLabel ?? 'Cedar Service',
    listSummary: service.short_description,
    imageAlt: mapped?.imageAlt ?? service.name,
  }
}

/**
 * Resolves the primary display image directly from Supabase/Cloudinary,
 * or returns `null` so callers render an intentional image-free fallback layout.
 */
export function resolveServiceImage(service: CedarService): string | null {
  const dbUrl = service.image_url?.trim()
  return dbUrl || null
}
