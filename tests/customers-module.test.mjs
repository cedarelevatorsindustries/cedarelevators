import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

// Regression & contract checks for Cedar Elevators minimal Customers module
// Runnable with zero extra dependencies: `node --test tests/customers-module.test.mjs`

test('1. Migration enforces unique normalized email, atomic linking, idempotent backfill, RLS, and RBAC', () => {
  const sql = fs.readFileSync(
    path.join(process.cwd(), 'supabase/migrations/20261207_customers_module.sql'),
    'utf8'
  )

  assert.ok(
    sql.includes('idx_customers_normalized_email_unique'),
    'Must enforce unique index on normalized email'
  )
  assert.ok(
    sql.includes('LOWER(TRIM(COALESCE(p_email'),
    'resolve_or_create_customer must normalize email with LOWER(TRIM(...))'
  )
  assert.ok(
    sql.includes('ON CONFLICT (email) DO UPDATE'),
    'Must use concurrency-safe upsert on normalized email'
  )
  assert.ok(
    sql.includes('ALTER TABLE customers ENABLE ROW LEVEL SECURITY'),
    'Must enable RLS on customers table'
  )
  assert.ok(
    sql.includes("admin_profiles ap"),
    'RLS policy must restrict customer SELECT to active admin_profiles'
  )
  assert.ok(
    sql.includes("'customers.view'"),
    'Migration must seed customers.view RBAC permission'
  )
  assert.equal(
    /DROP TABLE|TRUNCATE|DELETE FROM quotes/i.test(sql),
    false,
    'Migration must be strictly additive and never drop/delete historical data'
  )
})

test('2. Server actions strictly enforce RBAC permission customers.view and issued-only quoted value', () => {
  const actionsSrc = fs.readFileSync(
    path.join(process.cwd(), 'src/lib/actions/admin-customers.ts'),
    'utf8'
  )

  const guardMatches = actionsSrc.match(/requirePermission\('customers\.view'\)/g) || []
  assert.ok(
    guardMatches.length >= 2,
    'Both CLP and CDP server actions must enforce requirePermission("customers.view")'
  )
  assert.ok(
    actionsSrc.includes("status === 'quoted' || status === 'approved' || status === 'converted'"),
    'Quoted value must only aggregate confirmed issued quotations'
  )
})

test('3. CLP and CDP obey strict scope boundaries (no Add/Edit/Delete Customer or CRM UI)', () => {
  const clpSrc = fs.readFileSync(
    path.join(process.cwd(), 'src/app/admin/(dashboard)/customers/page.tsx'),
    'utf8'
  )
  const cdpSrc = fs.readFileSync(
    path.join(process.cwd(), 'src/app/admin/(dashboard)/customers/[id]/page.tsx'),
    'utf8'
  )

  for (const forbidden of [/Add Customer/i, /Create Customer/i, /Edit Customer/i, /Delete Customer/i]) {
    assert.equal(forbidden.test(clpSrc), false, `CLP must not contain ${forbidden}`)
    assert.equal(forbidden.test(cdpSrc), false, `CDP must not contain ${forbidden}`)
  }

  assert.ok(clpSrc.includes('Manage customers and view their quotation history.'))
  assert.ok(cdpSrc.includes('Quotation History'))
  assert.ok(cdpSrc.includes('invoices.length > 0'), 'Invoices section must only render when invoices exist')
})

test('4. Admin navigation includes Customers link and RBAC registers customers.view', () => {
  const topNav = fs.readFileSync(
    path.join(process.cwd(), 'src/components/admin/admin-top-navbar.tsx'),
    'utf8'
  )
  const mobileDock = fs.readFileSync(
    path.join(process.cwd(), 'src/components/admin/admin-mobile-dock.tsx'),
    'utf8'
  )
  const perms = fs.readFileSync(
    path.join(process.cwd(), 'src/lib/auth/permissions.ts'),
    'utf8'
  )

  assert.ok(topNav.includes('href: "/admin/customers"'), 'Top navbar must link to /admin/customers')
  assert.ok(mobileDock.includes('href: "/admin/customers"'), 'Mobile dock must link to /admin/customers')
  assert.ok(perms.includes('key: "customers.view"'), 'permissions.ts must register customers.view')
})
