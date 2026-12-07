'use client'

import { use } from 'react'
import { CatalogEditorWorkspace } from '@/components/admin/catalog/editor/catalog-editor-workspace'

interface PageProps {
  searchParams: Promise<{ id?: string }>
}

export default function CreateElevatorTypePage({ searchParams }: PageProps) {
  const resolved = use(searchParams)
  const recordId = resolved?.id?.trim() || null

  return (
    <CatalogEditorWorkspace
      initialEntity="elevator-types"
      initialMode={recordId ? 'edit' : 'create'}
      initialRecordId={recordId}
    />
  )
}
