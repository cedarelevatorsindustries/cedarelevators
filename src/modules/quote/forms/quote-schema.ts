import { z } from 'zod'

export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/

const GSTIN_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const PLACEHOLDER_GSTINS = new Set([
  '33ABCDE1234F1Z5',
  '27AAPFU0939F1ZV',
  '22AAAAA0000A1Z5',
  '29ABCDE1234F1Z5',
  '07ABCDE1234F1Z5',
])

/**
 * Validates a 15-character Indian GSTIN using regex format, placeholder rejection,
 * and the official GST Council mod-36 checksum algorithm.
 */
export function isValidGstin(raw: string): boolean {
  const value = (raw || '').trim().toUpperCase()
  if (!GSTIN_REGEX.test(value)) return false
  if (PLACEHOLDER_GSTINS.has(value)) return false

  const stateCode = parseInt(value.slice(0, 2), 10)
  if (!Number.isFinite(stateCode) || stateCode < 1 || stateCode > 38) return false

  let sum = 0
  for (let i = 0; i < 14; i++) {
    const codePoint = GSTIN_CHARS.indexOf(value[i])
    if (codePoint < 0) return false
    const factor = i % 2 === 0 ? 1 : 2
    const product = codePoint * factor
    sum += Math.floor(product / 36) + (product % 36)
  }
  const checkCodePoint = (36 - (sum % 36)) % 36
  return GSTIN_CHARS[checkCodePoint] === value[14]
}

export const quoteVerificationDocSchema = z.object({
  name: z.string().trim().min(1, 'Document name is required').max(255),
  url: z
    .string()
    .trim()
    .min(1, 'Document URL is required')
    .max(1000)
    .refine((val) => val.startsWith('supabase://'), {
      message: 'Invalid verification document reference',
    }),
  size: z.number().int().nonnegative().optional(),
  mimeType: z.string().max(100).optional(),
  storagePath: z.string().max(500).optional(),
})

export type QuoteVerificationDocument = z.infer<typeof quoteVerificationDocSchema>

export const quoteItemSchema = z.object({
  product_id: z.string().min(1, 'Product is required'),
  variant_id: z.string().optional().nullable(),
  product_name: z.string().optional(),
  quantity: z.coerce
    .number()
    .int('Quantity must be a whole number')
    .min(1, 'Quantity must be at least 1')
    .max(10000, 'Maximum quantity per line is 10,000')
    .default(1),
})

export const unifiedQuoteSchema = z
  .object({
    enquiry_type: z.enum(['product', 'service']).default('product'),
    service_id: z.string().uuid('Invalid service selection').optional().or(z.literal('')),
    service_name: z.string().trim().max(150).optional().or(z.literal('')),
    service_slug: z.string().trim().max(150).optional().or(z.literal('')),
    project_requirements: z
      .string()
      .trim()
      .max(1500, 'Project requirements cannot exceed 1500 characters')
      .optional()
      .or(z.literal('')),
    items: z.array(quoteItemSchema).max(100, 'Maximum 100 items per quotation request').default([]),

    // Mandatory contact fields
    name: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(100, 'Full name cannot exceed 100 characters'),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Please enter a valid email address')
      .max(150, 'Email cannot exceed 150 characters'),
    phone: z
      .string()
      .trim()
      .max(20, 'Phone number cannot exceed 20 characters')
      .refine((val) => val.replace(/\D/g, '').length >= 10, {
        message: 'Valid phone number is required (at least 10 digits)',
      }),

    // Conditional company & optional commercial/project fields
    company_name: z
      .string()
      .trim()
      .max(150, 'Company name cannot exceed 150 characters')
      .optional()
      .or(z.literal('')),
    gst_number: z
      .string()
      .trim()
      .transform((val) => val.toUpperCase())
      .refine((val) => val === '' || isValidGstin(val), {
        message: 'Please enter a valid, real 15-character GSTIN (check digit verification failed).',
      })
      .optional()
      .or(z.literal('')),
    verification_documents: z
      .array(quoteVerificationDocSchema)
      .max(2, 'Maximum 2 verification documents allowed')
      .default([]),
    project_name: z
      .string()
      .trim()
      .max(150, 'Project name cannot exceed 150 characters')
      .optional()
      .or(z.literal('')),
    project_location: z
      .string()
      .trim()
      .max(150, 'Project location cannot exceed 150 characters')
      .optional()
      .or(z.literal('')),
    notes: z
      .string()
      .trim()
      .max(1000, 'Additional notes cannot exceed 1000 characters')
      .optional()
      .or(z.literal('')),

    // Security / deduplication metadata
    hp_website: z.string().optional(),
    idempotency_key: z.string().trim().max(100).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.enquiry_type === 'service') {
      if (!data.service_id || !data.service_id.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['service_id'],
          message: 'Please select a service for your enquiry.',
        })
      }
      if (!data.project_location || data.project_location.trim().length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['project_location'],
          message: 'Project location is required for a service enquiry.',
        })
      }
      if (!data.project_requirements || data.project_requirements.trim().length < 5) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['project_requirements'],
          message: 'Please describe your project requirements (at least 5 characters).',
        })
      }
      return
    }

    const distinctProducts = new Set(
      (data.items || [])
        .map((item) => item.product_id?.trim())
        .filter((id): id is string => Boolean(id))
    )

    if (distinctProducts.size >= 2) {
      const company = (data.company_name || '').trim()
      if (company.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['company_name'],
          message: 'Company name is required for bulk quotation requests with 2 or more products.',
        })
      }
    }

    // Business verification: must provide a valid GSTIN, upload at least one verification document, or both
    const normalizedGstin = (data.gst_number || '').trim().toUpperCase()
    const hasValidGstin = normalizedGstin.length > 0 && isValidGstin(normalizedGstin)
    const hasVerificationDocs = (data.verification_documents || []).length > 0

    if (!hasValidGstin && !hasVerificationDocs) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['verification_documents'],
        message:
          'Business verification is required: enter your GSTIN or upload a company visiting card / business document (or both).',
      })
    }
  })

export type UnifiedQuoteValues = z.infer<typeof unifiedQuoteSchema>

// Compatibility re-exports for any untouched legacy consumers
export const guestQuoteSchema = unifiedQuoteSchema
export const individualQuoteSchema = unifiedQuoteSchema
export const businessUnverifiedQuoteSchema = unifiedQuoteSchema
export const businessVerifiedQuoteSchema = unifiedQuoteSchema

export type GuestQuoteValues = UnifiedQuoteValues
export type IndividualQuoteValues = UnifiedQuoteValues
export type BusinessUnverifiedQuoteValues = UnifiedQuoteValues
export type BusinessVerifiedQuoteValues = UnifiedQuoteValues
