"use client"

import { useState } from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"

interface CollapsibleEditorCardProps {
  title: string
  subtitle?: string
  summary?: string
  defaultOpen?: boolean
  errorCount?: number
  headerAction?: React.ReactNode
  children: React.ReactNode
  className?: string
  id?: string
}

export function CollapsibleEditorCard({
  title,
  subtitle,
  summary,
  defaultOpen = true,
  errorCount = 0,
  headerAction,
  children,
  className,
  id,
}: CollapsibleEditorCardProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen)

  return (
    <section
      id={id}
      className={cn(
        "bg-white rounded-xl border border-[#EAE8E2] overflow-hidden",
        errorCount > 0 && "border-red-300",
        className
      )}
    >
      <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[#F0EDE6]/80">
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          className="flex-1 flex items-center justify-between gap-3 text-left group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E85A24]/40 rounded-md py-0.5"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-semibold text-[#171717] group-hover:text-[#E85A24] transition-colors">
                {title}
              </h2>
              {summary && (
                <span className="text-[11px] font-medium text-[#6B6760] bg-[#FAF9F6] border border-[#EAE8E2] px-2 py-0.5 rounded-full">
                  {summary}
                </span>
              )}
              {errorCount > 0 && (
                <span className="text-[11px] font-medium text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">
                  {errorCount} {errorCount === 1 ? "issue" : "issues"}
                </span>
              )}
            </div>
            {subtitle && (
              <p className="text-xs text-[#77736D] mt-0.5 line-clamp-1">{subtitle}</p>
            )}
          </div>
          <ChevronDown
            className={cn(
              "w-4 h-4 text-[#77736D] shrink-0 transition-transform duration-200",
              isOpen && "rotate-180"
            )}
          />
        </button>

        {headerAction && <div className="shrink-0">{headerAction}</div>}
      </div>

      <div className={cn("transition-all duration-200", isOpen ? "block" : "hidden")}>
        <div className="p-5">{children}</div>
      </div>
    </section>
  )
}
