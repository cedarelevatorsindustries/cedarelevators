'use client'

import React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { Building2, FolderTree, Layers, PanelsTopLeft, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getCatalogWorkspaceCounts } from '@/lib/actions/catalog-workspace'
import { cn } from '@/lib/utils'

export type CatalogTabId = 'categories' | 'applications' | 'elevator-types' | 'collections'

interface CatalogTabConfig {
  id: CatalogTabId
  label: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  createHref: string
  createLabel: string
  countKey: 'categories' | 'applications' | 'elevatorTypes' | 'collections'
}

export const CATALOG_TABS: CatalogTabConfig[] = [
  {
    id: 'categories',
    label: 'Categories',
    href: '/admin/categories',
    icon: FolderTree,
    createHref: '/admin/categories/create',
    createLabel: 'Create Category',
    countKey: 'categories',
  },
  {
    id: 'applications',
    label: 'Applications',
    href: '/admin/applications',
    icon: PanelsTopLeft,
    createHref: '/admin/applications/create',
    createLabel: 'Create Application',
    countKey: 'applications',
  },
  {
    id: 'elevator-types',
    label: 'Elevator Types',
    href: '/admin/elevator-types',
    icon: Building2,
    createHref: '/admin/elevator-types/create',
    createLabel: 'Create Elevator Type',
    countKey: 'elevatorTypes',
  },
  {
    id: 'collections',
    label: 'Collections',
    href: '/admin/collections',
    icon: Layers,
    createHref: '/admin/collections/create',
    createLabel: 'Create Collection',
    countKey: 'collections',
  },
]

interface CatalogWorkspaceShellProps {
  activeTab: CatalogTabId
  primaryAction?: React.ReactNode
  children: React.ReactNode
}

export function CatalogWorkspaceShell({
  activeTab,
  primaryAction,
  children,
}: CatalogWorkspaceShellProps) {
  const { data: countsData } = useQuery({
    queryKey: ['catalog', 'workspace-counts'],
    queryFn: () => getCatalogWorkspaceCounts(),
    staleTime: 1000 * 60 * 2,
  })

  const currentTab = CATALOG_TABS.find((t) => t.id === activeTab) || CATALOG_TABS[0]
  const counts = countsData?.counts

  return (
    <div className="min-h-screen bg-[#FAF9F6]">
      <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-6 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#1C1917]">Catalog</h1>
            <p className="mt-0.5 text-sm text-[#78716C]">
              Manage categories, building applications, elevator types, and curated collections.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {primaryAction ?? (
              <Button
                asChild
                size="sm"
                className="h-9 bg-[#E85A24] px-3.5 text-sm font-medium text-white shadow-xs hover:bg-[#D14D1A]"
              >
                <Link href={currentTab.createHref}>
                  <Plus className="mr-1.5 h-4 w-4" />
                  {currentTab.createLabel}
                </Link>
              </Button>
            )}
          </div>
        </div>

        {/* Unified 4-Tab Bar (Desktop; smaller viewports use AdminMobileCatalogueTabs in AdminTopNavbar) */}
        <nav
          aria-label="Catalog sections"
          className="hidden lg:flex items-center gap-1 overflow-x-auto border-b border-[#EAE8E2]"
        >
          {CATALOG_TABS.map((tab) => {
            const Icon = tab.icon
            const isActive = tab.id === activeTab
            const count = counts?.[tab.countKey]

            return (
              <Link
                key={tab.id}
                href={tab.href}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'group relative inline-flex shrink-0 items-center gap-2 px-3.5 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'text-[#1C1917]'
                    : 'text-[#78716C] hover:text-[#1C1917]'
                )}
              >
                <Icon
                  className={cn(
                    'h-4 w-4 transition-colors',
                    isActive
                      ? 'text-[#E85A24]'
                      : 'text-[#78716C] group-hover:text-[#1C1917]'
                  )}
                />
                <span>{tab.label}</span>
                {typeof count === 'number' && (
                  <span
                    className={cn(
                      'inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-medium tabular-nums',
                      isActive
                        ? 'bg-[#E85A24]/10 text-[#E85A24]'
                        : 'bg-[#EAE8E2]/70 text-[#78716C]'
                    )}
                  >
                    {count}
                  </span>
                )}
                {isActive && (
                  <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-[#E85A24]" />
                )}
              </Link>
            )
          })}
        </nav>

        {/* Active Tab Workspace Content */}
        <div className="space-y-4">{children}</div>
      </div>
    </div>
  )
}
