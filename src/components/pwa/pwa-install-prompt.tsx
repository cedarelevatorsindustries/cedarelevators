"use client"

import { useState, useEffect, useCallback, useSyncExternalStore } from "react"
import Image from "next/image"
import { X, Download, Share, PlusSquare } from "lucide-react"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>
}

interface NavigatorWithStandalone extends Navigator {
  standalone?: boolean
}

const DISMISS_COOLDOWN_MS = 1000 * 60 * 60 * 24 * 7 // 7 days
const PROMPT_DELAY_MS = 2500

const emptySubscribe = () => () => {}

function getIsStandalone(): boolean {
  if (typeof window === "undefined") return false
  const nav = window.navigator as NavigatorWithStandalone
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean(nav.standalone) ||
    document.referrer.includes("android-app://")
  )
}

function getIsMobileDevice(): boolean {
  if (typeof window === "undefined") return false
  const ua = window.navigator.userAgent
  const isMobileUa = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua)
  const isIpadOs =
    window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1
  return isMobileUa || isIpadOs
}

function getIsIosSafari(): boolean {
  if (typeof window === "undefined") return false
  const ua = window.navigator.userAgent
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1)
  if (!isIos) return false
  const isOtherBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua)
  return !isOtherBrowser && /Safari/i.test(ua)
}

function isSuppressedSurface(pathname: string): boolean {
  return (
    pathname === "/~offline" ||
    pathname.startsWith("/sso-callback") ||
    pathname.startsWith("/verify-otp") ||
    pathname.startsWith("/reset-password")
  )
}

function getDismissStorageKey(isAdminSurface: boolean): string {
  return isAdminSurface
    ? "cedar-pwa-dismissed-admin"
    : "cedar-pwa-dismissed-storefront"
}

function getInstalledStorageKey(isAdminSurface: boolean): string {
  return isAdminSurface
    ? "cedar-pwa-installed-admin"
    : "cedar-pwa-installed-storefront"
}

function isDismissedRecently(isAdminSurface: boolean): boolean {
  try {
    if (localStorage.getItem(getInstalledStorageKey(isAdminSurface)) === "true") {
      return true
    }
    const raw = localStorage.getItem(getDismissStorageKey(isAdminSurface))
    if (!raw) return false
    const ts = Number(raw)
    if (!Number.isFinite(ts)) return false
    return Date.now() - ts < DISMISS_COOLDOWN_MS
  } catch {
    return false
  }
}

export function PwaInstallPrompt() {
  const pathname = usePathname()
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )

  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [isVisible, setIsVisible] = useState(false)
  const [showIosGuide, setShowIosGuide] = useState(false)

  const isAdminSurface =
    pathname.startsWith("/admin") ||
    (isMounted &&
      (window.location.hostname === "admin.localhost" ||
        window.location.hostname.startsWith("admin.")))

  const isStandalone = isMounted ? getIsStandalone() : false
  const isMobileDevice = isMounted ? getIsMobileDevice() : false
  const isIosSafari = isMounted ? getIsIosSafari() : false

  // Attach beforeinstallprompt and appinstalled listeners on mobile devices only
  useEffect(() => {
    if (typeof window === "undefined") return
    if (!getIsMobileDevice() || getIsStandalone()) return

    let showTimer: ReturnType<typeof setTimeout> | null = null

    const handleBeforeInstallPrompt = (e: Event) => {
      if (!getIsMobileDevice()) return
      e.preventDefault()
      const installEvent = e as BeforeInstallPromptEvent
      setDeferredPrompt(installEvent)

      const adminHost =
        window.location.hostname === "admin.localhost" ||
        window.location.hostname.startsWith("admin.") ||
        window.location.pathname.startsWith("/admin")

      if (!isDismissedRecently(adminHost) && !isSuppressedSurface(window.location.pathname)) {
        showTimer = setTimeout(() => {
          setIsVisible(true)
        }, PROMPT_DELAY_MS)
      }
    }

    const handleAppInstalled = () => {
      const adminHost =
        window.location.hostname === "admin.localhost" ||
        window.location.hostname.startsWith("admin.") ||
        window.location.pathname.startsWith("/admin")

      try {
        localStorage.setItem(getInstalledStorageKey(adminHost), "true")
      } catch {
        // Ignore storage errors
      }
      setIsVisible(false)
      setShowIosGuide(false)
      setDeferredPrompt(null)
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt)
    window.addEventListener("appinstalled", handleAppInstalled)

    return () => {
      if (showTimer) clearTimeout(showTimer)
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt)
      window.removeEventListener("appinstalled", handleAppInstalled)
    }
  }, [])

  // Show iOS Safari Add-to-Home-Screen guide after delay when eligible
  useEffect(() => {
    if (!isMounted || isStandalone || !isIosSafari || isSuppressedSurface(pathname)) {
      return
    }
    if (isDismissedRecently(isAdminSurface)) {
      return
    }

    const timer = setTimeout(() => {
      setShowIosGuide(true)
    }, PROMPT_DELAY_MS)

    return () => clearTimeout(timer)
  }, [isMounted, isStandalone, isIosSafari, pathname, isAdminSurface])

  const handleInstallClick = useCallback(async () => {
    if (!deferredPrompt) return

    try {
      await deferredPrompt.prompt()
      const { outcome } = await deferredPrompt.userChoice
      if (outcome === "accepted") {
        localStorage.setItem(getInstalledStorageKey(isAdminSurface), "true")
      } else {
        localStorage.setItem(getDismissStorageKey(isAdminSurface), String(Date.now()))
      }
    } catch {
      // Prompt could not be completed
    } finally {
      setDeferredPrompt(null)
      setIsVisible(false)
    }
  }, [deferredPrompt, isAdminSurface])

  const handleDismiss = useCallback(() => {
    try {
      localStorage.setItem(getDismissStorageKey(isAdminSurface), String(Date.now()))
    } catch {
      // Ignore storage errors
    }
    setIsVisible(false)
    setShowIosGuide(false)
  }, [isAdminSurface])

  if (!isMounted || !isMobileDevice || isStandalone || isSuppressedSurface(pathname)) {
    return null
  }

  const showAndroidDesktopPrompt = Boolean(deferredPrompt) && isVisible
  const showIosPrompt = !showAndroidDesktopPrompt && isIosSafari && showIosGuide

  if (!showAndroidDesktopPrompt && !showIosPrompt) {
    return null
  }

  const appLabel = isAdminSurface ? "Cedar Admin" : "Cedar Elevators"
  const iconSrc = "/logo/CEIicon.webp"

  return (
    <div
      role="dialog"
      aria-label={`Install ${appLabel}`}
      className={cn(
        "fixed left-3 right-3 z-40 overflow-hidden rounded-lg p-3.5 text-white backdrop-blur-md transition-all duration-300 lg:hidden",
        isAdminSurface
          ? "bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] bg-gradient-to-br from-[#1C1612] via-[#2B1B12] to-[#141312] ring-1 ring-orange-400/25 shadow-[0_18px_42px_-12px_rgba(0,0,0,0.65)]"
          : "bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] bg-gradient-to-br from-[#161B26] via-[#1F2533] to-[#121620] ring-1 ring-white/15 shadow-[0_18px_42px_-12px_rgba(15,23,42,0.55)]"
      )}
    >
      {/* Subtle top gradient sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-orange-400/60 to-transparent"
      />

      {showAndroidDesktopPrompt ? (
        <div className="relative flex items-center justify-between gap-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-white p-1.5 shadow-sm ring-1 ring-black/5">
              <Image
                src={iconSrc}
                alt={appLabel}
                width={32}
                height={32}
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold tracking-tight text-white">
                Install {appLabel}
              </p>
              <p className="truncate text-xs text-white/70">
                {isAdminSurface
                  ? "Quick access from your desktop or home screen"
                  : "Fast access right from your home screen"}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              size="sm"
              className="h-8 rounded-md bg-gradient-to-r from-[#FF6B2C] to-[#E04810] px-3 text-xs font-medium text-white shadow-sm shadow-orange-950/40 transition-all hover:from-[#ff783f] hover:to-[#e95218]"
              onClick={handleInstallClick}
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Install
            </Button>
            <button
              type="button"
              onClick={handleDismiss}
              className="rounded-md p-1.5 text-white/50 transition-colors hover:bg-white/10 hover:text-white"
              aria-label="Dismiss install prompt"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="relative space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-white p-1.5 shadow-sm ring-1 ring-black/5">
                <Image
                  src={iconSrc}
                  alt={appLabel}
                  width={32}
                  height={32}
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <p className="text-sm font-semibold tracking-tight text-white">
                  Install {appLabel}
                </p>
                <p className="text-xs text-white/70">
                  Add to your iPhone or iPad Home Screen
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleDismiss}
              className="rounded-md p-1 text-white/50 transition-colors hover:bg-white/10 hover:text-white"
              aria-label="Dismiss iOS install instructions"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <ol className="space-y-1.5 rounded-md border border-white/10 bg-white/5 px-3 py-2.5 text-xs text-white/85">
            <li className="flex items-center gap-2">
              <Share className="h-3.5 w-3.5 shrink-0 text-orange-400" />
              <span>
                1. Tap the <strong>Share</strong> icon in Safari
              </span>
            </li>
            <li className="flex items-center gap-2">
              <PlusSquare className="h-3.5 w-3.5 shrink-0 text-orange-400" />
              <span>
                2. Select <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>
              </span>
            </li>
          </ol>
        </div>
      )}
    </div>
  )
}
