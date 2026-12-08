"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { AdminLoginView, type LoginFlowStep } from "@/components/admin/admin-login-view"
import { AdminLoginSkeleton } from "@/components/admin/admin-login-skeleton"
import { checkAdminSessionAction } from "@/lib/actions/admin-auth"

export default function AdminLoginPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [initialStep, setInitialStep] = useState<LoginFlowStep>("credentials")
  const [maskedEmail, setMaskedEmail] = useState<string>("")

  useEffect(() => {
    let active = true
    checkAdminSessionAction()
      .then((res) => {
        if (!active) return
        if (res.status === "authenticated") {
          router.replace("/admin")
        } else {
          if (res.status === "email_otp" || res.status === "totp_verify") {
            setInitialStep(res.status)
          }
          if (res.maskedEmail) {
            setMaskedEmail(res.maskedEmail)
          }
          setLoading(false)
        }
      })
      .catch(() => {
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
      initialStep={initialStep}
      initialMaskedEmail={maskedEmail}
      onLoginSuccess={() => {
        router.push("/admin")
        router.refresh()
      }}
    />
  )
}
