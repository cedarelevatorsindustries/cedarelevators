"use client"

import { SettingsHeader } from "@/modules/admin/settings/settings-header"
import { SettingsProvider } from "@/modules/admin/settings/settings-context"
import { SettingsDock } from "@/components/admin/settings/settings-dock"
import { QueryProvider } from "@/components/providers/query-provider"

export default function SettingsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <QueryProvider>
      <SettingsProvider>
        <div className="cedar-admin-theme min-h-screen w-full bg-[linear-gradient(135deg,#FFF5EC_0%,#FFFCF8_48%,#FFF0E2_100%)] text-[#171717] flex flex-col px-4 sm:px-6 lg:px-10 pt-5 sm:pt-7 pb-28">
          {/* Centered 1200px Settings Workspace */}
          <div className="flex flex-col w-full max-w-[1200px] mx-auto">
            <SettingsHeader />

            <main className="w-full pt-6">
              <div className="cedar-settings-workspace w-full min-w-0">
                {children}
              </div>
            </main>
          </div>

          {/* Approved Floating Bottom Dock Navigation */}
          <SettingsDock />
        </div>
      </SettingsProvider>
    </QueryProvider>
  )
}
