'use client'

import { use } from 'react'
import { CatalogEditorWorkspace } from '@/components/admin/catalog/editor/catalog-editor-workspace'

interface PageProps {
  searchParams: Promise<{ id?: string }>
}

export default function CreateCollectionPage({ searchParams }: PageProps) {
  const resolved = use(searchParams)
  const recordId = resolved?.id?.trim() || null

  return (
    <CatalogEditorWorkspace
      initialEntity="collections"
      initialMode={recordId ? 'edit' : 'create'}
      initialRecordId={recordId}
    />
  )
}
