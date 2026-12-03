"use client"

import { useEffect } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"

export const CATALOGUE_NAV_ITEMS = [
  { title: "Applications", href: "/admin/applications" },
  { title: "Elevator Types", href: "/admin/elevator-types" },
  { title: "Collections", href: "/admin/collections" },
  { title: "Categories", href: "/admin/categories" },
] as const

export const LAST_CATALOGUE_ROUTE_KEY = "cedar_last_catalogue_route"

export function isCataloguePathname(pathname: string): boolean {
  return CATALOGUE_NAV_ITEMS.some((item) => pathname.startsWith(item.href))
}

interface AdminMobileCatalogueTabsProps {
  isScrolled?: boolean
}

export function AdminMobileCatalogueTabs({
  isScrolled = false,
}: AdminMobileCatalogueTabsProps) {
  const pathname = usePathname()
  const isCatalogueRoute = isCataloguePathname(pathname)

  useEffect(() => {
    if (!isCatalogueRoute) return
    const matched = CATALOGUE_NAV_ITEMS.find((item) =>
      pathname.startsWith(item.href)
    )
    if (matched) {
      try {
        sessionStorage.setItem(LAST_CATALOGUE_ROUTE_KEY, matched.href)
      } catch {
        // Ignore storage access errors
      }
    }
  }, [pathname, isCatalogueRoute])

  if (!isCatalogueRoute) {
    return null
  }

  return (
    <nav
      aria-label="Catalogue sections"
      className="flex lg:hidden flex-1 w-full items-end gap-1 sm:gap-1.5 whitespace-nowrap"
    >
      {CATALOGUE_NAV_ITEMS.map((item) => {
        const active = pathname.startsWith(item.href)
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex-1 justify-center text-center !px-2 sm:!px-3 !py-1.5 !text-[11px] sm:!text-xs",
              isScrolled
                ? cn(
                    "cedar-admin-sticky-tab",
                    active && "cedar-admin-sticky-tab-active"
                  )
                : cn(
                    active
                      ? "cedar-admin-hero-tab-merged"
                      : "cedar-admin-hero-tab mb-1"
                  )
            )}
          >
            <span>{item.title}</span>
          </Link>
        )
      })}
    </nav>
  )
}
