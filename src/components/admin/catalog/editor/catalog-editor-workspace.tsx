'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  ArrowLeft,
  ChevronRight,
  Loader2,
  Save,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useAdminRole } from '@/hooks/use-admin-role'
import {
  getCatalogEditorBootstrap,
  saveUnifiedApplicationAction,
  saveUnifiedCategoryAction,
  saveUnifiedCollectionAction,
  saveUnifiedElevatorTypeAction,
  type CatalogEditorBootstrapData,
} from '@/lib/actions/catalog-editor'
import {
  CATALOG_EDITOR_TABS,
  createEmptyDrafts,
  toCatalogSlug,
  validateEntityDraft,
  type AllEntityDrafts,
  type CatalogEditorEntity,
} from './catalog-editor-types'
import {
  ApplicationFormSections,
  CategoryFormSections,
  CollectionFormSections,
  ElevatorTypeFormSections,
} from './entity-forms'
import type { RelationSelectorItem } from './catalog-relation-selector'
import { cn } from '@/lib/utils'

interface CatalogEditorWorkspaceProps {
  initialEntity: CatalogEditorEntity
  initialMode: 'create' | 'edit'
  initialRecordId?: string | null
  parentIdHint?: string | null
}

async function deleteCloudinaryAssetSafely(url: string) {
  if (!url || !url.includes('res.cloudinary.com')) return
  try {
    await fetch('/api/media/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    })
  } catch {
    // Non-blocking cleanup
  }
}

export function CatalogEditorWorkspace({
  initialEntity,
  initialMode,
  initialRecordId = null,
  parentIdHint = null,
}: CatalogEditorWorkspaceProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { hasRole } = useAdminRole()
  const canEdit = hasRole('staff')

  const [activeEntity, setActiveEntity] = useState<CatalogEditorEntity>(initialEntity)
  const mode = initialMode
  const [recordId, setRecordId] = useState<string | null>(initialRecordId)
  const [isLockedSubcategory, setIsLockedSubcategory] = useState(Boolean(parentIdHint))

  const [bootstrap, setBootstrap] = useState<CatalogEditorBootstrapData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [drafts, setDrafts] = useState<AllEntityDrafts>(() => createEmptyDrafts(parentIdHint))
  const [baselineSnapshot, setBaselineSnapshot] = useState<string>(() =>
    JSON.stringify(createEmptyDrafts(parentIdHint)[initialEntity])
  )
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({})
  const [isSaving, setIsSaving] = useState(false)

  // Track original DB media URLs vs uploaded temp URLs during editing session
  const originalMediaRef = useRef<string[]>([])
  const sessionUploadedRef = useRef<Set<string>>(new Set())

  // Navigation / tab switch confirmation dialog
  const [pendingAction, setPendingAction] = useState<
    | { type: 'switch-tab'; targetEntity: CatalogEditorEntity }
    | { type: 'cancel' }
    | null
  >(null)

  const currentTabMeta =
    CATALOG_EDITOR_TABS.find((t) => t.id === activeEntity) || CATALOG_EDITOR_TABS[0]

  const isDirty = useMemo(() => {
    if (mode === 'edit') {
      return JSON.stringify(drafts[activeEntity]) !== baselineSnapshot
    }
    const empty = createEmptyDrafts(parentIdHint)
    return (Object.keys(drafts) as CatalogEditorEntity[]).some(
      (entityKey) => JSON.stringify(drafts[entityKey]) !== JSON.stringify(empty[entityKey])
    )
  }, [mode, drafts, activeEntity, baselineSnapshot, parentIdHint])

  // Protect against accidental tab close / browser refresh when dirty
  useEffect(() => {
    if (!isDirty) return
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [isDirty])

  const loadWorkspace = useCallback(async () => {
    setIsLoading(true)
    setLoadError(null)
    try {
      const res = await getCatalogEditorBootstrap({
        entity: activeEntity,
        recordId: mode === 'edit' ? recordId : null,
        parentIdHint,
      })

      if (!res.success || !res.data) {
        setLoadError(res.error || 'Failed to load workspace data')
        return
      }

      const data = res.data
      setBootstrap(data)

      const empty = createEmptyDrafts(parentIdHint)
      if (mode === 'edit' && data.record) {
        if (data.record.entity === 'categories') {
          const rec = data.record.data
          setRecordId(rec.id)
          setIsLockedSubcategory(rec.isSubcategory)
          originalMediaRef.current = [rec.thumbnail_image, rec.banner_url].filter(Boolean)
          const hydrated = {
            name: rec.name,
            slug: rec.slug,
            slugTouched: false,
            description: rec.description,
            parent_id: rec.parent_id,
            categories_card_position: rec.categories_card_position,
            thumbnail_image: rec.thumbnail_image,
            banner_url: rec.banner_url,
            status: rec.status,
            seo_meta_title: rec.seo_meta_title,
            seo_meta_description: rec.seo_meta_description,
            assignedProductIds: rec.assignedProductIds,
          }
          setDrafts((prev) => ({ ...prev, categories: hydrated }))
          setBaselineSnapshot(JSON.stringify(hydrated))
        } else if (data.record.entity === 'applications') {
          const rec = data.record.data
          setRecordId(rec.id)
          originalMediaRef.current = [rec.thumbnail_image, rec.banner_image].filter(Boolean)
          const hydrated = {
            name: rec.name,
            slug: rec.slug,
            slugTouched: false,
            subtitle: rec.subtitle,
            description: rec.description,
            thumbnail_image: rec.thumbnail_image,
            banner_image: rec.banner_image,
            badge_text: rec.badge_text,
            badge_color: rec.badge_color,
            card_position: rec.card_position,
            sort_order: rec.sort_order,
            default_sort: rec.default_sort,
            status: rec.status,
            seo_meta_title: rec.seo_meta_title,
            seo_meta_description: rec.seo_meta_description,
            assignedCategoryIds: rec.assignedCategoryIds,
          }
          setDrafts((prev) => ({ ...prev, applications: hydrated }))
          setBaselineSnapshot(JSON.stringify(hydrated))
        } else if (data.record.entity === 'elevator-types') {
          const rec = data.record.data
          setRecordId(rec.id)
          originalMediaRef.current = [rec.thumbnail_image, rec.banner_image].filter(Boolean)
          const hydrated = {
            title: rec.title,
            slug: rec.slug,
            slugTouched: false,
            subtitle: rec.subtitle,
            description: rec.description,
            thumbnail_image: rec.thumbnail_image,
            banner_image: rec.banner_image,
            status: rec.status,
            visibility: (rec.visibility === 'hidden' ? 'hidden' : 'public') as 'public' | 'hidden',
            meta_title: rec.meta_title,
            meta_description: rec.meta_description,
            assignedProductIds: rec.assignedProductIds,
          }
          setDrafts((prev) => ({ ...prev, 'elevator-types': hydrated }))
          setBaselineSnapshot(JSON.stringify(hydrated))
        } else if (data.record.entity === 'collections') {
          const rec = data.record.data
          setRecordId(rec.id)
          originalMediaRef.current = []
          const hydrated = {
            title: rec.title,
            slug: rec.slug,
            slugTouched: false,
            description: rec.description,
            collection_type: rec.collection_type,
            category_id: rec.category_id,
            display_order: rec.display_order,
            show_in_guest: rec.show_in_guest,
            is_business_only: rec.is_business_only,
            status: rec.status,
            meta_title: rec.meta_title,
            meta_description: rec.meta_description,
            orderedProductIds: rec.orderedProductIds,
          }
          setDrafts((prev) => ({ ...prev, collections: hydrated }))
          setBaselineSnapshot(JSON.stringify(hydrated))
        }
      } else {
        originalMediaRef.current = []
        setBaselineSnapshot(JSON.stringify(empty[activeEntity]))
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load workspace')
    } finally {
      setIsLoading(false)
    }
  }, [activeEntity, mode, recordId, parentIdHint])

  // Load initial workspace once (and when mode transitions back to edit target)
  const didInitRef = useRef(false)
  useEffect(() => {
    if (!didInitRef.current) {
      didInitRef.current = true
      void loadWorkspace()
    }
  }, [loadWorkspace])

  const handleSessionUpload = useCallback((url: string) => {
    if (url) sessionUploadedRef.current.add(url)
  }, [])

  const handleDiscardTempUrl = useCallback((url: string) => {
    if (!url) return
    if (sessionUploadedRef.current.has(url)) {
      sessionUploadedRef.current.delete(url)
      void deleteCloudinaryAssetSafely(url)
    }
  }, [])

  const cleanupAllSessionUploads = useCallback(() => {
    const urls = [...sessionUploadedRef.current]
    sessionUploadedRef.current.clear()
    urls.forEach((u) => {
      void deleteCloudinaryAssetSafely(u)
    })
  }, [])

  const performTabSwitch = (targetEntity: CatalogEditorEntity) => {
    if (targetEntity === activeEntity) return
    setValidationErrors({})
    const targetCreateHref =
      CATALOG_EDITOR_TABS.find((t) => t.id === targetEntity)?.createHref ||
      '/admin/categories/create'

    if (mode === 'edit') {
      // Never reuse an edited record's ID on another entity tab -> navigate to that entity's create page
      cleanupAllSessionUploads()
      originalMediaRef.current = []
      router.push(targetCreateHref)
      return
    }

    // In create mode: switch tabs while preserving per-tab entered drafts
    setActiveEntity(targetEntity)
    setBaselineSnapshot(JSON.stringify(createEmptyDrafts(null)[targetEntity]))
    window.history.replaceState(null, '', targetCreateHref)
  }

  const handleSelectTab = (targetEntity: CatalogEditorEntity) => {
    if (targetEntity === activeEntity || isSaving) return

    if (mode === 'edit' && isDirty) {
      setPendingAction({ type: 'switch-tab', targetEntity })
      return
    }

    performTabSwitch(targetEntity)
  }

  const getCancelHref = () => {
    if (mode === 'edit' && recordId) {
      if (activeEntity === 'categories') {
        const slug = drafts.categories.slug || recordId
        return `/admin/categories/${slug}`
      }
      return `${currentTabMeta.listHref}/${recordId}`
    }
    return currentTabMeta.listHref
  }

  const handleCancelClick = () => {
    if (isSaving) return
    if (isDirty) {
      setPendingAction({ type: 'cancel' })
      return
    }
    cleanupAllSessionUploads()
    router.push(getCancelHref())
  }

  const handleConfirmPendingAction = () => {
    if (!pendingAction) return
    const action = pendingAction
    setPendingAction(null)
    if (action.type === 'switch-tab') {
      performTabSwitch(action.targetEntity)
    } else if (action.type === 'cancel') {
      cleanupAllSessionUploads()
      router.push(getCancelHref())
    }
  }

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (isSaving || !canEdit) return

    const errors = validateEntityDraft(activeEntity, drafts)
    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors)
      toast.error('Please fix the highlighted required fields before saving.')
      return
    }

    setValidationErrors({})
    setIsSaving(true)

    try {
      const prevMedia = [...originalMediaRef.current]
      let currentMedia: string[] = []
      let destinationHref = currentTabMeta.listHref

      if (activeEntity === 'categories') {
        const d = drafts.categories
        const resolvedSlug =
          mode === 'edit' && d.slug.trim() ? d.slug.trim() : toCatalogSlug(d.name)
        currentMedia = [d.thumbnail_image, d.banner_url].filter(Boolean)
        const res = await saveUnifiedCategoryAction({
          mode,
          id: recordId || undefined,
          isSubcategory: isLockedSubcategory || Boolean(d.parent_id),
          formData: {
            name: d.name.trim(),
            slug: resolvedSlug,
            description: d.description.trim() || undefined,
            parent_id: d.parent_id,
            categories_card_position: d.categories_card_position || undefined,
            thumbnail_image: d.thumbnail_image || '',
            banner_url: d.parent_id ? undefined : d.banner_url || '',
            status: d.status,
            is_active: d.status === 'active',
            seo_meta_title: d.seo_meta_title || undefined,
            seo_meta_description: d.seo_meta_description || undefined,
          },
          assignedProductIds: d.assignedProductIds,
        })

        if (!res.success) {
          toast.error(res.error || 'Failed to save category')
          return
        }

        destinationHref = `/admin/categories/${res.slug || res.recordId}`
        queryClient.invalidateQueries({ queryKey: ['categories'] })
        queryClient.invalidateQueries({ queryKey: ['category-pdp'] })
        queryClient.invalidateQueries({ queryKey: ['catalog', 'workspace-counts'] })
      } else if (activeEntity === 'applications') {
        const d = drafts.applications
        const resolvedSlug =
          mode === 'edit' && d.slug.trim() ? d.slug.trim() : toCatalogSlug(d.name)
        currentMedia = [d.thumbnail_image, d.banner_image].filter(Boolean)
        const res = await saveUnifiedApplicationAction({
          mode,
          id: recordId || undefined,
          formData: {
            name: d.name.trim(),
            slug: resolvedSlug,
            subtitle: d.subtitle.trim() || undefined,
            description: d.description.trim() || undefined,
            thumbnail_image: d.thumbnail_image || '',
            banner_image: d.banner_image || '',
            badge_text: d.badge_text.trim() || undefined,
            badge_color: d.badge_color || '#E85A24',
            card_position: d.card_position,
            sort_order: d.sort_order,
            default_sort: d.default_sort,
            status: d.status,
            is_active: d.status === 'active',
            meta_title: d.seo_meta_title || undefined,
            meta_description: d.seo_meta_description || undefined,
          },
          assignedCategoryIds: d.assignedCategoryIds,
        })

        if (!res.success) {
          toast.error(res.error || 'Failed to save application')
          return
        }

        destinationHref = `/admin/applications/${res.recordId}`
        queryClient.invalidateQueries({ queryKey: ['applications'] })
        queryClient.invalidateQueries({ queryKey: ['application-pdp'] })
        queryClient.invalidateQueries({ queryKey: ['catalog', 'workspace-counts'] })
      } else if (activeEntity === 'elevator-types') {
        const d = drafts['elevator-types']
        const resolvedSlug =
          mode === 'edit' && d.slug.trim() ? d.slug.trim() : toCatalogSlug(d.title)
        currentMedia = [d.thumbnail_image, d.banner_image].filter(Boolean)
        const res = await saveUnifiedElevatorTypeAction({
          mode,
          id: recordId || undefined,
          formData: {
            title: d.title.trim(),
            slug: resolvedSlug,
            subtitle: d.subtitle.trim(),
            description: d.description.trim(),
            thumbnail_image: d.thumbnail_image || null,
            banner_image: d.banner_image || null,
            status: d.status,
            visibility: d.visibility,
            meta_title: d.meta_title || null,
            meta_description: d.meta_description || null,
          },
          assignedProductIds: d.assignedProductIds,
        })

        if (!res.success) {
          toast.error(res.error || 'Failed to save elevator type')
          return
        }

        destinationHref = `/admin/elevator-types/${res.recordId}`
        queryClient.invalidateQueries({ queryKey: ['elevatorTypes'] })
        queryClient.invalidateQueries({ queryKey: ['elevator-type-pdp'] })
        queryClient.invalidateQueries({ queryKey: ['catalog', 'workspace-counts'] })
      } else if (activeEntity === 'collections') {
        const d = drafts.collections
        const resolvedSlug =
          mode === 'edit' && d.slug.trim() ? d.slug.trim() : toCatalogSlug(d.title)
        currentMedia = []
        const res = await saveUnifiedCollectionAction({
          mode,
          id: recordId || undefined,
          formData: {
            title: d.title.trim(),
            slug: resolvedSlug,
            description: d.description.trim() || undefined,
            collection_type: mode === 'edit' ? d.collection_type : 'general',
            category_id:
              mode === 'edit' && d.collection_type === 'category_specific'
                ? d.category_id || undefined
                : undefined,
            display_order: d.display_order,
            show_in_guest: d.show_in_guest,
            is_business_only: mode === 'edit' ? d.is_business_only : false,
            status: d.status,
            is_active: d.status === 'active',
            meta_title: d.meta_title || undefined,
            meta_description: d.meta_description || undefined,
          },
          orderedProductIds: d.orderedProductIds,
        })

        if (!res.success) {
          toast.error(res.error || 'Failed to save collection')
          return
        }

        destinationHref = `/admin/collections/${res.recordId}`
        queryClient.invalidateQueries({ queryKey: ['collections'] })
        queryClient.invalidateQueries({ queryKey: ['collection-pdp'] })
        queryClient.invalidateQueries({ queryKey: ['catalog', 'workspace-counts'] })
      }

      // Clean up replaced DB images safely ONLY after DB persistence succeeds
      sessionUploadedRef.current.clear()
      const currentSet = new Set(currentMedia)
      prevMedia
        .filter((oldUrl) => oldUrl && !currentSet.has(oldUrl))
        .forEach((oldUrl) => {
          void deleteCloudinaryAssetSafely(oldUrl)
        })

      setBaselineSnapshot(JSON.stringify(drafts[activeEntity]))
      toast.success(
        `${currentTabMeta.singular} ${mode === 'edit' ? 'updated' : 'created'} successfully`
      )
      router.push(destinationHref)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'An unexpected error occurred while saving')
    } finally {
      setIsSaving(false)
    }
  }

  const productItems: RelationSelectorItem[] = useMemo(
    () =>
      (bootstrap?.products || []).map((p) => ({
        id: p.id,
        name: p.name,
        thumbnail: p.thumbnail_url,
        metaText: p.sku ? `SKU: ${p.sku}` : null,
        status: p.status,
        href: `/admin/products/${p.id}`,
      })),
    [bootstrap?.products]
  )

  const categoryItems: RelationSelectorItem[] = useMemo(
    () =>
      (bootstrap?.categories || []).map((c) => ({
        id: c.id,
        name: c.name,
        thumbnail: c.thumbnail,
        metaText: `${c.product_count} ${c.product_count === 1 ? 'product' : 'products'}`,
        status: c.status,
        href: `/admin/categories/${c.slug || c.id}`,
      })),
    [bootstrap?.categories]
  )

  const headerTitle =
    mode === 'edit'
      ? `Edit ${currentTabMeta.singular}`
      : `Create ${currentTabMeta.singular}`

  const headerSubtitle =
    mode === 'edit'
      ? currentTabMeta.editDescription
      : currentTabMeta.createDescription

  const primaryActionLabel =
    mode === 'edit'
      ? `Save ${currentTabMeta.singular}`
      : `Create ${currentTabMeta.singular}`

  let formSections: { left: React.ReactNode; right: React.ReactNode } | null = null
  if (activeEntity === 'categories') {
    formSections = CategoryFormSections({
      draft: drafts.categories,
      errors: validationErrors,
      isEditMode: mode === 'edit',
      isLockedSubcategory,
      parentCategories: (bootstrap?.parentCategories || []).filter((c) => c.id !== recordId),
      productItems,
      disabled: isSaving || !canEdit,
      onChange: (updater) => {
        setValidationErrors({})
        setDrafts((prev) => ({ ...prev, categories: updater(prev.categories) }))
      },
      onSessionUpload: handleSessionUpload,
      onDiscardTempUrl: handleDiscardTempUrl,
    })
  } else if (activeEntity === 'applications') {
    formSections = ApplicationFormSections({
      draft: drafts.applications,
      errors: validationErrors,
      isEditMode: mode === 'edit',
      categoryItems,
      disabled: isSaving || !canEdit,
      onChange: (updater) => {
        setValidationErrors({})
        setDrafts((prev) => ({ ...prev, applications: updater(prev.applications) }))
      },
      onSessionUpload: handleSessionUpload,
      onDiscardTempUrl: handleDiscardTempUrl,
    })
  } else if (activeEntity === 'elevator-types') {
    formSections = ElevatorTypeFormSections({
      draft: drafts['elevator-types'],
      errors: validationErrors,
      isEditMode: mode === 'edit',
      productItems,
      disabled: isSaving || !canEdit,
      onChange: (updater) => {
        setValidationErrors({})
        setDrafts((prev) => ({
          ...prev,
          'elevator-types': updater(prev['elevator-types']),
        }))
      },
      onSessionUpload: handleSessionUpload,
      onDiscardTempUrl: handleDiscardTempUrl,
    })
  } else {
    formSections = CollectionFormSections({
      draft: drafts.collections,
      errors: validationErrors,
      isEditMode: mode === 'edit',
      productItems,
      disabled: isSaving || !canEdit,
      onChange: (updater) => {
        setValidationErrors({})
        setDrafts((prev) => ({ ...prev, collections: updater(prev.collections) }))
      },
    })
  }

  return (
    <div className="space-y-5 pb-12">
      {/* Page Header & Breadcrumbs */}
      <div className="space-y-3">
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 text-xs text-gray-500"
        >
          <Link href="/admin/catalog" className="hover:text-gray-900 transition-colors">
            Catalog
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-gray-400" />
          <Link href={currentTabMeta.listHref} className="hover:text-gray-900 transition-colors">
            {currentTabMeta.label}
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-gray-400" />
          <span className="font-medium text-gray-900">{headerTitle}</span>
        </nav>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight text-gray-900">
                {headerTitle}
              </h1>
              {isDirty && (
                <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
                  Unsaved changes
                </span>
              )}
            </div>
            <p className="text-sm text-gray-500">{headerSubtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSaving}
              onClick={handleCancelClick}
              className="h-9 border-[#EAE8E2] bg-gradient-to-b from-white to-[#FAF9F6] text-xs font-medium text-[#171717] hover:to-[#F3F1EC]"
            >
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5 text-[#77736D]" />
              Cancel
            </Button>

            {canEdit && (
              <Button
                type="button"
                size="sm"
                disabled={isLoading || isSaving || Boolean(loadError)}
                onClick={() => void handleSave()}
                className="h-9 border-0 bg-gradient-to-b from-[#FF7A45] to-[#E85A24] px-4 text-xs font-medium text-white shadow-sm hover:from-[#F96B32] hover:to-[#D14D1B]"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="mr-1.5 h-3.5 w-3.5" />
                    {primaryActionLabel}
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Unified Four-Entity Workspace Switcher (Horizontally scrollable on small viewports) */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
          <div
            role="tablist"
            aria-label="Catalog entity types"
            className="inline-flex min-w-max items-center rounded-lg border border-[#E2DDD4] bg-[#EFECE6] p-1 gap-0.5"
          >
            {CATALOG_EDITOR_TABS.map((tab) => {
              const Icon = tab.icon
              const isActive = tab.id === activeEntity
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleSelectTab(tab.id)}
                  className={cn(
                    'inline-flex h-8 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-md px-3 text-xs font-medium transition-colors',
                    isActive
                      ? 'bg-white text-[#E85A24] shadow-2xs'
                      : 'text-[#77736D] hover:text-[#171717]'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </div>
        </div>

        {mode === 'edit' && (
          <p className="text-[11px] text-gray-500 shrink-0">
            Editing existing {currentTabMeta.singular.toLowerCase()} &bull; Switching tabs opens the
            selected entity&apos;s create page
          </p>
        )}
      </div>

      {/* Main Content Body (70% Main / 30% Natural Sidebar on Desktop) */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]">
          <div className="space-y-5">
            <Skeleton className="h-56 w-full rounded-xl" />
            <Skeleton className="h-64 w-full rounded-xl" />
            <Skeleton className="h-52 w-full rounded-xl" />
          </div>
          <div className="space-y-5">
            <Skeleton className="h-36 w-full rounded-xl" />
            <Skeleton className="h-64 w-full rounded-xl" />
          </div>
        </div>
      ) : loadError ? (
        <Card className="border-red-200 bg-red-50/40 rounded-xl">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <AlertCircle className="h-8 w-8 text-red-500" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-gray-900">Unable to load record</p>
              <p className="text-xs text-gray-600">{loadError}</p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => void loadWorkspace()}>
                Retry
              </Button>
              <Button variant="ghost" size="sm" asChild>
                <Link href={currentTabMeta.listHref}>Back to {currentTabMeta.label}</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <form onSubmit={(e) => void handleSave(e)} noValidate>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)] lg:items-start">
            <div className="space-y-5 min-w-0">{formSections.left}</div>
            <div className="space-y-5 min-w-0">{formSections.right}</div>
          </div>
        </form>
      )}

      {/* Unsaved Changes Protection Dialog */}
      <AlertDialog
        open={Boolean(pendingAction)}
        onOpenChange={(open) => {
          if (!open) setPendingAction(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard unsaved changes?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingAction?.type === 'switch-tab'
                ? `You have unsaved edits on this ${currentTabMeta.singular.toLowerCase()}. Switching to ${
                    CATALOG_EDITOR_TABS.find((t) => t.id === pendingAction.targetEntity)?.label ||
                    'another entity'
                  } will discard unsaved edits.`
                : `You have unsaved changes. Leaving this workspace will discard any unsaved ${currentTabMeta.singular.toLowerCase()} details.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmPendingAction}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              Discard changes
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
