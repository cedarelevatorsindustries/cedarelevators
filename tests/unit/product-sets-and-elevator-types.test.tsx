// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi, beforeEach } from 'vitest'
import { cleanup, render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

const mockAddItems = vi.fn().mockResolvedValue({
  success: true,
  addedCount: 2,
  updatedCount: 0,
  skippedInactive: 0,
  count: 2,
})

vi.mock('@/lib/hooks/use-wishlist', () => ({
  useWishlist: () => ({
    items: [],
    count: 0,
    isLoading: false,
    addItem: vi.fn(),
    addItems: mockAddItems,
    removeItem: vi.fn(),
    updateQuantity: vi.fn(),
    toggleItem: vi.fn(),
    isInWishlist: () => false,
    mergeGuestWishlist: vi.fn(),
    clearWishlist: vi.fn(),
    refresh: vi.fn(),
  }),
}))

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}))

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))

import WhatsIncludedSection from '@/modules/products/sections/whats-included-section'
import { ElevatorTypeConfigurationView } from '@/modules/catalog/components/elevator-type-configuration-view'

describe('Product Sets & Elevator Type Bulk Quotation', () => {
  beforeEach(() => {
    mockAddItems.mockClear()
  })

  afterEach(() => {
    cleanup()
  })

  it('renders What\'s Included with mapped products, SKUs, quantities and adds complete set to Quote List', async () => {
    const mockSet: any = {
      id: 'set-1',
      name: 'Door Maintenance Kit',
      slug: 'door-maintenance-kit',
      set_type: 'bundle',
      description: 'Complete door maintenance kit',
      image_url: null,
      status: 'active',
      created_at: '2026-12-09T00:00:00Z',
      updated_at: '2026-12-09T00:00:00Z',
      items: [
        {
          product_id: 'prod-1',
          quantity: 2,
          display_order: 0,
          product: {
            id: 'prod-1',
            name: 'Door Roller',
            slug: 'door-roller',
            sku: 'CED-DR-001',
            thumbnail_url: null,
            price: null,
            compare_at_price: null,
            status: 'active',
            variants: [{ id: 'var-1', name: 'Default', sku: 'CED-DR-001', price: null }],
          },
        },
        {
          product_id: 'prod-2',
          quantity: 3,
          display_order: 1,
          product: {
            id: 'prod-2',
            name: 'Limit Switch',
            slug: 'limit-switch',
            sku: 'CED-SW-002',
            thumbnail_url: null,
            price: null,
            compare_at_price: null,
            status: 'active',
            variants: [],
          },
        },
      ],
    }

    render(<WhatsIncludedSection productSet={mockSet} />)

    expect(screen.getByText("What's Included")).toBeTruthy()
    expect(screen.getByText('Door Roller')).toBeTruthy()
    expect(screen.getByText('Limit Switch')).toBeTruthy()
    expect(screen.getByText('Qty: 2')).toBeTruthy()
    expect(screen.getByText('Qty: 3')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Add Complete Set to Quote List/i }))

    expect(mockAddItems).toHaveBeenCalledTimes(1)
    expect(mockAddItems).toHaveBeenCalledWith([
      {
        product_id: 'prod-1',
        variant_id: 'var-1',
        quantity: 2,
        notes: 'Bundle: Door Maintenance Kit',
      },
      {
        product_id: 'prod-2',
        variant_id: 'prod-2',
        quantity: 3,
        notes: 'Bundle: Door Maintenance Kit',
      },
    ])
  })

  it('selects all Elevator Type products by default, updates label on deselection, and adds only checked items', async () => {
    const activeType = {
      id: 'et-1',
      title: 'Type A Configuration',
      slug: 'type-a',
      description: 'Standard Type A elevator kit',
    }
    const products: any[] = [
      {
        id: 'p-1',
        title: 'Guide Shoe',
        handle: 'guide-shoe',
        description: 'Guide shoe',
        thumbnail: '',
        sku: 'GS-001',
        elevator_type_quantity: 4,
        variants: [{ id: 'v-1' }],
      },
      {
        id: 'p-2',
        title: 'Door Sensor',
        handle: 'door-sensor',
        description: 'Door sensor',
        thumbnail: '',
        sku: 'DS-002',
        elevator_type_quantity: 2,
        variants: [],
      },
    ]

    render(<ElevatorTypeConfigurationView activeType={activeType} products={products} />)

    expect(screen.getByText('2 of 2 selected for quotation. Uncheck any items you do not need.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Add All to Quote List' })).toBeTruthy()

    // Deselect Door Sensor
    const sensorCheckbox = screen.getByLabelText('Include Door Sensor in quotation')
    fireEvent.click(sensorCheckbox)

    expect(screen.getByText('1 of 2 selected for quotation. Uncheck any items you do not need.')).toBeTruthy()
    const addSelectedBtn = screen.getByRole('button', { name: 'Add Selected (1) to Quote List' })
    fireEvent.click(addSelectedBtn)

    expect(mockAddItems).toHaveBeenCalledTimes(1)
    expect(mockAddItems).toHaveBeenCalledWith([
      {
        product_id: 'p-1',
        variant_id: 'v-1',
        quantity: 4,
        notes: 'Elevator Type: Type A Configuration',
      },
    ])
  })
})
