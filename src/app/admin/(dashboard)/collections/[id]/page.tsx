'use client'

import { use } from 'react'
import { CollectionPdpView } from '@/components/admin/catalog/pdp/collection-pdp-view'

interface PageProps {
  params: Promise<{ id: string }>
}

export default function CollectionDetailPage({ params }: PageProps) {
  const resolvedParams = use(params)
  return <CollectionPdpView idOrSlug={resolvedParams.id} />
}
