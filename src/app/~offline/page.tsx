import type { Metadata } from "next"
import Image from "next/image"
import { WifiOff } from "lucide-react"
import { OfflineActions } from "@/components/pwa/offline-actions"

export const dynamic = "force-static"

export const metadata: Metadata = {
  title: "Offline | Cedar Elevators",
  description: "You are currently offline. Reconnect to browse live catalog updates and request quotations.",
  robots: {
    index: false,
    follow: false,
  },
}

export default function OfflinePage() {
  return (
    <div className="min-h-screen bg-[#FAF9F6] px-4 py-12 flex items-center justify-center">
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-gray-100 bg-[#FAF9F6]">
          <Image
            src="/logo/CEIicon.png"
            alt="Cedar Elevators"
            width={42}
            height={42}
            unoptimized
            className="h-10 w-10 object-contain"
          />
        </div>

        <div className="mx-auto mb-3 inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1 text-xs font-medium text-[#E85A24]">
          <WifiOff className="h-3.5 w-3.5" />
          No Internet Connection
        </div>

        <h1 className="text-2xl font-semibold tracking-tight text-gray-900">
          You&apos;re currently offline
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-gray-600">
          This page isn&apos;t available without an internet connection. Check your network settings
          and retry to continue browsing Cedar Elevators components or requesting a quotation.
        </p>

        <OfflineActions />

        <p className="mt-8 border-t border-gray-100 pt-4 text-xs text-gray-400">
          Cedar Elevators Industries • Need help? Call +91 78717 31844
        </p>
      </div>
    </div>
  )
}
