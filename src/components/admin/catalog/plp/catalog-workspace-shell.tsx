'use client'

import React, { useMemo } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Building2,
  FolderTree,
  Layers,
  LayoutGrid,
  LayoutList,
  PanelsTopLeft,
  Plus,
  RefreshCw,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import Dock, { type DockItemData } from '@/components/admin/settings/dock'
import { cn } from '@/lib/utils'

export type CatalogTabId = 'categories' | 'applications' | 'elevator-types' | 'collections'
export type CatalogViewMode = 'list' | 'grid'

interface CatalogTabConfig {
  id: CatalogTabId
  label: string
  subtitle: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  createHref: string
  createLabel: string
}

export const CATALOG_TABS: CatalogTabConfig[] = [
  {
    id: 'categories',
    label: 'Categories',
    subtitle: 'Organize product categories and nested subcategories.',
    href: '/admin/categories',
    icon: FolderTree,
    createHref: '/admin/categories/create',
    createLabel: 'Create Category',
  },
  {
    id: 'applications',
    label: 'Applications',
    subtitle: 'Manage building and industry use-case groupings.',
    href: '/admin/applications',
    icon: PanelsTopLeft,
    createHref: '/admin/applications/create',
    createLabel: 'Create Application',
  },
  {
    id: 'elevator-types',
    label: 'Elevator Types',
    subtitle: 'Manage elevator system types and compatible hardware.',
    href: '/admin/elevator-types',
    icon: Building2,
    createHref: '/admin/elevator-types/create',
    createLabel: 'Create Elevator Type',
  },
  {
    id: 'collections',
    label: 'Collections',
    subtitle: 'Curate featured and business-specific product collections.',
    href: '/admin/collections',
    icon: Layers,
    createHref: '/admin/collections/create',
    createLabel: 'Create Collection',
  },
]

interface CatalogWorkspaceShellProps {
  activeTab: CatalogTabId
  viewMode?: CatalogViewMode
  onViewModeChange?: (mode: CatalogViewMode) => void
  onRefresh?: () => void
  isFetching?: boolean
  primaryAction?: React.ReactNode
  children: React.ReactNode
}

export function CatalogWorkspaceShell({
  activeTab,
  viewMode,
  onViewModeChange,
  onRefresh,
  isFetching = false,
  primaryAction,
  children,
}: CatalogWorkspaceShellProps) {
  const router = useRouter()
  const currentTab = CATALOG_TABS.find((t) => t.id === activeTab) || CATALOG_TABS[0]

  const dockItems: DockItemData[] = useMemo(
    () =>
      CATALOG_TABS.map((tab) => {
        const Icon = tab.icon
        const isActive = tab.id === activeTab
        return {
          icon: (
            <Icon
              className={`w-[1em] h-[1em] ${isActive ? 'text-[#E85A24]' : 'text-[#3F3F46]'}`}
            />
          ),
          label: tab.label,
          active: isActive,
          onClick: () => {
            if (tab.id !== activeTab) {
              router.push(tab.href)
            }
          },
        }
      }),
    [activeTab, router]
  )

  return (
    <div className="space-y-5 pb-24 lg:pb-28">
      {/* Page Header (Matches Products & Quotes page hierarchy) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-gray-900">
              {currentTab.label}
            </h1>
            <p className="mt-1 text-sm text-gray-500">{currentTab.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {viewMode && onViewModeChange && (
              <div
                role="group"
                aria-label={`${currentTab.label} layout view`}
                className="inline-flex items-center rounded-lg border border-[#E2DDD4] bg-[#EFECE6] p-0.5"
              >
                <button
                  type="button"
                  onClick={() => onViewModeChange('list')}
                  aria-pressed={viewMode === 'list'}
                  aria-label="List View"
                  className={cn(
                    'inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors',
                    viewMode === 'list'
                      ? 'bg-white text-[#E85A24] shadow-2xs'
                      : 'text-[#77736D] hover:text-[#171717]'
                  )}
                >
                  <LayoutList className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">List</span>
                </button>
                <button
                  type="button"
                  onClick={() => onViewModeChange('grid')}
                  aria-pressed={viewMode === 'grid'}
                  aria-label="Grid View"
                  className={cn(
                    'inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors',
                    viewMode === 'grid'
                      ? 'bg-white text-[#E85A24] shadow-2xs'
                      : 'text-[#77736D] hover:text-[#171717]'
                  )}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Grid</span>
                </button>
              </div>
            )}

            {onRefresh && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRefresh}
                disabled={isFetching}
                className="h-9 border-[#EAE8E2] bg-gradient-to-b from-white to-[#FAF9F6] text-xs font-medium text-[#171717] hover:to-[#F3F1EC]"
              >
                <RefreshCw
                  className={cn('mr-1.5 h-3.5 w-3.5 text-[#77736D]', isFetching && 'animate-spin')}
                />
                Refresh
              </Button>
            )}

            {primaryAction ?? (
              <Button
                asChild
                size="sm"
                className="h-9 border-0 bg-gradient-to-b from-[#FF7A45] to-[#E85A24] px-3.5 text-xs font-medium text-white shadow-sm hover:from-[#F96B32] hover:to-[#D14D1B]"
              >
                <Link href={currentTab.createHref}>
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  {currentTab.createLabel}
                </Link>
              </Button>
            )}
          </div>
        </div>

      {/* Active Tab Workspace Content */}
      <div className="space-y-5">{children}</div>

      {/* Desktop Floating Catalog Dock (Mobile uses AdminMobileCatalogueTabs + AdminMobileDock) */}
      <div
        aria-label="Catalog sections dock"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 hidden h-24 lg:block"
      >
        <Dock
          items={dockItems}
          position="bottom"
          theme="light"
          baseItemSize={48}
          magnification={62}
          distance={120}
          panelHeight={64}
          gap={12}
          roundness={0.55}
          accentColor="#E85A24"
          badgeColor="#E85A24"
          showLabels={true}
          showIndicators={true}
          showBadges={false}
          className="pointer-events-auto"
        />
      </div>
    </div>
  )
}
