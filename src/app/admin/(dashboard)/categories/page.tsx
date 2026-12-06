'use client'

import { CatalogWorkspaceShell } from '@/components/admin/catalog/plp/catalog-workspace-shell'
import { CategoriesListingView } from '@/components/admin/catalog/plp/categories-listing-view'

export default function CategoriesPage() {
  return (
    <CatalogWorkspaceShell activeTab="categories">
      <CategoriesListingView />
    </CatalogWorkspaceShell>
  )
}
