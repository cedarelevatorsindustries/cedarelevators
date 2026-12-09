'use client'

import React from 'react'
import { Building2, FolderTree, Layers, Package } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { CatalogStatusBadge } from '@/components/admin/catalog/plp/catalog-shared-primitives'
import { CatalogMediaField } from './catalog-media-field'
import { CatalogRelationSelector, type RelationSelectorItem } from './catalog-relation-selector'
import { CatalogLivePreview } from './catalog-live-preview'
import {
  toCatalogSlug,
  type ApplicationDraftState,
  type CategoryDraftState,
  type CollectionDraftState,
  type ElevatorTypeDraftState,
} from './catalog-editor-types'
import type { EditorParentCategoryOption } from '@/lib/actions/catalog-editor'

function InlineFieldError({ message }: { message?: string }) {
  if (!message) return null
  return <p className="mt-1 text-xs font-medium text-red-600">{message}</p>
}

function StatusSidebarCard({
  status,
  disabled,
  helperText,
  onStatusChange,
}: {
  status: 'active' | 'draft' | 'archived'
  disabled?: boolean
  helperText: string
  onStatusChange: (status: 'active' | 'draft' | 'archived') => void
}) {
  return (
    <Card className="border-gray-200 bg-white shadow-2xs rounded-xl">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-sm font-semibold text-gray-900">Status</CardTitle>
          <CatalogStatusBadge status={status} isActive={status === 'active'} />
        </div>
      </CardHeader>
      <CardContent className="space-y-2.5">
        <Select
          value={status}
          disabled={disabled}
          onValueChange={(val) => onStatusChange(val as 'active' | 'draft' | 'archived')}
        >
          <SelectTrigger className="h-9 border-gray-200 bg-white text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="archived">Archived</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-xs text-gray-500 leading-relaxed">{helperText}</p>
      </CardContent>
    </Card>
  )
}

// =============================================
// 1. CATEGORIES FORM SECTIONS
// =============================================

export function CategoryFormSections({
  draft,
  errors,
  isEditMode,
  isLockedSubcategory,
  parentCategories,
  productItems,
  disabled,
  onChange,
  onSessionUpload,
  onDiscardTempUrl,
}: {
  draft: CategoryDraftState
  errors: Record<string, string>
  isEditMode: boolean
  isLockedSubcategory: boolean
  parentCategories: EditorParentCategoryOption[]
  productItems: RelationSelectorItem[]
  disabled?: boolean
  onChange: (updater: (prev: CategoryDraftState) => CategoryDraftState) => void
  onSessionUpload: (url: string) => void
  onDiscardTempUrl: (url: string) => void
}) {
  const isSubcategory = Boolean(draft.parent_id) || isLockedSubcategory

  return {
    left: (
      <>
        <Card className="border-gray-200 bg-white shadow-2xs rounded-xl">
          <CardHeader className="pb-4">
            <CardTitle className="text-base font-semibold text-gray-900">
              Basic Information
            </CardTitle>
            <CardDescription className="text-xs text-gray-500">
              {isSubcategory
                ? 'Subcategory identity within its parent category.'
                : 'Primary category name, summary, and storefront imagery.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="cat-name" className="text-xs font-medium text-gray-700">
                Category Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="cat-name"
                value={draft.name}
                disabled={disabled}
                placeholder={isSubcategory ? 'e.g., Door Sensors' : 'e.g., Safety Components'}
                onChange={(e) => {
                  const nextName = e.target.value
                  onChange((prev) => ({
                    ...prev,
                    name: nextName,
                    slug: isEditMode ? prev.slug : toCatalogSlug(nextName),
                  }))
                }}
                className="h-9 border-gray-200 bg-white text-sm"
              />
              <InlineFieldError message={errors.name} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cat-description" className="text-xs font-medium text-gray-700">
                Description
              </Label>
              <Textarea
                id="cat-description"
                rows={3}
                value={draft.description}
                disabled={disabled}
                onChange={(e) => onChange((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Brief summary shown on catalog listings and category pages..."
                className="border-gray-200 bg-white text-sm resize-y"
              />
            </div>

            <CatalogMediaField
              id="cat-thumbnail-upload"
              label="Category Image / Thumbnail"
              helperText="Used in navigation cards, filters, and listings."
              variant="thumbnail"
              value={draft.thumbnail_image}
              mediaCategory={isSubcategory ? 'subcategory' : 'category'}
              entitySlug={draft.slug || toCatalogSlug(draft.name) || 'category'}
              assetName="thumbnail"
              disabled={disabled}
              onChange={(url) => onChange((prev) => ({ ...prev, thumbnail_image: url }))}
              onSessionUpload={onSessionUpload}
              onDiscardTempUrl={onDiscardTempUrl}
            />

            {!isSubcategory && (
              <CatalogMediaField
                id="cat-banner-upload"
                label="Banner Image (Optional)"
                helperText="Displayed across the top of the category landing page."
                variant="banner"
                value={draft.banner_url}
                mediaCategory="category"
                entitySlug={draft.slug || toCatalogSlug(draft.name) || 'category'}
                assetName="banner"
                disabled={disabled}
                onChange={(url) => onChange((prev) => ({ ...prev, banner_url: url }))}
                onSessionUpload={onSessionUpload}
                onDiscardTempUrl={onDiscardTempUrl}
              />
            )}
          </CardContent>
        </Card>

        <Card className="border-gray-200 bg-white shadow-2xs rounded-xl">
          <CardHeader className="pb-4">
            <CardTitle className="text-base font-semibold text-gray-900">
              Category Organization
            </CardTitle>
            <CardDescription className="text-xs text-gray-500">
              Control parent-child placement and card display order.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cat-parent" className="text-xs font-medium text-gray-700">
                Parent Category
              </Label>
              <Select
                value={draft.parent_id || '__none__'}
                disabled={disabled || (isEditMode && !isLockedSubcategory)}
                onValueChange={(val) =>
                  onChange((prev) => ({
                    ...prev,
                    parent_id: val === '__none__' ? null : val,
                    banner_url: val === '__none__' ? prev.banner_url : '',
                  }))
                }
              >
                <SelectTrigger id="cat-parent" className="h-9 border-gray-200 bg-white text-sm">
                  <SelectValue placeholder="None (Top-level Category)" />
                </SelectTrigger>
                <SelectContent>
                  {!isLockedSubcategory && (
                    <SelectItem value="__none__">None (Top-level Category)</SelectItem>
                  )}
                  {parentCategories.map((cat) => (
                    <SelectItem key={cat.id} value={cat.id}>
                      {cat.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-gray-500">
                {isEditMode && !isLockedSubcategory
                  ? 'Top-level categories remain at the root hierarchy.'
                  : 'Optional. Select a parent to store this record as a subcategory.'}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cat-position" className="text-xs font-medium text-gray-700">
                Display Order
              </Label>
              <Input
                id="cat-position"
                type="number"
                min={0}
                value={draft.categories_card_position}
                disabled={disabled}
                placeholder="Auto"
                onChange={(e) =>
                  onChange((prev) => ({ ...prev, categories_card_position: e.target.value }))
                }
                className="h-9 border-gray-200 bg-white text-sm"
              />
              <InlineFieldError message={errors.categories_card_position} />
              <p className="text-[11px] text-gray-500">Lower numbers appear earlier in lists.</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-gray-200 bg-white shadow-2xs rounded-xl">
          <CardHeader className="pb-4">
            <CardTitle className="text-base font-semibold text-gray-900">
              Assigned Products
            </CardTitle>
            <CardDescription className="text-xs text-gray-500">
              {isSubcategory
                ? 'Link existing products directly to this subcategory.'
                : 'Assign existing products directly to this category.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CatalogRelationSelector
              items={productItems}
              selectedIds={draft.assignedProductIds}
              onChange={(ids) => onChange((prev) => ({ ...prev, assignedProductIds: ids }))}
              fallbackIcon={Package}
              searchPlaceholder="Search existing products by name or SKU..."
              emptyLabel="No existing products available to assign."
              disabled={disabled}
            />
          </CardContent>
        </Card>
      </>
    ),
    right: (
      <>
        <StatusSidebarCard
          status={draft.status}
          disabled={disabled}
          helperText="Active categories appear on the storefront catalog and navigation."
          onStatusChange={(status) => onChange((prev) => ({ ...prev, status }))}
        />

        <CatalogLivePreview
          entity="categories"
          name={draft.name}
          description={draft.description}
          imageUrl={draft.thumbnail_image || draft.banner_url}
          status={draft.status}
          isSubcategory={isSubcategory}
          relationCount={draft.assignedProductIds.length}
        />
      </>
    ),
  }
}

// =============================================
// 2. APPLICATIONS FORM SECTIONS
// =============================================

export function ApplicationFormSections({
  draft,
  errors,
  isEditMode,
  categoryItems,
  disabled,
  onChange,
  onSessionUpload,
  onDiscardTempUrl,
}: {
  draft: ApplicationDraftState
  errors: Record<string, string>
  isEditMode: boolean
  categoryItems: RelationSelectorItem[]
  disabled?: boolean
  onChange: (updater: (prev: ApplicationDraftState) => ApplicationDraftState) => void
  onSessionUpload: (url: string) => void
  onDiscardTempUrl: (url: string) => void
}) {
  return {
    left: (
      <>
        <Card className="border-gray-200 bg-white shadow-2xs rounded-xl">
          <CardHeader className="pb-4">
            <CardTitle className="text-base font-semibold text-gray-900">
              Basic Information
            </CardTitle>
            <CardDescription className="text-xs text-gray-500">
              Application title, description, and visuals.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="app-name" className="text-xs font-medium text-gray-700">
                  Application Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="app-name"
                  value={draft.name}
                  disabled={disabled}
                  placeholder="e.g., Erection, Modernization"
                  onChange={(e) => {
                    const nextName = e.target.value
                    onChange((prev) => ({
                      ...prev,
                      name: nextName,
                      slug: isEditMode ? prev.slug : toCatalogSlug(nextName),
                    }))
                  }}
                  className="h-9 border-gray-200 bg-white text-sm"
                />
                <InlineFieldError message={errors.name} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="app-subtitle" className="text-xs font-medium text-gray-700">
                  Subtitle (Optional)
                </Label>
                <Input
                  id="app-subtitle"
                  value={draft.subtitle}
                  disabled={disabled}
                  placeholder="Short headline below the title"
                  onChange={(e) => onChange((prev) => ({ ...prev, subtitle: e.target.value }))}
                  className="h-9 border-gray-200 bg-white text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="app-description" className="text-xs font-medium text-gray-700">
                Description
              </Label>
              <Textarea
                id="app-description"
                rows={3}
                value={draft.description}
                disabled={disabled}
                onChange={(e) => onChange((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Explain where this elevator application is used..."
                className="border-gray-200 bg-white text-sm resize-y"
              />
            </div>

            <CatalogMediaField
              id="app-thumbnail-upload"
              label="Application Image / Thumbnail"
              helperText="Shown on homepage application cards and navigation."
              variant="thumbnail"
              value={draft.thumbnail_image}
              mediaCategory="application"
              entitySlug={draft.slug || toCatalogSlug(draft.name) || 'application'}
              assetName="thumbnail"
              disabled={disabled}
              onChange={(url) => onChange((prev) => ({ ...prev, thumbnail_image: url }))}
              onSessionUpload={onSessionUpload}
              onDiscardTempUrl={onDiscardTempUrl}
            />

            <CatalogMediaField
              id="app-banner-upload"
              label="Banner Image (Optional)"
              helperText="Wide cover image for the application landing page."
              variant="banner"
              value={draft.banner_image}
              mediaCategory="application"
              entitySlug={draft.slug || toCatalogSlug(draft.name) || 'application'}
              assetName="banner"
              disabled={disabled}
              onChange={(url) => onChange((prev) => ({ ...prev, banner_image: url }))}
              onSessionUpload={onSessionUpload}
              onDiscardTempUrl={onDiscardTempUrl}
            />
          </CardContent>
        </Card>

        <Card className="border-gray-200 bg-white shadow-2xs rounded-xl">
          <CardHeader className="pb-4">
            <CardTitle className="text-base font-semibold text-gray-900">
              Display Configuration
            </CardTitle>
            <CardDescription className="text-xs text-gray-500">
              Control card display position and default sorting.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="app-position" className="text-xs font-medium text-gray-700">
                Display Order
              </Label>
              <Input
                id="app-position"
                type="number"
                min={0}
                value={draft.card_position}
                disabled={disabled}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    card_position: Math.max(0, parseInt(e.target.value, 10) || 0),
                  }))
                }
                className="h-9 border-gray-200 bg-white text-sm"
              />
              <InlineFieldError message={errors.sort_order} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="app-sort" className="text-xs font-medium text-gray-700">
                Default Sort
              </Label>
              <Select
                value={draft.default_sort}
                disabled={disabled}
                onValueChange={(val) =>
                  onChange((prev) => ({
                    ...prev,
                    default_sort: val as ApplicationDraftState['default_sort'],
                  }))
                }
              >
                <SelectTrigger id="app-sort" className="h-9 border-gray-200 bg-white text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">Newest</SelectItem>
                  <SelectItem value="popular">Popular</SelectItem>
                  <SelectItem value="manual">Manual</SelectItem>
                  <SelectItem value="price-low">Price: Low to High</SelectItem>
                  <SelectItem value="price-high">Price: High to Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Card className="border-gray-200 bg-white shadow-2xs rounded-xl">
          <CardHeader className="pb-4">
            <CardTitle className="text-base font-semibold text-gray-900">
              Category Associations
            </CardTitle>
            <CardDescription className="text-xs text-gray-500">
              Associate existing categories (products inherit via Application &rarr; Category &rarr;
              Product).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CatalogRelationSelector
              items={categoryItems}
              selectedIds={draft.assignedCategoryIds}
              onChange={(ids) => onChange((prev) => ({ ...prev, assignedCategoryIds: ids }))}
              fallbackIcon={FolderTree}
              searchPlaceholder="Search categories by name..."
              emptyLabel="No categories found to link."
              disabled={disabled}
            />
          </CardContent>
        </Card>
      </>
    ),
    right: (
      <>
        <StatusSidebarCard
          status={draft.status}
          disabled={disabled}
          helperText="Active applications appear in public catalog navigation and filters."
          onStatusChange={(status) => onChange((prev) => ({ ...prev, status }))}
        />

        <CatalogLivePreview
          entity="applications"
          name={draft.name}
          subtitle={draft.subtitle}
          description={draft.description}
          imageUrl={draft.thumbnail_image || draft.banner_image}
          status={draft.status}
          relationCount={draft.assignedCategoryIds.length}
        />
      </>
    ),
  }
}

// =============================================
// 3. ELEVATOR TYPES FORM SECTIONS
// =============================================

export function ElevatorTypeFormSections({
  draft,
  errors,
  isEditMode,
  productItems,
  disabled,
  onChange,
  onSessionUpload,
  onDiscardTempUrl,
}: {
  draft: ElevatorTypeDraftState
  errors: Record<string, string>
  isEditMode: boolean
  productItems: RelationSelectorItem[]
  disabled?: boolean
  onChange: (updater: (prev: ElevatorTypeDraftState) => ElevatorTypeDraftState) => void
  onSessionUpload: (url: string) => void
  onDiscardTempUrl: (url: string) => void
}) {
  return {
    left: (
      <>
        <Card className="border-gray-200 bg-white shadow-2xs rounded-xl">
          <CardHeader className="pb-4">
            <CardTitle className="text-base font-semibold text-gray-900">
              Basic Information
            </CardTitle>
            <CardDescription className="text-xs text-gray-500">
              Elevator system classification name, description, and imagery.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="et-title" className="text-xs font-medium text-gray-700">
                  Elevator Type Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="et-title"
                  value={draft.title}
                  disabled={disabled}
                  placeholder="e.g., Passenger Elevator, MRL System"
                  onChange={(e) => {
                    const nextTitle = e.target.value
                    onChange((prev) => ({
                      ...prev,
                      title: nextTitle,
                      slug: isEditMode ? prev.slug : toCatalogSlug(nextTitle),
                    }))
                  }}
                  className="h-9 border-gray-200 bg-white text-sm"
                />
                <InlineFieldError message={errors.title} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="et-subtitle" className="text-xs font-medium text-gray-700">
                  Subtitle (Optional)
                </Label>
                <Input
                  id="et-subtitle"
                  value={draft.subtitle}
                  disabled={disabled}
                  placeholder="Concise technical subtitle"
                  onChange={(e) => onChange((prev) => ({ ...prev, subtitle: e.target.value }))}
                  className="h-9 border-gray-200 bg-white text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="et-description" className="text-xs font-medium text-gray-700">
                Description
              </Label>
              <Textarea
                id="et-description"
                rows={3}
                value={draft.description}
                disabled={disabled}
                onChange={(e) => onChange((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Describe compatible applications and technical overview..."
                className="border-gray-200 bg-white text-sm resize-y"
              />
            </div>

            <CatalogMediaField
              id="et-thumbnail-upload"
              label="Elevator Type Image / Thumbnail"
              helperText="Used in elevator type showcase cards and filters."
              variant="thumbnail"
              value={draft.thumbnail_image}
              mediaCategory="elevator-type"
              entitySlug={draft.slug || toCatalogSlug(draft.title) || 'elevator-type'}
              assetName="thumbnail"
              disabled={disabled}
              onChange={(url) => onChange((prev) => ({ ...prev, thumbnail_image: url }))}
              onSessionUpload={onSessionUpload}
              onDiscardTempUrl={onDiscardTempUrl}
            />

            <CatalogMediaField
              id="et-banner-upload"
              label="Banner Image (Optional)"
              helperText="Wide cover image shown on the elevator type page."
              variant="banner"
              value={draft.banner_image}
              mediaCategory="elevator-type"
              entitySlug={draft.slug || toCatalogSlug(draft.title) || 'elevator-type'}
              assetName="banner"
              disabled={disabled}
              onChange={(url) => onChange((prev) => ({ ...prev, banner_image: url }))}
              onSessionUpload={onSessionUpload}
              onDiscardTempUrl={onDiscardTempUrl}
            />
          </CardContent>
        </Card>

        <Card className="border-gray-200 bg-white shadow-2xs rounded-xl">
          <CardHeader className="pb-4">
            <CardTitle className="text-base font-semibold text-gray-900">
              Product Association
            </CardTitle>
            <CardDescription className="text-xs text-gray-500">
              Associate existing products compatible with this elevator type.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <CatalogRelationSelector
              items={productItems}
              selectedIds={draft.assignedProductIds}
              onChange={(ids) => onChange((prev) => ({ ...prev, assignedProductIds: ids }))}
              fallbackIcon={Building2}
              searchPlaceholder="Search existing products by name or SKU..."
              emptyLabel="No existing products found to associate."
              disabled={disabled}
            />

            {draft.assignedProductIds.length > 0 && (
              <div className="border-t border-gray-100 pt-4 space-y-2">
                <p className="text-xs font-medium text-gray-800">
                  Default Component Quantities ({draft.assignedProductIds.length})
                </p>
                <div className="max-h-56 overflow-y-auto divide-y divide-gray-100 border border-gray-200 rounded-lg">
                  {draft.assignedProductIds.map((pid) => {
                    const matched = productItems.find((p) => p.id === pid)
                    const qty = draft.productQuantities?.[pid] ?? 1
                    return (
                      <div key={pid} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                        <span className="text-gray-800 truncate">{(matched as any)?.label || (matched as any)?.name || (matched as any)?.title || pid}</span>
                        <Input
                          type="number"
                          min={1}
                          max={10000}
                          value={qty}
                          disabled={disabled}
                          onChange={(e) => {
                            const nextQty = Math.max(1, Math.min(10000, Math.floor(Number(e.target.value) || 1)))
                            onChange((prev) => ({
                              ...prev,
                              productQuantities: {
                                ...(prev.productQuantities || {}),
                                [pid]: nextQty,
                              },
                            }))
                          }}
                          className="h-7 w-20 text-xs"
                          aria-label={`Default quantity for ${(matched as any)?.label || (matched as any)?.name || (matched as any)?.title || pid}`}
                        />
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </>
    ),
    right: (
      <>
        <StatusSidebarCard
          status={draft.status}
          disabled={disabled}
          helperText="Only Active elevator types appear in public storefront sections."
          onStatusChange={(status) => onChange((prev) => ({ ...prev, status }))}
        />

        <Card className="border-gray-200 bg-white shadow-2xs rounded-xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-gray-900">Publishing</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-gray-900">Public Storefront</p>
              <p className="text-[11px] text-gray-500">
                Show inside public elevator type listings.
              </p>
            </div>
            <Switch
              checked={draft.visibility !== 'hidden'}
              disabled={disabled}
              onCheckedChange={(checked) =>
                onChange((prev) => ({ ...prev, visibility: checked ? 'public' : 'hidden' }))
              }
            />
          </CardContent>
        </Card>

        <CatalogLivePreview
          entity="elevator-types"
          name={draft.title}
          subtitle={draft.subtitle}
          description={draft.description}
          imageUrl={draft.thumbnail_image || draft.banner_image}
          status={draft.status}
          relationCount={draft.assignedProductIds.length}
        />
      </>
    ),
  }
}

// =============================================
// 4. COLLECTIONS FORM SECTIONS
// =============================================

export function CollectionFormSections({
  draft,
  errors,
  isEditMode,
  productItems,
  disabled,
  onChange,
}: {
  draft: CollectionDraftState
  errors: Record<string, string>
  isEditMode: boolean
  productItems: RelationSelectorItem[]
  disabled?: boolean
  onChange: (updater: (prev: CollectionDraftState) => CollectionDraftState) => void
}) {
  const itemById = new Map(productItems.map((item) => [item.id, item]))
  const selectedProductItems = draft.orderedProductIds
    .map((id) => itemById.get(id))
    .filter((item): item is RelationSelectorItem => Boolean(item))

  return {
    left: (
      <>
        <Card className="border-gray-200 bg-white shadow-2xs rounded-xl">
          <CardHeader className="pb-4">
            <CardTitle className="text-base font-semibold text-gray-900">
              Basic Information
            </CardTitle>
            <CardDescription className="text-xs text-gray-500">
              Collection name and description. Storefront cards automatically preview selected
              product imagery.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="col-title" className="text-xs font-medium text-gray-700">
                Collection Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="col-title"
                value={draft.title}
                disabled={disabled}
                placeholder="e.g., Featured Modernization Kits"
                onChange={(e) => {
                  const nextTitle = e.target.value
                  onChange((prev) => ({
                    ...prev,
                    title: nextTitle,
                    slug: isEditMode ? prev.slug : toCatalogSlug(nextTitle),
                  }))
                }}
                className="h-9 border-gray-200 bg-white text-sm"
              />
              <InlineFieldError message={errors.title} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="col-description" className="text-xs font-medium text-gray-700">
                Description
              </Label>
              <Textarea
                id="col-description"
                rows={3}
                value={draft.description}
                disabled={disabled}
                onChange={(e) => onChange((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Describe this curated product group..."
                className="border-gray-200 bg-white text-sm resize-y"
              />
            </div>
          </CardContent>
        </Card>

        <Card className="border-gray-200 bg-white shadow-2xs rounded-xl">
          <CardHeader className="pb-4">
            <CardTitle className="text-base font-semibold text-gray-900">
              Collection Products
            </CardTitle>
            <CardDescription className="text-xs text-gray-500">
              Search existing products and curate their display order within this collection.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CatalogRelationSelector
              items={productItems}
              selectedIds={draft.orderedProductIds}
              onChange={(ids) => onChange((prev) => ({ ...prev, orderedProductIds: ids }))}
              fallbackIcon={Layers}
              searchPlaceholder="Search existing products by name or SKU..."
              emptyLabel="No existing products available to curate."
              ordered={true}
              disabled={disabled}
            />
          </CardContent>
        </Card>

        <Card className="border-gray-200 bg-white shadow-2xs rounded-xl">
          <CardHeader className="pb-4">
            <CardTitle className="text-base font-semibold text-gray-900">
              Display Configuration
            </CardTitle>
            <CardDescription className="text-xs text-gray-500">
              Set the storefront ordering priority for this collection.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="max-w-xs space-y-1.5">
              <Label htmlFor="col-order" className="text-xs font-medium text-gray-700">
                Display Order
              </Label>
              <Input
                id="col-order"
                type="number"
                min={0}
                value={draft.display_order}
                disabled={disabled}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    display_order: Math.max(0, parseInt(e.target.value, 10) || 0),
                  }))
                }
                className="h-9 border-gray-200 bg-white text-sm"
              />
              <InlineFieldError message={errors.display_order} />
              <p className="text-[11px] text-gray-500">Lower numbers appear first.</p>
            </div>
          </CardContent>
        </Card>
      </>
    ),
    right: (
      <>
        <StatusSidebarCard
          status={draft.status}
          disabled={disabled}
          helperText="Active collections appear in enabled storefront sections."
          onStatusChange={(status) => onChange((prev) => ({ ...prev, status }))}
        />

        <Card className="border-gray-200 bg-white shadow-2xs rounded-xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-gray-900">Publishing</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-gray-900">Show to Guest Visitors</p>
                <p className="text-[11px] text-gray-500">
                  Visible without signing in to a business account.
                </p>
              </div>
              <Switch
                checked={draft.show_in_guest}
                disabled={disabled}
                onCheckedChange={(checked) =>
                  onChange((prev) => ({ ...prev, show_in_guest: checked }))
                }
              />
            </div>
          </CardContent>
        </Card>

        <CatalogLivePreview
          entity="collections"
          name={draft.title}
          description={draft.description}
          status={draft.status}
          selectedProducts={selectedProductItems}
        />
      </>
    ),
  }
}
