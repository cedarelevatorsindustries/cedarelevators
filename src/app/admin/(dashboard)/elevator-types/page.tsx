'use client'

import { CatalogWorkspaceShell } from '@/components/admin/catalog/plp/catalog-workspace-shell'
import { ElevatorTypesListingView } from '@/components/admin/catalog/plp/elevator-types-listing-view'

export default function ElevatorTypesPage() {
  return (
    <CatalogWorkspaceShell activeTab="elevator-types">
      <ElevatorTypesListingView />
    </CatalogWorkspaceShell>
  )
}
