'use client'

import { use } from 'react'
import { ApplicationPdpView } from '@/components/admin/catalog/pdp/application-pdp-view'

interface PageProps {
  params: Promise<{ id: string }>
}

export default function ApplicationDetailPage({ params }: PageProps) {
  const resolvedParams = use(params)
  return <ApplicationPdpView idOrHandle={resolvedParams.id} />
}
