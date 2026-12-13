'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { Building2, FolderTree, Layers, PackagePlus, PanelsTopLeft, Wrench } from 'lucide-react'
import ExpandingTabs, { type ExpandingTabItem } from '@/components/aicanvas/expanding-tabs'

const CATALOG_DOCK_ROUTES = [
  { id: 'categories', label: 'Categories', href: '/admin/categories', icon: FolderTree },
  { id: 'applications', label: 'Applications', href: '/admin/applications', icon: PanelsTopLeft },
  { id: 'elevator-types', label: 'Elevator Types', href: '/admin/elevator-types', icon: Building2 },
  { id: 'collections', label: 'Collections', href: '/admin/collections', icon: Layers },
  { id: 'product-sets', label: 'Product Sets', href: '/admin/product-sets', icon: PackagePlus },
  { id: 'services', label: 'Services', href: '/admin/services', icon: Wrench },
] as const

function matchCatalogRouteId(pathname: string): string | null {
  const clean = pathname.replace(/\/+$/, '')
  const matched = CATALOG_DOCK_ROUTES.find((r) => r.href === clean)
  return matched?.id ?? null
}

/**
 * Persistent floating catalog dock mounted in AdminDashboardShell.
 * Staying mounted across /admin/categories, /admin/applications,
 * /admin/elevator-types, and /admin/collections lets Framer Motion's
 * layout spring animate smoothly between tabs during route transitions.
 */
export function CatalogFloatingDock() {
  const pathname = usePathname()
  const router = useRouter()

  const matchedTabId = matchCatalogRouteId(pathname)
  const [optimistic, setOptimistic] = useState<{ tabId: string; fromPath: string } | null>(null)
  const prefetchedRef = useRef<Set<string>>(new Set())

  // Prefetch sibling catalog routes once in production when viewing a catalog listing page
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !matchedTabId) return
    CATALOG_DOCK_ROUTES.forEach((route) => {
      if (route.id !== matchedTabId && !prefetchedRef.current.has(route.href)) {
        prefetchedRef.current.add(route.href)
        router.prefetch(route.href)
      }
    })
  }, [matchedTabId, router])

  const tabItems: ExpandingTabItem[] = useMemo(
    () =>
      CATALOG_DOCK_ROUTES.map((t) => ({
        id: t.id,
        label: t.label,
        icon: t.icon,
      })),
    []
  )

  const activeTab =
    (optimistic?.fromPath === pathname ? optimistic.tabId : null) ??
    matchedTabId ??
    'categories'
  const isVisible = Boolean(matchedTabId)

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          key="catalog-floating-dock"
          aria-label="Catalog sections dock"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          className="pointer-events-none fixed inset-x-0 bottom-5 z-40 hidden justify-center lg:flex"
        >
          <div className="pointer-events-auto">
            <ExpandingTabs
              inline
              tabs={tabItems}
              activeTab={activeTab}
              ariaLabel="Catalog sections"
              onTabChange={(tabId) => {
                const target = CATALOG_DOCK_ROUTES.find((r) => r.id === tabId)
                if (target && target.id !== activeTab) {
                  setOptimistic({ tabId: target.id, fromPath: pathname })
                  router.push(target.href)
                }
              }}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
