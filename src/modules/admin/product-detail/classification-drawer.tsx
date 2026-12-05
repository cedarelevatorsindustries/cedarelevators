"use client"

import { useEffect, useMemo, useState } from "react"
import { Check, Loader2, Plus, Search, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { useConfirmDialog } from "@/hooks/use-confirm-dialog"
import {
  getProductClassificationOptions,
  updateProductClassifications,
} from "@/lib/actions/products"
import { cn } from "@/lib/utils"

interface ClassificationItem {
  id: string
  title?: string
  name?: string
  slug?: string
  handle?: string
}

export interface ClassificationUpdateResult {
  categories: ClassificationItem[]
  subcategories: ClassificationItem[]
  applications: ClassificationItem[]
  elevator_types: ClassificationItem[]
  collections: ClassificationItem[]
  tags: string[]
}

interface ClassificationDrawerProps {
  open: boolean
  productId: string
  productName: string
  initialCategories: ClassificationItem[]
  initialSubcategories: ClassificationItem[]
  initialApplications: ClassificationItem[]
  initialElevatorTypes: ClassificationItem[]
  initialCollections: ClassificationItem[]
  initialTags: string[]
  onOpenChange: (open: boolean) => void
  onSuccess: (updated: ClassificationUpdateResult) => void
}

interface OptionsState {
  categories: ClassificationItem[]
  subcategories: ClassificationItem[]
  categorySubcategories: Array<{ category_id: string; subcategory_id: string }>
  applications: ClassificationItem[]
  elevatorTypes: ClassificationItem[]
  collections: ClassificationItem[]
}

function MultiChipSelector({
  label,
  options,
  selectedIds,
  onToggle,
  searchable = false,
  emptyText = "No options available",
  disabled = false,
}: {
  label: string
  options: ClassificationItem[]
  selectedIds: string[]
  onToggle: (id: string) => void
  searchable?: boolean
  emptyText?: string
  disabled?: boolean
}) {
  const [query, setQuery] = useState("")

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter((o) => (o.title || o.name || "").toLowerCase().includes(q))
  }, [options, query])

  const selectedItems = useMemo(
    () => options.filter((o) => selectedIds.includes(o.id)),
    [options, selectedIds]
  )

  return (
    <section className="bg-white rounded-xl border border-[#EAE8E2] p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#77736D]">
          {label}
        </h3>
        <span className="text-[11px] text-[#77736D] tabular-nums">
          {selectedIds.length} selected
        </span>
      </div>

      {/* Selected Removable Chips */}
      {selectedItems.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selectedItems.map((item) => (
            <span
              key={item.id}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-medium bg-[#FFF0E8] text-[#D14D1B] border border-[#E85A24]/30"
            >
              <span>{item.title || item.name}</span>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onToggle(item.id)}
                aria-label={`Remove ${item.title || item.name}`}
                className="hover:text-[#9A3412] cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {searchable && options.length > 5 && (
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#A09B94] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <Input
            value={query}
            disabled={disabled}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${label.toLowerCase()}...`}
            className="h-8 pl-8 text-xs bg-[#FAF9F6] border-[#EAE8E2]"
          />
        </div>
      )}

      {filtered.length === 0 ? (
        <p className="text-xs text-[#A09B94] italic">{emptyText}</p>
      ) : (
        <div className="max-h-36 overflow-y-auto divide-y divide-[#F0EDE6] border border-[#EAE8E2] rounded-lg">
          {filtered.map((opt) => {
            const isSelected = selectedIds.includes(opt.id)
            return (
              <button
                key={opt.id}
                type="button"
                disabled={disabled}
                onClick={() => onToggle(opt.id)}
                className={cn(
                  "w-full px-3 py-2 text-left text-xs flex items-center justify-between transition-colors cursor-pointer",
                  isSelected
                    ? "bg-[#FFF0E8]/60 text-[#171717] font-medium"
                    : "bg-white text-[#171717] hover:bg-[#FAF9F6]"
                )}
              >
                <span className="truncate">{opt.title || opt.name}</span>
                {isSelected && <Check className="w-3.5 h-3.5 text-[#E85A24] shrink-0" />}
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}

export function ClassificationDrawer({
  open,
  productId,
  productName,
  initialCategories,
  initialSubcategories,
  initialApplications,
  initialElevatorTypes,
  initialCollections,
  initialTags,
  onOpenChange,
  onSuccess,
}: ClassificationDrawerProps) {
  const [options, setOptions] = useState<OptionsState | null>(null)
  const [isLoadingOptions, setIsLoadingOptions] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const initialCategoryId = initialCategories[0]?.id || ""
  const initialSubIds = useMemo(
    () => initialSubcategories.map((s) => s.id),
    [initialSubcategories]
  )
  const initialAppIds = useMemo(
    () => initialApplications.map((a) => a.id),
    [initialApplications]
  )
  const initialElevIds = useMemo(
    () => initialElevatorTypes.map((e) => e.id),
    [initialElevatorTypes]
  )
  const initialColIds = useMemo(
    () => initialCollections.map((c) => c.id),
    [initialCollections]
  )

  const [categoryId, setCategoryId] = useState<string>(initialCategoryId)
  const [subcategoryIds, setSubcategoryIds] = useState<string[]>(initialSubIds)
  const [applicationIds, setApplicationIds] = useState<string[]>(initialAppIds)
  const [elevatorTypeIds, setElevatorTypeIds] = useState<string[]>(initialElevIds)
  const [collectionIds, setCollectionIds] = useState<string[]>(initialColIds)
  const [tags, setTags] = useState<string[]>(initialTags)
  const [tagInput, setTagInput] = useState("")

  const { confirm, ConfirmDialog } = useConfirmDialog()

  useEffect(() => {
    if (!open) return
    setCategoryId(initialCategoryId)
    setSubcategoryIds(initialSubIds)
    setApplicationIds(initialAppIds)
    setElevatorTypeIds(initialElevIds)
    setCollectionIds(initialColIds)
    setTags(initialTags)
    setTagInput("")
    setServerError(null)

    if (!options) {
      setIsLoadingOptions(true)
      getProductClassificationOptions()
        .then((res) => setOptions(res))
        .catch(() => setServerError("Failed to load classification options."))
        .finally(() => setIsLoadingOptions(false))
    }
  }, [
    open,
    initialCategoryId,
    initialSubIds,
    initialAppIds,
    initialElevIds,
    initialColIds,
    initialTags,
    options,
  ])

  const availableSubcategories = useMemo(() => {
    if (!options) return []
    if (!categoryId) return []
    const validIds = new Set(
      options.categorySubcategories
        .filter((cs) => cs.category_id === categoryId)
        .map((cs) => cs.subcategory_id)
    )
    return options.subcategories.filter((s) => validIds.has(s.id))
  }, [options, categoryId])

  const handleCategoryChange = (nextCategoryId: string) => {
    const resolved = nextCategoryId === "__none__" ? "" : nextCategoryId
    setCategoryId(resolved)
    if (!resolved) {
      setSubcategoryIds([])
      return
    }
    if (options) {
      const validIds = new Set(
        options.categorySubcategories
          .filter((cs) => cs.category_id === resolved)
          .map((cs) => cs.subcategory_id)
      )
      // Prune invalid child subcategories when parent category changes
      setSubcategoryIds((prev) => prev.filter((id) => validIds.has(id)))
    }
  }

  const toggleId = (list: string[], setList: (next: string[]) => void, id: string) => {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id])
  }

  const handleAddTag = () => {
    const trimmed = tagInput.trim()
    if (!trimmed) return
    if (!tags.includes(trimmed)) {
      setTags((prev) => [...prev, trimmed])
    }
    setTagInput("")
  }

  const isDirty = useMemo(() => {
    return (
      categoryId !== initialCategoryId ||
      JSON.stringify([...subcategoryIds].sort()) !== JSON.stringify([...initialSubIds].sort()) ||
      JSON.stringify([...applicationIds].sort()) !== JSON.stringify([...initialAppIds].sort()) ||
      JSON.stringify([...elevatorTypeIds].sort()) !== JSON.stringify([...initialElevIds].sort()) ||
      JSON.stringify([...collectionIds].sort()) !== JSON.stringify([...initialColIds].sort()) ||
      JSON.stringify(tags) !== JSON.stringify(initialTags)
    )
  }, [
    categoryId,
    subcategoryIds,
    applicationIds,
    elevatorTypeIds,
    collectionIds,
    tags,
    initialCategoryId,
    initialSubIds,
    initialAppIds,
    initialElevIds,
    initialColIds,
    initialTags,
  ])

  const requestClose = async () => {
    if (isSaving) return
    if (isDirty) {
      const discard = await confirm({
        title: "Discard unsaved changes?",
        description:
          "You have unsaved classification changes that will be lost if you close this drawer.",
        confirmText: "Discard",
        cancelText: "Keep Editing",
      })
      if (!discard) return
    }
    onOpenChange(false)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isSaving) return

    setIsSaving(true)
    setServerError(null)

    const result = await updateProductClassifications(productId, {
      category_id: categoryId || null,
      subcategory_ids: subcategoryIds,
      application_ids: applicationIds,
      elevator_type_ids: elevatorTypeIds,
      collection_ids: collectionIds,
      tags,
    })

    setIsSaving(false)

    if (!result.success) {
      setServerError(result.error || "Failed to update classifications.")
      return
    }

    const optCats = options?.categories || initialCategories
    const optSubs = options?.subcategories || initialSubcategories
    const optApps = options?.applications || initialApplications
    const optElevs = options?.elevatorTypes || initialElevatorTypes
    const optCols = options?.collections || initialCollections

    onSuccess({
      categories: categoryId ? optCats.filter((c) => c.id === categoryId) : [],
      subcategories: optSubs.filter((s) => subcategoryIds.includes(s.id)),
      applications: optApps.filter((a) => applicationIds.includes(a.id)),
      elevator_types: optElevs.filter((et) => elevatorTypeIds.includes(et.id)),
      collections: optCols.filter((col) => collectionIds.includes(col.id)),
      tags,
    })

    toast.success("Product classifications updated")
    onOpenChange(false)
  }

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={(next) => {
          if (!next) void requestClose()
          else onOpenChange(true)
        }}
      >
        <SheetContent
          side="right"
          className="w-full sm:max-w-[520px] p-0 gap-0 bg-white border-l border-[#EAE8E2] flex flex-col h-full"
        >
          <SheetHeader className="shrink-0 px-5 py-4 border-b border-[#EAE8E2] bg-white">
            <SheetTitle className="text-base font-semibold text-[#171717]">
              Edit Classifications
            </SheetTitle>
            <SheetDescription className="text-xs text-[#77736D] truncate">
              {productName}
            </SheetDescription>
          </SheetHeader>

          <form onSubmit={handleSave} className="flex flex-col flex-1 min-h-0">
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 bg-[#F7F6F2]">
              {serverError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                  {serverError}
                </div>
              )}

              {isLoadingOptions ? (
                <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-[#77736D]">
                  <Loader2 className="w-5 h-5 animate-spin text-[#E85A24]" />
                  <span>Loading classifications...</span>
                </div>
              ) : (
                <>
                  {/* A. Category (Single-Select) */}
                  <section className="bg-white rounded-xl border border-[#EAE8E2] p-4 space-y-2.5">
                    <Label className="text-xs font-semibold uppercase tracking-wider text-[#77736D]">
                      Category
                    </Label>
                    <Select
                      value={categoryId || "__none__"}
                      onValueChange={handleCategoryChange}
                      disabled={isSaving}
                    >
                      <SelectTrigger disabled={isSaving} className="h-9 text-xs bg-white">
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">No category assigned</SelectItem>
                        {(options?.categories || []).map((cat) => (
                          <SelectItem key={cat.id} value={cat.id}>
                            {cat.title || cat.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </section>

                  {/* B. Subcategories (Dependent on Category) */}
                  <MultiChipSelector
                    label="Subcategories"
                    options={availableSubcategories}
                    selectedIds={subcategoryIds}
                    onToggle={(id) => toggleId(subcategoryIds, setSubcategoryIds, id)}
                    searchable
                    disabled={isSaving || !categoryId}
                    emptyText={
                      categoryId
                        ? "No subcategories available for the selected category"
                        : "Select a category above to choose subcategories"
                    }
                  />

                  {/* C. Applications */}
                  <MultiChipSelector
                    label="Applications"
                    options={options?.applications || []}
                    selectedIds={applicationIds}
                    onToggle={(id) => toggleId(applicationIds, setApplicationIds, id)}
                    searchable
                    disabled={isSaving}
                  />

                  {/* D. Elevator Types */}
                  <MultiChipSelector
                    label="Elevator Types"
                    options={options?.elevatorTypes || []}
                    selectedIds={elevatorTypeIds}
                    onToggle={(id) => toggleId(elevatorTypeIds, setElevatorTypeIds, id)}
                    searchable
                    disabled={isSaving}
                  />

                  {/* E. Collections */}
                  <MultiChipSelector
                    label="Collections"
                    options={options?.collections || []}
                    selectedIds={collectionIds}
                    onToggle={(id) => toggleId(collectionIds, setCollectionIds, id)}
                    searchable
                    disabled={isSaving}
                  />

                  {/* F. Tags */}
                  <section className="bg-white rounded-xl border border-[#EAE8E2] p-4 space-y-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#77736D]">
                      Tags
                    </h3>

                    <div className="flex gap-2">
                      <Input
                        value={tagInput}
                        disabled={isSaving}
                        onChange={(e) => setTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault()
                            handleAddTag()
                          }
                        }}
                        placeholder="Add a tag and press Enter"
                        className="h-8 text-xs bg-white border-[#EAE8E2]"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isSaving || !tagInput.trim()}
                        onClick={handleAddTag}
                        className="h-8 px-2.5 text-xs border-[#EAE8E2]"
                      >
                        <Plus className="w-3.5 h-3.5 mr-1" />
                        Add
                      </Button>
                    </div>

                    {tags.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {tags.map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-medium bg-[#FAF9F6] text-[#171717] border border-[#EAE8E2]"
                          >
                            <span>{tag}</span>
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() =>
                                setTags((prev) => prev.filter((existing) => existing !== tag))
                              }
                              aria-label={`Remove tag ${tag}`}
                              className="text-[#77736D] hover:text-[#171717] cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-[#A09B94] italic">No tags assigned</p>
                    )}
                  </section>
                </>
              )}
            </div>

            <div className="shrink-0 border-t border-[#EAE8E2] bg-white px-5 py-3.5 flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSaving}
                onClick={() => void requestClose()}
                className="h-9 border-[#EAE8E2] bg-white hover:bg-[#FAF9F6] text-xs font-medium"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSaving || isLoadingOptions}
                className="h-9 bg-[#E85A24] hover:bg-[#D14D1B] text-white text-xs font-medium"
              >
                {isSaving ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      <ConfirmDialog />
    </>
  )
}
