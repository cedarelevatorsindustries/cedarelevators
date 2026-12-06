'use client'

import { use } from 'react'
import { ElevatorTypePdpView } from '@/components/admin/catalog/pdp/elevator-type-pdp-view'

interface PageProps {
  params: Promise<{ id: string }>
}

export default function ElevatorTypeDetailPage({ params }: PageProps) {
  const resolvedParams = use(params)
  return <ElevatorTypePdpView idOrSlug={resolvedParams.id} />
}
