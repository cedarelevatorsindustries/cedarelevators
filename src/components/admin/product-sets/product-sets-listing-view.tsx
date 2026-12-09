'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  Boxes,
  Edit,
  Eye,
  Loader2,
  Package,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { CopyableSku } from '@/components/common/copyable-sku'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import {
  deleteProductSet,
  getAdminProductSets,
  toggleProductSetStatus,
} from '@/lib/actions/product-sets'
import type { ProductSetType, ProductSetWithItems } from '@/lib/types/product-sets'
import { getOptimizedImageUrl } from '@/lib/media/image-url'

export function ProductSetsListingView() {
  const router = useRouter()
  const [sets, setSets] = useState<ProductSetWithItems[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<ProductSetType | 'all'>('all')
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const loadSets = useCallback(async () => {
    setLoading(true)
    const res = await getAdminProductSets({
      search,
      setType: typeFilter,
    })
    if (res.success) {
      setSets(res.sets)
    } else if (res.error) {
      toast.error(res.error)
    }
    setLoading(false)
  }, [search, typeFilter])

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadSets()
    }, 180)
    return () => clearTimeout(timer)
  }, [loadSets])

  const handleToggleStatus = async (set: ProductSetWithItems) => {
    const nextStatus = set.status === 'active' ? 'inactive' : 'active'
    const res = await toggleProductSetStatus(set.id, nextStatus)
    if (res.success) {
      setSets((prev) => prev.map((s) => (s.id === set.id ? { ...s, status: nextStatus } : s)))
      toast.success(`"${set.name}" marked ${nextStatus}`)
    } else {
      toast.error(res.error || 'Failed to update status')
    }
  }

  const handleDelete = async (set: ProductSetWithItems) => {
    if (!confirm(`Delete "${set.name}"? Individual products in the catalogue will not be affected.`)) {
      return
    }
    setDeletingId(set.id)
    const res = await deleteProductSet(set.id)
    setDeletingId(null)
    if (res.success) {
      setSets((prev) => prev.filter((s) => s.id !== set.id))
      toast.success('Product set deleted')
    } else {
      toast.error(res.error || 'Failed to delete product set')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            href="/admin/catalog"
            className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-900 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Catalog
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight text-gray-900">Product Sets</h1>
          <p className="text-sm text-gray-500 mt-1">
            Combine existing Cedar products into Product Bundles or representative Component Sets.
          </p>
        </div>

        <Button
          onClick={() => router.push('/admin/product-sets/create')}
          className="bg-orange-600 hover:bg-orange-700 text-white"
        >
          <Plus className="w-4 h-4 mr-1.5" />
          New Product Set
        </Button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search sets by name or slug..."
            className="pl-9 h-9 border-gray-200"
          />
        </div>

        <div className="flex items-center gap-2">
          {(['all', 'bundle', 'component_set'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                typeFilter === t
                  ? 'bg-gray-900 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {t === 'all' ? 'All Types' : t === 'bundle' ? 'Product Bundles' : 'Component Sets'}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-12 flex items-center justify-center text-gray-500 gap-2">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-sm">Loading product sets...</span>
          </div>
        ) : sets.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <Boxes className="w-10 h-10 text-gray-300 mx-auto" />
            <div>
              <p className="text-sm font-medium text-gray-900">No product sets yet</p>
              <p className="text-xs text-gray-500 mt-1">
                Create a Product Bundle or Component Set to let customers add multi-product kits to their Quote List.
              </p>
            </div>
            <Button
              onClick={() => router.push('/admin/product-sets/create')}
              variant="outline"
              size="sm"
            >
              <Plus className="w-4 h-4 mr-1" />
              Create Product Set
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200 text-xs text-gray-500 uppercase tracking-wider">
                <tr>
                  <th className="text-left py-3 px-4 font-medium">Set</th>
                  <th className="text-left py-3 px-4 font-medium">Type</th>
                  <th className="text-left py-3 px-4 font-medium">Included Products</th>
                  <th className="text-left py-3 px-4 font-medium">Status</th>
                  <th className="text-right py-3 px-4 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {sets.map((set) => (
                  <tr key={set.id} className="hover:bg-gray-50/60">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-lg bg-gray-100 overflow-hidden shrink-0 flex items-center justify-center border border-gray-200">
                          {set.image_url ? (
                            <img
                              src={getOptimizedImageUrl(set.image_url, 'thumbnail') || set.image_url}
                              alt={set.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Package className="w-5 h-5 text-gray-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-gray-900 truncate">{set.name}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <p className="text-xs text-gray-500 font-mono truncate">/{set.slug}</p>
                            {set.sku && <CopyableSku sku={set.sku} size="xs" pill />}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <Badge
                        variant="outline"
                        className={
                          set.set_type === 'bundle'
                            ? 'border-blue-200 bg-blue-50 text-blue-700'
                            : 'border-orange-200 bg-orange-50 text-orange-700'
                        }
                      >
                        {set.set_type === 'bundle' ? 'Product Bundle' : 'Component Set'}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-gray-700">
                      {set.item_count || 0} {(set.item_count || 0) === 1 ? 'product' : 'products'}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={set.status === 'active'}
                          onCheckedChange={() => handleToggleStatus(set)}
                          aria-label={`Toggle status for ${set.name}`}
                        />
                        <span className="text-xs text-gray-600 capitalize">{set.status}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        {set.status === 'active' && (
                          <Link
                            href={`/products/${set.slug}`}
                            target="_blank"
                            className="p-2 rounded-lg text-gray-500 hover:text-gray-900 hover:bg-gray-100"
                            title="View on storefront"
                          >
                            <Eye className="w-4 h-4" />
                          </Link>
                        )}
                        <Link
                          href={`/admin/product-sets/${set.id}/edit`}
                          className="p-2 rounded-lg text-gray-500 hover:text-orange-600 hover:bg-orange-50"
                          title="Edit product set"
                        >
                          <Edit className="w-4 h-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDelete(set)}
                          disabled={deletingId === set.id}
                          className="p-2 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 disabled:opacity-50"
                          title="Delete product set"
                        >
                          {deletingId === set.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Trash2 className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
