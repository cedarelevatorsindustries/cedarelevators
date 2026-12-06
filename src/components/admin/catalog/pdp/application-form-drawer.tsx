'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { FolderTree, Image as ImageIcon, Loader2, Save, Search, Upload, X } from 'lucide-react'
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
import { updateApplication, uploadApplicationImage } from '@/lib/actions/applications'
import {
  getAssignableCategoriesForApplicationDrawer,
  syncApplicationDrawerCategories,
  type DrawerAssignableCategory,
} from '@/lib/actions/catalog-pdp'

export interface ApplicationDrawerTarget {
  id: string
  name: string
  subtitle?: string | null
  description?: string | null
  status: string
  thumbnail?: string | null
  banner_url?: string | null
}

interface ApplicationFormDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  target: ApplicationDrawerTarget | null
  onSaved: () => void
}

export function ApplicationFormDrawer({
  open,
  onOpenChange,
  target,
  onSaved,
}: ApplicationFormDrawerProps) {
  const [name, setName] = useState('')
  const [subtitle, setSubtitle] = useState('')
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState<'active' | 'draft' | 'archived'>('active')
  const [thumbnailUrl, setThumbnailUrl] = useState('')
  const [bannerUrl, setBannerUrl] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [isUploadingThumb, setIsUploadingThumb] = useState(false)
  const [isUploadingBanner, setIsUploadingBanner] = useState(false)

  // Category assignment state (hierarchy: Application -> Category -> Product)
  const [allCategories, setAllCategories] = useState<DrawerAssignableCategory[]>([])
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<Set<string>>(new Set())
  const [isLoadingCategories, setIsLoadingCategories] = useState(false)
  const [categorySearch, setCategorySearch] = useState('')

  useEffect(() => {
    if (!open || !target) return
    setName(target.name || '')
    setSubtitle(target.subtitle || '')
    setDescription(target.description || '')
    const rawStatus = (target.status || 'active').toLowerCase()
    setStatus(rawStatus === 'draft' || rawStatus === 'archived' ? rawStatus : 'active')
    setThumbnailUrl(target.thumbnail || '')
    setBannerUrl(target.banner_url || '')
    setCategorySearch('')

    let active = true
    setIsLoadingCategories(true)
    getAssignableCategoriesForApplicationDrawer(target.id)
      .then((res) => {
        if (!active) return
        if (res.success) {
          setAllCategories(res.categories)
          setSelectedCategoryIds(new Set(res.assignedCategoryIds))
        }
      })
      .finally(() => {
        if (active) setIsLoadingCategories(false)
      })

    return () => {
      active = false
    }
  }, [open, target])

  const filteredCategories = useMemo(() => {
    const q = categorySearch.trim().toLowerCase()
    const list = q
      ? allCategories.filter((c) => c.name.toLowerCase().includes(q))
      : allCategories

    return [...list].sort((a, b) => {
      const aSel = selectedCategoryIds.has(a.id) ? 0 : 1
      const bSel = selectedCategoryIds.has(b.id) ? 0 : 1
      if (aSel !== bSel) return aSel - bSel
      return a.name.localeCompare(b.name)
    })
  }, [allCategories, categorySearch, selectedCategoryIds])

  if (!target) return null

  const toggleCategory = (categoryId: string) => {
    setSelectedCategoryIds((prev) => {
      const next = new Set(prev)
      if (next.has(categoryId)) next.delete(categoryId)
      else next.add(categoryId)
      return next
    })
  }

  const handleImageUpload = async (file: File, kind: 'thumbnail' | 'banner') => {
    const setUploading = kind === 'thumbnail' ? setIsUploadingThumb : setIsUploadingBanner
    setUploading(true)
    try {
      const res = await uploadApplicationImage(file)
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
      const [updateRes, syncRes] = await Promise.all([
        updateApplication(target.id, {
          name: trimmedName,
          subtitle: subtitle.trim() || undefined,
          description: description.trim() || undefined,
          status,
          is_active: status === 'active',
          thumbnail_image: thumbnailUrl || undefined,
          banner_image: bannerUrl || undefined,
        }),
        syncApplicationDrawerCategories(target.id, [...selectedCategoryIds]),
      ])

      if (!updateRes.success) {
        toast.error(updateRes.error || 'Failed to update application')
        return
      }
      if (!syncRes.success) {
        toast.error(syncRes.error || 'Saved details, but failed to update assigned categories')
        onSaved()
        onOpenChange(false)
        return
      }

      toast.success('Application updated')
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
            Edit Application
          </SheetTitle>
          <SheetDescription className="text-xs text-[#78716C]">
            Update application details, media, and assigned categories.
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="drawer-app-name" className="text-xs font-medium text-gray-700">
                Name *
              </Label>
              <Input
                id="drawer-app-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Erection"
                className="h-9 border-gray-300 bg-white text-sm"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="drawer-app-subtitle" className="text-xs font-medium text-gray-700">
                Subtitle
              </Label>
              <Input
                id="drawer-app-subtitle"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Short headline..."
                className="h-9 border-gray-300 bg-white text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="drawer-app-desc" className="text-xs font-medium text-gray-700">
                Description
              </Label>
              <Textarea
                id="drawer-app-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe this application..."
                rows={3}
                className="border-gray-300 bg-white text-sm resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="drawer-app-status" className="text-xs font-medium text-gray-700">
                Status
              </Label>
              <Select
                value={status}
                onValueChange={(val) => setStatus(val as 'active' | 'draft' | 'archived')}
              >
                <SelectTrigger id="drawer-app-status" className="h-9 border-gray-300 bg-white text-sm">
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
                  className="h-16 w-16 shrink-0 bg-white object-cover"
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

            {/* Banner Upload */}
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

            {/* Assign Existing Categories */}
            <div className="space-y-2.5 pt-3 border-t border-gray-100">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-xs font-medium text-gray-700">Assign Categories</Label>
                  <p className="text-[11px] text-gray-500">
                    Products inside assigned categories appear under this application.
                  </p>
                </div>
                <Badge
                  variant="outline"
                  className="border-orange-200 bg-orange-50 text-[11px] font-medium text-[#E85A24] tabular-nums shrink-0"
                >
                  {selectedCategoryIds.size} selected
                </Badge>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={categorySearch}
                  onChange={(e) => setCategorySearch(e.target.value)}
                  placeholder="Search existing categories..."
                  className="h-8 w-full rounded-lg border border-gray-300 bg-white pl-8 pr-7 text-xs text-gray-900 placeholder:text-gray-400 outline-none focus:border-orange-500"
                />
                {categorySearch && (
                  <button
                    type="button"
                    onClick={() => setCategorySearch('')}
                    aria-label="Clear category search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              <div className="max-h-52 overflow-y-auto rounded-lg border border-gray-200 bg-white divide-y divide-gray-100">
                {isLoadingCategories ? (
                  <div className="flex items-center justify-center gap-2 py-8 text-xs text-gray-500">
                    <Loader2 className="h-4 w-4 animate-spin text-[#E85A24]" />
                    Loading categories...
                  </div>
                ) : filteredCategories.length === 0 ? (
                  <div className="py-8 text-center text-xs text-gray-500">
                    No matching categories found.
                  </div>
                ) : (
                  filteredCategories.map((cat) => {
                    const checked = selectedCategoryIds.has(cat.id)
                    return (
                      <label
                        key={cat.id}
                        className={`flex items-center gap-2.5 px-3 py-2.5 cursor-pointer transition-colors ${
                          checked ? 'bg-orange-50/40' : 'hover:bg-gray-50'
                        }`}
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={() => toggleCategory(cat.id)}
                          aria-label={`Assign ${cat.name}`}
                        />
                        <CatalogThumbnail
                          src={cat.thumbnail}
                          alt={cat.name}
                          fallbackIcon={FolderTree}
                          preset="thumbnail"
                          className="h-8 w-8 shrink-0 bg-white object-contain p-1"
                          iconClassName="h-3.5 w-3.5"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-gray-900 truncate">{cat.name}</p>
                          <p className="text-[10px] text-gray-500 tabular-nums">
                            {cat.product_count} {cat.product_count === 1 ? 'product' : 'products'}
                          </p>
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
                  Save Changes
                </>
              )}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
