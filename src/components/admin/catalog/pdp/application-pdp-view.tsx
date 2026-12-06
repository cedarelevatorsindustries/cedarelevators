'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Edit,
  FolderTree,
  Package,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { DashboardMetricCard } from '@/components/admin/dashboard/dashboard-metric-card'
import {
  CatalogDeleteDialog,
  CatalogErrorState,
  CatalogStatusBadge,
  CatalogThumbnail,
  formatCatalogDate,
} from '@/components/admin/catalog/plp/catalog-shared-primitives'
import {
  CatalogPdpHeader,
  CatalogPdpLoadingSkeleton,
  CatalogPdpMediaCard,
  CatalogPdpMetadataCard,
} from './catalog-pdp-shared'
import { ApplicationFormDrawer } from './application-form-drawer'
import { getApplicationPdpData } from '@/lib/actions/catalog-pdp'
import { deleteApplication } from '@/lib/actions/applications'
import { useAdminRole } from '@/hooks/use-admin-role'

export function ApplicationPdpView({ idOrHandle }: { idOrHandle: string }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { hasRole } = useAdminRole()
  const canEdit = hasRole('staff')
  const canDelete = hasRole('manager')

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)

  const { data: res, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['application-pdp', idOrHandle],
    queryFn: () => getApplicationPdpData(idOrHandle),
    enabled: !!idOrHandle,
    staleTime: 1000 * 60 * 2,
  })

  const pdp = res?.data || null

  const handleConfirmDelete = async () => {
    if (!pdp) return
    setIsDeleting(true)
    try {
      const result = await deleteApplication(pdp.entity.id)
      if (result.success) {
        toast.success('Application deleted successfully')
        queryClient.invalidateQueries({ queryKey: ['applications'] })
        setDeleteDialogOpen(false)
        router.push('/admin/applications')
      } else {
        toast.error(result.error || 'Failed to delete application')
      }
    } catch {
      toast.error('An unexpected error occurred')
    } finally {
      setIsDeleting(false)
    }
  }

  const handleDrawerSaved = () => {
    refetch()
    queryClient.invalidateQueries({ queryKey: ['applications'] })
    queryClient.invalidateQueries({ queryKey: ['catalog', 'workspace-counts'] })
  }

  if (isLoading) {
    return <CatalogPdpLoadingSkeleton label="Loading application" />
  }

  if (isError || !res?.success || !pdp) {
    return (
      <div className="space-y-4">
        <Button asChild variant="outline" size="sm" className="h-9 border-gray-200 bg-white">
          <Link href="/admin/applications">
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
            Back to Applications
          </Link>
        </Button>
        <CatalogErrorState
          message={(error as Error)?.message || res?.error || 'Application not found'}
          onRetry={() => refetch()}
        />
      </div>
    )
  }

  const { entity, categories, stats } = pdp
  const statusDisplay =
    entity.status.charAt(0).toUpperCase() + entity.status.slice(1).toLowerCase()

  return (
    <div className="space-y-5 pb-12">
      {/* A. Breadcrumb & Page Header */}
      <CatalogPdpHeader
        sectionLabel="Applications"
        sectionHref="/admin/applications"
        entityName={entity.name}
        status={entity.status}
        isActive={entity.is_active}
        extraBadges={
          entity.badge ? (
            <Badge
              variant="outline"
              className="border-orange-200 bg-orange-50 text-[11px] font-medium text-[#E85A24]"
            >
              {entity.badge}
            </Badge>
          ) : undefined
        }
        description={entity.subtitle || entity.description}
        backLabel="Back to Applications"
        onEditClick={() => setDrawerOpen(true)}
        editLabel="Edit Application"
        canEdit={canEdit}
        moreActions={
          canDelete ? (
            <DropdownMenuItem
              onClick={() => setDeleteDialogOpen(true)}
              className="text-red-600 focus:text-red-600 focus:bg-red-50 cursor-pointer"
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Delete Application
            </DropdownMenuItem>
          ) : undefined
        }
      />

      {/* B. Overview Statistics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <DashboardMetricCard
          label="Associated Categories"
          value={stats.categoryCount.toLocaleString('en-IN')}
          icon={FolderTree}
          accent
          subtitle="Categories linked to this application"
        />
        <DashboardMetricCard
          label="Associated Products"
          value={stats.totalUniqueProducts.toLocaleString('en-IN')}
          icon={Package}
          sentiment="neutral"
          subtitle="Unique products across linked categories"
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
          {/* C. Application Information */}
          <Card className="border-gray-200 shadow-none">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold text-gray-900">
                Application Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <p className="text-base font-medium text-gray-900">{entity.name}</p>
                {entity.subtitle && (
                  <p className="mt-0.5 text-xs font-medium text-gray-500">{entity.subtitle}</p>
                )}
                <p className="mt-1.5 text-sm text-gray-600 leading-relaxed">
                  {entity.description || 'No description provided for this application.'}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* E. Associated Categories (Hierarchy: Application -> Category -> Product) */}
          <Card className="border-gray-200 shadow-none overflow-hidden py-0">
            <div className="flex flex-col gap-3 border-b border-gray-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-gray-900">Associated Categories</h2>
                <Badge
                  variant="outline"
                  className="border-gray-200 bg-gray-50 text-xs font-medium text-gray-700 tabular-nums"
                >
                  {categories.length}
                </Badge>
              </div>

              {canEdit && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setDrawerOpen(true)}
                  className="h-8 border-gray-200 bg-white text-xs font-medium text-gray-900 hover:bg-gray-50"
                >
                  <Edit className="mr-1.5 h-3.5 w-3.5 text-[#E85A24]" />
                  Assign Categories
                </Button>
              )}
            </div>

            {categories.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <FolderTree className="mx-auto mb-2 h-8 w-8 text-gray-300" />
                <p className="text-sm font-medium text-gray-900">No categories associated</p>
                <p className="mt-1 text-xs text-gray-500">
                  Assign existing categories to link their products under this application.
                </p>
                {canEdit && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setDrawerOpen(true)}
                    className="mt-4 h-8 border-gray-200 bg-white text-xs font-medium text-gray-900"
                  >
                    Assign Categories
                  </Button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {categories.map((cat) => {
                  const catProductsHref = `/admin/categories/${cat.slug || cat.handle || cat.id}#products`
                  return (
                    <div
                      key={cat.id}
                      className="flex flex-col gap-3 px-5 py-3.5 hover:bg-gray-50/70 transition-colors sm:flex-row sm:items-center sm:justify-between"
                    >
                      <Link
                        href={catProductsHref}
                        className="flex items-center gap-3 min-w-0 flex-1 group"
                      >
                        <CatalogThumbnail
                          src={cat.thumbnail}
                          alt={cat.name}
                          fallbackIcon={FolderTree}
                          preset="thumbnail"
                          className="h-10 w-10 shrink-0 bg-white object-contain p-1"
                          iconClassName="h-4 w-4"
                        />
                        <div className="min-w-0">
                          <span className="text-sm font-medium text-gray-900 group-hover:text-orange-600 transition-colors truncate block">
                            {cat.name}
                          </span>
                          <span className="text-xs text-gray-500 tabular-nums">
                            {cat.product_count} {cat.product_count === 1 ? 'product' : 'products'} in category
                          </span>
                        </div>
                      </Link>

                      <div className="flex items-center justify-between gap-2.5 sm:justify-end shrink-0">
                        <CatalogStatusBadge status={cat.status} />
                        <Button
                          variant="outline"
                          size="sm"
                          asChild
                          className="h-8 border-gray-200 bg-white px-2.5 text-xs font-medium text-gray-800 hover:border-orange-300 hover:text-[#E85A24]"
                        >
                          <Link href={catProductsHref}>
                            <Package className="mr-1.5 h-3.5 w-3.5 text-[#E85A24]" />
                            View Products
                            <ArrowUpRight className="ml-1 h-3 w-3 text-gray-400" />
                          </Link>
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </Card>
        </div>

        {/* Supporting Sidebar */}
        <div className="lg:col-span-4 space-y-5">
          <CatalogPdpMediaCard
            name={entity.name}
            thumbnail={entity.thumbnail}
            bannerUrl={entity.banner_url}
            thumbnailHint="Used in application cards & navigation"
          />

          <CatalogPdpMetadataCard
            status={entity.status}
            isActive={entity.is_active}
            createdAt={entity.created_at}
            updatedAt={entity.updated_at}
          />
        </div>
      </div>

      <CatalogDeleteDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        entityType="Application"
        entityName={entity.name}
        isPending={isDeleting}
        onConfirm={handleConfirmDelete}
      />

      <ApplicationFormDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        target={{
          id: entity.id,
          name: entity.name,
          subtitle: entity.subtitle,
          description: entity.description,
          status: entity.status,
          thumbnail: entity.thumbnail,
          banner_url: entity.banner_url,
        }}
        onSaved={handleDrawerSaved}
      />
    </div>
  )
}
