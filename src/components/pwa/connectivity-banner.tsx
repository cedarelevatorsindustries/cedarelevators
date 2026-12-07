"use client"

import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { usePathname } from "next/navigation"
import { WifiOff, Wifi } from "lucide-react"
import { cn } from "@/lib/utils"

function subscribeOnlineStatus(callback: () => void) {
  window.addEventListener("online", callback)
  window.addEventListener("offline", callback)
  return () => {
    window.removeEventListener("online", callback)
    window.removeEventListener("offline", callback)
  }
}

const getOnlineSnapshot = () => (typeof navigator !== "undefined" ? navigator.onLine : true)
const getServerSnapshot = () => true

export function ConnectivityBanner() {
  const pathname = usePathname()
  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerSnapshot
  )
  const [showReconnected, setShowReconnected] = useState(false)
  const wasOfflineRef = useRef(false)

  const isAdminSurface =
    pathname.startsWith("/admin") ||
    (typeof window !== "undefined" &&
      (window.location.hostname === "admin.localhost" ||
        window.location.hostname.startsWith("admin.")))

  useEffect(() => {
    if (!isOnline) {
      wasOfflineRef.current = true
      return
    }

    if (wasOfflineRef.current) {
      wasOfflineRef.current = false
      const showTimer = setTimeout(() => setShowReconnected(true), 0)
      const hideTimer = setTimeout(() => setShowReconnected(false), 3500)
      return () => {
        clearTimeout(showTimer)
        clearTimeout(hideTimer)
      }
    }
  }, [isOnline])

  if (isOnline && !showReconnected) {
    return null
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "fixed left-1/2 z-40 -translate-x-1/2 px-3 w-full max-w-md pointer-events-none",
        isAdminSurface
          ? "bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] lg:bottom-[calc(1rem+env(safe-area-inset-bottom,0px))]"
          : "bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] md:bottom-[calc(1rem+env(safe-area-inset-bottom,0px))]"
      )}
    >
      <div
        className={cn(
          "pointer-events-auto flex items-center gap-2.5 rounded-full px-4 py-2 text-xs font-medium shadow-lg ring-1 backdrop-blur-md transition-all",
          !isOnline
            ? isAdminSurface
              ? "bg-[#1E2420]/95 text-white ring-white/15"
              : "bg-gray-900/95 text-white ring-white/15"
            : "bg-emerald-700 text-white ring-emerald-500/30"
        )}
      >
        {!isOnline ? (
          <>
            <WifiOff className="h-3.5 w-3.5 shrink-0 text-orange-400" />
            <span>
              {isAdminSurface
                ? "Offline — Admin data & updates require an internet connection."
                : "Offline — Live search and quotes need an internet connection."}
            </span>
          </>
        ) : (
          <>
            <Wifi className="h-3.5 w-3.5 shrink-0 text-emerald-200" />
            <span>Back online</span>
          </>
        )}
      </div>
    </div>
  )
}
