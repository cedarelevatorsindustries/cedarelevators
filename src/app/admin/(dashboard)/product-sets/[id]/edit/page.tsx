import { notFound } from 'next/navigation'
import { getAdminProductSetById } from '@/lib/actions/product-sets'
import { ProductSetForm } from '@/components/admin/product-sets/product-set-form'

export default async function EditProductSetPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const res = await getAdminProductSetById(id)

  if (!res.success || !res.set) {
    notFound()
  }

  return <ProductSetForm initialSet={res.set} />
}
