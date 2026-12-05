"use client"

import { useEffect, useMemo, useState } from "react"
import { Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { useConfirmDialog } from "@/hooks/use-confirm-dialog"
import {
  adjustVariantInventory,
  createVariant,
  deleteVariant,
  updateVariant,
} from "@/lib/actions/variants"
import {
  VariantFormFields,
  type VariantFormErrors,
  type VariantFormValues,
} from "./variant-form-fields"

interface VariantFormProps {
  mode: "create" | "edit"
  productId: string
  variant?: any | null
  productTrackInventory: boolean
  productLowStockThreshold: number
  productAllowBackorders: boolean
  canDelete?: boolean
  onDirtyChange?: (dirty: boolean) => void
  onCancel: () => void
  onSuccess: (variant: any, mode: "create" | "edit" | "delete") => void
}

function buildInitialValues(mode: "create" | "edit", variant?: any | null): VariantFormValues {
  if (mode === "edit" && variant) {
    return {
      name: variant.name || "",
      sku: variant.sku || "",
      description:
        typeof variant.options?.description === "string" ? variant.options.description : "",
      imageUrl: typeof variant.image_url === "string" && variant.image_url ? variant.image_url : null,
      price:
        variant.price !== null && variant.price !== undefined ? String(variant.price) : "",
      compareAtPrice:
        variant.compare_at_price !== null && variant.compare_at_price !== undefined
          ? String(variant.compare_at_price)
          : "",
      initialStock:
        variant.inventory_quantity !== null && variant.inventory_quantity !== undefined
          ? String(variant.inventory_quantity)
          : "0",
      stockAdjustMode: "none",
      stockAdjustValue: "",
      stockAdjustReason: "",
      status: variant.status === "active" ? "active" : "inactive",
    }
  }

  return {
    name: "",
    sku: "",
    description: "",
    imageUrl: null,
    price: "",
    compareAtPrice: "",
    initialStock: "0",
    stockAdjustMode: "none",
    stockAdjustValue: "",
    stockAdjustReason: "",
    status: "active",
  }
}

export function VariantForm({
  mode,
  productId,
  variant,
  productTrackInventory,
  productLowStockThreshold,
  productAllowBackorders,
  canDelete = false,
  onDirtyChange,
  onCancel,
  onSuccess,
}: VariantFormProps) {
  const initialValues = useMemo(() => buildInitialValues(mode, variant), [mode, variant])
  const [values, setValues] = useState<VariantFormValues>(initialValues)
  const [errors, setErrors] = useState<VariantFormErrors>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { confirm, ConfirmDialog } = useConfirmDialog()

  useEffect(() => {
    setValues(initialValues)
    setErrors({})
    setServerError(null)
  }, [initialValues])

  const isDirty = useMemo(
    () => JSON.stringify(values) !== JSON.stringify(initialValues),
    [values, initialValues]
  )

  useEffect(() => {
    onDirtyChange?.(isDirty)
  }, [isDirty, onDirtyChange])

  const handleFieldChange = <K extends keyof VariantFormValues>(
    field: K,
    value: VariantFormValues[K]
  ) => {
    setValues((prev) => ({ ...prev, [field]: value }))
    setErrors((prev) => ({ ...prev, [field]: undefined }))
    setServerError(null)
  }

  const validate = (): boolean => {
    const nextErrors: VariantFormErrors = {}

    if (!values.name.trim()) {
      nextErrors.name = "Variant name is required."
    }

    const parsedPrice = Number(values.price)
    if (values.price.trim() === "" || !Number.isFinite(parsedPrice) || parsedPrice < 0) {
      nextErrors.price = "Enter a valid non-negative reference price."
    }

    if (values.compareAtPrice.trim() !== "") {
      const parsedCompare = Number(values.compareAtPrice)
      if (!Number.isFinite(parsedCompare) || parsedCompare < 0) {
        nextErrors.compareAtPrice = "Enter a valid non-negative compare price."
      }
    }

    if (mode === "create" && productTrackInventory) {
      const parsedStock = Number(values.initialStock)
      if (
        values.initialStock.trim() === "" ||
        !Number.isInteger(parsedStock) ||
        parsedStock < 0
      ) {
        nextErrors.initialStock = "Initial stock must be a non-negative whole number."
      }
    }

    if (mode === "edit" && productTrackInventory && values.stockAdjustMode !== "none") {
      const existingQty = Number(variant?.inventory_quantity ?? 0)
      const parsedAdj = Number(values.stockAdjustValue)
      if (values.stockAdjustValue.trim() === "" || !Number.isInteger(parsedAdj)) {
        nextErrors.stockAdjustValue = "Enter a valid whole number."
      } else if (values.stockAdjustMode === "set" && parsedAdj < 0) {
        nextErrors.stockAdjustValue = "Stock quantity cannot be negative."
      } else if (values.stockAdjustMode === "adjust" && existingQty + parsedAdj < 0) {
        nextErrors.stockAdjustValue = `Resulting stock (${existingQty + parsedAdj}) cannot be negative.`
      }
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isSubmitting) return
    if (!validate()) return

    setIsSubmitting(true)
    setServerError(null)

    try {
      if (mode === "create") {
        const result = await createVariant(productId, {
          name: values.name.trim(),
          description: values.description.trim(),
          image_url: values.imageUrl,
          price: Number(values.price),
          compare_at_price:
            values.compareAtPrice.trim() !== "" ? Number(values.compareAtPrice) : null,
          inventory_quantity: productTrackInventory ? Number(values.initialStock) : 0,
          status: values.status,
        })

        if (!result.success) {
          setServerError(result.error || "Failed to create variant.")
          return
        }

        toast.success("Variant created")
        onSuccess(result.data, "create")
      } else if (variant?.id) {
        // 1. Update variant metadata & pricing (never touches inventory_quantity)
        const result = await updateVariant(variant.id, productId, {
          name: values.name.trim(),
          description: values.description.trim(),
          image_url: values.imageUrl,
          price: Number(values.price),
          compare_at_price:
            values.compareAtPrice.trim() !== "" ? Number(values.compareAtPrice) : null,
          status: values.status,
        })

        if (!result.success) {
          setServerError(result.error || "Failed to update variant.")
          return
        }

        let finalVariant = result.data

        // 2. If admin explicitly requested a Set / Adjust stock operation, execute dedicated action
        if (productTrackInventory && values.stockAdjustMode !== "none") {
          const stockRes = await adjustVariantInventory(variant.id, productId, {
            mode: values.stockAdjustMode,
            value: Number(values.stockAdjustValue),
            reason: values.stockAdjustReason.trim(),
          })

          if (!stockRes.success) {
            setServerError(
              stockRes.error || "Variant details saved, but stock adjustment failed."
            )
            return
          }

          if (stockRes.data) {
            finalVariant = stockRes.data
          }
        }

        toast.success("Variant updated")
        onSuccess(finalVariant, "edit")
      }
    } catch (err: any) {
      setServerError(err?.message || "Unexpected error while saving variant.")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDelete = async () => {
    if (mode !== "edit" || !variant?.id || !canDelete || isSubmitting) return

    const confirmed = await confirm({
      title: "Delete Variant",
      description: `Delete "${variant.name || variant.sku}"? If this variant is referenced by historical quotations, it will be deactivated instead.`,
      confirmText: "Confirm",
      cancelText: "Cancel",
    })
    if (!confirmed) return

    setIsSubmitting(true)
    setServerError(null)

    try {
      const result = await deleteVariant(variant.id, productId)
      if (!result.success) {
        setServerError(result.error || "Failed to delete variant.")
        return
      }

      if (result.archived) {
        toast.info(
          result.message ||
            "Variant is referenced by historical quotations and was deactivated instead."
        )
        onSuccess(result.data, "edit")
      } else {
        toast.success("Variant deleted")
        onSuccess(variant, "delete")
      }
    } catch (err: any) {
      setServerError(err?.message || "Unexpected error while deleting variant.")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 bg-[#F7F6F2]">
        {serverError && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
            {serverError}
          </div>
        )}

        <VariantFormFields
          mode={mode}
          values={values}
          errors={errors}
          originalSku={variant?.sku}
          existingStock={Number(variant?.inventory_quantity ?? 0)}
          lastUpdatedAt={variant?.updated_at}
          productTrackInventory={productTrackInventory}
          productLowStockThreshold={productLowStockThreshold}
          productAllowBackorders={productAllowBackorders}
          disabled={isSubmitting}
          onChange={handleFieldChange}
        />
      </div>

      {/* Sticky Drawer Footer */}
      <div className="shrink-0 border-t border-[#EAE8E2] bg-white px-5 py-3.5 flex items-center justify-between gap-2">
        <div>
          {mode === "edit" && canDelete && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isSubmitting}
              onClick={handleDelete}
              className="h-9 px-2.5 text-xs text-red-600 hover:text-red-700 hover:bg-red-50"
            >
              <Trash2 className="w-3.5 h-3.5 mr-1.5" />
              Delete
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isSubmitting}
            onClick={onCancel}
            className="h-9 border-[#EAE8E2] bg-white hover:bg-[#FAF9F6] text-xs font-medium"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={isSubmitting}
            className="h-9 bg-[#E85A24] hover:bg-[#D14D1B] text-white text-xs font-medium"
          >
            {isSubmitting
              ? "Saving..."
              : mode === "create"
                ? "Save Variant"
                : "Save Changes"}
          </Button>
        </div>
      </div>

      <ConfirmDialog />
    </form>
  )
}
