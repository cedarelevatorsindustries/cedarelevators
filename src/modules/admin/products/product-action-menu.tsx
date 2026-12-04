"use client"

import Link from "next/link"
import {
  MoreHorizontal,
  Eye,
  Edit,
  ExternalLink,
  Trash2,
  Power,
  PowerOff,
} from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { Product } from "@/lib/types/products"

interface ProductActionMenuProps {
  product: Product
  canEdit: boolean
  canDelete: boolean
  isMutating?: boolean
  onToggleStatus: (product: Product) => void
  onDelete: (product: Product) => void
}

export function ProductActionMenu({
  product,
  canEdit,
  canDelete,
  isMutating = false,
  onToggleStatus,
  onDelete,
}: ProductActionMenuProps) {
  const isActive = product.status === "active"

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={isMutating}
          aria-label={`Actions for ${product.name}`}
          className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-transparent text-[#77736D] hover:text-[#171717] hover:bg-[#F5F4F2] hover:border-[#EAE8E2] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E85A24]/30 disabled:opacity-50"
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-48 bg-white border border-[#EAE8E2] rounded-xl shadow-md p-1"
      >
        <DropdownMenuItem asChild className="cursor-pointer rounded-lg text-xs text-[#171717]">
          <Link href={`/admin/products/${product.id}`} className="flex items-center gap-2">
            <Eye className="w-3.5 h-3.5 text-[#77736D]" />
            <span>View Product</span>
          </Link>
        </DropdownMenuItem>

        {canEdit && (
          <DropdownMenuItem asChild className="cursor-pointer rounded-lg text-xs text-[#171717]">
            <Link href={`/admin/products/${product.id}/edit`} className="flex items-center gap-2">
              <Edit className="w-3.5 h-3.5 text-[#77736D]" />
              <span>Edit Product</span>
            </Link>
          </DropdownMenuItem>
        )}

        {product.slug && (
          <DropdownMenuItem asChild className="cursor-pointer rounded-lg text-xs text-[#171717]">
            <Link
              href={`/products/${product.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#77736D]" />
              <span>Preview Storefront</span>
            </Link>
          </DropdownMenuItem>
        )}

        {canEdit && (
          <>
            <DropdownMenuSeparator className="bg-[#F0EDE6] my-1" />
            <DropdownMenuItem
              onClick={() => onToggleStatus(product)}
              className="cursor-pointer rounded-lg text-xs text-[#171717] flex items-center gap-2"
            >
              {isActive ? (
                <>
                  <PowerOff className="w-3.5 h-3.5 text-[#77736D]" />
                  <span>Move to Draft</span>
                </>
              ) : (
                <>
                  <Power className="w-3.5 h-3.5 text-[#238A62]" />
                  <span>Set Active</span>
                </>
              )}
            </DropdownMenuItem>
          </>
        )}

        {canDelete && (
          <>
            <DropdownMenuSeparator className="bg-[#F0EDE6] my-1" />
            <DropdownMenuItem
              onClick={() => onDelete(product)}
              className="cursor-pointer rounded-lg text-xs text-[#C84B42] focus:text-[#C84B42] focus:bg-[#FEF2F2] flex items-center gap-2"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Product</span>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
