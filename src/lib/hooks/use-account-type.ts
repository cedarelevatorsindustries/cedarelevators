"use client"

import { useUser } from '@/lib/auth/client'

export type AccountType = "individual" | "business"

export function useAccountType() {
  const { user, isLoaded } = useUser()

  const accountType = (user?.unsafeMetadata?.accountType as AccountType) || "individual"
  const isBusiness = accountType === "business"
  const isIndividual = accountType === "individual" || !accountType
  const isGuest = !user

  const companyName = user?.unsafeMetadata?.company as string | undefined

  return {
    accountType,
    isBusiness,
    isIndividual,
    isGuest,
    isLoaded,
    companyName,
    user,
  }
}

