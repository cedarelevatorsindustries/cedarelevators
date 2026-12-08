"use client"

import { usePathname } from "next/navigation"
import { Settings } from "lucide-react"

function getSectionMeta(pathname: string): { title: string; description: string } {
  if (pathname === "/admin/settings/users") {
    return {
      title: "Team & Access",
      description: "Manage administrator directory, employee invitations, and access roles.",
    }
  }
  if (
    pathname.startsWith("/admin/settings/website") ||
    pathname.startsWith("/admin/settings/cms") ||
    pathname === "/admin/settings/promotion"
  ) {
    return {
      title: "Website",
      description: "Edit public informational pages and centralized footer social links.",
    }
  }
  if (pathname === "/admin/settings/email") {
    return {
      title: "Email & Notifications",
      description: "Configure transactional email identity and quotation alert preferences.",
    }
  }
  if (pathname === "/admin/settings/profile" || pathname === "/admin/settings/security") {
    return {
      title: "Accounts",
      description: "Manage your profile, password, and 2-step verification.",
    }
  }
  return {
    title: "General",
    description: "Manage store contact details and public product price visibility.",
  }
}

export function SettingsHeader() {
  const pathname = usePathname()

  // Team & Access renders its own dedicated page header with the Invite Employee CTA
  if (pathname === "/admin/settings/users") {
    return null
  }

  const { title, description } = getSectionMeta(pathname)

  return (
    <header className="pb-5 sm:pb-6 flex-shrink-0 border-b border-[#EAE8E2]">
      <div className="flex items-center justify-between gap-4 min-w-0">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#171717] leading-tight truncate">
            {title}
          </h1>
          <p className="text-xs sm:text-sm text-[#6B6760] mt-1.5 leading-relaxed">
            {description}
          </p>
        </div>

        <div className="inline-flex items-center gap-2 shrink-0 text-[#8E8B85]">
          <Settings className="h-5 w-5 text-[#E85A24] shrink-0" />
          <span className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight">
            Settings
          </span>
        </div>
      </div>
    </header>
  )
}
