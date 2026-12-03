"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { LoaderCircle } from "lucide-react"

export default function StoreSettingsRedirectPage() {
  const router = useRouter()

  useEffect(() => {
    router.replace("/admin/settings/general")
  }, [router])

  return (
    <div className="flex items-center justify-center py-12">
      <LoaderCircle className="h-6 w-6 animate-spin text-[#E85A24]" />
    </div>
  )
}
