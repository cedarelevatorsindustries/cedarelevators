'use client'
// npm install framer-motion

import { useState, type ComponentType } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Bell } from '@/components/icons/bell'
import { CalendarBlank } from '@/components/icons/calendar-blank'
import { Mail } from '@/components/icons/mail'
import { Search } from '@/components/icons/search'

const SPRING = { type: 'spring' as const, stiffness: 420, damping: 30, mass: 0.7 }

export interface ExpandingTabItem {
  id: string
  label: string
  icon: ComponentType<{ size?: number | string; className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>
}

const DEFAULT_TABS: ExpandingTabItem[] = [
  { id: 'Inbox', label: 'Inbox', icon: Mail },
  { id: 'Calendar', label: 'Calendar', icon: CalendarBlank },
  { id: 'Alerts', label: 'Alerts', icon: Bell },
  { id: 'Search', label: 'Search', icon: Search },
]

export interface ExpandingTabsProps {
  tabs?: ExpandingTabItem[]
  activeTab?: string
  onTabChange?: (tabId: string) => void
  ariaLabel?: string
  inline?: boolean
  className?: string
}

export default function ExpandingTabs({
  tabs = DEFAULT_TABS,
  activeTab: controlledActiveTab,
  onTabChange,
  ariaLabel = 'Mail navigation',
  inline = false,
  className = '',
}: ExpandingTabsProps = {}) {
  const [uncontrolledActiveTab, setUncontrolledActiveTab] = useState(tabs[0]?.id ?? 'Inbox')
  const activeTab = controlledActiveTab ?? uncontrolledActiveTab

  const handleSelect = (id: string) => {
    if (controlledActiveTab === undefined) {
      setUncontrolledActiveTab(id)
    }
    onTabChange?.(id)
  }

  const tablist = (
    <motion.div
      layout
      transition={SPRING}
      role="tablist"
      aria-label={ariaLabel}
      className={`flex max-w-[calc(100vw-1.5rem)] items-center gap-1 rounded-full border border-[#E2DDD4] bg-[#EFECE6]/95 p-1 backdrop-blur-md shadow-[0_10px_28px_rgba(23,23,23,0.10),0_2px_6px_rgba(23,23,23,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] ${className}`}
    >
      {tabs.map((tab) => {
        const Icon = tab.icon
        const isActive = activeTab === tab.id

        return (
          <div key={tab.id} className="group relative flex shrink-0 items-center">
            {!isActive && (
              <span
                role="tooltip"
                className="pointer-events-none absolute bottom-[calc(100%+10px)] left-1/2 -translate-x-1/2 translate-y-1 whitespace-nowrap rounded-lg border border-[#E2DDD4] bg-white px-2.5 py-1.5 text-[12px] font-medium leading-none text-[#171717] opacity-0 shadow-[0_8px_20px_-8px_rgba(0,0,0,0.28)] transition-all duration-150 group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100"
              >
                {tab.label}
              </span>
            )}
            <motion.button
              layout
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={tab.label}
              onClick={() => handleSelect(tab.id)}
              whileHover={isActive ? undefined : { scale: 1.045 }}
              whileTap={{ scale: 0.94 }}
              transition={SPRING}
              className={`relative flex h-9 shrink-0 cursor-pointer items-center justify-start overflow-hidden rounded-full pl-2.5 outline-none focus-visible:ring-2 focus-visible:ring-[#171717]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#EFECE6] ${
                isActive
                  ? 'gap-2 bg-[#171717] pr-3.5 shadow-[0_4px_12px_rgba(23,23,23,0.18),0_1px_2px_rgba(23,23,23,0.08)]'
                  : 'w-9 bg-white hover:bg-gray-50 shadow-[0_1px_2px_rgba(23,23,23,0.05)]'
              }`}
            >
              <motion.span
                animate={{ scale: isActive ? 1.03 : 1, opacity: isActive ? 1 : 0.9 }}
                transition={SPRING}
                className={`flex shrink-0 items-center justify-center transition-colors ${
                  isActive ? 'text-white' : 'text-[#52525B] hover:text-[#171717]'
                }`}
              >
                <Icon size="1.12em" className="h-[17px] w-[17px]" aria-hidden="true" />
              </motion.span>

              <AnimatePresence initial={false}>
                {isActive && (
                  <motion.span
                    layout
                    initial={{ opacity: 0, x: -7 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -7 }}
                    transition={SPRING}
                    className="whitespace-nowrap font-sans text-xs font-semibold tracking-[0.01em] text-white"
                  >
                    {tab.label}
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </div>
        )
      })}
    </motion.div>
  )

  if (inline) {
    return tablist
  }

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-[#E3E3E8] dark:bg-[#0E0E0F]">
      {tablist}
    </div>
  )
}
