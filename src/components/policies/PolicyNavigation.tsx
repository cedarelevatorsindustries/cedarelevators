"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"

interface PolicyNavigationProps {
    className?: string
}

const POLICIES = [
    { label: "Privacy Policy", shortLabel: "Privacy", href: "/privacy" },
    { label: "Terms & Conditions", shortLabel: "Terms", href: "/terms" },
    { label: "Return Policy", shortLabel: "Returns", href: "/return-policy" },
    { label: "Shipping Policy", shortLabel: "Shipping", href: "/shipping-policy" },
]

export function PolicyNavigation({ className }: PolicyNavigationProps) {
    const pathname = usePathname()

    return (
        <div className={cn("flex justify-center items-center gap-1.5 sm:gap-2 flex-nowrap overflow-x-auto no-scrollbar", className)}>
            {POLICIES.map((policy) => {
                const isActive = pathname === policy.href
                return (
                    <Link
                        key={policy.href}
                        href={policy.href}
                        className={cn(
                            "px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-full text-[11px] sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors",
                            isActive
                                ? "bg-orange-600 text-white"
                                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                        )}
                    >
                        <span className="sm:hidden">{policy.shortLabel}</span>
                        <span className="hidden sm:inline">{policy.label}</span>
                    </Link>
                )
            })}
        </div>
    )
}
