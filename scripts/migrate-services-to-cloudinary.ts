/**
 * One-time idempotent migration script:
 * Uploads the 4 local service images in public/images/services/ to Cloudinary
 * using the repository's existing media pipeline and updates public.services.image_url.
 *
 * Usage:
 *   pnpm exec tsx scripts/migrate-services-to-cloudinary.ts            # dry-run
 *   pnpm exec tsx scripts/migrate-services-to-cloudinary.ts --apply    # upload & update Supabase
 */

import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'
import { v2 as cloudinary } from 'cloudinary'

const APPLY = process.argv.includes('--apply')
const VERIFY = process.argv.includes('--verify')

const SERVICE_IMAGE_FILES: Record<string, string> = {
  'lift-shaft-civil-work-and-entrance': 'service-civil-work.jpg',
  'lift-shaft-waterproofing-and-whitewash': 'service-waterproofing.jpg',
  'lift-shaft-electrical-and-earthing': 'service-electrical.jpg',
  'lift-shaft-steel-structure-work': 'service-steel-structure.jpg',
}

function loadEnvFile(filename: string) {
  const fullPath = path.resolve(process.cwd(), filename)
  if (!fs.existsSync(fullPath)) return
  const lines = fs.readFileSync(fullPath, 'utf8').split(/\r?\n/)
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    const key = trimmed.slice(0, eq).trim()
    const rawVal = trimmed.slice(eq + 1).trim()
    const val = rawVal.replace(/^['"]|['"]$/g, '')
    if (!(key in process.env)) {
      process.env[key] = val
    }
  }
}

async function main() {
  loadEnvFile('.env.local')
  loadEnvFile('.env')

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  const cloudName =
    process.env.CLOUDINARY_CLOUD_NAME || process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
  const apiKey = process.env.CLOUDINARY_API_KEY
  const apiSecret = process.env.CLOUDINARY_API_SECRET

  if (!supabaseUrl || !serviceKey) {
    throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY')
  }
  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error('Missing Cloudinary credentials in environment')
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  })

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  if (VERIFY) {
    console.log('Running in VERIFY mode...')
    const { data: fullRows, error: fullErr } = await supabase
      .from('services')
      .select('id, slug, image_url, gallery_images, faqs, is_active, display_order, scope_items')
      .order('display_order', { ascending: true })

    if (fullErr) {
      console.log(`[SCHEMA] gallery_images/faqs NOT YET APPLIED: ${fullErr.code} ${fullErr.message}`)
      const { data: baseRows, error: baseErr } = await supabase
        .from('services')
        .select('id, slug, image_url, is_active, display_order, scope_items')
        .order('display_order', { ascending: true })
      if (baseErr) throw new Error(baseErr.message)
      for (const r of baseRows || []) {
        const isCloud = String(r.image_url || '').includes('res.cloudinary.com')
        console.log(`[ROW] #${r.display_order} ${r.slug} active=${r.is_active} scopes=${Array.isArray(r.scope_items) ? r.scope_items.length : 0} cloudinary=${isCloud} url=${r.image_url}`)
      }
    } else {
      console.log(`[SCHEMA] OK — gallery_images & faqs columns exist (${fullRows?.length} rows)`)
      for (const r of fullRows || []) {
        const isCloud = String(r.image_url || '').includes('res.cloudinary.com')
        console.log(`[ROW] #${r.display_order} ${r.slug} active=${r.is_active} scopes=${Array.isArray(r.scope_items) ? r.scope_items.length : 0} gallery=${Array.isArray(r.gallery_images) ? r.gallery_images.length : 0} faqs=${Array.isArray(r.faqs) ? r.faqs.length : 0} cloudinary=${isCloud}`)
      }
    }

    const { count: quoteCount } = await supabase
      .from('quotes')
      .select('id', { count: 'exact', head: true })
      .not('service_id', 'is', null)
    console.log(`[QUOTES] service_id references intact: ${quoteCount ?? 0}`)
    return
  }

  console.log(APPLY ? 'Running in APPLY mode...' : 'Running in DRY-RUN mode (pass --apply to execute)...')

  const { data: services, error } = await supabase
    .from('services')
    .select('id, name, slug, image_url')
    .order('display_order', { ascending: true })

  if (error) {
    throw new Error(`Failed to fetch services: ${error.message}`)
  }

  for (const service of services || []) {
    const currentUrl = String(service.image_url || '').trim()
    const localFile = SERVICE_IMAGE_FILES[service.slug]

    if (currentUrl.includes('res.cloudinary.com')) {
      console.log(`[SKIP] ${service.slug} already uses Cloudinary: ${currentUrl}`)
      continue
    }

    if (!localFile) {
      console.log(`[SKIP] ${service.slug} has no local migration image mapped (current: ${currentUrl || 'empty'})`)
      continue
    }

    const filePath = path.resolve(process.cwd(), 'public/images/services', localFile)
    if (!fs.existsSync(filePath)) {
      console.warn(`[WARN] Local source image missing: ${filePath}`)
      continue
    }

    const folder = `cedar/services/${service.slug}/main`
    const publicId = `${folder}/${service.slug}-main`

    if (!APPLY) {
      console.log(`[DRY-RUN] Would upload ${localFile} -> ${publicId} and update service ${service.id}`)
      continue
    }

    const uploadRes = await cloudinary.uploader.upload(filePath, {
      public_id: publicId,
      asset_folder: folder,
      display_name: `${service.slug}-main`,
      resource_type: 'image',
      overwrite: false,
    })

    const { error: updateError } = await supabase
      .from('services')
      .update({ image_url: uploadRes.secure_url })
      .eq('id', service.id)

    if (updateError) {
      throw new Error(`Failed to update ${service.slug}: ${updateError.message}`)
    }

    console.log(`[OK] ${service.slug} -> ${uploadRes.secure_url} (public_id: ${uploadRes.public_id})`)
  }

  console.log('Done.')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
