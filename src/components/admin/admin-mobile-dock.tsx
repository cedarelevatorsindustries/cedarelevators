"use client"

import { useEffect, useMemo, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import {
  LayoutDashboard,
  FileText,
  Package,
  Layers,
  FolderTree,
  Tag,
  Store,
  Image as ImageIcon,
} from "lucide-react"
import Dock, { type DockItemData } from "@/components/admin/settings/dock"
import { getAdminNewQuotesCount } from "@/lib/actions/admin-quotes/quote-queries"

const ADMIN_NAV_ITEMS = [
  { title: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { title: "Quotes", href: "/admin/quotes", icon: FileText, hasBadge: true },
  { title: "Products", href: "/admin/products", icon: Package },
  { title: "Applications", href: "/admin/applications", icon: Layers },
  { title: "Categories", href: "/admin/categories", icon: FolderTree },
  { title: "Elevator Types", href: "/admin/elevator-types", icon: Tag },
  { title: "Collections", href: "/admin/collections", icon: Store },
  { title: "Banners", href: "/admin/banners", icon: ImageIcon },
]

export function AdminMobileDock() {
  const pathname = usePathname()
  const router = useRouter()
  const [newQuotesCount, setNewQuotesCount] = useState(0)

  useEffect(() => {
    let active = true
    const fetchCount = () => {
      getAdminNewQuotesCount()
        .then((res) => {
          if (active && res.success) {
            setNewQuotesCount(res.count)
          }
        })
        .catch(() => {})
    }
    fetchCount()
    const timer = setInterval(fetchCount, 30_000)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [pathname])

  const isRouteActive = (href: string) => {
    if (href === "/admin") {
      return pathname === "/admin" || pathname === "/admin/"
    }
    return pathname.startsWith(href)
  }

  const dockItems: DockItemData[] = useMemo(() => {
    return ADMIN_NAV_ITEMS.map((item) => {
      const IconComp = item.icon
      const active = isRouteActive(item.href)
      return {
        icon: (
          <IconComp
            className="w-[1em] h-[1em]"
            style={{ color: active ? "#E85A24" : "#3F3F46" }}
            strokeWidth={1.85}
          />
        ),
        label: item.title,
        active,
        badge: item.hasBadge && newQuotesCount > 0 ? newQuotesCount : undefined,
        onClick: () => {
          if (pathname !== item.href) {
            router.push(item.href)
          }
        },
      }
    })
  }, [pathname, newQuotesCount, router])

  return (
    <div
      className="lg:hidden fixed inset-x-0 bottom-0 z-40 h-20 pointer-events-none"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <Dock
        items={dockItems}
        position="bottom"
        theme="light"
        baseItemSize={38}
        magnification={50}
        distance={110}
        panelHeight={52}
        gap={6}
        roundness={0.55}
        accentColor="#E85A24"
        badgeColor="#E85A24"
        className="pointer-events-auto"
      />
    </div>
  )
}
