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
        "fixed left-1/2 -translate-x-1/2 md:left-auto md:translate-x-0 md:right-4 z-50 w-fit max-w-[calc(100vw-2rem)] rounded-full px-3.5 py-1.5 shadow-lg ring-1 transition-all",
        isAdminSurface
          ? "bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] lg:bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] bg-[#1E2420] text-white ring-white/15"
          : "bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] md:bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] bg-gray-900 text-white ring-white/10"
      )}
    >
      <div className="flex items-center gap-2.5">
        <RefreshCw className="h-3.5 w-3.5 shrink-0 text-[#E85A24]" />
        <p className="text-xs font-medium text-white whitespace-nowrap">
          Update available
        </p>
        <button
          type="button"
          onClick={handleReload}
          className="rounded-full bg-[#E85A24] px-2.5 py-1 text-[11px] font-medium text-white transition-colors hover:bg-[#C2410C] cursor-pointer"
        >
          Reload
        </button>
        <button
          type="button"
          onClick={() => setHasUpdate(false)}
          className="rounded-full p-0.5 text-gray-400 hover:bg-white/10 hover:text-white cursor-pointer"
          aria-label="Dismiss update notification"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}
