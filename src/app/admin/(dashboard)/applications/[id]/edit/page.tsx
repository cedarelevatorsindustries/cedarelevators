'use client'

import { use } from 'react'
import { CatalogEditorWorkspace } from '@/components/admin/catalog/editor/catalog-editor-workspace'

interface PageProps {
  params: Promise<{ id: string }>
}

export default function EditApplicationPage({ params }: PageProps) {
  const resolvedParams = use(params)

  return (
    <CatalogEditorWorkspace
      initialEntity="applications"
      initialMode="edit"
      initialRecordId={resolvedParams.id}
    />
  )
}
