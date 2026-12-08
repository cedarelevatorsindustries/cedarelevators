'use client'

import React, { useState } from 'react'
import { Copy, Check } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

interface CopyableSkuProps {
  sku?: string | null
  label?: string
  size?: 'xs' | 'sm'
  pill?: boolean
  fallback?: string
  className?: string
}

export function CopyableSku({
  sku,
  label,
  size = 'xs',
  pill = false,
  fallback = '—',
  className,
}: CopyableSkuProps) {
  const [copied, setCopied] = useState(false)
  const value = sku?.trim() || ''

  if (!value) {
    return (
      <span className={cn('font-mono text-gray-400', size === 'xs' ? 'text-xs' : 'text-sm', className)}>
        {fallback}
      </span>
    )
  }

  const handleCopy = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    navigator.clipboard?.writeText(value)
    setCopied(true)
    toast.success(`Copied ${value}`)
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 max-w-full',
        pill &&
          'px-2 py-0.5 rounded-md bg-gray-100 border border-gray-200/80 text-gray-700',
        className
      )}
    >
      {label && (
        <span className={cn('text-gray-500 font-sans', size === 'xs' ? 'text-[11px]' : 'text-xs')}>
          {label}
        </span>
      )}
      <span
        className={cn(
          'font-mono font-medium truncate',
          pill ? 'text-gray-800' : 'text-inherit',
          size === 'xs' ? 'text-[11px]' : 'text-xs sm:text-sm'
        )}
        title={value}
      >
        {value}
      </span>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={`Copy SKU ${value}`}
        title={`Copy ${value}`}
        className={cn(
          'inline-flex items-center justify-center rounded text-gray-400 hover:text-gray-700 hover:bg-gray-200/70 transition-colors shrink-0 cursor-pointer',
          size === 'xs' ? 'p-0.5' : 'p-1'
        )}
      >
        {copied ? (
          <Check className={cn(size === 'xs' ? 'w-3 h-3' : 'w-3.5 h-3.5', 'text-emerald-600')} />
        ) : (
          <Copy className={cn(size === 'xs' ? 'w-3 h-3' : 'w-3.5 h-3.5')} />
        )}
      </button>
    </span>
  )
}
