'use client'

import { use } from 'react'
import { CatalogEditorWorkspace } from '@/components/admin/catalog/editor/catalog-editor-workspace'

interface PageProps {
  params: Promise<{ id: string }>
}

export default function EditElevatorTypePage({ params }: PageProps) {
  const resolvedParams = use(params)

  return (
    <CatalogEditorWorkspace
      initialEntity="elevator-types"
      initialMode="edit"
      initialRecordId={resolvedParams.id}
    />
  )
}
