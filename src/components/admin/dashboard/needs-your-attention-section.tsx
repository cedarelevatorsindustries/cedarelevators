"use client"

import React from "react"
import Link from "next/link"
import { formatDistanceToNow } from "date-fns"
import {
  AlertCircle,
  Clock,
  Inbox,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  ShieldAlert,
} from "lucide-react"
import { cn } from "@/lib/utils"
import type { DashboardAttentionItem } from "@/lib/actions/admin-dashboard"

interface NeedsYourAttentionSectionProps {
  items: DashboardAttentionItem[]
  isLoading?: boolean
}

export function NeedsYourAttentionSection({
  items,
  isLoading = false,
}: NeedsYourAttentionSectionProps) {
  return (
    <section className="cedar-admin-card flex h-full flex-col p-5 sm:p-6 overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-[#EAE8E2] pb-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFF0E8] text-[#E85A24] shrink-0">
            <Clock className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-[17px] font-semibold tracking-tight text-[#171717] truncate">
                Needs Your Attention
              </h3>
              {!isLoading && items.length > 0 && (
                <span className="inline-flex items-center justify-center h-4.5 min-w-[20px] px-1.5 rounded-full bg-[#FFF0E8] text-[#E85A24] text-[11px] font-bold">
                  {items.length}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[12.5px] text-[#77736D] truncate">
              Operational priority queue awaiting review.
            </p>
          </div>
        </div>

        <Link
          href="/admin/quotes"
          className="inline-flex items-center gap-1 text-xs font-medium text-[#77736D] hover:text-[#171717] transition-colors shrink-0"
        >
          <span>View All</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="pt-3">
        {isLoading ? (
          <div className="space-y-3 py-2">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="flex items-center justify-between p-3.5 rounded-xl border border-[#EAE8E2] animate-pulse bg-white"
              >
                <div className="space-y-1.5 flex-1">
                  <div className="h-3.5 w-48 bg-[#F3F2EE] rounded" />
                  <div className="h-3 w-64 bg-[#F7F6F3] rounded" />
                </div>
                <div className="h-6 w-20 bg-[#F3F2EE] rounded-md" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          /* Clean Empty State */
          <div className="py-8 px-4 flex flex-col items-center justify-center text-center">
            <div className="h-10 w-10 rounded-full bg-[#EAF6F0] flex items-center justify-center text-[#1E7E55] mb-2.5">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <h4 className="text-[14px] font-medium text-[#171717]">
              All caught up!
            </h4>
            <p className="text-xs text-[#77736D] mt-0.5 max-w-[280px]">
              No pending quotation submissions or review bottlenecks require action right now.
            </p>
          </div>
        ) : (
          /* Actionable Item List */
          <div className="divide-y divide-[#F5F4F0]">
            {items.map((item) => {
              const timeAgo = formatDistanceToNow(new Date(item.createdAt), {
                addSuffix: true,
              })

              return (
                <Link
                  key={item.id}
                  href={item.href}
                  className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 px-2 rounded-xl hover:bg-[#FAF9F5] transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={cn(
                        "mt-0.5 flex h-7 w-7 items-center justify-center rounded-lg shrink-0",
                        item.type === "new_submission"
                          ? "bg-[#FFF0E8] text-[#E85A24]"
                          : "bg-[#FEF3C7] text-[#D97706]"
                      )}
                    >
                      {item.type === "new_submission" ? (
                        <Inbox className="h-3.5 w-3.5" />
                      ) : (
                        <Clock className="h-3.5 w-3.5" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-semibold text-[#171717]">
                          {item.quoteNumber}
                        </span>
                        <span className="text-xs text-[#77736D]">·</span>
                        <span className="text-xs font-medium text-[#171717] truncate max-w-[180px]">
                          {item.customerName}
                        </span>
                        {item.companyName && (
                          <span className="text-[11px] text-[#8E8B85] truncate max-w-[150px]">
                            ({item.companyName})
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#77736D] mt-0.5 truncate">
                        {item.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 ml-10 sm:ml-0">
                    <span className="text-[11px] text-[#8E8B85] tabular-nums">
                      {timeAgo}
                    </span>

                    <span
                      className={cn(
                        "px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors",
                        item.badgeVariant === "warning"
                          ? "bg-[#FFF0E8] text-[#E85A24]"
                          : "bg-[#FEF3C7] text-[#D97706]"
                      )}
                    >
                      {item.badgeText}
                    </span>

                    <ChevronRight className="h-4 w-4 text-[#A8A29E] group-hover:text-[#171717] group-hover:translate-x-0.5 transition-all" />
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
