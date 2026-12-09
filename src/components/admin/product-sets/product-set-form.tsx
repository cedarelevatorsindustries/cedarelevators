'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Loader2,
  Package,
  Plus,
  Save,
  Search,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { CatalogMediaField } from '@/components/admin/catalog/editor/catalog-media-field'
import {
  createProductSet,
  searchCatalogProductsForSet,
  updateProductSet,
} from '@/lib/actions/product-sets'
import type {
  ProductSetItem,
  ProductSetStatus,
  ProductSetType,
  ProductSetWithItems,
} from '@/lib/types/product-sets'
import { getOptimizedImageUrl } from '@/lib/media/image-url'

function toSetSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

interface ProductSetFormProps {
  initialSet?: ProductSetWithItems | null
}

export function ProductSetForm({ initialSet }: ProductSetFormProps) {
  const router = useRouter()
  const isEdit = Boolean(initialSet?.id)

  const [name, setName] = useState(initialSet?.name || '')
  const [slug, setSlug] = useState(initialSet?.slug || '')
  const [sku, setSku] = useState(initialSet?.sku || '')
  const [slugTouched, setSlugTouched] = useState(Boolean(initialSet?.slug))
  const [setType, setSetType] = useState<ProductSetType>(initialSet?.set_type || 'bundle')
  const [description, setDescription] = useState(initialSet?.description || '')
  const [imageUrl, setImageUrl] = useState(initialSet?.image_url || '')
  const [status, setStatus] = useState<ProductSetStatus>(initialSet?.status || 'active')
  const [items, setItems] = useState<ProductSetItem[]>(initialSet?.items || [])

  const [productSearch, setProductSearch] = useState('')
  const [searchResults, setSearchResults] = useState<any[]>([])
  const [searching, setSearching] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const timer = setTimeout(async () => {
      setSearching(true)
      const res = await searchCatalogProductsForSet(productSearch)
      if (res.success) {
        setSearchResults(res.products)
      }
      setSearching(false)
    }, 220)
    return () => clearTimeout(timer)
  }, [productSearch])

  const handleNameChange = (val: string) => {
    setName(val)
    if (!slugTouched && !isEdit) {
      setSlug(toSetSlug(val))
    }
  }

  const handleAddProduct = (prod: any) => {
    if (items.some((i) => i.product_id === prod.id)) {
      toast.info(`"${prod.name}" is already in this set`)
      return
    }
    setItems((prev) => [
      ...prev,
      {
        product_id: prod.id,
        quantity: 1,
        display_order: prev.length,
        product: {
          id: prod.id,
          name: prod.name,
          slug: prod.slug,
          sku: prod.sku ?? null,
          thumbnail_url: prod.thumbnail_url ?? null,
          price: prod.price ?? null,
          compare_at_price: null,
          status: prod.status,
        },
      },
    ])
  }

  const handleQuantityChange = (productId: string, rawVal: string) => {
    const qty = Math.max(1, Math.min(10000, Math.floor(Number(rawVal) || 1)))
    setItems((prev) =>
      prev.map((item) => (item.product_id === productId ? { ...item, quantity: qty } : item))
    )
  }

  const handleMove = (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= items.length) return
    setItems((prev) => {
      const next = [...prev]
      const [moved] = next.splice(index, 1)
      next.splice(target, 0, moved)
      return next.map((item, idx) => ({ ...item, display_order: idx }))
    })
  }

  const handleRemove = (productId: string) => {
    setItems((prev) =>
      prev.filter((item) => item.product_id !== productId).map((item, idx) => ({ ...item, display_order: idx }))
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!name.trim()) {
      toast.error('Set name is required.')
      return
    }
    if (!slug.trim()) {
      toast.error('URL slug is required.')
      return
    }
    if (items.length === 0) {
      toast.error('Add at least one existing product to this set.')
      return
    }

    setSaving(true)
    const payload = {
      name: name.trim(),
      slug: toSetSlug(slug),
      sku: sku.trim().toUpperCase(),
      set_type: setType,
      description: description.trim(),
      image_url: imageUrl.trim(),
      status,
      items: items.map((item, idx) => ({
        product_id: item.product_id,
        quantity: Math.max(1, Math.floor(Number(item.quantity) || 1)),
        display_order: idx,
      })),
    }

    const res = isEdit && initialSet?.id
      ? await updateProductSet(initialSet.id, payload)
      : await createProductSet(payload)

    setSaving(false)

    if (!res.success) {
      toast.error(res.error || 'Failed to save product set')
      return
    }

    toast.success(isEdit ? 'Product set updated' : 'Product set created')
    router.push('/admin/product-sets')
    router.refresh()
  }

  const selectedIds = new Set(items.map((i) => i.product_id))

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-6xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            href="/admin/product-sets"
            className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-900 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Product Sets
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight text-gray-900">
            {isEdit ? `Edit ${initialSet?.name}` : 'Create Product Set'}
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Combine existing catalogue products into a Product Bundle or Component Set.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push('/admin/product-sets')}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={saving}
            className="bg-orange-600 hover:bg-orange-700 text-white"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="w-4 h-4 mr-1.5" />
                {isEdit ? 'Save Changes' : 'Create Set'}
              </>
            )}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left 2 Columns */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="border-gray-200 bg-white shadow-2xs rounded-xl">
            <CardHeader className="pb-4">
              <CardTitle className="text-base font-semibold text-gray-900">
                Basic Information
              </CardTitle>
              <CardDescription className="text-xs text-gray-500">
                Configure the set type, customer-facing name, slug, and representative image.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="set-name" className="text-xs font-medium text-gray-700">
                    Set Name <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="set-name"
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="e.g., Door Maintenance Kit"
                    disabled={saving}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="set-slug" className="text-xs font-medium text-gray-700">
                    URL Slug <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="set-slug"
                    value={slug}
                    onChange={(e) => {
                      setSlugTouched(true)
                      setSlug(toSetSlug(e.target.value))
                    }}
                    placeholder="door-maintenance-kit"
                    className="font-mono text-sm"
                    disabled={saving}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="set-sku" className="text-xs font-medium text-gray-700">
                  Set SKU <span className="text-gray-400 font-normal">(auto-generated if left blank)</span>
                </Label>
                <Input
                  id="set-sku"
                  value={sku}
                  onChange={(e) => setSku(e.target.value.toUpperCase())}
                  placeholder={setType === 'bundle' ? 'CED-BND-001' : 'CED-SET-001'}
                  className="font-mono text-sm max-w-xs"
                  disabled={saving}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-gray-700">
                  Set Type <span className="text-red-500">*</span>
                </Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setSetType('bundle')}
                    disabled={saving}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      setType === 'bundle'
                        ? 'border-orange-500 bg-orange-50/70'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <p className="text-sm font-medium text-gray-900">Product Bundle</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Combines multiple existing products into one package.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSetType('component_set')}
                    disabled={saving}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      setType === 'component_set'
                        ? 'border-orange-500 bg-orange-50/70'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <p className="text-sm font-medium text-gray-900">Component Set</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      One representative kit image mapped to individual components.
                    </p>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="set-description" className="text-xs font-medium text-gray-700">
                  Description
                </Label>
                <Textarea
                  id="set-description"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe what this bundle or component set is used for..."
                  disabled={saving}
                />
              </div>

              <CatalogMediaField
                id="product-set-image"
                label="Representative Image"
                helperText="Shown as the primary image on the Product Set page."
                variant="thumbnail"
                value={imageUrl}
                mediaCategory="product-main"
                entitySlug={slug || toSetSlug(name) || 'product-set'}
                assetName="set-cover"
                disabled={saving}
                onChange={setImageUrl}
              />
            </CardContent>
          </Card>

          {/* Included Products */}
          <Card className="border-gray-200 bg-white shadow-2xs rounded-xl">
            <CardHeader className="pb-4">
              <CardTitle className="text-base font-semibold text-gray-900">
                Included Products ({items.length})
              </CardTitle>
              <CardDescription className="text-xs text-gray-500">
                Search existing products, set quantities, and arrange display order. Duplicate products are prevented.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Product Search Picker */}
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Search existing Cedar products by name or SKU..."
                    className="pl-9 h-9"
                    disabled={saving}
                  />
                </div>

                <div className="border border-gray-200 rounded-lg max-h-56 overflow-y-auto divide-y divide-gray-100">
                  {searching ? (
                    <div className="p-4 text-xs text-gray-500 flex items-center gap-2">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Searching catalogue...
                    </div>
                  ) : searchResults.length === 0 ? (
                    <div className="p-4 text-xs text-gray-500">No matching products found.</div>
                  ) : (
                    searchResults.map((prod) => {
                      const alreadyAdded = selectedIds.has(prod.id)
                      return (
                        <div
                          key={prod.id}
                          className="flex items-center justify-between gap-3 px-3 py-2 hover:bg-gray-50"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded bg-gray-100 overflow-hidden shrink-0 flex items-center justify-center">
                              {prod.thumbnail_url ? (
                                <img
                                  src={getOptimizedImageUrl(prod.thumbnail_url, 'thumbnail') || prod.thumbnail_url}
                                  alt={prod.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <Package className="w-4 h-4 text-gray-400" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-gray-900 truncate">{prod.name}</p>
                              <p className="text-[11px] text-gray-500 font-mono truncate">
                                {prod.sku || 'No SKU'} • {prod.status}
                              </p>
                            </div>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant={alreadyAdded ? 'outline' : 'secondary'}
                            disabled={alreadyAdded || saving}
                            onClick={() => handleAddProduct(prod)}
                            className="h-7 px-2.5 text-xs shrink-0"
                          >
                            {alreadyAdded ? (
                              'Added'
                            ) : (
                              <>
                                <Plus className="w-3.5 h-3.5 mr-1" />
                                Add
                              </>
                            )}
                          </Button>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>

              {/* Selected Products Table */}
              {items.length > 0 && (
                <div className="border border-gray-200 rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 border-b border-gray-200 text-[11px] text-gray-500 uppercase">
                      <tr>
                        <th className="text-left py-2.5 px-3 font-medium">Product</th>
                        <th className="text-left py-2.5 px-3 font-medium">SKU</th>
                        <th className="text-left py-2.5 px-3 font-medium w-28">Quantity</th>
                        <th className="text-right py-2.5 px-3 font-medium w-28">Order / Remove</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {items.map((item, idx) => (
                        <tr key={item.product_id}>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2.5">
                              <div className="w-9 h-9 rounded bg-gray-100 overflow-hidden shrink-0 flex items-center justify-center">
                                {item.product?.thumbnail_url ? (
                                  <img
                                    src={
                                      getOptimizedImageUrl(item.product.thumbnail_url, 'thumbnail') ||
                                      item.product.thumbnail_url
                                    }
                                    alt={item.product.name}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <Package className="w-4 h-4 text-gray-400" />
                                )}
                              </div>
                              <span className="text-xs font-medium text-gray-900">
                                {item.product?.name || item.product_id}
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-xs font-mono text-gray-600">
                            {item.product?.sku || '—'}
                          </td>
                          <td className="py-2.5 px-3">
                            <Input
                              type="number"
                              min={1}
                              max={10000}
                              value={item.quantity}
                              onChange={(e) => handleQuantityChange(item.product_id, e.target.value)}
                              className="h-8 w-20 text-xs"
                              disabled={saving}
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => handleMove(idx, -1)}
                                disabled={idx === 0 || saving}
                                className="p-1 rounded hover:bg-gray-100 text-gray-500 disabled:opacity-30"
                                title="Move up"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMove(idx, 1)}
                                disabled={idx === items.length - 1 || saving}
                                className="p-1 rounded hover:bg-gray-100 text-gray-500 disabled:opacity-30"
                                title="Move down"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemove(item.product_id)}
                                disabled={saving}
                                className="p-1 rounded hover:bg-red-50 text-gray-500 hover:text-red-600"
                                title="Remove product"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Sidebar */}
        <div className="space-y-6">
          <Card className="border-gray-200 bg-white shadow-2xs rounded-xl">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-gray-900">Status</CardTitle>
            </CardHeader>
            <CardContent className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-gray-900">
                  {status === 'active' ? 'Active' : 'Inactive'}
                </p>
                <p className="text-[11px] text-gray-500">
                  Only Active sets are visible to customers on the storefront.
                </p>
              </div>
              <Switch
                checked={status === 'active'}
                onCheckedChange={(checked) => setStatus(checked ? 'active' : 'inactive')}
                disabled={saving}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </form>
  )
}
