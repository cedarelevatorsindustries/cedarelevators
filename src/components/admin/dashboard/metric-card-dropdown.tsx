"use client"

import { useEffect, useRef } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { ChevronDown, Check } from "lucide-react"
import type { MetricOptionDefinition } from "@/lib/constants/dashboard-metric-groups"
import { cn } from "@/lib/utils"

interface MetricCardDropdownProps {
  label: string
  options: MetricOptionDefinition[]
  selectedId: string
  onSelect: (optionId: string) => void
  isOpen: boolean
  onToggle: () => void
  onClose: () => void
}

export function MetricCardDropdown({
  label,
  options,
  selectedId,
  onSelect,
  isOpen,
  onToggle,
  onClose,
}: MetricCardDropdownProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  // Close on outside click or Escape key
  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose()
      }
    }

    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        onClose()
      }
    }

    document.addEventListener("keydown", handleKeyDown)
    document.addEventListener("mousedown", handleClickOutside)
    return () => {
      document.removeEventListener("keydown", handleKeyDown)
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [isOpen, onClose])

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      {/* Downward chevron trigger button right beside metric title */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          e.preventDefault()
          onToggle()
        }}
        className={cn(
          "inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-[0.06em] text-[#77736D] transition-colors cursor-pointer select-none rounded py-0.5 px-1 -mx-1",
          "hover:text-[#171717] hover:bg-black/5 focus:outline-none focus:ring-1 focus:ring-[#D0CCC2]",
          isOpen && "text-[#171717] bg-black/5"
        )}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={`Select metric for ${label}`}
      >
        <span className="truncate max-w-[140px] sm:max-w-[170px]">{label}</span>
        <ChevronDown
          className={cn(
            "h-3 w-3 text-[#A8A29E] transition-transform duration-200 shrink-0",
            isOpen && "rotate-180 text-[#171717]"
          )}
        />
      </button>

      {/* Floating Dropdown Menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -4 }}
            transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
            className={cn(
              "absolute top-[calc(100%+6px)] left-0 z-[100]",
              "w-[230px] sm:w-[250px] max-w-[calc(100vw-32px)]",
              "bg-white rounded-[14px] border border-[#EAE8E2]",
              "shadow-[0_12px_36px_-6px_rgba(0,0,0,0.18),0_4px_12px_rgba(0,0,0,0.06)]",
              "p-1.5 font-sans"
            )}
            role="listbox"
            aria-label="Available metrics"
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onWheel={(e) => e.stopPropagation()}
          >
            <div
              tabIndex={0}
              className="max-h-[220px] overflow-y-auto overscroll-contain py-0.5 space-y-0.5 no-scrollbar focus:outline-none"
              onWheel={(e) => {
                e.stopPropagation()
                const el = e.currentTarget
                el.scrollTop += e.deltaY
              }}
            >
              {options.map((option) => {
                const isSelected = option.id === selectedId
                const OptionIcon = option.icon

                return (
                  <button
                    key={option.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={(e) => {
                      e.stopPropagation()
                      e.preventDefault()
                      onSelect(option.id)
                      onClose()
                    }}
                    className={cn(
                      "w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer group",
                      isSelected
                        ? "bg-[#FAF9F5] text-[#171717] font-semibold"
                        : "text-[#57534E] hover:bg-[#F5F4F0] hover:text-[#171717]"
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <OptionIcon
                        className={cn(
                          "h-3.5 w-3.5 shrink-0 transition-colors",
                          isSelected
                            ? "text-[#E85A24]"
                            : "text-[#8E8B85] group-hover:text-[#171717]"
                        )}
                      />
                      <div className="min-w-0">
                        <span className="block text-[12px] truncate leading-tight">
                          {option.dropdownLabel}
                        </span>
                        <span className="block text-[10px] text-[#A8A29E] truncate leading-tight font-normal mt-0.5">
                          {option.description}
                        </span>
                      </div>
                    </div>

                    {isSelected && (
                      <Check className="h-3.5 w-3.5 text-[#E85A24] shrink-0 ml-1" />
                    )}
                  </button>
                )
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
