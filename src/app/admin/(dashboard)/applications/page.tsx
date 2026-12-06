'use client'

import { CatalogWorkspaceShell } from '@/components/admin/catalog/plp/catalog-workspace-shell'
import { ApplicationsListingView } from '@/components/admin/catalog/plp/applications-listing-view'

export default function ApplicationsPage() {
  return (
    <CatalogWorkspaceShell activeTab="applications">
      <ApplicationsListingView />
    </CatalogWorkspaceShell>
  )
}
