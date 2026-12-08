import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

test('1. Settings bottom dock has 5 navigation items and Logout at extreme right', () => {
  const dockPath = path.resolve('src/components/admin/settings/settings-dock.tsx')
  const content = fs.readFileSync(dockPath, 'utf8')

  const dashboardIdx = content.indexOf('label: "Dashboard"')
  const generalIdx = content.indexOf('label: "General"')
  const teamIdx = content.indexOf('label: "Team"')
  const websiteIdx = content.indexOf('label: "Website"')
  const emailIdx = content.indexOf('label: "Email"')
  const accountIdx = content.indexOf('label: "Accounts"')
  const sepIdx = content.lastIndexOf('separator: true')
  const logoutIdx = content.indexOf('label: "Logout"')

  assert.ok(dashboardIdx > -1 && generalIdx > dashboardIdx && teamIdx > generalIdx)
  assert.ok(websiteIdx > teamIdx && emailIdx > websiteIdx && accountIdx > emailIdx)
  assert.ok(sepIdx > accountIdx && logoutIdx > sepIdx)
  assert.ok(content.includes('LogoutConfirmDialog'))
  const dialogContent = fs.readFileSync(
    path.resolve('src/components/admin/logout-confirm-dialog.tsx'),
    'utf8'
  )
  assert.ok(dialogContent.includes('performAdminLogout'))
})

test('2. Settings layout removes left sidebar and avoids nested outer card', () => {
  const layoutPath = path.resolve('src/app/admin/(dashboard)/settings/layout.tsx')
  const content = fs.readFileSync(layoutPath, 'utf8')

  assert.ok(!content.includes('SettingsSidebar'))
  assert.ok(!content.includes('cedar-admin-workspace-surface'))
  assert.ok(content.includes('SettingsDock'))
})

test('3. General settings includes price visibility switch and excludes forbidden fields', () => {
  const generalPath = path.resolve('src/modules/admin/settings/general-settings-form.tsx')
  const content = fs.readFileSync(generalPath, 'utf8')

  assert.ok(content.includes('show_product_prices'))
  assert.ok(content.includes('hidden_price_message'))
  assert.ok(content.includes('Display Product Prices'))
  assert.ok(!content.includes('gst_number'))
  assert.ok(!content.includes('invoice_prefix'))
  assert.ok(!content.includes('social_media'))
})

test('4. Website settings centralizes social media links and content editor', () => {
  const websitePath = path.resolve('src/app/admin/(dashboard)/settings/website/page.tsx')
  const content = fs.readFileSync(websitePath, 'utf8')

  assert.ok(content.includes('Website Content Editor'))
  assert.ok(content.includes('Social Media Links'))
  assert.ok(content.includes('socialInstagram'))
  assert.ok(content.includes('socialFacebook'))
  assert.ok(content.includes('socialLinkedin'))
  assert.ok(content.includes('socialYoutube'))
  assert.ok(content.includes('/api/media/upload'))
})

test('5. Email settings never exposes Resend API key and includes all required toggles', () => {
  const emailPath = path.resolve('src/app/admin/(dashboard)/settings/email/page.tsx')
  const content = fs.readFileSync(emailPath, 'utf8')

  assert.ok(!content.includes('RESEND_API_KEY'))
  assert.ok(content.includes('notify_customer_quote_confirmation'))
  assert.ok(content.includes('notify_admin_new_quote'))
  assert.ok(content.includes('notify_customer_quote_issued'))
  assert.ok(content.includes('enquiry_notification_email'))
  assert.ok(content.includes('notify_customer_enquiry_confirmation'))
})

test('6. My Account includes profile and password update without duplicate Logout', () => {
  const profilePath = path.resolve('src/app/admin/(dashboard)/settings/profile/page.tsx')
  const content = fs.readFileSync(profilePath, 'utf8')

  assert.ok(content.includes('supabase.auth.updateUser'))
  assert.ok(content.includes('Change Password'))
  assert.ok(!content.includes('performAdminLogout'))
})
