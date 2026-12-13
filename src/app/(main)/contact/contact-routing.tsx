"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowRight, Mail } from "lucide-react"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import { CEDAR_CONTACT } from "@/lib/config/contact"

type Department = "quotation" | "services" | "track" | "technical"

const DEPARTMENTS: Record<
    Department,
    {
        label: string
        desc: string
        href: string
        ctaLabel: string
        isExternal?: boolean
    }
> = {
    quotation: {
        label: "Product Quotation",
        desc: "Request a quotation for individual elevator components or complete project lists.",
        href: "/quotes/new",
        ctaLabel: "Request a Quote",
    },
    services: {
        label: "Lift Shaft & Services",
        desc: "Explore civil work, waterproofing, electrical, earthing, and steel structure services.",
        href: "/#services-section",
        ctaLabel: "Explore Services",
    },
    track: {
        label: "Track Existing Quotation",
        desc: "Check the status of a quotation request you have already submitted.",
        href: "/quotes/track",
        ctaLabel: "Track Quotation",
    },
    technical: {
        label: "Technical / General Support",
        desc: "Email our team directly for product compatibility, drawings, or general questions.",
        href: CEDAR_CONTACT.emailHref,
        ctaLabel: CEDAR_CONTACT.email,
        isExternal: true,
    },
}

export function ContactRouting() {
    const [dept, setDept] = useState<Department | "">("")
    const selected = dept ? DEPARTMENTS[dept] : null

    return (
        <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-900">
                Connect with the right team
            </h3>
            <div className="space-y-3">
                <Select onValueChange={(val) => setDept(val as Department)}>
                    <SelectTrigger
                        aria-label="Select support topic"
                        className="w-full bg-white h-11 border-gray-200 focus:ring-[#E85A24]/25 focus:border-[#E85A24]"
                    >
                        <SelectValue placeholder="What do you need help with?" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="quotation">Product Quotation</SelectItem>
                        <SelectItem value="services">Lift Shaft &amp; Services</SelectItem>
                        <SelectItem value="track">Track Existing Quotation</SelectItem>
                        <SelectItem value="technical">Technical / General Support</SelectItem>
                    </SelectContent>
                </Select>

                {selected && (
                    <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-4 space-y-3 animate-in fade-in slide-in-from-top-1 duration-200">
                        <p className="text-sm text-gray-600 leading-relaxed">
                            {selected.desc}
                        </p>
                        {selected.isExternal ? (
                            <a
                                href={selected.href}
                                className="inline-flex items-center gap-2 text-sm font-medium text-[#E85A24] hover:text-[#C2410C] transition-colors"
                            >
                                <Mail size={15} />
                                <span>{selected.ctaLabel}</span>
                            </a>
                        ) : (
                            <Link
                                href={selected.href}
                                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#E85A24] hover:text-[#C2410C] transition-colors"
                            >
                                <span>{selected.ctaLabel}</span>
                                <ArrowRight size={15} />
                            </Link>
                        )}
                    </div>
                )}
            </div>
        </div>
    )
}
