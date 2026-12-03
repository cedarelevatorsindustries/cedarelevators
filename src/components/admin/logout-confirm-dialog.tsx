"use client"

import { useState } from "react"
import { performAdminLogout } from "@/lib/auth/admin-logout"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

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
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => !isLoggingOut && onOpenChange(nextOpen)}
    >
      <AlertDialogContent className="bg-white border-[#EAE8E2]">
        <AlertDialogHeader>
          <AlertDialogTitle>Sign out of Admin Portal?</AlertDialogTitle>
          <AlertDialogDescription>
            You will be signed out of your current Cedar Elevators administrator session and redirected to the login screen.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLoggingOut}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={isLoggingOut}
            onClick={handleConfirm}
            className="bg-red-600 hover:bg-red-700 text-white"
          >
            {isLoggingOut ? "Signing out..." : "Sign Out"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
