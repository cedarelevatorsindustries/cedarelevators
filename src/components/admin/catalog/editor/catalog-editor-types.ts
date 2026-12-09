import { Building2, FolderTree, Layers, PanelsTopLeft } from 'lucide-react'
import type { CategoryStatus } from '@/lib/types/categories'
import type { CollectionContextType, CollectionStatus } from '@/lib/types/collections'
import type { ElevatorTypeStatus } from '@/lib/types/elevator-types'

export type CatalogEditorEntity =
  | 'categories'
  | 'applications'
  | 'elevator-types'
  | 'collections'

export interface CatalogEditorTabMeta {
  id: CatalogEditorEntity
  label: string
  singular: string
  listHref: string
  createHref: string
  createDescription: string
  editDescription: string
  icon: React.ComponentType<{ className?: string }>
}

export const CATALOG_EDITOR_TABS: CatalogEditorTabMeta[] = [
  {
    id: 'categories',
    label: 'Categories',
    singular: 'Category',
    listHref: '/admin/categories',
    createHref: '/admin/categories/create',
    createDescription: 'Organize product hierarchy, visuals, and assigned products.',
    editDescription: 'Update category hierarchy, media, status, and linked products.',
    icon: FolderTree,
  },
  {
    id: 'applications',
    label: 'Applications',
    singular: 'Application',
    listHref: '/admin/applications',
    createHref: '/admin/applications/create',
    createDescription: 'Define industry use-cases and associate product categories.',
    editDescription: 'Update application details, visuals, and category associations.',
    icon: PanelsTopLeft,
  },
  {
    id: 'elevator-types',
    label: 'Elevator Types',
    singular: 'Elevator Type',
    listHref: '/admin/elevator-types',
    createHref: '/admin/elevator-types/create',
    createDescription: 'Add an elevator system classification and compatible hardware.',
    editDescription: 'Update elevator type details, media, visibility, and products.',
    icon: Building2,
  },
  {
    id: 'collections',
    label: 'Collections',
    singular: 'Collection',
    listHref: '/admin/collections',
    createHref: '/admin/collections/create',
    createDescription: 'Curate ordered product groupings for storefront and business views.',
    editDescription: 'Update collection rules, visibility, and curated products.',
    icon: Layers,
  },
]

export interface CategoryDraftState {
  name: string
  slug: string
  slugTouched: boolean
  description: string
  parent_id: string | null
  categories_card_position: string
  thumbnail_image: string
  banner_url: string
  status: CategoryStatus
  seo_meta_title: string
  seo_meta_description: string
  assignedProductIds: string[]
}

export interface ApplicationDraftState {
  name: string
  slug: string
  slugTouched: boolean
  subtitle: string
  description: string
  thumbnail_image: string
  banner_image: string
  badge_text: string
  badge_color: string
  card_position: number
  sort_order: number
  default_sort: 'newest' | 'popular' | 'manual' | 'price-low' | 'price-high'
  status: 'active' | 'draft' | 'archived'
  seo_meta_title: string
  seo_meta_description: string
  assignedCategoryIds: string[]
}

export interface ElevatorTypeDraftState {
  title: string
  slug: string
  slugTouched: boolean
  subtitle: string
  description: string
  thumbnail_image: string
  banner_image: string
  status: ElevatorTypeStatus
  visibility: 'public' | 'hidden'
  meta_title: string
  meta_description: string
  assignedProductIds: string[]
  productQuantities?: Record<string, number>
}

export interface CollectionDraftState {
  title: string
  slug: string
  slugTouched: boolean
  description: string
  collection_type: CollectionContextType
  category_id: string
  display_order: number
  show_in_guest: boolean
  is_business_only: boolean
  status: CollectionStatus
  meta_title: string
  meta_description: string
  orderedProductIds: string[]
}

export interface AllEntityDrafts {
  categories: CategoryDraftState
  applications: ApplicationDraftState
  'elevator-types': ElevatorTypeDraftState
  collections: CollectionDraftState
}

export function toCatalogSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function createEmptyDrafts(parentIdHint?: string | null): AllEntityDrafts {
  return {
    categories: {
      name: '',
      slug: '',
      slugTouched: false,
      description: '',
      parent_id: parentIdHint || null,
      categories_card_position: '',
      thumbnail_image: '',
      banner_url: '',
      status: 'active',
      seo_meta_title: '',
      seo_meta_description: '',
      assignedProductIds: [],
    },
    applications: {
      name: '',
      slug: '',
      slugTouched: false,
      subtitle: '',
      description: '',
      thumbnail_image: '',
      banner_image: '',
      badge_text: '',
      badge_color: '#E85A24',
      card_position: 0,
      sort_order: 0,
      default_sort: 'newest',
      status: 'active',
      seo_meta_title: '',
      seo_meta_description: '',
      assignedCategoryIds: [],
    },
    'elevator-types': {
      title: '',
      slug: '',
      slugTouched: false,
      subtitle: '',
      description: '',
      thumbnail_image: '',
      banner_image: '',
      status: 'active',
      visibility: 'public',
      meta_title: '',
      meta_description: '',
      assignedProductIds: [],
      productQuantities: {},
    },
    collections: {
      title: '',
      slug: '',
      slugTouched: false,
      description: '',
      collection_type: 'general',
      category_id: '',
      display_order: 0,
      show_in_guest: true,
      is_business_only: false,
      status: 'active',
      meta_title: '',
      meta_description: '',
      orderedProductIds: [],
    },
  }
}

export function validateEntityDraft(
  entity: CatalogEditorEntity,
  drafts: AllEntityDrafts
): Record<string, string> {
  const errors: Record<string, string> = {}

  if (entity === 'categories') {
    const d = drafts.categories
    if (!d.name.trim()) errors.name = 'Category name is required.'
    if (d.categories_card_position && Number.isNaN(Number(d.categories_card_position))) {
      errors.categories_card_position = 'Display position must be a valid number.'
    }
  } else if (entity === 'applications') {
    const d = drafts.applications
    if (!d.name.trim()) errors.name = 'Application name is required.'
    if (d.card_position < 0 || d.sort_order < 0) {
      errors.sort_order = 'Position values cannot be negative.'
    }
  } else if (entity === 'elevator-types') {
    const d = drafts['elevator-types']
    if (!d.title.trim()) errors.title = 'Elevator type name is required.'
  } else if (entity === 'collections') {
    const d = drafts.collections
    if (!d.title.trim()) errors.title = 'Collection name is required.'
    if (d.display_order < 0) {
      errors.display_order = 'Display order must be 0 or greater.'
    }
  }

  return errors
}
