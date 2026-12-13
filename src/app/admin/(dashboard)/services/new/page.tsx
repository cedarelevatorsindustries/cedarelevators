import { ServiceForm } from '@/components/admin/services/service-form'

export const dynamic = 'force-dynamic'

export default function NewAdminServicePage() {
  return <ServiceForm mode="create" />
}
