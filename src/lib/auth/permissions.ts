import type { AdminRole } from "@/types/b2b/quote"

export interface PermissionDefinition {
  key: string
  name: string
  description: string
  module: string
  systemProtected?: boolean
}

export interface PermissionGroup {
  id: string
  title: string
  description: string
  permissions: PermissionDefinition[]
}

export const PERMISSION_GROUPS: PermissionGroup[] = [
  {
    id: "dashboard",
    title: "Dashboard",
    description: "Overview metrics and operational analytics.",
    permissions: [
      {
        key: "dashboard.view",
        name: "View dashboard",
        description: "Access the main admin overview dashboard.",
        module: "Dashboard",
      },
      {
        key: "dashboard.analytics",
        name: "View dashboard analytics",
        description: "Inspect pipeline charts, trends, and activity summaries.",
        module: "Dashboard",
      },
    ],
  },
  {
    id: "quotations",
    title: "Quotations",
    description: "Customer quotation lifecycle, pricing, and issuance.",
    permissions: [
      {
        key: "quotes.view",
        name: "View quotations",
        description: "Browse quotation requests and status history.",
        module: "Quotations",
      },
      {
        key: "quotes.review",
        name: "Review quotations",
        description: "Inspect line items, specs, and internal quotation notes.",
        module: "Quotations",
      },
      {
        key: "quotes.status",
        name: "Update quotation status",
        description: "Move quotations between review, quoted, and closed states.",
        module: "Quotations",
      },
      {
        key: "quotes.price",
        name: "Prepare quotations",
        description: "Configure item pricing, discounts, and tax calculations.",
        module: "Quotations",
      },
      {
        key: "quotes.issue",
        name: "Issue and send quotations",
        description: "Generate final PDFs and send quotations to customers.",
        module: "Quotations",
      },
      {
        key: "quotes.customer_details",
        name: "View quotation customer details",
        description: "Access customer contact, GSTIN, and site address details.",
        module: "Quotations",
      },
    ],
  },
  {
    id: "customers",
    title: "Customers",
    description: "Quotation-derived customer directory and enquiry history.",
    permissions: [
      {
        key: "customers.view",
        name: "View customers directory",
        description: "Browse the customer directory and inspect customer quotation history.",
        module: "Customers",
      },
    ],
  },
  {
    id: "products",
    title: "Products",
    description: "Elevator product catalog and technical specifications.",
    permissions: [
      {
        key: "products.view",
        name: "View products",
        description: "Browse product listings and variant specifications.",
        module: "Products",
      },
      {
        key: "products.create",
        name: "Create products",
        description: "Add new elevator products and variants.",
        module: "Products",
      },
      {
        key: "products.edit",
        name: "Edit products",
        description: "Update product details, media, and specifications.",
        module: "Products",
      },
      {
        key: "products.delete",
        name: "Delete products",
        description: "Remove products from the catalog.",
        module: "Products",
      },
    ],
  },
  {
    id: "catalogue",
    title: "Catalogue Management",
    description: "Taxonomy, applications, elevator types, and collections.",
    permissions: [
      {
        key: "catalogue.applications",
        name: "Manage applications",
        description: "Create and edit elevator application categories.",
        module: "Catalogue Management",
      },
      {
        key: "catalogue.categories",
        name: "Manage categories",
        description: "Organize product categories and hierarchy.",
        module: "Catalogue Management",
      },
      {
        key: "catalogue.elevator_types",
        name: "Manage elevator types",
        description: "Configure elevator type classifications.",
        module: "Catalogue Management",
      },
      {
        key: "catalogue.collections",
        name: "Manage collections",
        description: "Curate featured product collections and banners.",
        module: "Catalogue Management",
      },
    ],
  },
  {
    id: "cms",
    title: "Website and CMS",
    description: "Public website pages, promotional banners, and policies.",
    permissions: [
      {
        key: "cms.homepage",
        name: "Manage homepage content",
        description: "Update homepage banners and promotional sections.",
        module: "Website and CMS",
      },
      {
        key: "cms.about_why_choose",
        name: "Manage About/Why Choose Cedar content",
        description: "Edit About Cedar, Why Choose Cedar, and Warranty pages.",
        module: "Website and CMS",
      },
      {
        key: "cms.policies",
        name: "Manage policies",
        description: "Edit privacy, terms, shipping, and return policies.",
        module: "Website and CMS",
      },
      {
        key: "cms.website",
        name: "Manage website content",
        description: "Update footer social links and general CMS settings.",
        module: "Website and CMS",
      },
    ],
  },
  {
    id: "settings",
    title: "General Settings",
    description: "Store identity, contact channels, and price visibility.",
    permissions: [
      {
        key: "settings.general.view",
        name: "View general settings",
        description: "View store contact and configuration details.",
        module: "General Settings",
      },
      {
        key: "settings.general.edit",
        name: "Edit general settings",
        description: "Save updates to store identity and address settings.",
        module: "General Settings",
      },
      {
        key: "settings.contact",
        name: "Manage contact information",
        description: "Update support email, phone, WhatsApp, and business address.",
        module: "General Settings",
      },
      {
        key: "settings.price_visibility",
        name: "Manage product price visibility",
        description: "Toggle public product price display and hidden-price text.",
        module: "General Settings",
      },
    ],
  },
  {
    id: "team",
    title: "Team and Access",
    description: "Employee directory, invitations, roles, and access control.",
    permissions: [
      {
        key: "team.view",
        name: "View employee directory",
        description: "View the employee directory and account statuses.",
        module: "Team and Access",
      },
      {
        key: "team.details",
        name: "View employee details",
        description: "Inspect individual employee profile and sign-in metadata.",
        module: "Team and Access",
      },
      {
        key: "team.invite",
        name: "Invite employees",
        description: "Send employee invitations within authorized role scope.",
        module: "Team and Access",
      },
      {
        key: "team.invites.manage",
        name: "Resend and revoke invitations",
        description: "Resend or revoke pending invitations within scope.",
        module: "Team and Access",
      },
      {
        key: "team.roles.assign",
        name: "Change employee roles",
        description: "Assign built-in or custom roles to employees.",
        module: "Team and Access",
      },
      {
        key: "team.status.manage",
        name: "Activate/deactivate employees",
        description: "Suspend or reactivate employee portal access.",
        module: "Team and Access",
      },
      {
        key: "team.roles.create",
        name: "Create custom roles",
        description: "Create and delete custom RBAC roles (Super Admin only).",
        module: "Team and Access",
        systemProtected: true,
      },
      {
        key: "team.roles.manage_permissions",
        name: "Manage role permissions",
        description: "Configure role permissions and invite delegation (Super Admin only).",
        module: "Team and Access",
        systemProtected: true,
      },
    ],
  },
]

export const ALL_PERMISSIONS: PermissionDefinition[] = PERMISSION_GROUPS.flatMap(
  (g) => g.permissions
)

export const ALL_PERMISSION_KEYS: string[] = ALL_PERMISSIONS.map((p) => p.key)

export const PROTECTED_SYSTEM_PERMISSIONS = new Set<string>(
  ALL_PERMISSIONS.filter((p) => p.systemProtected).map((p) => p.key)
)

/**
 * Built-in role definitions & compatibility defaults.
 * Super Admin always resolves to all permissions server-side.
 */
export const BUILTIN_ROLE_DEFAULTS: Record<
  AdminRole,
  {
    name: string
    slug: AdminRole
    description: string
    permissions: string[]
  }
> = {
  super_admin: {
    name: "Super Admin",
    slug: "super_admin",
    description: "Complete system administration, role management, and full access.",
    permissions: ALL_PERMISSION_KEYS,
  },
  admin: {
    name: "Admin",
    slug: "admin",
    description: "Day-to-day business operations across quotations, products, catalogue, and CMS.",
    permissions: [
      "dashboard.view",
      "dashboard.analytics",
      "quotes.view",
      "quotes.review",
      "quotes.status",
      "quotes.price",
      "quotes.issue",
      "quotes.customer_details",
      "customers.view",
      "products.view",
      "products.create",
      "products.edit",
      "products.delete",
      "catalogue.applications",
      "catalogue.categories",
      "catalogue.elevator_types",
      "catalogue.collections",
      "cms.homepage",
      "cms.about_why_choose",
      "cms.policies",
      "cms.website",
      "settings.general.view",
      "settings.general.edit",
      "settings.contact",
      "settings.price_visibility",
    ],
  },
  manager: {
    name: "Manager",
    slug: "manager",
    description: "Operational management for quotation pricing, product updates, and CMS content.",
    permissions: [
      "dashboard.view",
      "dashboard.analytics",
      "quotes.view",
      "quotes.review",
      "quotes.status",
      "quotes.price",
      "quotes.issue",
      "quotes.customer_details",
      "customers.view",
      "products.view",
      "products.create",
      "products.edit",
      "catalogue.applications",
      "catalogue.categories",
      "catalogue.elevator_types",
      "cms.homepage",
      "cms.about_why_choose",
      "settings.general.view",
    ],
  },
  staff: {
    name: "Staff",
    slug: "staff",
    description: "Read-only operational access to dashboard, quotations, and products.",
    permissions: [
      "dashboard.view",
      "quotes.view",
      "products.view",
      "settings.general.view",
    ],
  },
}

export function getPermissionDefinition(key: string): PermissionDefinition | undefined {
  return ALL_PERMISSIONS.find((p) => p.key === key)
}
