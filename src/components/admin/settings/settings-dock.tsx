"use client"

import { useMemo, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import {
  LayoutDashboard,
  Store,
  Users,
  Globe,
  Mail,
  User,
  LogOut,
} from "lucide-react"
import Dock, { type DockItemData } from "./dock"
import { LogoutConfirmDialog } from "@/components/admin/logout-confirm-dialog"
import { useSettings } from "@/modules/admin/settings/settings-context"

export function SettingsDock() {
  const pathname = usePathname()
  const router = useRouter()
  const { requestNavigation } = useSettings()
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false)

  const dockItems: DockItemData[] = useMemo(() => {
    const navigateTo = (href: string) => {
      if (pathname === href) return
      requestNavigation(href, () => router.push(href))
    }

    const isGeneral =
      pathname === "/admin/settings/general" ||
      pathname === "/admin/settings/store" ||
      pathname === "/admin/settings"
    const isTeam = pathname === "/admin/settings/users"
    const isWebsite =
      pathname.startsWith("/admin/settings/website") ||
      pathname.startsWith("/admin/settings/cms") ||
      pathname === "/admin/settings/promotion"
    const isEmail = pathname === "/admin/settings/email"
    const isAccount =
      pathname === "/admin/settings/profile" ||
      pathname === "/admin/settings/security"

    return [
      {
        icon: (
          <LayoutDashboard
            className="w-[1em] h-[1em] text-[#3F3F46]"
            strokeWidth={1.85}
          />
        ),
        label: "Dashboard",
        onClick: () => navigateTo("/admin"),
      },
      { separator: true },
      {
        icon: (
          <Store
            className="w-[1em] h-[1em]"
            style={{ color: isGeneral ? "#E85A24" : "#3F3F46" }}
            strokeWidth={1.85}
          />
        ),
        label: "General",
        active: isGeneral,
        onClick: () => navigateTo("/admin/settings/general"),
      },
      {
        icon: (
          <Users
            className="w-[1em] h-[1em]"
            style={{ color: isTeam ? "#E85A24" : "#3F3F46" }}
            strokeWidth={1.85}
          />
        ),
        label: "Team",
        active: isTeam,
        onClick: () => navigateTo("/admin/settings/users"),
      },
      {
        icon: (
          <Globe
            className="w-[1em] h-[1em]"
            style={{ color: isWebsite ? "#E85A24" : "#3F3F46" }}
            strokeWidth={1.85}
          />
        ),
        label: "Website",
        active: isWebsite,
        onClick: () => navigateTo("/admin/settings/website"),
      },
      {
        icon: (
          <Mail
            className="w-[1em] h-[1em]"
            style={{ color: isEmail ? "#E85A24" : "#3F3F46" }}
            strokeWidth={1.85}
          />
        ),
        label: "Email",
        active: isEmail,
        onClick: () => navigateTo("/admin/settings/email"),
      },
      {
        icon: (
          <User
            className="w-[1em] h-[1em]"
            style={{ color: isAccount ? "#E85A24" : "#3F3F46" }}
            strokeWidth={1.85}
          />
        ),
        label: "Accounts",
        active: isAccount,
        onClick: () => navigateTo("/admin/settings/profile"),
      },
      { separator: true },
      {
        icon: <LogOut className="w-[1em] h-[1em] text-[#D84B45]" strokeWidth={1.85} />,
        label: "Logout",
        onClick: () => {
          requestNavigation("/admin", () => {
            setConfirmLogoutOpen(true)
          })
        },
      },
    ]
  }, [pathname, router, requestNavigation])

  return (
    <>
      <div
        className="fixed inset-x-0 bottom-0 z-40 h-20 pointer-events-none"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      >
        <Dock
          items={dockItems}
          position="bottom"
          theme="light"
          baseItemSize={42}
          magnification={56}
          distance={130}
          panelHeight={56}
          gap={8}
          roundness={0.55}
          accentColor="#E85A24"
          badgeColor="#E85A24"
          className="pointer-events-auto"
        />
      </div>

      <LogoutConfirmDialog
        open={confirmLogoutOpen}
        onOpenChange={setConfirmLogoutOpen}
      />
    </>
  )
}
