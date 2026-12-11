'use client'

import React from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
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
  secondaryAction?: React.ReactNode
  primaryAction?: React.ReactNode
  children: React.ReactNode
}

export function CatalogWorkspaceShell({
  activeTab,
  viewMode,
  onViewModeChange,
  onRefresh,
  isFetching = false,
  secondaryAction,
  primaryAction,
  children,
}: CatalogWorkspaceShellProps) {
  const currentTab = CATALOG_TABS.find((t) => t.id === activeTab) || CATALOG_TABS[0]

  return (
    <motion.div
      key={activeTab}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-5 pb-24 lg:pb-28"
    >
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

            {secondaryAction}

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
    </motion.div>
  )
}
