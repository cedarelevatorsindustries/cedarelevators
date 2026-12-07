'use client'

import { use } from 'react'
import { CatalogEditorWorkspace } from '@/components/admin/catalog/editor/catalog-editor-workspace'

interface PageProps {
  searchParams: Promise<{ id?: string; parent?: string }>
}

export default function CreateCategoryPage({ searchParams }: PageProps) {
  const resolved = use(searchParams)
  const recordId = resolved?.id?.trim() || null
  const parentId = resolved?.parent?.trim() || null

  return (
    <CatalogEditorWorkspace
      initialEntity="categories"
      initialMode={recordId ? 'edit' : 'create'}
      initialRecordId={recordId}
      parentIdHint={parentId}
    />
  )
}
