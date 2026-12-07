'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft, LoaderCircle, AlertCircle } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { useBanner } from '@/hooks/queries/useBanners'
import { BannerForm } from '@/modules/admin/banners/banner-form'

export default function EditBannerPage() {
  const params = useParams()
  const bannerId = String(params.id || '')
  const { data: banner, isLoading, error } = useBanner(bannerId)

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Link
          href="/admin/banners"
          className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Banners</span>
        </Link>
        <Card className="border-gray-200 shadow-none">
          <CardContent className="py-16 flex flex-col items-center justify-center gap-3 text-gray-500">
            <LoaderCircle className="w-7 h-7 animate-spin text-orange-600" />
            <span className="text-sm">Loading banner...</span>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (error || !banner) {
    return (
      <div className="space-y-6">
        <Link
          href="/admin/banners"
          className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Banners</span>
        </Link>
        <Card className="border-red-200 shadow-none">
          <CardContent className="p-8 text-center space-y-2">
            <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
            <p className="text-sm font-medium text-gray-900">Banner not found</p>
            <p className="text-xs text-gray-600">
              {(error as Error)?.message || 'The requested banner could not be loaded.'}
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return <BannerForm mode="edit" initialBanner={banner} />
}
