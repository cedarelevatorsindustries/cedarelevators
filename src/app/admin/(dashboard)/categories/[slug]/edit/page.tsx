'use client'

import { use } from 'react'
import { CatalogEditorWorkspace } from '@/components/admin/catalog/editor/catalog-editor-workspace'

interface PageProps {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ parent?: string }>
}

export default function EditCategoryPage({ params, searchParams }: PageProps) {
  const resolvedParams = use(params)
  const resolvedSearch = use(searchParams)

  return (
    <CatalogEditorWorkspace
      initialEntity="categories"
      initialMode="edit"
      initialRecordId={resolvedParams.slug}
      parentIdHint={resolvedSearch?.parent?.trim() || null}
    />
  )
}
