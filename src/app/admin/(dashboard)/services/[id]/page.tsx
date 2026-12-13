import { notFound } from 'next/navigation'
import { getAdminServiceById } from '@/lib/actions/admin-services'
import { ServiceForm } from '@/components/admin/services/service-form'

export const dynamic = 'force-dynamic'

interface AdminServiceDetailPageProps {
  params: Promise<{ id: string }>
}

export default async function AdminServiceDetailPage({
  params,
}: AdminServiceDetailPageProps) {
  const { id } = await params
  const res = await getAdminServiceById(id)

  if (!res.success || !res.service) {
    notFound()
  }

  return <ServiceForm mode="edit" initialService={res.service} />
}
