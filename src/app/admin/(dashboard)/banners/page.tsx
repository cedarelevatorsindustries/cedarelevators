'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import {
  Plus,
  Image as ImageIcon,
  Edit,
  Trash2,
  LoaderCircle,
  RefreshCw,
  Search,
  X,
  Eye,
  EyeOff,
  LayoutTemplate,
  GalleryHorizontalEnd,
  AlertCircle,
  ExternalLink,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { DashboardMetricCard } from '@/components/admin/dashboard/dashboard-metric-card'
import { CatalogDeleteDialog } from '@/components/admin/catalog/plp/catalog-shared-primitives'
import {
  useBanners,
  useDeleteBanner,
  useToggleBannerStatus,
} from '@/hooks/queries/useBanners'
import {
  getPlacementLabel,
  getCtaTypeLabel,
  type BannerWithStatus,
  type HomepageBannerPlacement,
} from '@/lib/types/banners'

export default function AdminBannersPage() {
  const router = useRouter()
  const [placementFilter, setPlacementFilter] = useState<'all' | HomepageBannerPlacement>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'disabled'>('all')
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<BannerWithStatus | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
    }, 250)
    return () => clearTimeout(timer)
  }, [searchInput])

  const { data, isLoading, isFetching, error, refetch } = useBanners({
    placement: placementFilter,
    status: statusFilter,
    search: debouncedSearch || undefined,
  })

  const deleteMutation = useDeleteBanner()
  const toggleMutation = useToggleBannerStatus()

  const banners = data?.banners || []
  const stats = data?.stats || {
    total: 0,
    active: 0,
    heroCount: 0,
    secondaryCount: 0,
    scheduled: 0,
    expired: 0,
    disabled: 0,
  }

  const hasActiveFilters =
    placementFilter !== 'all' || statusFilter !== 'all' || debouncedSearch.length > 0

  const resetFilters = () => {
    setPlacementFilter('all')
    setStatusFilter('all')
    setSearchInput('')
    setDebouncedSearch('')
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    await deleteMutation.mutateAsync(deleteTarget.id)
    setDeleteTarget(null)
  }

  return (
    <div className="space-y-6" data-testid="admin-banners-page">
      {/* Page Header — matches Quotes & Products PLP */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-gray-900">
            Banners
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Manage the homepage Hero Banner and Shop by Elevator Type promotional banners.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh
          </Button>

          <Button
            asChild
            size="sm"
            className="bg-[#E85A24] hover:bg-[#d14c19] text-white shadow-xs"
          >
            <Link href="/admin/banners/create">
              <Plus className="mr-1.5 h-4 w-4" />
              Create Banner
            </Link>
          </Button>
        </div>
      </div>

      {/* Compact Metrics Row — matches Admin Dashboard / Products */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <DashboardMetricCard
          label="Total Banners"
          value={stats.total.toLocaleString('en-IN')}
          icon={ImageIcon}
          accent
          subtitle={`${stats.active} active on homepage`}
        />
        <DashboardMetricCard
          label="Hero Banner"
          value={stats.heroCount.toLocaleString('en-IN')}
          icon={LayoutTemplate}
          sentiment="neutral"
          subtitle="Replaces default homepage hero when active"
        />
        <DashboardMetricCard
          label="Shop by Elevator Type"
          value={stats.secondaryCount.toLocaleString('en-IN')}
          icon={GalleryHorizontalEnd}
          sentiment="neutral"
          subtitle="Single image or carousel before section"
        />
      </div>

      {/* Filter & Utility Bar — matches Quotes page design system */}
      <Card className="border-gray-200 shadow-none py-0">
        <CardContent className="p-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-6 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              <input
                type="text"
                aria-label="Search banners"
                placeholder="Search by banner name, heading, or destination URL..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="w-full h-9 pl-9 pr-8 bg-white border border-gray-300 rounded-lg text-sm text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="md:col-span-3">
              <Select
                value={placementFilter}
                onValueChange={(v) => setPlacementFilter(v as typeof placementFilter)}
              >
                <SelectTrigger aria-label="Filter by placement">
                  <SelectValue placeholder="All Placements" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Placements</SelectItem>
                  <SelectItem value="homepage-hero">Hero Banner</SelectItem>
                  <SelectItem value="shop-by-elevator-type">Shop by Elevator Type</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="md:col-span-3">
              <Select
                value={statusFilter}
                onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}
              >
                <SelectTrigger aria-label="Filter by status">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="disabled">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {hasActiveFilters && (
            <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
              <span>
                Showing {banners.length} {banners.length === 1 ? 'banner' : 'banners'}
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className="text-orange-600 hover:underline font-medium"
              >
                Reset filters
              </button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Main Content */}
      {isLoading ? (
        <div className="bg-white rounded-xl border border-gray-200 p-16 flex flex-col items-center justify-center gap-3 text-gray-500">
          <LoaderCircle className="w-7 h-7 animate-spin text-orange-600" />
          <span className="text-sm">Loading banners...</span>
        </div>
      ) : error ? (
        <Card className="border-red-200 shadow-none">
          <CardContent className="p-8 text-center space-y-3">
            <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
            <div>
              <p className="text-sm font-medium text-gray-900">Could not load banners</p>
              <p className="text-xs text-gray-600 mt-1">{(error as Error).message}</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => refetch()}>
              Try Again
            </Button>
          </CardContent>
        </Card>
      ) : banners.length === 0 ? (
        <Card className="border-gray-200 shadow-none">
          <CardContent className="p-12 text-center space-y-3">
            <ImageIcon className="w-12 h-12 text-gray-300 mx-auto" />
            <h3 className="text-base font-semibold text-gray-900">
              {hasActiveFilters ? 'No matching banners found' : 'No homepage banners configured'}
            </h3>
            <p className="text-sm text-gray-500 max-w-md mx-auto">
              {hasActiveFilters
                ? 'Try adjusting your placement, status, or search filter.'
                : 'The storefront currently displays the default hero section. Create a Hero Banner or Shop by Elevator Type banner to promote campaigns.'}
            </p>
            <div className="pt-1 flex items-center justify-center gap-2">
              {hasActiveFilters ? (
                <Button size="sm" variant="outline" onClick={resetFilters}>
                  Clear Filters
                </Button>
              ) : (
                <Button
                  asChild
                  size="sm"
                  className="bg-[#E85A24] hover:bg-[#d14c19] text-white"
                >
                  <Link href="/admin/banners/create">
                    <Plus className="mr-1.5 h-4 w-4" />
                    Create Banner
                  </Link>
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Desktop Table — matches Quotes page warm stone header */}
          <Card className="hidden lg:block border-gray-200 shadow-none py-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#ECE9E2] border-b border-[#DFDBD2] text-xs text-[#57534E] uppercase tracking-wider">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium">Banner</th>
                    <th className="text-left px-4 py-3 font-medium">Placement</th>
                    <th className="text-left px-4 py-3 font-medium">Interaction / Link</th>
                    <th className="text-center px-3 py-3 font-medium">Order</th>
                    <th className="text-left px-4 py-3 font-medium">Status</th>
                    <th className="text-right px-4 py-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {banners.map((banner) => {
                    const isHero = banner.placement === 'homepage-hero'
                    return (
                      <tr
                        key={banner.id}
                        onClick={() => router.push(`/admin/banners/${banner.id}/edit`)}
                        className="hover:bg-gray-50/70 transition-colors cursor-pointer"
                      >
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div className="relative w-24 h-12 rounded-md overflow-hidden border border-gray-200 bg-gray-100 shrink-0">
                              {banner.image_url ? (
                                <Image
                                  src={banner.image_url}
                                  alt={banner.image_alt || banner.internal_name}
                                  fill
                                  sizes="96px"
                                  className="object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-gray-400">
                                  <ImageIcon className="w-4 h-4" />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0 max-w-[240px]">
                              <p className="font-medium text-gray-900 truncate">
                                {banner.internal_name}
                              </p>
                              {isHero && banner.title && (
                                <p className="text-xs text-gray-500 truncate mt-0.5">
                                  {banner.title}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs border ${
                              isHero
                                ? 'bg-orange-50 text-orange-800 border-orange-200'
                                : 'bg-blue-50 text-blue-800 border-blue-200'
                            }`}
                          >
                            {getPlacementLabel(banner.placement)}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 max-w-[240px]">
                          <p className="text-xs font-medium text-gray-800">
                            {isHero
                              ? getCtaTypeLabel(banner.cta_type)
                              : Array.isArray(banner.slides) && banner.slides.length > 1
                                ? `Carousel (${banner.slides.length} slides)`
                                : 'Clickable Image'}
                            {isHero && banner.cta_type === 'button' && banner.cta_text
                              ? ` · "${banner.cta_text}"`
                              : ''}
                          </p>
                          {banner.cta_link ? (
                            <p className="text-xs text-gray-500 truncate mt-0.5 flex items-center gap-1">
                              <ExternalLink className="w-3 h-3 shrink-0 text-gray-400" />
                              <span className="truncate font-mono text-[11px]">
                                {banner.cta_link}
                              </span>
                            </p>
                          ) : (
                            <p className="text-xs text-gray-400 mt-0.5">No link</p>
                          )}
                        </td>

                        <td className="px-3 py-3.5 text-center whitespace-nowrap text-xs text-gray-700 tabular-nums">
                          {isHero ? '—' : banner.position}
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs border ${
                              banner.is_active
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-gray-100 text-gray-600 border-gray-200'
                            }`}
                          >
                            {banner.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>

                        <td
                          className="px-4 py-3.5 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0 text-gray-600 hover:text-gray-900 hover:bg-gray-100"
                              asChild
                              title="Edit banner"
                            >
                              <Link href={`/admin/banners/${banner.id}/edit`}>
                                <Edit className="w-4 h-4" />
                              </Link>
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0 text-gray-600 hover:text-gray-900 hover:bg-gray-100"
                              onClick={() => toggleMutation.mutate(banner.id)}
                              disabled={toggleMutation.isPending}
                              title={banner.is_active ? 'Deactivate banner' : 'Activate banner'}
                            >
                              {banner.is_active ? (
                                <Eye className="w-4 h-4 text-emerald-600" />
                              ) : (
                                <EyeOff className="w-4 h-4 text-gray-400" />
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0 text-gray-500 hover:text-red-600 hover:bg-red-50"
                              onClick={() => setDeleteTarget(banner)}
                              disabled={deleteMutation.isPending}
                              title="Delete banner"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile & Tablet Cards */}
          <div className="lg:hidden space-y-3">
            {banners.map((banner) => {
              const isHero = banner.placement === 'homepage-hero'
              return (
                <Card key={banner.id} className="border-gray-200 shadow-none">
                  <CardContent className="p-4 space-y-3">
                    <div className="relative w-full aspect-[21/9] rounded-lg overflow-hidden border border-gray-200 bg-gray-100">
                      {banner.image_url && (
                        <Image
                          src={banner.image_url}
                          alt={banner.image_alt || banner.internal_name}
                          fill
                          sizes="100vw"
                          className="object-cover"
                        />
                      )}
                    </div>

                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-900 truncate">
                          {banner.internal_name}
                        </p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {getPlacementLabel(banner.placement)}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs border shrink-0 ${
                          banner.is_active
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-gray-100 text-gray-600 border-gray-200'
                        }`}
                      >
                        {banner.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </div>

                    {banner.cta_link && (
                      <p className="text-xs text-gray-500 font-mono truncate">
                        {banner.cta_link}
                      </p>
                    )}

                    <div className="pt-2.5 border-t border-gray-100 flex items-center justify-between gap-2">
                      <span className="text-xs text-gray-500">
                        {isHero ? getCtaTypeLabel(banner.cta_type) : `Order: ${banner.position}`}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 px-2.5 text-xs"
                          asChild
                        >
                          <Link href={`/admin/banners/${banner.id}/edit`}>Edit</Link>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 px-2.5 text-xs"
                          onClick={() => toggleMutation.mutate(banner.id)}
                          disabled={toggleMutation.isPending}
                        >
                          {banner.is_active ? 'Deactivate' : 'Activate'}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0 text-red-600 hover:bg-red-50"
                          onClick={() => setDeleteTarget(banner)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </>
      )}

      {/* Delete Confirmation Dialog */}
      <CatalogDeleteDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        entityType="Banner"
        entityName={deleteTarget?.internal_name || 'this banner'}
        isPending={deleteMutation.isPending}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
