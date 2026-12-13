"use client"

import { useState } from "react"
import Link from "next/link"
import { ChevronDown, Grid3X3, ShieldCheck, Wrench } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import { SidebarHeader } from "./components/sidebar-header"
import { companyInfoItems, legalPolicyItems, type MenuItem } from "../../common"

interface MobileSidebarProps {
  isOpen: boolean
  isLoggedIn: boolean
  userName: string
  onClose: () => void
}

const PRIMARY_DRAWER_LINKS: MenuItem[] = [
  { icon: Grid3X3, label: "All Categories", href: "/categories" },
  { icon: Wrench, label: "Services", href: "/#services-section" },
  { icon: ShieldCheck, label: "Track Quotations", href: "/quotes/track" },
]

// Exclude Contact (already in bottom dock)
const ABOUT_LINKS = companyInfoItems.filter((item) => item.href !== "/contact")

interface DrawerAccordionProps {
  title: string
  items: MenuItem[]
  isOpen: boolean
  onToggle: () => void
  onItemClick: () => void
}

function DrawerAccordion({
  title,
  items,
  isOpen,
  onToggle,
  onItemClick,
}: DrawerAccordionProps) {
  return (
    <div className="border-t border-gray-100">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="w-full flex items-center justify-between px-4 py-3.5 text-sm font-medium text-gray-800 hover:bg-gray-50 transition-colors cursor-pointer"
      >
        <span>{title}</span>
        <ChevronDown
          size={16}
          className={`text-gray-400 transition-transform duration-200 ${
            isOpen ? "rotate-180 text-[#E85A24]" : ""
          }`}
        />
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.ul
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            className="overflow-hidden bg-gray-50/60"
          >
            {items.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onItemClick}
                  className="block px-6 py-2.5 text-sm text-gray-600 hover:text-[#E85A24] transition-colors"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}

export default function MobileSidebar({
  isOpen,
  isLoggedIn,
  userName,
  onClose,
}: MobileSidebarProps) {
  const [openSection, setOpenSection] = useState<"about" | "policies" | null>(null)

  if (!isOpen) return null

  const toggleSection = (key: "about" | "policies") => {
    setOpenSection((prev) => (prev === key ? null : key))
  }

  return (
    <div
      className="fixed inset-0 z-[9999] md:hidden bg-black/50"
      onClick={onClose}
    >
      <div
        className="absolute left-0 top-0 h-full w-72 max-w-[85vw] bg-white shadow-xl flex flex-col overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pt-2 flex-1">
          <SidebarHeader
            isLoggedIn={isLoggedIn}
            userName={userName}
            onClose={onClose}
          />

          {/* Only links NOT already in Bottom Dock or Top Bar */}
          <nav aria-label="Secondary navigation" className="py-1">
            {PRIMARY_DRAWER_LINKS.map((item) => {
              const Icon = item.icon
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onClose}
                  className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-gray-800 hover:bg-gray-50 hover:text-[#E85A24] transition-colors"
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                </Link>
              )
            })}
          </nav>

          {/* Compact Collapsible Accordions */}
          <div className="mt-1 border-b border-gray-100">
            <DrawerAccordion
              title="About Cedar"
              items={ABOUT_LINKS}
              isOpen={openSection === "about"}
              onToggle={() => toggleSection("about")}
              onItemClick={onClose}
            />
            <DrawerAccordion
              title="Policies"
              items={legalPolicyItems}
              isOpen={openSection === "policies"}
              onToggle={() => toggleSection("policies")}
              onItemClick={onClose}
            />
          </div>
        </div>

        {/* Minimal Social Icon Row */}
        <div className="px-4 py-4 border-t border-gray-100 flex items-center gap-3">
          <a
            href="https://facebook.com/cedarelevators"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Cedar Elevators on Facebook"
            className="w-9 h-9 rounded-full bg-gray-100 hover:bg-blue-600 text-gray-600 hover:text-white flex items-center justify-center transition-colors"
          >
            <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
              <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
            </svg>
          </a>
          <a
            href="https://instagram.com/cedarelevators"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Cedar Elevators on Instagram"
            className="w-9 h-9 rounded-full bg-gray-100 hover:bg-pink-600 text-gray-600 hover:text-white flex items-center justify-center transition-colors"
          >
            <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
              <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
            </svg>
          </a>
          <a
            href="https://wa.me/917871731844"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Cedar Elevators on WhatsApp"
            className="w-9 h-9 rounded-full bg-gray-100 hover:bg-[#25D366] text-gray-600 hover:text-white flex items-center justify-center transition-colors"
          >
            <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
            </svg>
          </a>
        </div>
      </div>
    </div>
  )
}
