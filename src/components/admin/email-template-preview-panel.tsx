"use client"

import { useEffect, useState } from "react"
import { Eye, Monitor, Smartphone, FileText, Code2, LoaderCircle } from "lucide-react"
import type { EmailPreviewDefinition } from "@/lib/email/templates"
import { cn } from "@/lib/utils"

export function EmailTemplatePreviewPanel() {
  const [previews, setPreviews] = useState<EmailPreviewDefinition[]>([])
  const [selectedId, setSelectedId] = useState<string>("admin_login_otp")
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop")
  const [viewMode, setViewMode] = useState<"html" | "text">("html")
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    async function loadPreviews() {
      setIsLoading(true)
      setError(null)
      try {
        const res = await fetch("/api/admin/settings/email-previews", {
          cache: "no-store",
        })
        if (!res.ok) {
          throw new Error("Unable to load template previews")
        }
        const json = await res.json()
        if (!active) return
        const list = Array.isArray(json?.previews) ? json.previews : []
        setPreviews(list)
        if (list.length > 0) {
          setSelectedId(list[0].id)
        }
      } catch (err: any) {
        if (active) setError(err?.message || "Failed to load previews")
      } finally {
        if (active) setIsLoading(false)
      }
    }
    loadPreviews()
    return () => {
      active = false
    }
  }, [])

  const activePreview = previews.find((p) => p.id === selectedId) || previews[0] || null

  return (
    <section className="cedar-settings-card space-y-5 mt-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EAE8E2] pb-3.5">
        <div>
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 text-[#E85A24]" />
            <h2 className="text-[15px] font-semibold text-[#171717]">
              Transactional Email Template Preview
            </h2>
            <span className="rounded-full bg-[#FFF0E8] border border-[#FAD4C0] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#D14D1B]">
              PREVIEW — SAMPLE DATA ONLY
            </span>
          </div>
          <p className="text-xs text-[#77736D] mt-1">
            Read-only preview of all 8 Phase 1 Cedar Elevators email configurations across 3 template families. No emails are sent from this view.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] p-0.5">
            <button
              type="button"
              onClick={() => setViewport("desktop")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors",
                viewport === "desktop"
                  ? "bg-white text-[#171717] shadow-xs"
                  : "text-[#666666] hover:text-[#171717]"
              )}
            >
              <Monitor className="h-3.5 w-3.5" />
              Desktop
            </button>
            <button
              type="button"
              onClick={() => setViewport("mobile")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors",
                viewport === "mobile"
                  ? "bg-white text-[#171717] shadow-xs"
                  : "text-[#666666] hover:text-[#171717]"
              )}
            >
              <Smartphone className="h-3.5 w-3.5" />
              Mobile
            </button>
          </div>

          <div className="inline-flex rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("html")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors",
                viewMode === "html"
                  ? "bg-white text-[#171717] shadow-xs"
                  : "text-[#666666] hover:text-[#171717]"
              )}
            >
              <Code2 className="h-3.5 w-3.5" />
              HTML
            </button>
            <button
              type="button"
              onClick={() => setViewMode("text")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors",
                viewMode === "text"
                  ? "bg-white text-[#171717] shadow-xs"
                  : "text-[#666666] hover:text-[#171717]"
              )}
            >
              <FileText className="h-3.5 w-3.5" />
              Plain Text
            </button>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12 text-xs text-[#666666] gap-2">
          <LoaderCircle className="h-4 w-4 animate-spin text-[#E85A24]" />
          Loading email templates...
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
          {error}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Template Selector List (Grouped by Template Family) */}
          <div className="lg:col-span-4 space-y-4 max-h-[640px] overflow-y-auto pr-1">
            {(["Security & OTP", "Action & Confirmation", "Commercial Documents"] as const).map((family) => {
              const items = previews.filter((p) => p.category === family)
              if (items.length === 0) return null
              return (
                <div key={family} className="space-y-1.5">
                  <p className="px-1 text-[10px] font-bold uppercase tracking-wider text-[#666666]">
                    {family}
                  </p>
                  {items.map((item) => {
                    const active = item.id === activePreview?.id
                    const isTestVariant = item.id === "admin_test_otp"
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedId(item.id)}
                        className={cn(
                          "w-full text-left rounded-xl border p-3 transition-colors cursor-pointer",
                          active
                            ? "border-[#E85A24] bg-[#FFF0E8]/60"
                            : "border-[#EAE8E2] bg-[#FAF9F6] hover:bg-white"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#171717]">
                            {item.name}
                          </span>
                          {isTestVariant && (
                            <span className="rounded bg-[#FFF0E8] border border-[#FAD4C0] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#D14D1B]">
                              TEST EMAIL
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#77736D] mt-1">
                          {item.triggerSummary}
                        </p>
                      </button>
                    )
                  })}
                </div>
              )
            })}
          </div>

          {/* Template Preview Stage */}
          <div className="lg:col-span-8 space-y-3">
            {activePreview && (
              <>
                <div className="rounded-xl border border-[#EAE8E2] bg-[#FAF9F6] p-3.5 space-y-1.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-[#666666]">
                      Template ID: <strong className="text-[#171717]">{activePreview.id}</strong>
                    </span>
                    <span className="text-[11px] text-[#666666]">
                      {activePreview.triggerSummary}
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-[#666666]">Subject: </span>
                    <span className="font-medium text-[#171717]">{activePreview.rendered.subject}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-[#666666]">Preheader: </span>
                    <span className="text-[#4B5563]">{activePreview.rendered.preheader}</span>
                  </div>
                </div>

                {viewMode === "html" ? (
                  <div className="rounded-xl border border-[#EAE8E2] bg-[#F5F5F2] p-4 flex justify-center overflow-x-auto">
                    <iframe
                      title={`Preview: ${activePreview.name}`}
                      sandbox=""
                      srcDoc={activePreview.rendered.html}
                      className={cn(
                        "bg-white rounded-lg border border-[#E8E7E3] transition-all duration-200",
                        viewport === "mobile" ? "w-[375px] h-[640px]" : "w-full max-w-[640px] h-[640px]"
                      )}
                    />
                  </div>
                ) : (
                  <pre className="rounded-xl border border-[#EAE8E2] bg-[#FAF9F6] p-4 text-xs font-mono text-[#202124] whitespace-pre-wrap leading-relaxed max-h-[640px] overflow-y-auto">
                    {activePreview.rendered.text}
                  </pre>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
