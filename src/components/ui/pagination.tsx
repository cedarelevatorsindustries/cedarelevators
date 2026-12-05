"use client"

import * as React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"

export type PaginationVariant = "admin" | "storefront" | "tracking" | "history"

export interface UnifiedPaginationProps {
  variant?: PaginationVariant
  currentPage: number
  totalPages?: number
  totalItems: number
  itemsPerPage?: number
  onPageChange: (page: number) => void
  onItemsPerPageChange?: (itemsPerPage: number) => void
  pageSizeOptions?: number[]
  itemLabel?: string
  className?: string
}

const DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 50, 100]

function getPageNumbers(currentPage: number, totalPages: number): (number | "ellipsis")[] {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i + 1)
  }

  const pages: (number | "ellipsis")[] = [1]
  const start = Math.max(2, currentPage - 1)
  const end = Math.min(totalPages - 1, currentPage + 1)

  if (start > 2) {
    pages.push("ellipsis")
  }

  for (let i = start; i <= end; i++) {
    pages.push(i)
  }

  if (end < totalPages - 1) {
    pages.push("ellipsis")
  }

  pages.push(totalPages)
  return pages
}

export function UnifiedPagination({
  variant = "admin",
  currentPage,
  totalPages: providedTotalPages,
  totalItems,
  itemsPerPage = 20,
  onPageChange,
  onItemsPerPageChange,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  itemLabel = "results",
  className,
}: UnifiedPaginationProps) {
  const safeItemsPerPage = Math.max(1, itemsPerPage || 20)
  const safeTotalItems = Math.max(0, totalItems || 0)
  const totalPages = Math.max(
    1,
    providedTotalPages && providedTotalPages > 0
      ? providedTotalPages
      : Math.ceil(safeTotalItems / safeItemsPerPage)
  )
  const safeCurrentPage = Math.min(Math.max(1, currentPage || 1), totalPages)

  const startItem = safeTotalItems === 0 ? 0 : (safeCurrentPage - 1) * safeItemsPerPage + 1
  const endItem = safeTotalItems === 0 ? 0 : Math.min(safeCurrentPage * safeItemsPerPage, safeTotalItems)

  const hasMultiplePages = totalPages > 1
  const showNumberedPages = variant === "admin" || variant === "storefront"
  const showPageSizeSelector = variant === "admin" && typeof onItemsPerPageChange === "function"

  // Tracking variant has no item count metadata; hide entirely on single page
  if (variant === "tracking" && !hasMultiplePages) {
    return null
  }

  const goToPage = (page: number) => {
    const next = Math.min(Math.max(1, page), totalPages)
    if (next !== safeCurrentPage) {
      onPageChange(next)
    }
  }

  const countText =
    safeTotalItems === 0 ? (
      <>
        Showing <span className="font-medium text-[#171717]">0</span> {itemLabel}
      </>
    ) : (
      <>
        Showing{" "}
        <span className="font-medium text-[#171717] tabular-nums">
          {startItem}–{endItem}
        </span>{" "}
        of{" "}
        <span className="font-medium text-[#171717] tabular-nums">
          {safeTotalItems.toLocaleString()}
        </span>{" "}
        {itemLabel}
      </>
    )

  const pageNumbers = showNumberedPages && hasMultiplePages
    ? getPageNumbers(safeCurrentPage, totalPages)
    : []

  return (
    <nav
      aria-label="Pagination"
      className={cn(
        "flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 sm:px-5 py-3.5 bg-white border-t border-[#EAE8E2]",
        className
      )}
    >
      {/* Left Metadata */}
      <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs text-[#77736D]">
        {variant === "tracking" ? (
          <span className="tabular-nums">
            Page <span className="font-medium text-[#171717]">{safeCurrentPage}</span> of{" "}
            <span className="font-medium text-[#171717]">{totalPages}</span>
          </span>
        ) : (
          <p>{countText}</p>
        )}

        {showPageSizeSelector && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#77736D]">Show</span>
            <div className="w-[74px]">
              <Select
                value={String(safeItemsPerPage)}
                onValueChange={(value) => {
                  const nextSize = Number(value)
                  if (!Number.isNaN(nextSize) && nextSize > 0) {
                    onItemsPerPageChange(nextSize)
                  }
                }}
              >
                <SelectTrigger size="sm" aria-label="Items per page" className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {pageSizeOptions.map((size) => (
                    <SelectItem key={size} value={String(size)}>
                      {size}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}
      </div>

      {/* Right Navigation Controls */}
      {hasMultiplePages && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => goToPage(safeCurrentPage - 1)}
            disabled={safeCurrentPage <= 1}
            aria-label="Previous page"
            className="inline-flex items-center gap-1 h-8 sm:h-9 px-3 rounded-full border border-[#EAE8E2] bg-white text-xs font-medium text-[#171717] transition-colors hover:bg-[#FAF9F6] hover:border-[#D4895A] disabled:opacity-45 disabled:pointer-events-none cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>Previous</span>
          </button>

          {showNumberedPages && (
            <div className="flex items-center gap-1">
              {pageNumbers.map((page, index) => {
                if (page === "ellipsis") {
                  return (
                    <span
                      key={`ellipsis-${index}`}
                      aria-hidden="true"
                      className="px-1.5 text-xs text-[#A09B94] select-none"
                    >
                      …
                    </span>
                  )
                }

                const isActive = page === safeCurrentPage
                return (
                  <button
                    key={page}
                    type="button"
                    onClick={() => goToPage(page)}
                    aria-label={`Page ${page}`}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "inline-flex items-center justify-center h-8 w-8 sm:h-9 sm:w-9 rounded-full text-xs font-medium transition-colors cursor-pointer tabular-nums",
                      isActive
                        ? "bg-[#E85A24] text-white border border-[#E85A24]"
                        : "bg-white text-[#171717] border border-[#EAE8E2] hover:bg-[#FAF9F6] hover:border-[#D4895A]"
                    )}
                  >
                    {page}
                  </button>
                )
              })}
            </div>
          )}

          <button
            type="button"
            onClick={() => goToPage(safeCurrentPage + 1)}
            disabled={safeCurrentPage >= totalPages}
            aria-label="Next page"
            className="inline-flex items-center gap-1 h-8 sm:h-9 px-3 rounded-full border border-[#EAE8E2] bg-white text-xs font-medium text-[#171717] transition-colors hover:bg-[#FAF9F6] hover:border-[#D4895A] disabled:opacity-45 disabled:pointer-events-none cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </nav>
  )
}

export interface PaginationProps extends Omit<UnifiedPaginationProps, "variant"> {
  variant?: PaginationVariant
}

export function Pagination({ variant = "admin", ...props }: PaginationProps) {
  return <UnifiedPagination variant={variant} {...props} />
}
