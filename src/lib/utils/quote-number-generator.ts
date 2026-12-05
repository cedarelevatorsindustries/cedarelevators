/**
 * Authoritative Cedar Elevators Reference Number Generator
 * Formats:
 *   Quotation Number:  CED-QT-[YYMMDD]-[NUMBER]  (e.g. CED-QT-261205-0001)
 *   Enquiry Reference: CED-ENQ-[YYMMDD]-[NUMBER] (e.g. CED-ENQ-261205-0001)
 * Uses IST (Asia/Kolkata) date and atomic DB counter RPC generate_daily_reference.
 */

import { createAdminClient } from '@/lib/supabase/server'
import { getIstDateParts } from '@/lib/utils/reference-numbers'
import type { UserType } from '@/types/b2b/quote'

export function getUserTypeCode(accountType: UserType | null | undefined): string {
  switch (accountType) {
    case 'guest':
    case null:
    case undefined:
      return 'GS'
    case 'individual':
      return 'IN'
    case 'business':
      return 'BZ'
    case 'verified':
      return 'BV'
    default:
      return 'GS'
  }
}

export function formatQuoteDate(date: Date = new Date()): string {
  return getIstDateParts(date).yyMmDd
}

export async function generateQuoteNumber(
  _accountType?: UserType | null
): Promise<string> {
  const supabase = createAdminClient()
  const { sqlDate } = getIstDateParts(new Date())

  const { data, error } = await supabase.rpc('generate_daily_reference', {
    p_ref_type: 'QT',
    p_date: sqlDate,
  })

  if (error || !data) {
    console.error('[QuoteNumberGenerator] RPC error:', error)
    throw new Error(`Failed to generate quote number: ${error?.message || 'null result'}`)
  }

  return String(data)
}

export async function generateEnquiryReference(): Promise<string> {
  const supabase = createAdminClient()
  const { sqlDate } = getIstDateParts(new Date())

  const { data, error } = await supabase.rpc('generate_daily_reference', {
    p_ref_type: 'ENQ',
    p_date: sqlDate,
  })

  if (error || !data) {
    console.error('[EnquiryReferenceGenerator] RPC error:', error)
    throw new Error(`Failed to generate enquiry reference: ${error?.message || 'null result'}`)
  }

  return String(data)
}

export function validateQuoteNumber(quoteNumber: string): boolean {
  return (
    /^CED-QT-\d{6}-\d{4,}$/.test(quoteNumber) ||
    /^CED-QT-(GS|IN|BZ|BV)-\d{6}-\d{6}$/.test(quoteNumber)
  )
}

export function parseQuoteNumber(quoteNumber: string): {
  prefix: string
  typeCode?: string
  date: string
  sequence: string
} | null {
  const modernMatch = quoteNumber.match(/^(CED-QT)-(\d{6})-(\d{4,})$/)
  if (modernMatch) {
    return {
      prefix: modernMatch[1],
      date: modernMatch[2],
      sequence: modernMatch[3],
    }
  }
  const legacyMatch = quoteNumber.match(/^(CED-QT)-(GS|IN|BZ|BV)-(\d{6})-(\d{6})$/)
  if (legacyMatch) {
    return {
      prefix: legacyMatch[1],
      typeCode: legacyMatch[2],
      date: legacyMatch[3],
      sequence: legacyMatch[4],
    }
  }
  return null
}
