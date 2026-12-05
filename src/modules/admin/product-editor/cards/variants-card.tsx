"use client"

import { useState } from "react"
import { Package, Plus, Trash2, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { toggleVariantStatus } from "@/lib/actions/variants"
import { VariantDrawer } from "@/modules/admin/product-detail/variant-drawer"
import { CollapsibleEditorCard } from "../collapsible-editor-card"
import type {
  DraftProductVariant,
  DraftVariantOption,
  ProductEditorMode,
} from "../types"

interface VariantsCardProps {
  mode: ProductEditorMode
  productId?: string
  productName: string
  productTrackInventory: boolean
  productLowStockThreshold: number
  productAllowBackorders: boolean
  fallbackImageUrl?: string
  // Edit mode live variants
  liveVariants: any[]
  onLiveVariantsChange: (variants: any[]) => void
  // Create mode draft options + variants
  draftOptions: DraftVariantOption[]
  draftVariants: DraftProductVariant[]
  onDraftChange: (options: DraftVariantOption[], variants: DraftProductVariant[]) => void
}

function formatINR(value: number | string | null | undefined): string {
  const num = Number(value ?? 0)
  if (!Number.isFinite(num)) return "₹0"
  return `₹${num.toLocaleString("en-IN")}`
}

export function VariantsCard({
  mode,
  productId,
  productName,
  productTrackInventory,
  productLowStockThreshold,
  productAllowBackorders,
  fallbackImageUrl,
  liveVariants,
  onLiveVariantsChange,
  draftOptions,
  draftVariants,
  onDraftChange,
}: VariantsCardProps) {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create")
  const [selectedVariant, setSelectedVariant] = useState<any | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [optionInput, setOptionInput] = useState<Record<string, string>>({})

  const variantCount = mode === "edit" ? liveVariants.length : draftVariants.length

  // --- Edit mode handlers (backed by VariantDrawer & server actions) ---
  const handleToggleLiveStatus = async (variant: any) => {
    if (!productId) return
    const nextStatus = variant.status === "active" ? "inactive" : "active"
    setTogglingId(variant.id)
    try {
      const res = await toggleVariantStatus(variant.id, productId, nextStatus)
      if (!res.success) {
        toast.error(res.error || "Failed to update variant status")
        return
      }
      onLiveVariantsChange(
        liveVariants.map((v) => (v.id === variant.id ? { ...v, status: nextStatus } : v))
      )
      toast.success(`Variant marked ${nextStatus}`)
    } catch {
      toast.error("Failed to update variant status")
    } finally {
      setTogglingId(null)
    }
  }

  const handleDrawerSuccess = (saved: any, action: "create" | "edit" | "delete") => {
    if (action === "create" && saved) {
      onLiveVariantsChange([...liveVariants, saved])
    } else if (action === "edit" && saved) {
      onLiveVariantsChange(liveVariants.map((v) => (v.id === saved.id ? saved : v)))
    } else if (action === "delete" && saved?.id) {
      onLiveVariantsChange(liveVariants.filter((v) => v.id !== saved.id))
    }
    setDrawerOpen(false)
  }

  // --- Create mode handlers (option builder + matrix) ---
  const addOption = () => {
    if (draftOptions.length >= 3) return
    const nextOpt: DraftVariantOption = {
      id: `opt-${Date.now()}`,
      name: "",
      values: [],
    }
    onDraftChange([...draftOptions, nextOpt], draftVariants)
  }

  const updateOptionName = (optId: string, name: string) => {
    onDraftChange(
      draftOptions.map((o) => (o.id === optId ? { ...o, name } : o)),
      draftVariants
    )
  }

  const removeOption = (optId: string) => {
    const nextOpts = draftOptions.filter((o) => o.id !== optId)
    onDraftChange(nextOpts, nextOpts.length === 0 ? [] : draftVariants)
  }

  const addOptionValue = (optId: string) => {
    const raw = (optionInput[optId] || "").trim()
    if (!raw) return
    const nextOpts = draftOptions.map((o) => {
      if (o.id !== optId) return o
      if (o.values.some((v) => v.name.toLowerCase() === raw.toLowerCase())) return o
      return {
        ...o,
        values: [...o.values, { id: `val-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, name: raw }],
      }
    })
    setOptionInput((prev) => ({ ...prev, [optId]: "" }))
    onDraftChange(nextOpts, draftVariants)
  }

  const removeOptionValue = (optId: string, valId: string) => {
    const nextOpts = draftOptions.map((o) =>
      o.id === optId ? { ...o, values: o.values.filter((v) => v.id !== valId) } : o
    )
    onDraftChange(nextOpts, draftVariants)
  }

  const generateDraftMatrix = () => {
    const validOpts = draftOptions.filter((o) => o.name.trim() && o.values.length > 0)
    if (validOpts.length === 0) {
      toast.error("Add at least one option name and value first.")
      return
    }

    const combinations: Array<Record<string, string>> = []
    const build = (idx: number, acc: Record<string, string>) => {
      if (idx === validOpts.length) {
        combinations.push(acc)
        return
      }
      const opt = validOpts[idx]
      for (const val of opt.values) {
        build(idx + 1, { ...acc, [opt.id]: val.id })
      }
    }
    build(0, {})

    const nextVariants: DraftProductVariant[] = combinations.map((combo, index) => {
      const name = validOpts
        .map((opt) => opt.values.find((v) => v.id === combo[opt.id])?.name || "")
        .join(" / ")
      return {
        id: `draft-var-${Date.now()}-${index}`,
        name,
        price: "",
        mrp: "",
        stock: "0",
        active: true,
        combinations: combo,
      }
    })

    onDraftChange(draftOptions, nextVariants)
  }

  const updateDraftVariant = (id: string, updates: Partial<DraftProductVariant>) => {
    onDraftChange(
      draftOptions,
      draftVariants.map((v) => (v.id === id ? { ...v, ...updates } : v))
    )
  }

  const removeDraftVariant = (id: string) => {
    onDraftChange(
      draftOptions,
      draftVariants.filter((v) => v.id !== id)
    )
  }

  return (
    <>
      <CollapsibleEditorCard
        id="section-variants"
        title="Product Variants"
        subtitle={
          variantCount > 0
            ? "Variant-level reference pricing and inventory take precedence over product defaults"
            : "Configure options if this product comes in multiple specifications or configurations"
        }
        summary={variantCount > 0 ? `${variantCount} ${variantCount === 1 ? "variant" : "variants"}` : "Single config"}
        defaultOpen={variantCount > 0}
        headerAction={
          mode === "edit" && productId ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setDrawerMode("create")
                setSelectedVariant(null)
                setDrawerOpen(true)
              }}
              className="h-8 border-[#EAE8E2] bg-white hover:bg-[#FAF9F6] text-xs font-medium"
            >
              <Plus className="w-3.5 h-3.5 mr-1 text-[#E85A24]" />
              Add Variant
            </Button>
          ) : undefined
        }
      >
        {mode === "edit" ? (
          liveVariants.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#EAE8E2] bg-[#FAF9F6]/60 px-4 py-5 text-center space-y-1.5">
              <p className="text-xs font-medium text-[#171717]">Single-configuration product</p>
              <p className="text-xs text-[#77736D]">
                Click &ldquo;Add Variant&rdquo; to define voltage, capacity, or finish variations.
              </p>
            </div>
          ) : (
            <div className="-mx-5 -mb-5 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-[#FAF9F6] hover:bg-[#FAF9F6] border-[#F0EDE6]">
                    <TableHead className="w-[64px] pl-5 text-[11px] font-medium uppercase tracking-wider text-[#77736D]">
                      Image
                    </TableHead>
                    <TableHead className="text-[11px] font-medium uppercase tracking-wider text-[#77736D]">
                      Variant
                    </TableHead>
                    <TableHead className="text-[11px] font-medium uppercase tracking-wider text-[#77736D]">
                      SKU
                    </TableHead>
                    <TableHead className="text-[11px] font-medium uppercase tracking-wider text-[#77736D] text-right">
                      Ref. Price
                    </TableHead>
                    <TableHead className="text-[11px] font-medium uppercase tracking-wider text-[#77736D] text-right">
                      Stock
                    </TableHead>
                    <TableHead className="text-[11px] font-medium uppercase tracking-wider text-[#77736D]">
                      Status
                    </TableHead>
                    <TableHead className="pr-5 text-[11px] font-medium uppercase tracking-wider text-[#77736D] text-right">
                      Action
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {liveVariants.map((variant) => {
                    const imgSrc = variant.image_url || fallbackImageUrl
                    const isActive = variant.status === "active"
                    const stockQty =
                      variant.inventory_items?.[0]?.quantity ?? variant.inventory_quantity ?? 0

                    return (
                      <TableRow key={variant.id} className="border-[#F0EDE6]">
                        <TableCell className="py-2.5 pl-5">
                          <div className="w-9 h-9 rounded-md border border-[#EAE8E2] bg-[#FAF9F6] overflow-hidden flex items-center justify-center">
                            {imgSrc ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={imgSrc}
                                alt={variant.name || productName}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Package className="w-4 h-4 text-[#A09B94]" />
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs font-medium text-[#171717]">
                          {variant.name || "Default Variant"}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-[#77736D]">
                          {variant.sku || "—"}
                        </TableCell>
                        <TableCell className="text-right text-xs font-semibold text-[#171717] tabular-nums">
                          {formatINR(variant.price)}
                        </TableCell>
                        <TableCell className="text-right text-xs text-[#171717] tabular-nums">
                          {stockQty}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <Switch
                              checked={isActive}
                              disabled={togglingId === variant.id}
                              onCheckedChange={() => handleToggleLiveStatus(variant)}
                              aria-label={`Toggle ${variant.name || "variant"} status`}
                              className="scale-75 origin-left"
                            />
                            <span className="text-xs text-[#77736D]">
                              {isActive ? "Active" : "Inactive"}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right pr-5">
                          <button
                            type="button"
                            onClick={() => {
                              setDrawerMode("edit")
                              setSelectedVariant(variant)
                              setDrawerOpen(true)
                            }}
                            className="text-xs font-medium text-[#E85A24] hover:underline cursor-pointer"
                          >
                            Edit
                          </button>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )
        ) : (
          /* Create mode: Option Builder + Draft Matrix */
          <div className="space-y-4">
            <div className="space-y-3">
              {draftOptions.map((opt, idx) => (
                <div
                  key={opt.id}
                  className="rounded-lg border border-[#EAE8E2] bg-[#FAF9F6]/60 p-3 space-y-2.5"
                >
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
                    <div className="md:col-span-4">
                      <Label className="text-[11px] text-[#77736D]">
                        Option {idx + 1} Name
                      </Label>
                      <Input
                        value={opt.name}
                        onChange={(e) => updateOptionName(opt.id, e.target.value)}
                        placeholder="e.g., Voltage, Finish"
                        className="h-8.5 text-xs bg-white border-[#EAE8E2] mt-1"
                      />
                    </div>

                    <div className="md:col-span-7">
                      <Label className="text-[11px] text-[#77736D]">
                        Option Values
                      </Label>
                      <div className="flex items-center gap-1.5 mt-1">
                        <Input
                          value={optionInput[opt.id] || ""}
                          onChange={(e) =>
                            setOptionInput((prev) => ({ ...prev, [opt.id]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault()
                              addOptionValue(opt.id)
                            }
                          }}
                          placeholder="Add value and press Enter"
                          className="h-8.5 text-xs bg-white border-[#EAE8E2] flex-1"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => addOptionValue(opt.id)}
                          className="h-8.5 text-xs border-[#EAE8E2] bg-white shrink-0"
                        >
                          Add
                        </Button>
                      </div>
                    </div>

                    <div className="md:col-span-1 flex justify-end">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeOption(opt.id)}
                        aria-label="Remove option"
                        className="h-8.5 w-8.5 text-[#77736D] hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>

                  {opt.values.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {opt.values.map((val) => (
                        <span
                          key={val.id}
                          className="inline-flex items-center gap-1 rounded-md bg-white border border-[#EAE8E2] px-2 py-0.5 text-xs text-[#171717]"
                        >
                          {val.name}
                          <button
                            type="button"
                            onClick={() => removeOptionValue(opt.id, val.id)}
                            className="text-[#77736D] hover:text-red-600 cursor-pointer"
                            aria-label={`Remove ${val.name}`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              <div className="flex flex-wrap items-center justify-between gap-2">
                {draftOptions.length < 3 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addOption}
                    className="h-8 text-xs border-[#EAE8E2] bg-white hover:bg-[#FAF9F6]"
                  >
                    <Plus className="w-3.5 h-3.5 mr-1 text-[#E85A24]" />
                    Add Option
                  </Button>
                )}

                {draftOptions.some((o) => o.name.trim() && o.values.length > 0) && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={generateDraftMatrix}
                    className="h-8 text-xs bg-[#E85A24] hover:bg-[#D14D1B] text-white"
                  >
                    Generate Variant Matrix
                  </Button>
                )}
              </div>
            </div>

            {draftVariants.length > 0 && (
              <div className="-mx-5 -mb-5 border-t border-[#F0EDE6] overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-[#FAF9F6] hover:bg-[#FAF9F6] border-[#F0EDE6]">
                      <TableHead className="pl-5 text-[11px] font-medium uppercase tracking-wider text-[#77736D]">
                        Variant
                      </TableHead>
                      <TableHead className="text-[11px] font-medium uppercase tracking-wider text-[#77736D]">
                        Ref. Price (₹)
                      </TableHead>
                      <TableHead className="text-[11px] font-medium uppercase tracking-wider text-[#77736D]">
                        Compare (₹)
                      </TableHead>
                      <TableHead className="text-[11px] font-medium uppercase tracking-wider text-[#77736D]">
                        Stock
                      </TableHead>
                      <TableHead className="text-[11px] font-medium uppercase tracking-wider text-[#77736D]">
                        Status
                      </TableHead>
                      <TableHead className="pr-5 text-[11px] font-medium uppercase tracking-wider text-[#77736D] text-right">
                        Remove
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {draftVariants.map((v) => (
                      <TableRow key={v.id} className="border-[#F0EDE6]">
                        <TableCell className="pl-5 text-xs font-medium text-[#171717]">
                          {v.name}
                          <p className="text-[10.5px] text-[#77736D] font-normal">
                            SKU auto-generated on save
                          </p>
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            min="0"
                            value={v.price}
                            onChange={(e) => updateDraftVariant(v.id, { price: e.target.value })}
                            placeholder="0.00"
                            className="h-8 w-24 text-xs"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            min="0"
                            value={v.mrp}
                            onChange={(e) => updateDraftVariant(v.id, { mrp: e.target.value })}
                            placeholder="0.00"
                            className="h-8 w-24 text-xs"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            min="0"
                            value={v.stock}
                            onChange={(e) => updateDraftVariant(v.id, { stock: e.target.value })}
                            placeholder="0"
                            className="h-8 w-20 text-xs"
                          />
                        </TableCell>
                        <TableCell>
                          <Switch
                            checked={v.active}
                            onCheckedChange={(checked) => updateDraftVariant(v.id, { active: checked })}
                            className="scale-75 origin-left"
                          />
                        </TableCell>
                        <TableCell className="pr-5 text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => removeDraftVariant(v.id)}
                            className="h-7 w-7 text-[#77736D] hover:text-red-600"
                            aria-label={`Remove ${v.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        )}
      </CollapsibleEditorCard>

      {mode === "edit" && productId && (
        <VariantDrawer
          open={drawerOpen}
          mode={drawerMode}
          productId={productId}
          productName={productName}
          variant={selectedVariant}
          productTrackInventory={productTrackInventory}
          productLowStockThreshold={productLowStockThreshold}
          productAllowBackorders={productAllowBackorders}
          canDelete={true}
          onOpenChange={setDrawerOpen}
          onSuccess={handleDrawerSuccess}
        />
      )}
    </>
  )
}
