-- =====================================================
-- Cedar Elevators - Additive Custom RBAC & Delegated Invites
-- =====================================================
-- Safe, idempotent, additive migration:
-- Preserves existing admin_profiles.role enum and all existing records.
-- =====================================================

-- 1. admin_roles table (built-in + custom roles)
CREATE TABLE IF NOT EXISTS admin_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  is_system BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  assignable_role_slugs TEXT[] NOT NULL DEFAULT '{}',
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_roles_slug ON admin_roles(slug);
CREATE INDEX IF NOT EXISTS idx_admin_roles_is_system ON admin_roles(is_system);

-- 2. admin_permissions table (canonical permission catalogue)
CREATE TABLE IF NOT EXISTS admin_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  module TEXT NOT NULL,
  system_protected BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_permissions_key ON admin_permissions(key);
CREATE INDEX IF NOT EXISTS idx_admin_permissions_module ON admin_permissions(module);

-- 3. admin_role_permissions junction table (prevents duplicates via PK)
CREATE TABLE IF NOT EXISTS admin_role_permissions (
  role_id UUID NOT NULL REFERENCES admin_roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES admin_permissions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (role_id, permission_id)
);

-- 4. admin_profile_roles mapping (1 active role assignment per admin_profile)
-- ON DELETE RESTRICT prevents deleting a role while employees are assigned to it
CREATE TABLE IF NOT EXISTS admin_profile_roles (
  admin_profile_id UUID PRIMARY KEY REFERENCES admin_profiles(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES admin_roles(id) ON DELETE RESTRICT,
  assigned_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_profile_roles_role_id ON admin_profile_roles(role_id);

-- 5. Additive column on admin_invites for custom role slugs
ALTER TABLE admin_invites
  ADD COLUMN IF NOT EXISTS target_role_slug TEXT;

-- 6. RLS Policies
ALTER TABLE admin_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_profile_roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access admin_roles" ON admin_roles;
CREATE POLICY "Service role full access admin_roles"
  ON admin_roles FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Active admins can read admin_roles" ON admin_roles;
CREATE POLICY "Active admins can read admin_roles"
  ON admin_roles FOR SELECT TO authenticated
  USING (public.get_my_admin_role() IS NOT NULL);

DROP POLICY IF EXISTS "Super admins can manage admin_roles" ON admin_roles;
CREATE POLICY "Super admins can manage admin_roles"
  ON admin_roles FOR ALL TO authenticated
  USING (public.get_my_admin_role() = 'super_admin')
  WITH CHECK (public.get_my_admin_role() = 'super_admin');

DROP POLICY IF EXISTS "Service role full access admin_permissions" ON admin_permissions;
CREATE POLICY "Service role full access admin_permissions"
  ON admin_permissions FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Active admins can read admin_permissions" ON admin_permissions;
CREATE POLICY "Active admins can read admin_permissions"
  ON admin_permissions FOR SELECT TO authenticated
  USING (public.get_my_admin_role() IS NOT NULL);

DROP POLICY IF EXISTS "Service role full access admin_role_permissions" ON admin_role_permissions;
CREATE POLICY "Service role full access admin_role_permissions"
  ON admin_role_permissions FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Active admins can read admin_role_permissions" ON admin_role_permissions;
CREATE POLICY "Active admins can read admin_role_permissions"
  ON admin_role_permissions FOR SELECT TO authenticated
  USING (public.get_my_admin_role() IS NOT NULL);

DROP POLICY IF EXISTS "Super admins can manage admin_role_permissions" ON admin_role_permissions;
CREATE POLICY "Super admins can manage admin_role_permissions"
  ON admin_role_permissions FOR ALL TO authenticated
  USING (public.get_my_admin_role() = 'super_admin')
  WITH CHECK (public.get_my_admin_role() = 'super_admin');

DROP POLICY IF EXISTS "Service role full access admin_profile_roles" ON admin_profile_roles;
CREATE POLICY "Service role full access admin_profile_roles"
  ON admin_profile_roles FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Users can read own profile role" ON admin_profile_roles;
CREATE POLICY "Users can read own profile role"
  ON admin_profile_roles FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_profiles ap
      WHERE ap.id = admin_profile_roles.admin_profile_id
      AND ap.user_id = auth.uid()
    )
    OR public.get_my_admin_role() = 'super_admin'
  );

DROP POLICY IF EXISTS "Super admins can manage admin_profile_roles" ON admin_profile_roles;
CREATE POLICY "Super admins can manage admin_profile_roles"
  ON admin_profile_roles FOR ALL TO authenticated
  USING (public.get_my_admin_role() = 'super_admin')
  WITH CHECK (public.get_my_admin_role() = 'super_admin');

-- 7. Seed built-in roles
INSERT INTO admin_roles (name, slug, description, is_system, is_active)
VALUES
  ('Super Admin', 'super_admin', 'Complete system administration, role management, and full access.', true, true),
  ('Admin', 'admin', 'Day-to-day business operations across quotations, products, catalogue, and CMS.', true, true),
  ('Manager', 'manager', 'Operational management for quotation pricing, product updates, and CMS content.', true, true),
  ('Staff', 'staff', 'Read-only operational access to dashboard, quotations, and products.', true, true)
ON CONFLICT (slug) DO NOTHING;

-- 8. Seed canonical permissions
INSERT INTO admin_permissions (key, name, description, module, system_protected)
VALUES
  ('dashboard.view', 'View dashboard', 'Access the main admin overview dashboard.', 'Dashboard', false),
  ('dashboard.analytics', 'View dashboard analytics', 'Inspect pipeline charts, trends, and activity summaries.', 'Dashboard', false),
  ('quotes.view', 'View quotations', 'Browse quotation requests and status history.', 'Quotations', false),
  ('quotes.review', 'Review quotations', 'Inspect line items, specs, and internal quotation notes.', 'Quotations', false),
  ('quotes.status', 'Update quotation status', 'Move quotations between review, quoted, and closed states.', 'Quotations', false),
  ('quotes.price', 'Prepare quotations', 'Configure item pricing, discounts, and tax calculations.', 'Quotations', false),
  ('quotes.issue', 'Issue and send quotations', 'Generate final PDFs and send quotations to customers.', 'Quotations', false),
  ('quotes.customer_details', 'View quotation customer details', 'Access customer contact, GSTIN, and site address details.', 'Quotations', false),
  ('products.view', 'View products', 'Browse product listings and variant specifications.', 'Products', false),
  ('products.create', 'Create products', 'Add new elevator products and variants.', 'Products', false),
  ('products.edit', 'Edit products', 'Update product details, media, and specifications.', 'Products', false),
  ('products.delete', 'Delete products', 'Remove products from the catalog.', 'Products', false),
  ('catalogue.applications', 'Manage applications', 'Create and edit elevator application categories.', 'Catalogue Management', false),
  ('catalogue.categories', 'Manage categories', 'Organize product categories and hierarchy.', 'Catalogue Management', false),
  ('catalogue.elevator_types', 'Manage elevator types', 'Configure elevator type classifications.', 'Catalogue Management', false),
  ('catalogue.collections', 'Manage collections', 'Curate featured product collections and banners.', 'Catalogue Management', false),
  ('cms.homepage', 'Manage homepage content', 'Update homepage banners and promotional sections.', 'Website and CMS', false),
  ('cms.about_why_choose', 'Manage About/Why Choose Cedar content', 'Edit About Cedar, Why Choose Cedar, and Warranty pages.', 'Website and CMS', false),
  ('cms.policies', 'Manage policies', 'Edit privacy, terms, shipping, and return policies.', 'Website and CMS', false),
  ('cms.website', 'Manage website content', 'Update footer social links and general CMS settings.', 'Website and CMS', false),
  ('settings.general.view', 'View general settings', 'View store contact and configuration details.', 'General Settings', false),
  ('settings.general.edit', 'Edit general settings', 'Save updates to store identity and address settings.', 'General Settings', false),
  ('settings.contact', 'Manage contact information', 'Update support email, phone, WhatsApp, and business address.', 'General Settings', false),
  ('settings.price_visibility', 'Manage product price visibility', 'Toggle public product price display and hidden-price text.', 'General Settings', false),
  ('team.view', 'View employee directory', 'View the employee directory and account statuses.', 'Team and Access', false),
  ('team.details', 'View employee details', 'Inspect individual employee profile and sign-in metadata.', 'Team and Access', false),
  ('team.invite', 'Invite employees', 'Send employee invitations within authorized role scope.', 'Team and Access', false),
  ('team.invites.manage', 'Resend and revoke invitations', 'Resend or revoke pending invitations within scope.', 'Team and Access', false),
  ('team.roles.assign', 'Change employee roles', 'Assign built-in or custom roles to employees.', 'Team and Access', false),
  ('team.status.manage', 'Activate/deactivate employees', 'Suspend or reactivate employee portal access.', 'Team and Access', false),
  ('team.roles.create', 'Create custom roles', 'Create and delete custom RBAC roles (Super Admin only).', 'Team and Access', true),
  ('team.roles.manage_permissions', 'Manage role permissions', 'Configure role permissions and invite delegation (Super Admin only).', 'Team and Access', true)
ON CONFLICT (key) DO NOTHING;

-- 9. Backfill built-in role permissions
-- Super Admin gets all permissions
INSERT INTO admin_role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM admin_roles r CROSS JOIN admin_permissions p
WHERE r.slug = 'super_admin'
ON CONFLICT DO NOTHING;

-- Admin default permissions
INSERT INTO admin_role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM admin_roles r
JOIN admin_permissions p ON p.key IN (
  'dashboard.view', 'dashboard.analytics',
  'quotes.view', 'quotes.review', 'quotes.status', 'quotes.price', 'quotes.issue', 'quotes.customer_details',
  'products.view', 'products.create', 'products.edit', 'products.delete',
  'catalogue.applications', 'catalogue.categories', 'catalogue.elevator_types', 'catalogue.collections',
  'cms.homepage', 'cms.about_why_choose', 'cms.policies', 'cms.website',
  'settings.general.view', 'settings.general.edit', 'settings.contact', 'settings.price_visibility'
)
WHERE r.slug = 'admin'
ON CONFLICT DO NOTHING;

-- Manager default permissions
INSERT INTO admin_role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM admin_roles r
JOIN admin_permissions p ON p.key IN (
  'dashboard.view', 'dashboard.analytics',
  'quotes.view', 'quotes.review', 'quotes.status', 'quotes.price', 'quotes.issue', 'quotes.customer_details',
  'products.view', 'products.create', 'products.edit',
  'catalogue.applications', 'catalogue.categories', 'catalogue.elevator_types',
  'cms.homepage', 'cms.about_why_choose',
  'settings.general.view'
)
WHERE r.slug = 'manager'
ON CONFLICT DO NOTHING;

-- Staff default permissions
INSERT INTO admin_role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM admin_roles r
JOIN admin_permissions p ON p.key IN (
  'dashboard.view', 'quotes.view', 'products.view', 'settings.general.view'
)
WHERE r.slug = 'staff'
ON CONFLICT DO NOTHING;

-- 10. Backfill existing admin_profiles into admin_profile_roles
INSERT INTO admin_profile_roles (admin_profile_id, role_id)
SELECT ap.id, r.id
FROM admin_profiles ap
JOIN admin_roles r ON r.slug = ap.role::text
ON CONFLICT (admin_profile_id) DO NOTHING;
