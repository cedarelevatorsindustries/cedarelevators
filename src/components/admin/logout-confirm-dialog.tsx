"use client"

import { useState } from "react"
import { performAdminLogout } from "@/lib/auth/admin-logout"
import { ActionBar } from "@/components/matos-ui/action-bar"

interface LogoutConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirmLogout?: () => Promise<void> | void
}

export function LogoutConfirmDialog({
  open,
  onOpenChange,
  onConfirmLogout,
}: LogoutConfirmDialogProps) {
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  const handleConfirm = async () => {
    if (isLoggingOut) return
    setIsLoggingOut(true)
    try {
      if (onConfirmLogout) {
        await onConfirmLogout()
      } else {
        await performAdminLogout()
      }
    } finally {
      setIsLoggingOut(false)
    }
  }

  return (
    <ActionBar
      open={open}
      tone="destructive"
      placement="bottomCenter"
      title="Sign out of Admin Portal?"
      description="You will be signed out of your current administrator session."
      confirmLabel="Sign Out"
      confirmLabelLoading="Signing out..."
      cancelLabel="Cancel"
      actions={{
        onConfirm: () => {
          void handleConfirm()
        },
        onCancel: () => {
          if (!isLoggingOut) onOpenChange(false)
        },
        isLoading: isLoggingOut,
      }}
    />
  )
}
