'use client'

import { CatalogWorkspaceShell } from '@/components/admin/catalog/plp/catalog-workspace-shell'
import { CollectionsListingView } from '@/components/admin/catalog/plp/collections-listing-view'

export default function CollectionsPage() {
  return (
    <CatalogWorkspaceShell activeTab="collections">
      <CollectionsListingView />
    </CatalogWorkspaceShell>
  )
}
