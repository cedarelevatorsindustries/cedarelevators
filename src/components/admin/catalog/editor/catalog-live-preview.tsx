'use client'

import React from 'react'
import Image from 'next/image'
import {
  ArrowRight,
  Building2,
  Eye,
  FolderTree,
  Package,
  PanelsTopLeft,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { CatalogStatusBadge } from '@/components/admin/catalog/plp/catalog-shared-primitives'
import { getOptimizedImageUrl } from '@/lib/media/image-url'
import type { CatalogEditorEntity } from './catalog-editor-types'
import type { RelationSelectorItem } from './catalog-relation-selector'

interface CatalogLivePreviewProps {
  entity: CatalogEditorEntity
  name: string
  subtitle?: string
  description: string
  imageUrl?: string
  status: string
  isSubcategory?: boolean
  relationCount?: number
  selectedProducts?: RelationSelectorItem[]
}

function PreviewImageFrame({
  src,
  alt,
  fallbackIcon: FallbackIcon,
  circle = false,
}: {
  src?: string
  alt: string
  fallbackIcon: React.ComponentType<{ className?: string }>
  circle?: boolean
}) {
  const optimized = src ? getOptimizedImageUrl(src, 'card') : ''

  if (circle) {
    return (
      <div className="relative mx-auto flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-orange-100 to-orange-200 border border-orange-200/70">
        {optimized ? (
          <Image
            src={optimized}
            alt={alt}
            fill
            unoptimized
            loading="lazy"
            className="object-cover"
          />
        ) : (
          <FallbackIcon className="h-7 w-7 text-[#E85A24]" />
        )}
      </div>
    )
  }

  return (
    <div className="relative aspect-[16/9] w-full overflow-hidden rounded-lg border border-gray-200 bg-[#FAF9F6] flex items-center justify-center">
      {optimized ? (
        <Image
          src={optimized}
          alt={alt}
          fill
          unoptimized
          loading="lazy"
          className="object-cover"
        />
      ) : (
        <div className="flex flex-col items-center gap-1 text-gray-400">
          <FallbackIcon className="h-7 w-7" />
          <span className="text-[11px]">No preview image</span>
        </div>
      )}
    </div>
  )
}

export function CatalogLivePreview({
  entity,
  name,
  subtitle,
  description,
  imageUrl,
  status,
  isSubcategory = false,
  relationCount = 0,
  selectedProducts = [],
}: CatalogLivePreviewProps) {
  const displayName = name.trim() || `Untitled ${
    entity === 'categories'
      ? isSubcategory
        ? 'Subcategory'
        : 'Category'
      : entity === 'applications'
        ? 'Application'
        : entity === 'elevator-types'
          ? 'Elevator Type'
          : 'Collection'
  }`

  const displayDescription =
    description.trim() || 'Add a concise description to preview storefront copy here.'

  return (
    <Card className="border-gray-200 bg-white shadow-2xs rounded-xl">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-sm font-semibold text-gray-900">Live Preview</CardTitle>
          <span className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-orange-50 px-2 py-0.5 text-[10px] font-medium text-[#E85A24]">
            <Eye className="h-3 w-3" />
            Storefront Card
          </span>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {entity === 'collections' ? (
          <div className="rounded-lg border border-gray-200 bg-[#FAF9F6] p-3.5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-gray-900">{displayName}</p>
                <p className="mt-0.5 line-clamp-2 text-xs text-gray-500">{displayDescription}</p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-medium text-[#E85A24]">
                View All <ArrowRight className="h-3 w-3" />
              </span>
            </div>

            {selectedProducts.length > 0 ? (
              <div className="grid grid-cols-4 gap-1.5">
                {selectedProducts.slice(0, 4).map((prod) => {
                  const thumb = prod.thumbnail ? getOptimizedImageUrl(prod.thumbnail, 'thumbnail') : ''
                  return (
                    <div
                      key={prod.id}
                      title={prod.name}
                      className="relative aspect-square overflow-hidden rounded-md border border-gray-200 bg-white flex items-center justify-center"
                    >
                      {thumb ? (
                        <Image
                          src={thumb}
                          alt={prod.name}
                          fill
                          unoptimized
                          loading="lazy"
                          className="object-cover"
                        />
                      ) : (
                        <Package className="h-4 w-4 text-gray-300" />
                      )}
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="flex items-center justify-center rounded-md border border-dashed border-gray-200 bg-white py-5 text-[11px] text-gray-400">
                Select products to preview collection thumbnails
              </div>
            )}

            <div className="flex items-center justify-between pt-1 text-[11px] text-gray-500">
              <span>
                {selectedProducts.length}{' '}
                {selectedProducts.length === 1 ? 'product' : 'products'} curated
              </span>
              <CatalogStatusBadge status={status} isActive={status === 'active'} />
            </div>
          </div>
        ) : entity === 'applications' ? (
          <div className="rounded-lg border border-gray-200 bg-[#FAF9F6] p-4 text-center space-y-2.5">
            <PreviewImageFrame
              src={imageUrl}
              alt={displayName}
              fallbackIcon={PanelsTopLeft}
              circle={true}
            />
            <div className="space-y-1">
              <p className="truncate text-sm font-semibold text-gray-900">{displayName}</p>
              {subtitle?.trim() && (
                <p className="truncate text-xs font-medium text-[#E85A24]">{subtitle.trim()}</p>
              )}
              <p className="line-clamp-2 text-xs text-gray-500">{displayDescription}</p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-1">
              <Badge
                variant="outline"
                className="border-orange-200 bg-orange-50 text-[10px] font-medium text-[#E85A24]"
              >
                {relationCount} {relationCount === 1 ? 'Category' : 'Categories'}
              </Badge>
              <CatalogStatusBadge status={status} isActive={status === 'active'} />
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-gray-200 bg-[#FAF9F6] p-3.5 space-y-3">
            <PreviewImageFrame
              src={imageUrl}
              alt={displayName}
              fallbackIcon={entity === 'categories' ? FolderTree : Building2}
            />
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-sm font-semibold text-gray-900">{displayName}</p>
                <CatalogStatusBadge status={status} isActive={status === 'active'} />
              </div>
              {subtitle?.trim() && (
                <p className="truncate text-xs font-medium text-[#E85A24]">{subtitle.trim()}</p>
              )}
              <p className="line-clamp-2 text-xs text-gray-500">{displayDescription}</p>
            </div>
            <div className="flex items-center justify-between border-t border-gray-200/70 pt-2 text-[11px] text-gray-500">
              <span>
                {entity === 'categories'
                  ? isSubcategory
                    ? 'Subcategory'
                    : 'Parent Category'
                  : 'Elevator Type'}
              </span>
              <span>
                {relationCount} {relationCount === 1 ? 'product' : 'products'}
              </span>
            </div>
          </div>
        )}

        <p className="text-[11px] text-gray-400">
          Updates live as you edit &bull; Not published until saved
        </p>
      </CardContent>
    </Card>
  )
}
