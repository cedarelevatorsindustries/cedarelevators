'use client'

import { use } from 'react'
import { CategoryPdpView } from '@/components/admin/catalog/pdp/category-pdp-view'

interface PageProps {
  params: Promise<{ slug: string }>
}

export default function CategoryDetailPage({ params }: PageProps) {
  const resolvedParams = use(params)
  return <CategoryPdpView slugOrId={resolvedParams.slug} />
}
