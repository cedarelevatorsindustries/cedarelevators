'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  Layers,
  Package,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { DashboardMetricCard } from '@/components/admin/dashboard/dashboard-metric-card'
import {
  CatalogDeleteDialog,
  CatalogErrorState,
  CatalogThumbnail,
  formatCatalogDate,
} from '@/components/admin/catalog/plp/catalog-shared-primitives'
import {
  CatalogPdpHeader,
  CatalogPdpLoadingSkeleton,
  CatalogPdpMetadataCard,
  CatalogPdpProductsCard,
} from './catalog-pdp-shared'
import { getCollectionPdpData } from '@/lib/actions/catalog-pdp'
import { deleteCollection, toggleCollectionStatus } from '@/lib/actions/collections'
import { useAdminRole } from '@/hooks/use-admin-role'

function formatCollectionType(type: string, isBusinessOnly: boolean): string {
  if (type === 'category_specific') return 'Category Specific'
  if (type === 'business_specific' || isBusinessOnly) return 'Business Specific'
  return 'General'
}

function CollectionTypeBadge({
  type,
  isBusinessOnly,
}: {
  type: string
  isBusinessOnly: boolean
}) {
  if (type === 'category_specific') {
    return (
      <Badge
        variant="outline"
        className="border-blue-200 bg-blue-50 text-[11px] font-medium text-blue-700"
      >
        Category Specific
      </Badge>
    )
  }
  if (type === 'business_specific' || isBusinessOnly) {
    return (
      <Badge
        variant="outline"
        className="border-orange-200 bg-orange-50 text-[11px] font-medium text-[#E85A24]"
      >
        Business Specific
      </Badge>
    )
  }
  return (
    <Badge
      variant="outline"
      className="border-gray-200 bg-white text-[11px] font-medium text-gray-700"
    >
      General
    </Badge>
  )
}

export function CollectionPdpView({ idOrSlug }: { idOrSlug: string }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { hasRole } = useAdminRole()
  const canEdit = hasRole('staff')
  const canDelete = hasRole('manager')

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [isToggling, setIsToggling] = useState(false)

  const { data: res, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['collection-pdp', idOrSlug],
    queryFn: () => getCollectionPdpData(idOrSlug),
    enabled: !!idOrSlug,
    staleTime: 1000 * 60 * 2,
  })

  const pdp = res?.data || null

  const handleToggleStatus = async () => {
    if (!pdp) return
    setIsToggling(true)
    try {
      const result = await toggleCollectionStatus(pdp.entity.id)
      if (result.success) {
        toast.success(`Collection ${pdp.entity.is_active ? 'set to Draft' : 'activated'}`)
        refetch()
        queryClient.invalidateQueries({ queryKey: ['collections'] })
      } else {
        toast.error(result.error || 'Failed to update status')
      }
    } catch {
      toast.error('Failed to update status')
    } finally {
      setIsToggling(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!pdp) return
    setIsDeleting(true)
    try {
      const result = await deleteCollection(pdp.entity.id)
      if (result.success) {
        toast.success('Collection deleted successfully')
        queryClient.invalidateQueries({ queryKey: ['collections'] })
        setDeleteDialogOpen(false)
        router.push('/admin/collections')
      } else {
        toast.error(result.error || 'Failed to delete collection')
      }
    } catch {
      toast.error('An unexpected error occurred')
    } finally {
      setIsDeleting(false)
    }
  }

  if (isLoading) {
    return <CatalogPdpLoadingSkeleton label="Loading collection" />
  }

  if (isError || !res?.success || !pdp) {
    return (
      <div className="space-y-4">
        <Button asChild variant="outline" size="sm" className="h-9 border-gray-200 bg-white">
          <Link href="/admin/collections">
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
            Back to Collections
          </Link>
        </Button>
        <CatalogErrorState
          message={(error as Error)?.message || res?.error || 'Collection not found'}
          onRetry={() => refetch()}
        />
      </div>
    )
  }

  const { entity, previewImages, products, stats } = pdp
  const typeLabel = formatCollectionType(entity.collection_type, entity.is_business_only)
  const statusDisplay =
    entity.status.charAt(0).toUpperCase() + entity.status.slice(1).toLowerCase()

  return (
    <div className="space-y-5 pb-12">
      {/* A. Breadcrumb & Page Header */}
      <CatalogPdpHeader
        sectionLabel="Collections"
        sectionHref="/admin/collections"
        entityName={entity.name}
        status={entity.status}
        isActive={entity.is_active}
        extraBadges={
          <CollectionTypeBadge
            type={entity.collection_type}
            isBusinessOnly={entity.is_business_only}
          />
        }
        description={entity.description}
        backLabel="Back to Collections"
        editHref={`/admin/collections/${entity.id}/edit`}
        editLabel="Edit Collection"
        canEdit={canEdit}
        moreActions={
          canEdit || canDelete ? (
            <>
              {canEdit && (
                <DropdownMenuItem
                  onClick={handleToggleStatus}
                  disabled={isToggling}
                  className="cursor-pointer"
                >
                  {entity.is_active ? (
                    <>
                      <EyeOff className="mr-2 h-4 w-4 text-gray-500" />
                      Set to Draft
                    </>
                  ) : (
                    <>
                      <Eye className="mr-2 h-4 w-4 text-emerald-600" />
                      Activate Collection
                    </>
                  )}
                </DropdownMenuItem>
              )}
              {canEdit && canDelete && <DropdownMenuSeparator />}
              {canDelete && (
                <DropdownMenuItem
                  onClick={() => setDeleteDialogOpen(true)}
                  className="text-red-600 focus:text-red-600 focus:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete Collection
                </DropdownMenuItem>
              )}
            </>
          ) : undefined
        }
      />

      {/* B. Overview Statistics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <DashboardMetricCard
          label="Products"
          value={stats.totalUniqueProducts.toLocaleString('en-IN')}
          icon={Package}
          accent
          subtitle="Curated products in collection"
        />
        <DashboardMetricCard
          label="Collection Type"
          value={typeLabel}
          icon={Layers}
          sentiment="neutral"
          subtitle="Merchandising context"
        />
        <DashboardMetricCard
          label="Guest Visibility"
          value={entity.show_in_guest ? 'Visible' : 'Hidden'}
          icon={Globe}
          sentiment={entity.show_in_guest ? 'positive' : 'neutral'}
          subtitle={entity.show_in_guest ? 'Shown to guest visitors' : 'Signed-in visitors only'}
        />
        <DashboardMetricCard
          label="Status"
          value={statusDisplay}
          icon={CheckCircle2}
          sentiment={entity.is_active ? 'positive' : 'warning'}
          subtitle={`Updated ${formatCatalogDate(entity.updated_at)}`}
        />
      </div>

      {/* Main Content + Supporting Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-5">
          {/* C. Collection Information */}
          <Card className="border-gray-200 shadow-none">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold text-gray-900">
                Collection Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <p className="text-base font-medium text-gray-900">{entity.name}</p>
                <p className="mt-1 text-sm text-gray-600 leading-relaxed">
                  {entity.description || 'No description provided for this collection.'}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-gray-100 text-xs">
                <div className="flex items-center justify-between sm:block">
                  <span className="text-gray-500 block">Collection Type</span>
                  <span className="font-medium text-gray-900">{typeLabel}</span>
                </div>
                <div className="flex items-center justify-between sm:block">
                  <span className="text-gray-500 block">Guest Visibility</span>
                  <span className="font-medium text-gray-900">
                    {entity.show_in_guest ? 'Visible to Guest Visitors' : 'Hidden from Guests'}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* E. Collection Products (Preserves display position) */}
          <CatalogPdpProductsCard
            title="Collection Products"
            products={products}
            showOrderColumn={true}
            emptyTitle="No products in this collection"
            emptyDescription="Products curated into this collection will appear here in display order."
          />
        </div>

        {/* Supporting Sidebar */}
        <div className="lg:col-span-4 space-y-5">
          {/* D. Collection Media (Product Thumbnail Collage Preview) */}
          <Card className="border-gray-200 shadow-none overflow-hidden py-0">
            <CardHeader className="px-5 pt-4 pb-3">
              <CardTitle className="text-sm font-semibold text-gray-900">
                Collection Preview
              </CardTitle>
            </CardHeader>
            <CardContent className="px-5 pb-5">
              {previewImages.length === 0 ? (
                <div className="flex aspect-[4/3] w-full items-center justify-center rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] text-gray-400">
                  <div className="flex flex-col items-center gap-1.5">
                    <Layers className="h-7 w-7 text-gray-400" />
                    <span className="text-[11px] font-medium text-gray-400">
                      No product preview images
                    </span>
                  </div>
                </div>
              ) : previewImages.length === 1 ? (
                <CatalogThumbnail
                  src={previewImages[0]}
                  alt={entity.name}
                  fallbackIcon={Layers}
                  preset="card"
                  className="aspect-[4/3] w-full rounded-lg bg-white object-contain p-3"
                  iconClassName="h-8 w-8"
                />
              ) : (
                <div className="grid aspect-[4/3] w-full grid-cols-2 grid-rows-2 gap-1 overflow-hidden rounded-lg border border-gray-200 bg-gray-100 p-1">
                  {previewImages.slice(0, 4).map((src, idx) => (
                    <CatalogThumbnail
                      key={idx}
                      src={src}
                      alt={`${entity.name} preview ${idx + 1}`}
                      fallbackIcon={Layers}
                      preset="thumbnail"
                      className="h-full w-full rounded-md border-0 bg-white object-contain p-1"
                      iconClassName="h-4 w-4"
                    />
                  ))}
                </div>
              )}
              <p className="mt-2 text-[11px] text-gray-500">
                Generated automatically from products in this collection.
              </p>
            </CardContent>
          </Card>

          <CatalogPdpMetadataCard
            status={entity.status}
            isActive={entity.is_active}
            createdAt={entity.created_at}
            updatedAt={entity.updated_at}
            extraRows={[
              { label: 'Collection Type', value: typeLabel },
              {
                label: 'Guest Visibility',
                value: entity.show_in_guest ? 'Visible' : 'Hidden',
              },
            ]}
          />
        </div>
      </div>

      <CatalogDeleteDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        entityType="Collection"
        entityName={entity.name}
        isPending={isDeleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
