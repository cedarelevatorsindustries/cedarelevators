"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { AdminLoginView } from "@/components/admin/admin-login-view"
import { AdminLoginSkeleton } from "@/components/admin/admin-login-skeleton"
import { checkAdminSessionAction } from "@/lib/actions/admin-auth"

export default function AdminLoginPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    checkAdminSessionAction().then((res) => {
      if (!active) return
      if (res.status === "authenticated") {
        router.replace("/admin")
      } else {
        setLoading(false)
      }
    }).catch(() => {
      if (active) setLoading(false)
    })

    return () => {
      active = false
    }
  }, [router])

  if (loading) {
    return <AdminLoginSkeleton />
  }

  return (
    <AdminLoginView
      onLoginSuccess={() => {
        router.push("/admin")
        router.refresh()
      }}
    />
  )
}
