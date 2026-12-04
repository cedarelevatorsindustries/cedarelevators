"use client"

import { useMemo, useState } from "react"
import { Check, ChevronDown, Search, X } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

export interface FilterOptionItem {
  id: string
  label: string
}

interface SearchableFilterSelectProps {
  label: string
  placeholder: string
  value: string
  options: FilterOptionItem[]
  onChange: (value: string) => void
  disabled?: boolean
}

export function SearchableFilterSelect({
  label,
  placeholder,
  value,
  options,
  onChange,
  disabled = false,
}: SearchableFilterSelectProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")

  const selectedOption = useMemo(
    () => options.find((opt) => opt.id === value) || null,
    [options, value]
  )

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter((opt) => opt.label.toLowerCase().includes(q))
  }, [options, query])

  const handleSelect = (nextValue: string) => {
    onChange(nextValue)
    setOpen(false)
    setQuery("")
  }

  return (
    <div className="space-y-1.5">
      <span className="block text-[11px] font-medium uppercase tracking-wider text-[#77736D]">
        {label}
      </span>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            disabled={disabled}
            aria-expanded={open}
            aria-label={`Filter by ${label}`}
            className={cn(
              "w-full h-9 px-3 rounded-lg border text-left text-xs flex items-center justify-between gap-2 transition-colors bg-white",
              value !== "all"
                ? "border-[#E85A24]/60 text-[#171717] font-medium"
                : "border-[#EAE8E2] text-[#77736D] hover:border-[#DCD8CE]",
              disabled && "opacity-50 cursor-not-allowed"
            )}
          >
            <span className="truncate">
              {selectedOption ? selectedOption.label : placeholder}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#A09B94] shrink-0" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-[240px] p-2 bg-white border border-[#EAE8E2] rounded-xl shadow-md"
        >
          {options.length > 5 && (
            <div className="relative mb-2">
              <Search className="w-3.5 h-3.5 text-[#A09B94] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search ${label.toLowerCase()}...`}
                className="h-8 pl-8 pr-7 text-xs bg-[#FAF9F6] border-[#EAE8E2]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear filter search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#A09B94] hover:text-[#171717]"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          )}

          <div className="max-h-56 overflow-y-auto space-y-0.5">
            <button
              type="button"
              onClick={() => handleSelect("all")}
              className={cn(
                "w-full px-2.5 py-1.5 rounded-md text-xs flex items-center justify-between text-left transition-colors",
                value === "all"
                  ? "bg-[#FFF0E8] text-[#D14D1B] font-medium"
                  : "text-[#171717] hover:bg-[#F9F8F5]"
              )}
            >
              <span className="truncate">{placeholder}</span>
              {value === "all" && <Check className="w-3.5 h-3.5 shrink-0" />}
            </button>

            {filteredOptions.length === 0 ? (
              <p className="px-2.5 py-3 text-xs text-[#A09B94] text-center">
                No matching options
              </p>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = opt.id === value
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelect(opt.id)}
                    className={cn(
                      "w-full px-2.5 py-1.5 rounded-md text-xs flex items-center justify-between gap-2 text-left transition-colors",
                      isSelected
                        ? "bg-[#FFF0E8] text-[#D14D1B] font-medium"
                        : "text-[#171717] hover:bg-[#F9F8F5]"
                    )}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                )
              })
            )}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}
