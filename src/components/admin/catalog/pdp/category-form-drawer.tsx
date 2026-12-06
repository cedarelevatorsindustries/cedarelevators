'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { Image as ImageIcon, Loader2, Package, Save, Search, Upload, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { CatalogThumbnail } from '@/components/admin/catalog/plp/catalog-shared-primitives'
import { updateCategory, uploadCategoryImage } from '@/lib/actions/categories'
import { createSubcategory, updateSubcategory } from '@/lib/actions/subcategories'
import {
  getAssignableProductsForCategoryDrawer,
  syncCategoryDrawerProducts,
  type DrawerAssignableProduct,
} from '@/lib/actions/category-pdp'
import type { CategoryStatus } from '@/lib/types/categories'

export type CategoryDrawerMode = 'edit-category' | 'edit-subcategory' | 'add-subcategory'

export interface CategoryDrawerTarget {
  mode: CategoryDrawerMode
  id?: string
  parentId?: string
  parentName?: string
  initialValues?: {
    name?: string
    description?: string | null
    status?: string
    thumbnail?: string | null
    banner_url?: string | null
  }
}

interface CategoryFormDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  target: CategoryDrawerTarget | null
  onSaved: () => void
}

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function CategoryFormDrawer({
  open,
  onOpenChange,
  target,
  onSaved,
}: CategoryFormDrawerProps) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState<CategoryStatus>('active')
  const [thumbnailUrl, setThumbnailUrl] = useState('')
  const [bannerUrl, setBannerUrl] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [isUploadingThumb, setIsUploadingThumb] = useState(false)
  const [isUploadingBanner, setIsUploadingBanner] = useState(false)

  // Product assignment state
  const [allProducts, setAllProducts] = useState<DrawerAssignableProduct[]>([])
  const [selectedProductIds, setSelectedProductIds] = useState<Set<string>>(new Set())
  const [isLoadingProducts, setIsLoadingProducts] = useState(false)
  const [productSearch, setProductSearch] = useState('')

  useEffect(() => {
    if (!open || !target) return
    setName(target.initialValues?.name || '')
    setDescription(target.initialValues?.description || '')
    const rawStatus = (target.initialValues?.status || 'active').toLowerCase()
    setStatus(
      rawStatus === 'draft' || rawStatus === 'archived' ? rawStatus : 'active'
    )
    setThumbnailUrl(target.initialValues?.thumbnail || '')
    setBannerUrl(target.initialValues?.banner_url || '')
    setProductSearch('')

    let active = true
    const kind = target.mode === 'edit-category' ? 'category' : 'subcategory'
    setIsLoadingProducts(true)
    getAssignableProductsForCategoryDrawer(kind, target.id)
      .then((res) => {
        if (!active) return
        if (res.success) {
          setAllProducts(res.products)
          setSelectedProductIds(new Set(res.assignedProductIds))
        }
      })
      .finally(() => {
        if (active) setIsLoadingProducts(false)
      })

    return () => {
      active = false
    }
  }, [open, target])

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase()
    const list = q
      ? allProducts.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            (p.sku && p.sku.toLowerCase().includes(q))
        )
      : allProducts

    // Show currently selected products first for quick management
    return [...list].sort((a, b) => {
      const aSel = selectedProductIds.has(a.id) ? 0 : 1
      const bSel = selectedProductIds.has(b.id) ? 0 : 1
      if (aSel !== bSel) return aSel - bSel
      return a.name.localeCompare(b.name)
    })
  }, [allProducts, productSearch, selectedProductIds])

  if (!target) return null

  const isAdd = target.mode === 'add-subcategory'
  const isParentEdit = target.mode === 'edit-category'

  const title = isAdd
    ? 'Add Subcategory'
    : isParentEdit
      ? 'Edit Category'
      : 'Edit Subcategory'

  const subtitle = isAdd
    ? `Create a new subcategory under ${target.parentName || 'this category'} and assign products.`
    : 'Update details, visibility status, media, and assigned products.'

  const toggleProduct = (productId: string) => {
    setSelectedProductIds((prev) => {
      const next = new Set(prev)
      if (next.has(productId)) next.delete(productId)
      else next.add(productId)
      return next
    })
  }

  const handleImageUpload = async (
    file: File,
    kind: 'thumbnail' | 'banner'
  ) => {
    const setUploading =
      kind === 'thumbnail' ? setIsUploadingThumb : setIsUploadingBanner
    setUploading(true)
    try {
      const res = await uploadCategoryImage(file)
      if (res.success && res.url) {
        if (kind === 'thumbnail') setThumbnailUrl(res.url)
        else setBannerUrl(res.url)
        toast.success(`${kind === 'thumbnail' ? 'Thumbnail' : 'Banner'} uploaded`)
      } else {
        toast.error(res.error || 'Failed to upload image')
      }
    } catch {
      toast.error('Failed to upload image')
    } finally {
      setUploading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName) {
      toast.error('Name is required')
      return
    }

    setIsSaving(true)
    try {
      let savedEntityId: string | undefined = target.id
      const syncKind: 'category' | 'subcategory' =
        target.mode === 'edit-category' ? 'category' : 'subcategory'

      if (target.mode === 'edit-category' && target.id) {
        const res = await updateCategory(target.id, {
          name: trimmedName,
          description: description.trim() || undefined,
          status,
          is_active: status === 'active',
          thumbnail_image: thumbnailUrl || undefined,
          banner_url: bannerUrl || undefined,
        })
        if (!res.success) {
          toast.error(res.error || 'Failed to update category')
          return
        }
      } else if (target.mode === 'edit-subcategory' && target.id) {
        const res = await updateSubcategory(target.id, {
          name: trimmedName,
          description: description.trim() || undefined,
          status,
          is_active: status === 'active',
          thumbnail_image: thumbnailUrl || undefined,
          parent_id: target.parentId || undefined,
        })
        if (!res.success) {
          toast.error(res.error || 'Failed to update subcategory')
          return
        }
      } else if (target.mode === 'add-subcategory' && target.parentId) {
        const res = await createSubcategory({
          name: trimmedName,
          slug: toSlug(trimmedName),
          description: description.trim() || undefined,
          status,
          is_active: status === 'active',
          thumbnail_image: thumbnailUrl || undefined,
          parent_id: target.parentId,
        })
        if (!res.success) {
          toast.error(res.error || 'Failed to create subcategory')
          return
        }
        savedEntityId = res.category?.id
      }

      if (savedEntityId) {
        const syncRes = await syncCategoryDrawerProducts(
          syncKind,
          savedEntityId,
          [...selectedProductIds]
        )
        if (!syncRes.success) {
          toast.error(syncRes.error || 'Saved details, but failed to update assigned products')
          onSaved()
          onOpenChange(false)
          return
        }
      }

      toast.success(
        isAdd
          ? 'Subcategory created'
          : isParentEdit
            ? 'Category updated'
            : 'Subcategory updated'
      )
      onSaved()
      onOpenChange(false)
    } catch {
      toast.error('An unexpected error occurred')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-[480px] flex flex-col p-0 bg-white border-l border-[#EAE8E2]"
      >
        <SheetHeader className="px-6 py-5 border-b border-[#EAE8E2] bg-[#FAF9F6]">
          <SheetTitle className="text-lg font-semibold text-[#1C1917]">
            {title}
          </SheetTitle>
          <SheetDescription className="text-xs text-[#78716C]">
            {subtitle}
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="drawer-cat-name" className="text-xs font-medium text-gray-700">
                Name *
              </Label>
              <Input
                id="drawer-cat-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Control & Signal Wiring"
                className="h-9 border-gray-300 bg-white text-sm"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="drawer-cat-desc" className="text-xs font-medium text-gray-700">
                Description
              </Label>
              <Textarea
                id="drawer-cat-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short description of what this category includes..."
                rows={3}
                className="border-gray-300 bg-white text-sm resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="drawer-cat-status" className="text-xs font-medium text-gray-700">
                Status
              </Label>
              <Select
                value={status}
                onValueChange={(val) => setStatus(val as CategoryStatus)}
              >
                <SelectTrigger id="drawer-cat-status" className="h-9 border-gray-300 bg-white text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="archived">Archived</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Thumbnail Upload */}
            <div className="space-y-2 pt-2 border-t border-gray-100">
              <Label className="text-xs font-medium text-gray-700">Thumbnail</Label>
              <div className="flex items-center gap-3.5">
                <CatalogThumbnail
                  src={thumbnailUrl || null}
                  alt={name || 'Thumbnail'}
                  fallbackIcon={ImageIcon}
                  preset="thumbnail"
                  className="h-16 w-16 shrink-0 bg-white object-contain p-1.5"
                  iconClassName="h-5 w-5"
                />
                <div className="flex flex-col gap-1.5">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-800 hover:bg-gray-50">
                    {isUploadingThumb ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5 text-gray-500" />
                    )}
                    <span>{thumbnailUrl ? 'Replace Thumbnail' : 'Upload Thumbnail'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={isUploadingThumb}
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) handleImageUpload(file, 'thumbnail')
                      }}
                    />
                  </label>
                  {thumbnailUrl && (
                    <button
                      type="button"
                      onClick={() => setThumbnailUrl('')}
                      className="text-left text-[11px] text-red-600 hover:underline cursor-pointer"
                    >
                      Remove thumbnail
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Banner Upload (Parent Category Only) */}
            {isParentEdit && (
              <div className="space-y-2 pt-2 border-t border-gray-100">
                <Label className="text-xs font-medium text-gray-700">Banner Image</Label>
                {bannerUrl && (
                  <CatalogThumbnail
                    src={bannerUrl}
                    alt={`${name} banner`}
                    fallbackIcon={ImageIcon}
                    preset="gallery"
                    className="aspect-[16/6] w-full rounded-lg object-cover"
                    iconClassName="h-6 w-6"
                  />
                )}
                <div className="flex items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-800 hover:bg-gray-50">
                    {isUploadingBanner ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5 text-gray-500" />
                    )}
                    <span>{bannerUrl ? 'Replace Banner' : 'Upload Banner'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={isUploadingBanner}
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) handleImageUpload(file, 'banner')
                      }}
                    />
                  </label>
                  {bannerUrl && (
                    <button
                      type="button"
                      onClick={() => setBannerUrl('')}
                      className="text-[11px] text-red-600 hover:underline cursor-pointer"
                    >
                      Remove banner
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Assign Products Section */}
            <div className="space-y-2.5 pt-3 border-t border-gray-100">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-medium text-gray-700">Assign Products</Label>
                <Badge
                  variant="outline"
                  className="border-orange-200 bg-orange-50 text-[11px] font-medium text-[#E85A24] tabular-nums"
                >
                  {selectedProductIds.size} selected
                </Badge>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Search products by name or SKU..."
                  className="h-8 w-full rounded-lg border border-gray-300 bg-white pl-8 pr-7 text-xs text-gray-900 placeholder:text-gray-400 outline-none focus:border-orange-500"
                />
                {productSearch && (
                  <button
                    type="button"
                    onClick={() => setProductSearch('')}
                    aria-label="Clear product search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              <div className="max-h-56 overflow-y-auto rounded-lg border border-gray-200 bg-white divide-y divide-gray-100">
                {isLoadingProducts ? (
                  <div className="flex items-center justify-center gap-2 py-8 text-xs text-gray-500">
                    <Loader2 className="h-4 w-4 animate-spin text-[#E85A24]" />
                    Loading products...
                  </div>
                ) : filteredProducts.length === 0 ? (
                  <div className="py-8 text-center text-xs text-gray-500">
                    No matching products found.
                  </div>
                ) : (
                  filteredProducts.map((product) => {
                    const checked = selectedProductIds.has(product.id)
                    return (
                      <label
                        key={product.id}
                        className={`flex items-center gap-2.5 px-3 py-2 cursor-pointer transition-colors ${
                          checked ? 'bg-orange-50/40' : 'hover:bg-gray-50'
                        }`}
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={() => toggleProduct(product.id)}
                          aria-label={`Assign ${product.name}`}
                        />
                        <CatalogThumbnail
                          src={product.thumbnail_url}
                          alt={product.name}
                          fallbackIcon={Package}
                          preset="thumbnail"
                          className="h-8 w-8 shrink-0"
                          iconClassName="h-3.5 w-3.5"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-gray-900 truncate">
                            {product.name}
                          </p>
                          {product.sku && (
                            <p className="text-[10px] font-mono text-gray-500 truncate">
                              {product.sku}
                            </p>
                          )}
                        </div>
                      </label>
                    )
                  })
                )}
              </div>
            </div>
          </div>

          <SheetFooter className="border-t border-[#EAE8E2] bg-[#FAF9F6] px-6 py-4 flex-row justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={isSaving}
              className="h-9 border-gray-200 bg-white text-xs font-medium text-gray-700"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isSaving || isUploadingThumb || isUploadingBanner}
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
                  {isAdd ? 'Create Subcategory' : 'Save Changes'}
                </>
              )}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
