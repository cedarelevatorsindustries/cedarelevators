"use client"

import { Users, Mail, ShieldCheck } from "lucide-react"

interface TeamMetricsStripProps {
  activeMembersCount: number
  validPendingInvitesCount: number
  supportedRolesCount: number
  isLoading?: boolean
}

export function TeamMetricsStrip({
  activeMembersCount,
  validPendingInvitesCount,
  supportedRolesCount,
  isLoading = false,
}: TeamMetricsStripProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        {[1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="rounded-xl border border-[#EAE8E2] bg-white px-4 py-3.5 flex items-center justify-between gap-3 animate-pulse"
          >
            <div className="space-y-2">
              <div className="h-3 w-24 rounded bg-[#EAE8E2]" />
              <div className="h-6 w-10 rounded bg-[#E2DFD7]" />
            </div>
            <div className="h-9 w-9 rounded-lg bg-[#F5F3EE]" />
          </div>
        ))}
      </div>
    )
  }

  const cards = [
    {
      label: "Team Members",
      value: activeMembersCount,
      sublabel: "Active accounts",
      icon: Users,
    },
    {
      label: "Pending Invitations",
      value: validPendingInvitesCount,
      sublabel: "Awaiting acceptance",
      icon: Mail,
    },
    {
      label: "Access Roles",
      value: supportedRolesCount,
      sublabel: "Configured role tiers",
      icon: ShieldCheck,
    },
  ]

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
      {cards.map((card) => {
        const Icon = card.icon
        return (
          <div
            key={card.label}
            className="rounded-xl border border-[#EAE8E2] bg-white px-4 py-3.5 flex items-center justify-between gap-3 shadow-[0_1px_2px_rgba(23,23,23,0.03)]"
          >
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#6B6760] truncate">
                {card.label}
              </p>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-xl font-medium tracking-tight text-[#171717] tabular-nums">
                  {card.value}
                </span>
                <span className="text-[11px] text-[#8E8B85] truncate">
                  {card.sublabel}
                </span>
              </div>
            </div>
            <div className="h-9 w-9 rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] text-[#E85A24] flex items-center justify-center shrink-0">
              <Icon className="w-4 h-4" />
            </div>
          </div>
        )
      })}
    </div>
  )
}
