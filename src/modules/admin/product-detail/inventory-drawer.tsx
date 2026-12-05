"use client"

import { useEffect, useMemo, useState } from "react"
import { Package } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Switch } from "@/components/ui/switch"
import { useConfirmDialog } from "@/hooks/use-confirm-dialog"
import { adjustProductInventory } from "@/lib/actions/products"
import { calculateStockStatus } from "@/lib/utils/stock-status"
import { cn } from "@/lib/utils"

interface InventoryDrawerProps {
  open: boolean
  productId: string
  productName: string
  currentStock: number
  trackInventory: boolean
  lowStockThreshold: number
  allowBackorders: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: (updated: {
    track_inventory: boolean
    stock_quantity: number
    low_stock_threshold: number
    allow_backorders: boolean
  }) => void
}

export function InventoryDrawer({
  open,
  productId,
  productName,
  currentStock,
  trackInventory,
  lowStockThreshold,
  allowBackorders,
  onOpenChange,
  onSuccess,
}: InventoryDrawerProps) {
  const [draftTrack, setDraftTrack] = useState(trackInventory)
  const [draftBackorders, setDraftBackorders] = useState(allowBackorders)
  const [draftThreshold, setDraftThreshold] = useState(String(lowStockThreshold))
  const [mode, setMode] = useState<"none" | "set" | "adjust">("none")
  const [valueInput, setValueInput] = useState("")
  const [reason, setReason] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const { confirm, ConfirmDialog } = useConfirmDialog()

  useEffect(() => {
    if (!open) return
    setDraftTrack(trackInventory)
    setDraftBackorders(allowBackorders)
    setDraftThreshold(String(lowStockThreshold))
    setMode("none")
    setValueInput("")
    setReason("")
    setError(null)
  }, [open, trackInventory, allowBackorders, lowStockThreshold])

  const isDirty = useMemo(() => {
    return (
      draftTrack !== trackInventory ||
      draftBackorders !== allowBackorders ||
      draftThreshold !== String(lowStockThreshold) ||
      (mode !== "none" && valueInput.trim() !== "") ||
      reason.trim() !== ""
    )
  }, [
    draftTrack,
    draftBackorders,
    draftThreshold,
    mode,
    valueInput,
    reason,
    trackInventory,
    allowBackorders,
    lowStockThreshold,
  ])

  const parsedNum = valueInput.trim() !== "" ? Number(valueInput) : NaN
  const isValidInt = Number.isInteger(parsedNum)
  const previewResult =
    mode === "set" && isValidInt
      ? parsedNum
      : mode === "adjust" && isValidInt
        ? currentStock + parsedNum
        : null

  const stockInfo = calculateStockStatus({
    trackInventory,
    quantity: currentStock,
    lowStockThreshold,
  })

  const requestClose = async () => {
    if (isSaving) return
    if (isDirty) {
      const discard = await confirm({
        title: "Discard unsaved changes?",
        description: "You have unsaved inventory changes that will be lost if you close this drawer.",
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

    setError(null)
    const parsedThreshold = Number(draftThreshold)
    if (draftThreshold.trim() === "" || !Number.isInteger(parsedThreshold) || parsedThreshold < 0) {
      setError("Low-stock threshold must be a non-negative whole number.")
      return
    }

    if (draftTrack && mode !== "none") {
      if (valueInput.trim() === "" || !Number.isInteger(parsedNum)) {
        setError("Enter a valid whole number for stock.")
        return
      }
      if (mode === "set" && parsedNum < 0) {
        setError("Stock quantity cannot be negative.")
        return
      }
      if (mode === "adjust" && currentStock + parsedNum < 0) {
        setError(`Resulting stock (${currentStock + parsedNum}) cannot be negative.`)
        return
      }
    }

    setIsSaving(true)
    const result = await adjustProductInventory(productId, {
      track_inventory: draftTrack,
      mode: draftTrack ? mode : "none",
      value: draftTrack && mode !== "none" ? parsedNum : undefined,
      low_stock_threshold: parsedThreshold,
      allow_backorders: draftBackorders,
      reason: reason.trim(),
    })
    setIsSaving(false)

    if (!result.success || !result.data) {
      setError(result.error || "Failed to update inventory.")
      return
    }

    toast.success("Inventory updated")
    onSuccess(result.data)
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
          className="w-full sm:max-w-[460px] p-0 gap-0 bg-white border-l border-[#EAE8E2] flex flex-col h-full"
        >
          <SheetHeader className="shrink-0 px-5 py-4 border-b border-[#EAE8E2] bg-white">
            <SheetTitle className="text-base font-semibold text-[#171717]">
              Quick Update Stock
            </SheetTitle>
            <SheetDescription className="text-xs text-[#77736D] truncate">
              {productName}
            </SheetDescription>
          </SheetHeader>

          <form onSubmit={handleSave} className="flex flex-col flex-1 min-h-0">
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 bg-[#F7F6F2]">
              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                  {error}
                </div>
              )}

              {/* Current Inventory Snapshot */}
              <section className="bg-white rounded-xl border border-[#EAE8E2] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#77736D] flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5 text-[#E85A24]" />
                    Current Inventory
                  </h3>
                  <span
                    className={cn(
                      "inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border",
                      stockInfo.badgeClassName
                    )}
                  >
                    {stockInfo.label}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs">
                  <div className="rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] px-3 py-2">
                    <span className="block text-[11px] text-[#77736D]">Current Quantity</span>
                    <span className="text-sm font-semibold text-[#171717] tabular-nums">
                      {trackInventory ? currentStock.toLocaleString("en-IN") : "Not Tracked"}
                    </span>
                  </div>
                  <div className="rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] px-3 py-2">
                    <span className="block text-[11px] text-[#77736D]">Low-Stock Threshold</span>
                    <span className="text-sm font-semibold text-[#171717] tabular-nums">
                      {lowStockThreshold.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>
              </section>

              {/* Tracking & Backorders Settings */}
              <section className="bg-white rounded-xl border border-[#EAE8E2] p-4 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#77736D]">
                  Tracking Settings
                </h3>

                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-[#171717]">Track Inventory</p>
                    <p className="text-[11px] text-[#77736D]">
                      Monitor available quantity for this product
                    </p>
                  </div>
                  <Switch
                    checked={draftTrack}
                    disabled={isSaving}
                    onCheckedChange={setDraftTrack}
                    aria-label="Track Inventory"
                  />
                </div>

                {draftTrack && (
                  <div className="space-y-1.5 pt-1 border-t border-[#F0EDE6]">
                    <Label htmlFor="inv-threshold" className="text-xs font-medium text-[#171717]">
                      Low-Stock Threshold
                    </Label>
                    <Input
                      id="inv-threshold"
                      type="number"
                      min="0"
                      step="1"
                      value={draftThreshold}
                      disabled={isSaving}
                      onChange={(e) => setDraftThreshold(e.target.value)}
                      className="h-9 text-sm tabular-nums bg-white border-[#EAE8E2] max-w-[180px]"
                    />
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F0EDE6]">
                  <div>
                    <p className="text-xs font-medium text-[#171717]">Allow Backorders</p>
                    <p className="text-[11px] text-[#77736D]">
                      Allow requests when stock reaches zero
                    </p>
                  </div>
                  <Switch
                    checked={draftBackorders}
                    disabled={isSaving}
                    onCheckedChange={setDraftBackorders}
                    aria-label="Allow Backorders"
                  />
                </div>
              </section>

              {/* Stock Update Controls */}
              <section className="bg-white rounded-xl border border-[#EAE8E2] p-4 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#77736D]">
                  Stock Update
                </h3>

                {!draftTrack ? (
                  <p className="text-xs text-[#77736D] bg-[#FAF9F6] border border-[#EAE8E2] rounded-lg px-3 py-2.5">
                    Stock editing is unavailable while inventory tracking is disabled. Turn on Track
                    Inventory above to set or adjust stock.
                  </p>
                ) : (
                  <>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: "none", label: "Keep Unchanged" },
                          { id: "set", label: "Set Stock" },
                          { id: "adjust", label: "Adjust Stock" },
                        ] as const
                      ).map((opt) => {
                        const active = mode === opt.id
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={isSaving}
                            onClick={() => {
                              setMode(opt.id)
                              setError(null)
                              if (opt.id === "none") {
                                setValueInput("")
                                setReason("")
                              } else if (opt.id === "set" && !valueInput) {
                                setValueInput(String(currentStock))
                              }
                            }}
                            className={cn(
                              "h-8 rounded-lg border text-[11.5px] font-medium transition-colors cursor-pointer px-2",
                              active
                                ? "bg-[#FFF0E8] border-[#E85A24] text-[#D14D1B]"
                                : "bg-white border-[#EAE8E2] text-[#77736D] hover:bg-[#FAF9F6] hover:text-[#171717]"
                            )}
                          >
                            {opt.label}
                          </button>
                        )
                      })}
                    </div>

                    {mode !== "none" && (
                      <div className="space-y-3 pt-1">
                        <div className="space-y-1.5">
                          <Label htmlFor="inv-value" className="text-xs font-medium text-[#171717]">
                            {mode === "set" ? "New Total Quantity" : "Adjustment Amount (+/-)"}
                          </Label>
                          <Input
                            id="inv-value"
                            type="number"
                            step="1"
                            min={mode === "set" ? "0" : undefined}
                            value={valueInput}
                            disabled={isSaving}
                            onChange={(e) => setValueInput(e.target.value)}
                            placeholder={mode === "set" ? "0" : "e.g., +25 or -10"}
                            className="h-9 text-sm tabular-nums bg-white border-[#EAE8E2]"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="inv-reason" className="text-xs font-medium text-[#171717]">
                            Reason <span className="text-[#A09B94] font-normal">(Optional)</span>
                          </Label>
                          <Input
                            id="inv-reason"
                            value={reason}
                            disabled={isSaving}
                            onChange={(e) => setReason(e.target.value)}
                            placeholder="e.g., New shipment received / Recount"
                            className="h-9 text-xs bg-white border-[#EAE8E2]"
                          />
                        </div>

                        {previewResult !== null && (
                          <div
                            className={cn(
                              "rounded-lg border px-3 py-2 text-xs flex items-center justify-between",
                              previewResult < 0
                                ? "border-red-200 bg-red-50 text-red-700"
                                : "border-[#EAE8E2] bg-[#FAF9F6] text-[#171717]"
                            )}
                          >
                            <span>
                              Current: <strong className="tabular-nums">{currentStock}</strong>
                              {mode === "adjust" && (
                                <>
                                  {" "}
                                  · Adjustment:{" "}
                                  <strong className="tabular-nums">
                                    {parsedNum >= 0 ? `+${parsedNum}` : parsedNum}
                                  </strong>
                                </>
                              )}
                            </span>
                            <span>
                              Resulting stock:{" "}
                              <strong className="tabular-nums">{previewResult}</strong>
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </section>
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
                disabled={isSaving}
                className="h-9 bg-[#E85A24] hover:bg-[#D14D1B] text-white text-xs font-medium"
              >
                {isSaving ? "Saving..." : "Save Stock"}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      <ConfirmDialog />
    </>
  )
}
