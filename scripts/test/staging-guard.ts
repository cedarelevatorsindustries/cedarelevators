/**
 * Fail-closed Staging safety guard for automated test seed, cleanup,
 * and database integration scripts.
 *
 * Guarantees that test tooling can NEVER execute against Production.
 */

const PRODUCTION_PROJECT_REF = 'hbkdbrxzqaraarivudej'
const PRODUCTION_HOST_FRAGMENTS = [
  PRODUCTION_PROJECT_REF,
  'cedarelevators.in',
  'admin.cedarelevators.in',
]

export interface StagingConfig {
  supabaseUrl: string
  supabaseAnonKey: string
  supabaseServiceRoleKey: string
  projectRef: string
}

export function assertStagingEnvironment(): StagingConfig {
  if (process.env.CEDAR_ALLOW_STAGING_SEED !== 'true') {
    throw new Error(
      'SAFETY BLOCK: Set CEDAR_ALLOW_STAGING_SEED=true explicitly before running staging test scripts.'
    )
  }

  if (process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production') {
    throw new Error(
      'SAFETY BLOCK: Refusing to run staging scripts when VERCEL_ENV=production or NODE_ENV=production.'
    )
  }

  const supabaseUrl = (process.env.STAGING_SUPABASE_URL || '').trim()
  const supabaseAnonKey = (process.env.STAGING_SUPABASE_ANON_KEY || '').trim()
  const supabaseServiceRoleKey = (process.env.STAGING_SUPABASE_SERVICE_ROLE_KEY || '').trim()
  const approvedRef = (process.env.APPROVED_STAGING_SUPABASE_REF || '').trim()

  if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceRoleKey) {
    throw new Error(
      'SAFETY BLOCK: Missing STAGING_SUPABASE_URL, STAGING_SUPABASE_ANON_KEY, or STAGING_SUPABASE_SERVICE_ROLE_KEY.'
    )
  }

  const lowerUrl = supabaseUrl.toLowerCase()
  for (const forbidden of PRODUCTION_HOST_FRAGMENTS) {
    if (lowerUrl.includes(forbidden)) {
      throw new Error(
        `SAFETY BLOCK: Target URL matches forbidden Production identifier (${forbidden}). Aborting.`
      )
    }
  }

  if (!approvedRef) {
    throw new Error(
      'SAFETY BLOCK: APPROVED_STAGING_SUPABASE_REF must be set to explicitly whitelist the Staging Supabase project.'
    )
  }

  if (approvedRef.toLowerCase() === PRODUCTION_PROJECT_REF) {
    throw new Error(
      'SAFETY BLOCK: APPROVED_STAGING_SUPABASE_REF cannot be set to the Production project ref.'
    )
  }

  if (!lowerUrl.includes(approvedRef.toLowerCase())) {
    throw new Error(
      `SAFETY BLOCK: STAGING_SUPABASE_URL does not match APPROVED_STAGING_SUPABASE_REF (${approvedRef}).`
    )
  }

  return {
    supabaseUrl,
    supabaseAnonKey,
    supabaseServiceRoleKey,
    projectRef: approvedRef,
  }
}

export const STAGING_TEST_PREFIX = 'TEST-'
export const STAGING_EMAIL_DOMAIN = '@test.cedarelevators.local'
