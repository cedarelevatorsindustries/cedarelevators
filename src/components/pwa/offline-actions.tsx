"use client"

import { useSyncExternalStore } from "react"
import Link from "next/link"
import { RefreshCw, Home, Wifi } from "lucide-react"

function subscribeOnlineStatus(callback: () => void) {
  window.addEventListener("online", callback)
  window.addEventListener("offline", callback)
  return () => {
    window.removeEventListener("online", callback)
    window.removeEventListener("offline", callback)
  }
}

const getOnlineSnapshot = () => (typeof navigator !== "undefined" ? navigator.onLine : false)
const getServerSnapshot = () => false

export function OfflineActions() {
  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerSnapshot
  )

  return (
    <div className="mt-6 flex flex-col items-center gap-4">
      {isOnline && (
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-medium text-emerald-800">
          <Wifi className="h-3.5 w-3.5" />
          Connection restored — click retry to reload
        </div>
      )}

      <div className="flex w-full flex-col gap-3 sm:flex-row sm:justify-center">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#E85A24] px-5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-[#d14c19] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85A24]/40"
        >
          <RefreshCw className="h-4 w-4" />
          Retry Connection
        </button>

        <Link
          href="/"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-5 text-sm font-medium text-gray-800 transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-300"
        >
          <Home className="h-4 w-4" />
          Back to Homepage
        </Link>
      </div>
    </div>
  )
}
