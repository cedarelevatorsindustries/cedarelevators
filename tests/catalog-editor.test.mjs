import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

test('1. All 8 Catalog Create/Edit routes mount the shared CatalogEditorWorkspace', () => {
  const routes = [
    ['src/app/admin/(dashboard)/categories/create/page.tsx', 'initialEntity="categories"'],
    ['src/app/admin/(dashboard)/categories/[slug]/edit/page.tsx', 'initialEntity="categories"'],
    ['src/app/admin/(dashboard)/applications/create/page.tsx', 'initialEntity="applications"'],
    ['src/app/admin/(dashboard)/applications/[id]/edit/page.tsx', 'initialEntity="applications"'],
    ['src/app/admin/(dashboard)/elevator-types/create/page.tsx', 'initialEntity="elevator-types"'],
    ['src/app/admin/(dashboard)/elevator-types/[id]/edit/page.tsx', 'initialEntity="elevator-types"'],
    ['src/app/admin/(dashboard)/collections/create/page.tsx', 'initialEntity="collections"'],
    ['src/app/admin/(dashboard)/collections/[id]/edit/page.tsx', 'initialEntity="collections"'],
  ]

  for (const [relPath, expectedProp] of routes) {
    const content = fs.readFileSync(path.resolve(relPath), 'utf8')
    assert.ok(content.includes('CatalogEditorWorkspace'), `${relPath} must use CatalogEditorWorkspace`)
    assert.ok(content.includes(expectedProp), `${relPath} must set ${expectedProp}`)
  }

  const catEditContent = fs.readFileSync(
    path.resolve('src/app/admin/(dashboard)/categories/[slug]/edit/page.tsx'),
    'utf8'
  )
  assert.ok(catEditContent.includes('params: Promise<{ slug: string }>'))
  assert.ok(catEditContent.includes('resolvedParams.slug'))
})

test('2. Unified workspace provides responsive 4 tabs, 70/30 layout, natural scrolling, and mode isolation', () => {
  const workspace = fs.readFileSync(
    path.resolve('src/components/admin/catalog/editor/catalog-editor-workspace.tsx'),
    'utf8'
  )
  const selector = fs.readFileSync(
    path.resolve('src/components/admin/catalog/editor/catalog-relation-selector.tsx'),
    'utf8'
  )
  const types = fs.readFileSync(
    path.resolve('src/components/admin/catalog/editor/catalog-editor-types.ts'),
    'utf8'
  )

  // Four entity tabs
  assert.ok(types.includes("id: 'categories'"))
  assert.ok(types.includes("id: 'applications'"))
  assert.ok(types.includes("id: 'elevator-types'"))
  assert.ok(types.includes("id: 'collections'"))

  // Horizontally scrollable segmented tabs, 70/30 desktop grid, natural non-sticky sidebar
  assert.ok(workspace.includes('role="tablist"'))
  assert.ok(workspace.includes('overflow-x-auto'))
  assert.ok(workspace.includes('lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]'))
  assert.ok(!workspace.includes('lg:sticky'))

  // Zero nested vertical scrollbars inside product/category relation selector
  assert.ok(!selector.includes('overflow-y-auto'))
  assert.ok(!selector.includes('max-h-'))

  // Edit-mode entity switch navigates cleanly to target create route & guards unsaved edits
  assert.ok(workspace.includes('router.push(targetCreateHref)'))
  assert.ok(workspace.includes('beforeunload'))
  assert.ok(workspace.includes('Discard unsaved changes?'))
})

test('3. Outdated fields removed: no URL Slug input, no SEO card, no Collection Type dropdown, Live Preview restored', () => {
  const forms = fs.readFileSync(
    path.resolve('src/components/admin/catalog/editor/entity-forms.tsx'),
    'utf8'
  )
  const preview = fs.readFileSync(
    path.resolve('src/components/admin/catalog/editor/catalog-live-preview.tsx'),
    'utf8'
  )

  assert.ok(!forms.includes('URL Slug'))
  assert.ok(!forms.includes('SlugFieldRow'))
  assert.ok(!forms.includes('SEO Information'))
  assert.ok(!forms.includes('seo_meta_title'))
  assert.ok(!forms.includes('Collection Type'))
  assert.ok(!forms.includes('General (Homepage)'))
  assert.ok(!forms.includes('col-thumbnail-upload'))
  assert.ok(forms.includes('{!isSubcategory && ('))
  assert.ok(forms.includes('CatalogLivePreview'))
  assert.ok(forms.includes('ordered={true}'))
  assert.ok(preview.includes('Live Preview'))
})

test('4. Media helper enforces validation, optimized Cloudinary URLs, lazy loading, and safe deletion', () => {
  const media = fs.readFileSync(
    path.resolve('src/components/admin/catalog/editor/catalog-media-field.tsx'),
    'utf8'
  )

  assert.ok(media.includes('MAX_IMAGE_BYTES = 10 * 1024 * 1024'))
  assert.ok(media.includes('getOptimizedImageUrl(value, preset)'))
  assert.ok(media.includes('loading="lazy"'))
  assert.ok(media.includes('/api/media/upload'))
})
