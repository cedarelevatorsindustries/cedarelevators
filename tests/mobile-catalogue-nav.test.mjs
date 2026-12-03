import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

test('1. Mobile dock has exactly 5 primary items: Dashboard, Quotes, Products, Catalogue, Banners', () => {
  const dockPath = path.resolve('src/components/admin/admin-mobile-dock.tsx')
  const content = fs.readFileSync(dockPath, 'utf8')

  const dashIdx = content.indexOf('title: "Dashboard"')
  const quotesIdx = content.indexOf('title: "Quotes"')
  const productsIdx = content.indexOf('title: "Products"')
  const catalogueIdx = content.indexOf('title: "Catalogue"')
  const bannersIdx = content.indexOf('title: "Banners"')

  assert.ok(dashIdx > -1 && quotesIdx > dashIdx && productsIdx > quotesIdx)
  assert.ok(catalogueIdx > productsIdx && bannersIdx > catalogueIdx)
  assert.ok(!content.includes('title: "Applications"'))
  assert.ok(!content.includes('title: "Categories"'))
  assert.ok(!content.includes('title: "Elevator Types"'))
  assert.ok(!content.includes('title: "Collections"'))
})

test('2. Catalogue secondary tabs include Applications, Elevator Types, Collections, Categories in hero tab style', () => {
  const tabsPath = path.resolve('src/components/admin/admin-mobile-catalogue-tabs.tsx')
  const content = fs.readFileSync(tabsPath, 'utf8')

  assert.ok(content.includes('title: "Applications", href: "/admin/applications"'))
  assert.ok(content.includes('title: "Elevator Types", href: "/admin/elevator-types"'))
  assert.ok(content.includes('title: "Collections", href: "/admin/collections"'))
  assert.ok(content.includes('title: "Categories", href: "/admin/categories"'))
  assert.ok(content.includes('lg:hidden'))
  assert.ok(content.includes('!px-2'))
  assert.ok(content.includes('whitespace-nowrap'))
  assert.ok(content.includes('cedar-admin-hero-tab-merged'))
})

test('3. AdminTopNavbar renders AdminMobileCatalogueTabs inside the hero nav row', () => {
  const navbarPath = path.resolve('src/components/admin/admin-top-navbar.tsx')
  const content = fs.readFileSync(navbarPath, 'utf8')

  assert.ok(content.includes('<AdminMobileCatalogueTabs isScrolled={isScrolled} />'))
})
