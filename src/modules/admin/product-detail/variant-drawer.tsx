"use client"

import { useState } from "react"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { useConfirmDialog } from "@/hooks/use-confirm-dialog"
import { VariantForm } from "./variant-form"

interface VariantDrawerProps {
  open: boolean
  mode: "create" | "edit"
  productId: string
  productName: string
  variant?: any | null
  productTrackInventory: boolean
  productLowStockThreshold: number
  productAllowBackorders: boolean
  canDelete?: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: (variant: any, action: "create" | "edit" | "delete") => void
}

export function VariantDrawer({
  open,
  mode,
  productId,
  productName,
  variant,
  productTrackInventory,
  productLowStockThreshold,
  productAllowBackorders,
  canDelete = false,
  onOpenChange,
  onSuccess,
}: VariantDrawerProps) {
  const [isDirty, setIsDirty] = useState(false)
  const { confirm, ConfirmDialog } = useConfirmDialog()

  const requestClose = async () => {
    if (isDirty) {
      const discard = await confirm({
        title: "Discard unsaved changes?",
        description: "You have unsaved variant changes that will be lost if you close this drawer.",
        confirmText: "Discard",
        cancelText: "Keep Editing",
      })
      if (!discard) return
    }
    setIsDirty(false)
    onOpenChange(false)
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      void requestClose()
    } else {
      onOpenChange(true)
    }
  }

  return (
    <>
      <Sheet open={open} onOpenChange={handleOpenChange}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-[500px] p-0 gap-0 bg-white border-l border-[#EAE8E2] flex flex-col h-full"
        >
          <SheetHeader className="shrink-0 px-5 py-4 border-b border-[#EAE8E2] bg-white">
            <SheetTitle className="text-base font-semibold text-[#171717]">
              {mode === "create" ? "Add Variant" : "Edit Variant"}
            </SheetTitle>
            <SheetDescription className="text-xs text-[#77736D] truncate">
              {productName}
            </SheetDescription>
          </SheetHeader>

          <VariantForm
            key={`${mode}-${variant?.id || "new"}`}
            mode={mode}
            productId={productId}
            variant={variant}
            productTrackInventory={productTrackInventory}
            productLowStockThreshold={productLowStockThreshold}
            productAllowBackorders={productAllowBackorders}
            canDelete={canDelete}
            onDirtyChange={setIsDirty}
            onCancel={() => void requestClose()}
            onSuccess={(savedVariant, action) => {
              setIsDirty(false)
              onSuccess(savedVariant, action)
              onOpenChange(false)
            }}
          />
        </SheetContent>
      </Sheet>

      <ConfirmDialog />
    </>
  )
}
