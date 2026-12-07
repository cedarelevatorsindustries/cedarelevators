"use client"

import { useMemo } from "react"
import { usePathname, useRouter } from "next/navigation"
import {
  LayoutDashboard,
  FileText,
  Users,
  Package,
  Layers,
  Image as ImageIcon,
} from "lucide-react"
import Dock, { type DockItemData } from "@/components/admin/settings/dock"
import { useAdminNavCounts, type AdminNavCounts } from "@/lib/hooks/use-admin-nav-counts"
import {
  CATALOGUE_NAV_ITEMS,
  LAST_CATALOGUE_ROUTE_KEY,
  isCataloguePathname,
} from "@/components/admin/admin-mobile-catalogue-tabs"

const PRIMARY_MOBILE_NAV_ITEMS = [
  { key: "dashboard", title: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { key: "quotes", title: "Quotes", href: "/admin/quotes", icon: FileText, hasBadge: true },
  { key: "customers", title: "Customers", href: "/admin/customers", icon: Users },
  { key: "products", title: "Products", href: "/admin/products", icon: Package },
  { key: "catalogue", title: "Catalogue", href: CATALOGUE_NAV_ITEMS[0].href, icon: Layers, isCatalogue: true },
  { key: "banners", title: "Banners", href: "/admin/banners", icon: ImageIcon },
] as const

export function AdminMobileDock({
  initialNavCounts,
}: {
  initialNavCounts?: AdminNavCounts
}) {
  const pathname = usePathname()
  const router = useRouter()
  const { data: navCounts } = useAdminNavCounts(initialNavCounts)
  const newQuotesCount = navCounts?.newQuotesCount ?? 0

  const dockItems: DockItemData[] = useMemo(() => {
    const isRouteActive = (item: (typeof PRIMARY_MOBILE_NAV_ITEMS)[number]) => {
      if ("isCatalogue" in item && item.isCatalogue) {
        return isCataloguePathname(pathname)
      }
      if (item.href === "/admin") {
        return pathname === "/admin" || pathname === "/admin/"
      }
      return pathname.startsWith(item.href)
    }

    const handleItemClick = (item: (typeof PRIMARY_MOBILE_NAV_ITEMS)[number]) => {
      if ("isCatalogue" in item && item.isCatalogue) {
        if (isCataloguePathname(pathname)) return
        let targetHref: string = CATALOGUE_NAV_ITEMS[0].href
        try {
          const saved = sessionStorage.getItem(LAST_CATALOGUE_ROUTE_KEY)
          if (saved && isCataloguePathname(saved)) {
            targetHref = saved
          }
        } catch {
          // Ignore storage access errors
        }
        router.push(targetHref)
        return
      }

      if (pathname !== item.href) {
        router.push(item.href)
      }
    }

    return PRIMARY_MOBILE_NAV_ITEMS.map((item) => {
      const IconComp = item.icon
      const active = isRouteActive(item)
      const hasBadge = "hasBadge" in item && item.hasBadge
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
        badge: hasBadge && newQuotesCount > 0 ? newQuotesCount : undefined,
        onClick: () => handleItemClick(item),
      }
    })
  }, [pathname, newQuotesCount, router])

  return (
    <div
      className="lg:hidden fixed inset-x-0 bottom-0 z-40 h-24 pointer-events-none"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <Dock
        items={dockItems}
        position="bottom"
        theme="light"
        baseItemSize={44}
        magnification={54}
        distance={110}
        panelHeight={62}
        gap={10}
        roundness={0.55}
        accentColor="#E85A24"
        badgeColor="#E85A24"
        className="pointer-events-auto cedar-mobile-full-dock"
      />
    </div>
  )
}
