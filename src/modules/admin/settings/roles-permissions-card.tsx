"use client"

import { Shield, ShieldCheck, UserCog, Check, Minus } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"

export const SUPPORTED_ROLES = ["super_admin", "admin", "manager"] as const

interface CapabilityRow {
  module: string
  capability: string
  superAdmin: boolean
  admin: boolean
  manager: boolean
}

const CAPABILITY_MATRIX: CapabilityRow[] = [
  {
    module: "Dashboard",
    capability: "View admin overview & analytics",
    superAdmin: true,
    admin: true,
    manager: true,
  },
  {
    module: "Quotations",
    capability: "View, price, approve & convert quotes",
    superAdmin: true,
    admin: true,
    manager: true,
  },
  {
    module: "Products & Catalog",
    capability: "Create & edit products, categories, elevator types",
    superAdmin: true,
    admin: true,
    manager: true,
  },
  {
    module: "Products & Catalog",
    capability: "Delete catalog items & manage collections",
    superAdmin: true,
    admin: true,
    manager: false,
  },
  {
    module: "Website & CMS",
    capability: "Edit banners, About, Why Choose, Warranty & policies",
    superAdmin: true,
    admin: true,
    manager: true,
  },
  {
    module: "Settings",
    capability: "General store details, email alerts & account profile",
    superAdmin: true,
    admin: true,
    manager: true,
  },
  {
    module: "Team & Access",
    capability: "View directory, invite employees, change roles & status",
    superAdmin: true,
    admin: false,
    manager: false,
  },
]

const ROLE_CARDS = [
  {
    key: "super_admin",
    title: "Super Admin",
    badgeClass: "bg-orange-50 text-[#C2410C] border-orange-200",
    icon: ShieldCheck,
    summary:
      "Full system ownership including Team & Access, employee invitations, role changes, and account lifecycle controls.",
    highlights: [
      "Protected against self-deactivation and self-demotion",
      "Last remaining active Super Admin cannot be removed or suspended",
    ],
  },
  {
    key: "admin",
    title: "Admin",
    badgeClass: "bg-stone-100 text-[#171717] border-[#D6D3CD]",
    icon: Shield,
    summary:
      "Day-to-day business operations across quotations, full catalog management, CMS pages, and operational settings.",
    highlights: [
      "Cannot invite employees or modify Team & Access roles",
      "Cannot escalate own role or deactivate administrators",
    ],
  },
  {
    key: "manager",
    title: "Manager",
    badgeClass: "bg-blue-50 text-blue-800 border-blue-200",
    icon: UserCog,
    summary:
      "Operational management for quotation pricing/approvals, product updates, and CMS content within enforced bounds.",
    highlights: [
      "Restricted from Team & Access and destructive catalog actions",
      "Enforced server-side via requireAdmin() on every request",
    ],
  },
]

export function RolesPermissionsCard() {
  return (
    <div className="space-y-6">
      {/* Role Summaries */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {ROLE_CARDS.map((role) => {
          const Icon = role.icon
          return (
            <div
              key={role.key}
              className="rounded-xl border border-[#EAE8E2] bg-[#FAF9F6] p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${role.badgeClass}`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {role.title}
                  </span>
                </div>
                <p className="text-xs text-[#57534E] leading-relaxed">
                  {role.summary}
                </p>
              </div>
              <ul className="space-y-1.5 pt-2 border-t border-[#EAE8E2]">
                {role.highlights.map((item) => (
                  <li
                    key={item}
                    className="text-[11px] text-[#77736D] flex items-start gap-1.5"
                  >
                    <span className="text-[#E85A24] font-bold leading-tight">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>

      {/* Read-only Enforced Capability Matrix */}
      <div className="border border-[#EAE8E2] rounded-xl overflow-hidden">
        <div className="bg-[#FAF9F6] px-4 py-3 border-b border-[#EAE8E2] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
          <div>
            <h3 className="text-xs font-semibold text-[#171717] uppercase tracking-wider">
              Enforced Permission Matrix
            </h3>
            <p className="text-[11px] text-[#77736D] mt-0.5">
              Read-only reference reflecting active server-side RBAC enforcement.
            </p>
          </div>
          <span className="text-[11px] text-[#8E8B85]">
            Legacy &ldquo;Staff&rdquo; accounts retain read-only operational access
          </span>
        </div>

        <div className="overflow-x-auto bg-white">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#FAF9F6]/60 border-b border-[#EAE8E2]">
              <tr>
                <th className="px-4 py-2.5 text-[11px] font-semibold text-[#77736D] uppercase tracking-wider">
                  Module
                </th>
                <th className="px-4 py-2.5 text-[11px] font-semibold text-[#77736D] uppercase tracking-wider">
                  Capability
                </th>
                <th className="px-4 py-2.5 text-center text-[11px] font-semibold text-[#77736D] uppercase tracking-wider">
                  Super Admin
                </th>
                <th className="px-4 py-2.5 text-center text-[11px] font-semibold text-[#77736D] uppercase tracking-wider">
                  Admin
                </th>
                <th className="px-4 py-2.5 text-center text-[11px] font-semibold text-[#77736D] uppercase tracking-wider">
                  Manager
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE8E2]">
              {CAPABILITY_MATRIX.map((row) => (
                <tr key={`${row.module}-${row.capability}`} className="hover:bg-[#FAF9F6]/60">
                  <td className="px-4 py-3 text-xs font-medium text-[#171717] whitespace-nowrap">
                    {row.module}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#57534E]">
                    {row.capability}
                  </td>
                  <td className="px-4 py-3 text-center">
                    {row.superAdmin ? (
                      <Check className="w-4 h-4 text-emerald-600 mx-auto" />
                    ) : (
                      <Minus className="w-4 h-4 text-[#C5C0B8] mx-auto" />
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    {row.admin ? (
                      <Check className="w-4 h-4 text-emerald-600 mx-auto" />
                    ) : (
                      <Minus className="w-4 h-4 text-[#C5C0B8] mx-auto" />
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    {row.manager ? (
                      <Check className="w-4 h-4 text-emerald-600 mx-auto" />
                    ) : (
                      <Minus className="w-4 h-4 text-[#C5C0B8] mx-auto" />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

interface RolesPermissionsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function RolesPermissionsDialog({
  open,
  onOpenChange,
}: RolesPermissionsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[85vh] overflow-y-auto bg-white border-[#EAE8E2]">
        <DialogHeader>
          <DialogTitle className="text-base font-medium text-[#171717]">
            Roles &amp; Permissions Reference
          </DialogTitle>
          <DialogDescription className="text-xs text-[#6B6760]">
            Read-only overview of Cedar Elevators administrative role tiers and server-enforced access rules.
          </DialogDescription>
        </DialogHeader>
        <div className="pt-1">
          <RolesPermissionsCard />
        </div>
      </DialogContent>
    </Dialog>
  )
}
