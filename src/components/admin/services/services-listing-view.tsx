'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  AlertCircle,
  CheckCircle2,
  Edit,
  EyeOff,
  ImageIcon,
  Images,
  LayoutGrid,
  LayoutList,
  Loader2,
  Plus,
  Search,
  Trash2,
  Wrench,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { DashboardMetricCard } from '@/components/admin/dashboard/dashboard-metric-card'
import {
  deleteAdminService,
  getAdminServices,
  toggleAdminServiceActive,
} from '@/lib/actions/admin-services'
import type { CedarService } from '@/lib/data/services'
import { resolveServiceImage } from '@/lib/data/service-content'
import { getOptimizedImageUrl } from '@/lib/media/image-url'

export function ServicesListingView() {
  const [allServices, setAllServices] = useState<CedarService[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [deleteTarget, setDeleteTarget] = useState<CedarService | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({})

  const loadServices = useCallback(async () => {
    setLoading(true)
    setError(null)
    const res = await getAdminServices()
    if (res.success) {
      setAllServices(res.services)
    } else {
      setError(res.error || 'Failed to load services')
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    void loadServices()
  }, [loadServices])

  const metrics = useMemo(() => {
    const total = allServices.length
    const active = allServices.filter((s) => s.is_active).length
    const hidden = total - active
    const withGallery = allServices.filter((s) => s.gallery_images.length > 0).length
    return { total, active, hidden, withGallery }
  }, [allServices])

  const services = useMemo(() => {
    const q = search.trim().toLowerCase()
    return allServices.filter((s) => {
      if (statusFilter === 'active' && !s.is_active) return false
      if (statusFilter === 'inactive' && s.is_active) return false
      if (q && !s.name.toLowerCase().includes(q)) return false
      return true
    })
  }, [allServices, search, statusFilter])

  const handleToggle = async (service: CedarService) => {
    const next = !service.is_active
    const res = await toggleAdminServiceActive(service.id, next)
    if (res.success) {
      setAllServices((prev) =>
        prev.map((s) => (s.id === service.id ? { ...s, is_active: next } : s))
      )
      toast.success(`"${service.name}" ${next ? 'is now visible' : 'is now hidden'}`)
    } else {
      toast.error(res.error || 'Failed to update service status')
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    const res = await deleteAdminService(deleteTarget.id)
    setDeleting(false)
    if (res.success) {
      setAllServices((prev) => prev.filter((s) => s.id !== deleteTarget.id))
      toast.success('Service deleted')
    } else {
      toast.error(res.error || 'Failed to delete service')
    }
    setDeleteTarget(null)
  }

  return (
    <div className="space-y-5 pb-28">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-gray-900">
            Services
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Manage service content, images and storefront visibility.
          </p>
        </div>

        <Button
          asChild
          className="bg-[#E85A24] hover:bg-[#D14C1A] text-white shrink-0 w-fit"
        >
          <Link href="/admin/services/new">
            <Plus className="w-4 h-4 mr-1.5" />
            <span>New Service</span>
          </Link>
        </Button>
      </div>

      {/* Metrics Row (matching Catalog listing pages) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <DashboardMetricCard
          label="Total Services"
          value={metrics.total}
          subtitle="Configured services"
          icon={Wrench}
          accent
          isLoading={loading}
        />
        <DashboardMetricCard
          label="Active"
          value={metrics.active}
          subtitle="Visible on storefront"
          icon={CheckCircle2}
          sentiment="positive"
          isLoading={loading}
        />
        <DashboardMetricCard
          label="Hidden"
          value={metrics.hidden}
          subtitle="Not shown publicly"
          icon={EyeOff}
          sentiment="neutral"
          isLoading={loading}
        />
        <DashboardMetricCard
          label="With Gallery"
          value={metrics.withGallery}
          subtitle="Services with photos"
          icon={Images}
          sentiment="neutral"
          isLoading={loading}
        />
      </div>

      {/* Toolbar: Search + Status Filter + Grid/List Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 shadow-2xs">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search services..."
            className="h-9 pl-9 bg-gray-50/70 text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-gray-100 p-1">
            {(['all', 'active', 'inactive'] as const).map((status) => {
              const active = statusFilter === status
              const label =
                status === 'all' ? 'All' : status === 'active' ? 'Active' : 'Hidden'
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-white text-gray-900 shadow-2xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {label}
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-0.5 rounded-lg border border-gray-200 bg-gray-50 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              aria-pressed={viewMode === 'grid'}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white text-gray-900 shadow-2xs'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              aria-pressed={viewMode === 'list'}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white text-gray-900 shadow-2xs'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <LayoutList className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="rounded-xl border border-gray-200 bg-white p-12 flex items-center justify-center gap-2.5 text-gray-500">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="text-sm">Loading services…</span>
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-sm text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => void loadServices()}>
            Retry
          </Button>
        </div>
      ) : services.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white p-12 text-center space-y-2.5">
          <Wrench className="w-8 h-8 text-gray-300 mx-auto" />
          <p className="text-sm font-medium text-gray-900">
            {search || statusFilter !== 'all'
              ? 'No matching services'
              : 'No services yet'}
          </p>
          <p className="text-xs text-gray-500 max-w-sm mx-auto">
            {search || statusFilter !== 'all'
              ? 'Try clearing your search or switching the visibility filter.'
              : 'Create your first service to showcase it on the Cedar Elevators website.'}
          </p>
          {!search && statusFilter === 'all' && (
            <Button
              asChild
              size="sm"
              className="bg-[#E85A24] hover:bg-[#D14C1A] text-white mt-1"
            >
              <Link href="/admin/services/new">
                <Plus className="w-3.5 h-3.5 mr-1.5" />
                <span>Create Service</span>
              </Link>
            </Button>
          )}
        </div>
      ) : viewMode === 'grid' ? (
        /* Minimal Premium Grid View */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {services.map((service, idx) => {
            const rawImg = resolveServiceImage(service)
            const imgSrc = rawImg ? getOptimizedImageUrl(rawImg, 'card') || rawImg : null
            const showFallback = !imgSrc || Boolean(failedImages[service.id])
            const seq = String(
              service.display_order > 0 ? service.display_order : idx + 1
            ).padStart(2, '0')

            return (
              <div
                key={service.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-2xs transition-all hover:border-gray-300 hover:shadow-sm"
              >
                <Link
                  href={`/admin/services/${service.id}`}
                  className="relative aspect-[16/10] w-full overflow-hidden bg-gray-100 flex items-center justify-center"
                >
                  {showFallback ? (
                    <ImageIcon className="w-7 h-7 text-gray-400" aria-hidden="true" />
                  ) : (
                    <img
                      src={imgSrc}
                      alt={service.name}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [service.id]: true }))
                      }
                    />
                  )}
                  <span className="absolute top-2.5 left-2.5 rounded-md bg-white/95 px-2 py-0.5 text-[11px] font-medium tabular-nums text-gray-800 shadow-2xs">
                    {seq}
                  </span>
                </Link>

                <div className="flex flex-1 flex-col justify-between p-4 gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <Link
                      href={`/admin/services/${service.id}`}
                      className="block text-[15px] font-medium leading-snug text-gray-900 hover:text-[#E85A24] transition-colors line-clamp-2"
                    >
                      {service.name}
                    </Link>
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        service.is_active
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                          : 'bg-gray-100 text-gray-600 border border-gray-200'
                      }`}
                    >
                      {service.is_active ? 'Active' : 'Hidden'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                    <Switch
                      checked={service.is_active}
                      onCheckedChange={() => void handleToggle(service)}
                      aria-label={`Toggle visibility for ${service.name}`}
                    />

                    <div className="flex items-center gap-1.5">
                      <Link
                        href={`/admin/services/${service.id}`}
                        aria-label={`Edit ${service.name}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 px-2.5 py-1.5 text-xs font-medium text-gray-800 transition-colors"
                      >
                        <Edit className="w-3.5 h-3.5" />
                        <span>View</span>
                      </Link>

                      <button
                        type="button"
                        onClick={() => setDeleteTarget(service)}
                        aria-label={`Delete ${service.name}`}
                        className="inline-flex items-center justify-center rounded-lg border border-gray-200 bg-white hover:border-red-200 hover:bg-red-50 text-gray-400 hover:text-red-600 p-1.5 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        /* Minimal Premium List View */
        <div className="rounded-xl border border-gray-200 bg-white overflow-hidden divide-y divide-gray-200/80 shadow-2xs">
          {services.map((service, idx) => {
            const rawImg = resolveServiceImage(service)
            const imgSrc = rawImg ? getOptimizedImageUrl(rawImg, 'thumbnail') || rawImg : null
            const showFallback = !imgSrc || Boolean(failedImages[service.id])
            const seq = String(
              service.display_order > 0 ? service.display_order : idx + 1
            ).padStart(2, '0')

            return (
              <div
                key={service.id}
                className="flex items-center gap-3.5 px-4 py-3 hover:bg-gray-50/70 transition-colors"
              >
                <Link
                  href={`/admin/services/${service.id}`}
                  className="relative w-20 aspect-[16/10] shrink-0 overflow-hidden rounded-lg border border-gray-200 bg-gray-100 flex items-center justify-center"
                >
                  {showFallback ? (
                    <ImageIcon className="w-4 h-4 text-gray-400" aria-hidden="true" />
                  ) : (
                    <img
                      src={imgSrc}
                      alt={service.name}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [service.id]: true }))
                      }
                    />
                  )}
                </Link>

                <div className="flex-1 min-w-0 flex flex-wrap items-center gap-2">
                  <span className="text-xs tabular-nums text-[#E85A24] font-medium">
                    {seq}
                  </span>
                  <Link
                    href={`/admin/services/${service.id}`}
                    className="text-sm font-medium text-gray-900 hover:text-[#E85A24] transition-colors truncate"
                  >
                    {service.name}
                  </Link>
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      service.is_active
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                        : 'bg-gray-100 text-gray-600 border border-gray-200'
                    }`}
                  >
                    {service.is_active ? 'Active' : 'Hidden'}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Switch
                    checked={service.is_active}
                    onCheckedChange={() => void handleToggle(service)}
                    aria-label={`Toggle visibility for ${service.name}`}
                  />

                  <Link
                    href={`/admin/services/${service.id}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 px-2.5 py-1.5 text-xs font-medium text-gray-800 transition-colors"
                  >
                    <Edit className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">View</span>
                  </Link>

                  <button
                    type="button"
                    onClick={() => setDeleteTarget(service)}
                    aria-label={`Delete ${service.name}`}
                    className="inline-flex items-center justify-center rounded-lg border border-gray-200 bg-white hover:border-red-200 hover:bg-red-50 text-gray-400 hover:text-red-600 p-1.5 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Styled Delete Confirmation Dialog */}
      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Service</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete{' '}
              <span className="font-medium text-gray-900">
                &ldquo;{deleteTarget?.name}&rdquo;
              </span>
              ? This will remove it from the storefront Services section. Services linked to existing customer enquiries cannot be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                void handleConfirmDelete()
              }}
              disabled={deleting}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {deleting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                  <span>Deleting…</span>
                </>
              ) : (
                'Delete Service'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
