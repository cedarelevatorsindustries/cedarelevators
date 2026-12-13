"use client"

import { useEffect, useState } from "react"
import { RefreshCw, X } from "lucide-react"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"

interface WorkboxWindowInstance {
  register: () => Promise<ServiceWorkerRegistration | undefined>
  addEventListener: (event: string, listener: (event: unknown) => void) => void
  removeEventListener?: (event: string, listener: (event: unknown) => void) => void
  messageSkipWaiting: () => void
}

declare global {
  interface Window {
    workbox?: WorkboxWindowInstance
  }
}

export function SwManager() {
  const pathname = usePathname()
  const [hasUpdate, setHasUpdate] = useState(false)

  const isAdminSurface =
    pathname.startsWith("/admin") ||
    (typeof window !== "undefined" &&
      (window.location.hostname === "admin.localhost" ||
        window.location.hostname.startsWith("admin.")))

  useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" ||
      typeof window === "undefined" ||
      !("serviceWorker" in navigator)
    ) {
      return
    }

    const wb = window.workbox
    if (!wb) {
      return
    }

    const handleWaiting = () => {
      setHasUpdate(true)
    }

    wb.addEventListener("waiting", handleWaiting)
    wb.register().catch((err) => {
      console.warn("[PWA] Service worker registration skipped:", err)
    })

    return () => {
      wb.removeEventListener?.("waiting", handleWaiting)
    }
  }, [])

  const handleReload = () => {
    const wb = window.workbox
    if (!wb) {
      window.location.reload()
      return
    }

    wb.addEventListener("controlling", () => {
      window.location.reload()
    })
    wb.messageSkipWaiting()
  }

  if (!hasUpdate) {
    return null
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "fixed left-4 right-4 z-50 mx-auto max-w-sm rounded-xl p-3.5 shadow-xl ring-1 transition-all md:left-auto md:right-4 md:mx-0",
        isAdminSurface
          ? "bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] lg:bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] bg-[#1E2420] text-white ring-white/15"
          : "bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] md:bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] bg-gray-900 text-white ring-white/10"
      )}
    >
      <div className="flex items-start gap-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E85A24] text-white">
          <RefreshCw className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-white">Update available</p>
          <p className="text-xs text-gray-300">
            Reload when ready to apply the latest updates.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleReload}
            className="rounded-md bg-white px-2.5 py-1.5 text-xs font-medium text-gray-900 transition-colors hover:bg-gray-100"
          >
            Reload
          </button>
          <button
            type="button"
            onClick={() => setHasUpdate(false)}
            className="rounded-full p-1 text-gray-400 hover:bg-white/10 hover:text-white"
            aria-label="Dismiss update notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
