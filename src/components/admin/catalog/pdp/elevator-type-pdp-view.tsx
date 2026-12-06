'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, CheckCircle2, Package, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { DashboardMetricCard } from '@/components/admin/dashboard/dashboard-metric-card'
import {
  CatalogDeleteDialog,
  CatalogErrorState,
  formatCatalogDate,
} from '@/components/admin/catalog/plp/catalog-shared-primitives'
import {
  CatalogPdpHeader,
  CatalogPdpLoadingSkeleton,
  CatalogPdpMediaCard,
  CatalogPdpMetadataCard,
  CatalogPdpProductsCard,
} from './catalog-pdp-shared'
import { getElevatorTypePdpData } from '@/lib/actions/catalog-pdp'
import { deleteElevatorType } from '@/lib/actions/elevator-types'
import { useAdminRole } from '@/hooks/use-admin-role'

export function ElevatorTypePdpView({ idOrSlug }: { idOrSlug: string }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { hasRole } = useAdminRole()
  const canEdit = hasRole('staff')
  const canDelete = hasRole('manager')

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const { data: res, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['elevator-type-pdp', idOrSlug],
    queryFn: () => getElevatorTypePdpData(idOrSlug),
    enabled: !!idOrSlug,
    staleTime: 1000 * 60 * 2,
  })

  const pdp = res?.data || null

  const handleConfirmDelete = async () => {
    if (!pdp) return
    setIsDeleting(true)
    try {
      const result = await deleteElevatorType(pdp.entity.id)
      if (result.success) {
        toast.success('Elevator type deleted successfully')
        queryClient.invalidateQueries({ queryKey: ['elevatorTypes'] })
        setDeleteDialogOpen(false)
        router.push('/admin/elevator-types')
      } else {
        toast.error(result.error || 'Failed to delete elevator type')
      }
    } catch {
      toast.error('An unexpected error occurred')
    } finally {
      setIsDeleting(false)
    }
  }

  if (isLoading) {
    return <CatalogPdpLoadingSkeleton label="Loading elevator type" />
  }

  if (isError || !res?.success || !pdp) {
    return (
      <div className="space-y-4">
        <Button asChild variant="outline" size="sm" className="h-9 border-gray-200 bg-white">
          <Link href="/admin/elevator-types">
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
            Back to Elevator Types
          </Link>
        </Button>
        <CatalogErrorState
          message={(error as Error)?.message || res?.error || 'Elevator type not found'}
          onRetry={() => refetch()}
        />
      </div>
    )
  }

  const { entity, products, stats } = pdp
  const statusDisplay =
    entity.status.charAt(0).toUpperCase() + entity.status.slice(1).toLowerCase()

  return (
    <div className="space-y-5 pb-12">
      {/* A. Breadcrumb & Page Header */}
      <CatalogPdpHeader
        sectionLabel="Elevator Types"
        sectionHref="/admin/elevator-types"
        entityName={entity.name}
        status={entity.status}
        isActive={entity.status === 'active'}
        description={entity.subtitle || entity.description}
        backLabel="Back to Elevator Types"
        editHref={`/admin/elevator-types/create?id=${entity.id}`}
        editLabel="Edit Elevator Type"
        canEdit={canEdit}
        moreActions={
          canDelete ? (
            <DropdownMenuItem
              onClick={() => setDeleteDialogOpen(true)}
              className="text-red-600 focus:text-red-600 focus:bg-red-50 cursor-pointer"
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Delete Elevator Type
            </DropdownMenuItem>
          ) : undefined
        }
      />

      {/* B. Overview Statistics (Only supported metrics) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <DashboardMetricCard
          label="Associated Products"
          value={stats.totalUniqueProducts.toLocaleString('en-IN')}
          icon={Package}
          accent
          subtitle="Compatible components and hardware"
        />
        <DashboardMetricCard
          label="Status"
          value={statusDisplay}
          icon={CheckCircle2}
          sentiment={entity.status === 'active' ? 'positive' : 'warning'}
          subtitle={`Updated ${formatCatalogDate(entity.updated_at)}`}
        />
      </div>

      {/* Main Content + Supporting Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-5">
          {/* C. Elevator Type Information */}
          <Card className="border-gray-200 shadow-none">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold text-gray-900">
                Elevator Type Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <p className="text-base font-medium text-gray-900">{entity.name}</p>
                {entity.subtitle && (
                  <p className="mt-0.5 text-xs font-medium text-gray-500">{entity.subtitle}</p>
                )}
                <p className="mt-1.5 text-sm text-gray-600 leading-relaxed">
                  {entity.description || 'No description provided for this elevator type.'}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* E. Associated Products */}
          <CatalogPdpProductsCard
            title="Associated Products"
            products={products}
            emptyTitle="No products associated"
            emptyDescription="Products compatible with this elevator type will appear here."
          />
        </div>

        {/* Supporting Sidebar */}
        <div className="lg:col-span-4 space-y-5">
          <CatalogPdpMediaCard
            name={entity.name}
            thumbnail={entity.thumbnail}
            bannerUrl={entity.banner_url}
            thumbnailHint="Used in elevator type cards & filters"
          />

          <CatalogPdpMetadataCard
            status={entity.status}
            isActive={entity.status === 'active'}
            createdAt={entity.created_at}
            updatedAt={entity.updated_at}
            extraRows={
              entity.visibility
                ? [
                    {
                      label: 'Visibility',
                      value:
                        entity.visibility.charAt(0).toUpperCase() + entity.visibility.slice(1),
                    },
                  ]
                : undefined
            }
          />
        </div>
      </div>

      <CatalogDeleteDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        entityType="Elevator Type"
        entityName={entity.name}
        isPending={isDeleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
