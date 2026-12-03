import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

test('1. Team & Access server actions enforce requirePermission and Super Admin / delegated scopes', () => {
  const actionsPath = path.resolve('src/lib/actions/admin-auth.ts')
  const content = fs.readFileSync(actionsPath, 'utf8')

  // Super Admin only lifecycle actions
  for (const fnName of [
    'approveAdminAction',
    'revokeAdminAction',
    'updateAdminRoleAction',
    'deleteAdminUserAction',
  ]) {
    const idx = content.indexOf(`function ${fnName}`)
    assert.ok(idx > -1, `${fnName} must exist`)
    const slice = content.slice(idx, idx + 600)
    assert.ok(
      slice.includes("requireAdmin('super_admin')"),
      `${fnName} must enforce requireAdmin('super_admin')`
    )
  }

  // Permission-based directory & delegated invitation actions
  assert.ok(content.includes("requirePermission('team.view')"))
  assert.ok(content.includes("requirePermission('team.invite')"))
  assert.ok(content.includes("requirePermission('team.invites.manage')"))
  assert.ok(content.includes('assignableRoleSlugs'))
})

test('2. Custom RBAC actions enforce Super Admin & protect system permissions', () => {
  const rbacPath = path.resolve('src/lib/actions/admin-rbac.ts')
  const content = fs.readFileSync(rbacPath, 'utf8')

  assert.ok(content.includes('requirePermission("team.roles.create")'))
  assert.ok(content.includes('requirePermission("team.roles.manage_permissions")'))
  assert.ok(content.includes('requirePermission("team.roles.assign")'))
  assert.ok(content.includes('PROTECTED_SYSTEM_PERMISSIONS'))
  assert.ok(content.includes('requiresReassignment: true'))
  assert.ok(content.includes('custom_role_created'))
  assert.ok(content.includes('role_permissions_updated'))
  assert.ok(content.includes('custom_role_deleted'))
})

test('3. Last Super Admin and self-modification protections exist on server', () => {
  const serverPath = path.resolve('src/lib/admin-auth-server.ts')
  const serverContent = fs.readFileSync(serverPath, 'utf8')
  const actionsPath = path.resolve('src/lib/actions/admin-auth.ts')
  const actionsContent = fs.readFileSync(actionsPath, 'utf8')

  assert.ok(serverContent.includes('countActiveSuperAdmins'))
  assert.ok(serverContent.includes('Cannot deactivate the last remaining active Super Admin'))
  assert.ok(serverContent.includes('Cannot demote the last remaining active Super Admin'))
  assert.ok(serverContent.includes('Cannot remove the last remaining active Super Admin'))
  assert.ok(actionsContent.includes('You cannot deactivate your own account'))
  assert.ok(actionsContent.includes('You cannot demote your own Super Admin account'))
  assert.ok(actionsContent.includes('You cannot remove your own account'))
})

test('4. Invitations restrict super_admin, check emailSent, and atomically claim used_at', () => {
  const serverPath = path.resolve('src/lib/admin-auth-server.ts')
  const content = fs.readFileSync(serverPath, 'utf8')

  assert.ok(content.includes("roleSlug === 'super_admin'"))
  assert.ok(content.includes('emailSent'))
  assert.ok(content.includes('emailError'))
  assert.ok(content.includes(".is('used_at', null)"))
  const invitesSlice = content.slice(content.indexOf('function getAdminInvites'))
  assert.ok(!invitesSlice.includes("select('*')"))
})

test('5. Team & Access UI includes single-row toolbar, inline invite, custom roles, and dual workspace', () => {
  const uiPath = path.resolve('src/modules/admin/settings/admin-users-settings.tsx')
  const uiContent = fs.readFileSync(uiPath, 'utf8')
  const pagePath = path.resolve('src/app/admin/(dashboard)/settings/users/page.tsx')
  const pageContent = fs.readFileSync(pagePath, 'utf8')

  assert.ok(uiContent.includes('md:flex-nowrap'))
  assert.ok(uiContent.includes('InlineInvitePanel'))
  assert.ok(uiContent.includes('ManageRolesPanel'))
  assert.ok(uiContent.includes('TeamMetricsStrip'))
  assert.ok(uiContent.includes('RolesPermissionsDialog'))
  assert.ok(pageContent.includes('EmployeeWorkspace'))
  assert.ok(pageContent.includes('access.isSuperAdmin'))
})
