'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import type { ServiceFaqItem } from '@/lib/data/service-content'

interface ServiceFaqAccordionProps {
  items: ServiceFaqItem[]
}

export function ServiceFaqAccordion({ items }: ServiceFaqAccordionProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(0)

  if (!items || items.length === 0) {
    return null
  }

  return (
    <div className="w-full divide-y divide-zinc-200 border-t border-b border-zinc-200">
      {items.map((faq, index) => {
        const isOpen = activeIndex === index
        const panelId = `service-faq-panel-${index}`
        const triggerId = `service-faq-trigger-${index}`

        return (
          <div key={faq.question} className="w-full">
            <button
              id={triggerId}
              type="button"
              onClick={() => setActiveIndex(isOpen ? null : index)}
              aria-expanded={isOpen}
              aria-controls={panelId}
              className="w-full py-5 sm:py-6 flex items-center justify-between gap-4 text-left cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85A24]/30"
            >
              <span className="text-base sm:text-lg tracking-[-0.015em] text-zinc-900 group-hover:text-[#E85A24] transition-colors">
                {faq.question}
              </span>
              <Plus
                className={`w-5 h-5 shrink-0 transition-transform duration-200 ${
                  isOpen ? 'rotate-45 text-[#E85A24]' : 'rotate-0 text-zinc-400 group-hover:text-[#E85A24]'
                }`}
                aria-hidden="true"
              />
            </button>

            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  id={panelId}
                  role="region"
                  aria-labelledby={triggerId}
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.25, ease: 'easeInOut' }}
                  className="overflow-hidden"
                >
                  <p className="pb-6 pr-8 text-sm sm:text-base text-zinc-600 leading-relaxed max-w-3xl">
                    {faq.answer}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )
      })}
    </div>
  )
}
