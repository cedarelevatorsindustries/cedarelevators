// @vitest-environment happy-dom
import React from 'react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { CopyableSku } from '@/components/common/copyable-sku'

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

describe('CopyableSku Component (RTL)', () => {
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('renders SKU text and copies to clipboard on click', () => {
    const writeText = vi.fn()
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })

    render(<CopyableSku sku="JC-001" label="SKU" pill />)

    expect(screen.getByText('JC-001')).toBeInTheDocument()
    const copyBtn = screen.getByRole('button', { name: /Copy SKU JC-001/i })
    fireEvent.click(copyBtn)

    expect(writeText).toHaveBeenCalledWith('JC-001')
  })

  it('renders fallback dash when SKU is null or empty', () => {
    render(<CopyableSku sku={null} fallback="N/A" />)
    expect(screen.getByText('N/A')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
