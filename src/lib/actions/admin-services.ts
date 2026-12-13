'use server'

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/server'
import { requirePermission } from '@/lib/auth/rbac-server'
import {
  normalizeGalleryImages,
  normalizeServiceFaqs,
  normalizeServiceRow,
  type CedarService,
  type ServiceFaqRecord,
  type ServiceGalleryRecord,
} from '@/lib/data/services'

export interface AdminServiceInput {
  name: string
  short_description: string
  full_description: string
  scope_items: string[]
  image_url: string
  gallery_images: ServiceGalleryRecord[]
  faqs: ServiceFaqRecord[]
  display_order: number
  is_active: boolean
}

function toCleanSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 96)
}

async function generateUniqueServiceSlug(name: string): Promise<string> {
  const base = toCleanSlug(name) || 'service'
  const supabase = createAdminClient()
  const { data } = await supabase
    .from('services')
    .select('slug')
    .ilike('slug', `${base}%`)

  const existing = new Set((data || []).map((row) => String(row.slug).toLowerCase()))
  if (!existing.has(base)) return base

  let suffix = 2
  while (existing.has(`${base}-${suffix}`)) {
    suffix += 1
  }
  return `${base}-${suffix}`
}

function revalidateServicePaths(slug?: string, id?: string) {
  revalidatePath('/')
  revalidatePath('/admin/services')
  if (id) revalidatePath(`/admin/services/${id}`)
  if (slug) revalidatePath(`/services/${slug}`)
}

function isMissingColumnError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    /gallery_images|faqs/i.test(error.message || '')
  )
}

function validateServiceInput(input: AdminServiceInput): {
  valid: boolean
  error?: string
  cleaned?: {
    name: string
    short_description: string
    full_description: string
    scope_items: string[]
    image_url: string
    gallery_images: ServiceGalleryRecord[]
    faqs: ServiceFaqRecord[]
    display_order: number
    is_active: boolean
  }
} {
  const name = (input.name || '').trim()
  const short_description = (input.short_description || '').trim()
  const full_description = (input.full_description || '').trim()

  if (!name) return { valid: false, error: 'Service name is required.' }
  if (!short_description) return { valid: false, error: 'Short description is required.' }
  if (!full_description) return { valid: false, error: 'Full description is required.' }

  const rawScopes = Array.isArray(input.scope_items) ? input.scope_items : []
  if (rawScopes.some((s) => typeof s === 'string' && !s.trim())) {
    return { valid: false, error: 'Please fill in or remove empty Scope of Work items.' }
  }
  const scope_items = rawScopes.map((s) => s.trim()).filter(Boolean)

  const rawFaqs = Array.isArray(input.faqs) ? input.faqs : []
  for (const faq of rawFaqs) {
    const q = (faq?.question || '').trim()
    const a = (faq?.answer || '').trim()
    if ((q && !a) || (!q && a)) {
      return { valid: false, error: 'Each FAQ must have both a question and an answer.' }
    }
    if (!q && !a) {
      return { valid: false, error: 'Please fill in or remove empty FAQ entries.' }
    }
  }
  const faqs = normalizeServiceFaqs(rawFaqs)
  const gallery_images = normalizeGalleryImages(input.gallery_images)

  return {
    valid: true,
    cleaned: {
      name,
      short_description,
      full_description,
      scope_items,
      image_url: (input.image_url || '').trim(),
      gallery_images,
      faqs,
      display_order: Number.isFinite(input.display_order)
        ? Math.max(0, Math.floor(input.display_order))
        : 0,
      is_active: Boolean(input.is_active),
    },
  }
}

export async function getAdminServices(params?: {
  search?: string
  status?: 'all' | 'active' | 'inactive'
}): Promise<{ success: boolean; services: CedarService[]; error?: string }> {
  const perm = await requirePermission('products.view')
  if (!perm.authorized) {
    return { success: false, services: [], error: 'Permission denied' }
  }

  try {
    const supabase = createAdminClient()
    let query = supabase
      .from('services')
      .select('*')
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: true })

    if (params?.status === 'active') {
      query = query.eq('is_active', true)
    } else if (params?.status === 'inactive') {
      query = query.eq('is_active', false)
    }

    const { data, error } = await query
    if (error) {
      return { success: false, services: [], error: error.message }
    }

    let services = (data || []).map((row) => normalizeServiceRow(row as Record<string, unknown>))
    const q = params?.search?.trim().toLowerCase()
    if (q) {
      services = services.filter((s) => s.name.toLowerCase().includes(q))
    }

    return { success: true, services }
  } catch (err) {
    return {
      success: false,
      services: [],
      error: err instanceof Error ? err.message : 'Failed to load services',
    }
  }
}

export async function getAdminServiceById(
  id: string
): Promise<{ success: boolean; service: CedarService | null; error?: string }> {
  const perm = await requirePermission('products.view')
  if (!perm.authorized) {
    return { success: false, service: null, error: 'Permission denied' }
  }

  try {
    const supabase = createAdminClient()
    const { data, error } = await supabase
      .from('services')
      .select('*')
      .eq('id', id)
      .maybeSingle()

    if (error) {
      return { success: false, service: null, error: error.message }
    }

    return {
      success: true,
      service: data ? normalizeServiceRow(data as Record<string, unknown>) : null,
    }
  } catch (err) {
    return {
      success: false,
      service: null,
      error: err instanceof Error ? err.message : 'Failed to load service',
    }
  }
}

export async function createAdminService(
  input: AdminServiceInput
): Promise<{ success: boolean; service?: CedarService; error?: string }> {
  const perm = await requirePermission('products.create')
  if (!perm.authorized) {
    return { success: false, error: 'Permission denied' }
  }

  const check = validateServiceInput(input)
  if (!check.valid || !check.cleaned) {
    return { success: false, error: check.error || 'Invalid service data' }
  }

  try {
    const slug = await generateUniqueServiceSlug(check.cleaned.name)
    const supabase = createAdminClient()
    let { data, error } = await supabase
      .from('services')
      .insert({
        ...check.cleaned,
        slug,
      })
      .select('*')
      .single()

    if (error && isMissingColumnError(error)) {
      const fallback = await supabase
        .from('services')
        .insert({
          name: check.cleaned.name,
          slug,
          short_description: check.cleaned.short_description,
          full_description: check.cleaned.full_description,
          scope_items: check.cleaned.scope_items,
          image_url: check.cleaned.image_url,
          display_order: check.cleaned.display_order,
          is_active: check.cleaned.is_active,
        })
        .select('*')
        .single()
      data = fallback.data
      error = fallback.error
    }

    if (error) {
      return { success: false, error: error.message }
    }

    const service = normalizeServiceRow(data as Record<string, unknown>)
    revalidateServicePaths(service.slug, service.id)
    return { success: true, service }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to create service',
    }
  }
}

export async function updateAdminService(
  id: string,
  input: AdminServiceInput
): Promise<{ success: boolean; service?: CedarService; error?: string }> {
  const perm = await requirePermission('products.edit')
  if (!perm.authorized) {
    return { success: false, error: 'Permission denied' }
  }

  const check = validateServiceInput(input)
  if (!check.valid || !check.cleaned) {
    return { success: false, error: check.error || 'Invalid service data' }
  }

  try {
    const supabase = createAdminClient()
    // Preserve existing slug on edit so public URLs never silently break.
    let { data, error } = await supabase
      .from('services')
      .update({
        name: check.cleaned.name,
        short_description: check.cleaned.short_description,
        full_description: check.cleaned.full_description,
        scope_items: check.cleaned.scope_items,
        image_url: check.cleaned.image_url,
        gallery_images: check.cleaned.gallery_images,
        faqs: check.cleaned.faqs,
        display_order: check.cleaned.display_order,
        is_active: check.cleaned.is_active,
      })
      .eq('id', id)
      .select('*')
      .single()

    if (error && isMissingColumnError(error)) {
      const fallback = await supabase
        .from('services')
        .update({
          name: check.cleaned.name,
          short_description: check.cleaned.short_description,
          full_description: check.cleaned.full_description,
          scope_items: check.cleaned.scope_items,
          image_url: check.cleaned.image_url,
          display_order: check.cleaned.display_order,
          is_active: check.cleaned.is_active,
        })
        .eq('id', id)
        .select('*')
        .single()
      data = fallback.data
      error = fallback.error
    }

    if (error) {
      return { success: false, error: error.message }
    }

    const service = normalizeServiceRow(data as Record<string, unknown>)
    revalidateServicePaths(service.slug, service.id)
    return { success: true, service }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to update service',
    }
  }
}

export async function toggleAdminServiceActive(
  id: string,
  isActive: boolean
): Promise<{ success: boolean; error?: string }> {
  const perm = await requirePermission('products.edit')
  if (!perm.authorized) {
    return { success: false, error: 'Permission denied' }
  }

  try {
    const supabase = createAdminClient()
    const { data, error } = await supabase
      .from('services')
      .update({ is_active: isActive })
      .eq('id', id)
      .select('slug')
      .single()

    if (error) {
      return { success: false, error: error.message }
    }

    revalidateServicePaths(data?.slug, id)
    return { success: true }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to update service status',
    }
  }
}

export async function deleteAdminService(
  id: string
): Promise<{ success: boolean; error?: string }> {
  const perm = await requirePermission('products.delete')
  if (!perm.authorized) {
    return { success: false, error: 'Permission denied' }
  }

  try {
    const supabase = createAdminClient()

    // Prevent deleting a service that has dependent quotations / enquiries
    const { count: quoteCount } = await supabase
      .from('quotes')
      .select('id', { count: 'exact', head: true })
      .eq('service_id', id)

    if ((quoteCount || 0) > 0) {
      return {
        success: false,
        error: `Cannot delete this service because ${quoteCount} customer ${quoteCount === 1 ? 'enquiry references' : 'enquiries reference'} it. Hide it from the storefront instead.`,
      }
    }

    const { data: existing } = await supabase
      .from('services')
      .select('slug')
      .eq('id', id)
      .maybeSingle()

    const { error } = await supabase.from('services').delete().eq('id', id)
    if (error) {
      return { success: false, error: error.message }
    }

    revalidateServicePaths(existing?.slug, id)
    return { success: true }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to delete service',
    }
  }
}
