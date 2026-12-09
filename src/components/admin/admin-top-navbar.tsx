"use client"

import { useState, useEffect, useRef } from "react"
import Link from "next/link"
import NextImage from "next/image"
import { usePathname } from "next/navigation"
import {
  Search,
  Bell,
  Settings,
  LayoutDashboard,
  FileText,
  Users,
  Package,
  Layers,
  Image as ImageIcon,
  Command,
  RefreshCw,
} from "lucide-react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { GlobalSearch } from "@/components/common/global-search"
import { useAdminNavCounts, type AdminNavCounts } from "@/lib/hooks/use-admin-nav-counts"
import { AdminNotificationDrawer } from "./admin-notification-drawer"
import { getCurrentAdminAction } from "@/lib/actions/admin-auth"
import type { AdminProfile } from "@/lib/admin-auth-client"
import { AdminMobileCatalogueTabs, isCataloguePathname } from "@/components/admin/admin-mobile-catalogue-tabs"
import { cn } from "@/lib/utils"

interface NavItemConfig {
  title: string
  href: string
  icon?: any
  badge?: boolean
}

// Navigation items (Settings removed from tabs as it is in top-right icons)
const navItems: NavItemConfig[] = [
  { title: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { title: "Quotes", href: "/admin/quotes", icon: FileText, badge: true },
  { title: "Customers", href: "/admin/customers", icon: Users },
  { title: "Products", href: "/admin/products", icon: Package },
  { title: "Catalog", href: "/admin/catalog", icon: Layers },
  { title: "Banners", href: "/admin/banners", icon: ImageIcon },
]

function getLocalGreetingPhrase(hour: number): string {
  if (hour < 12) return "Good Morning"
  if (hour < 17) return "Good Afternoon"
  return "Good Evening"
}

interface AdminTopNavbarProps {
  onOpenMobileMenu?: () => void
  initialProfile?: AdminProfile | null
  initialUser?: any
  initialNavCounts?: AdminNavCounts
}

export function AdminTopNavbar({
  onOpenMobileMenu,
  initialProfile = null,
  initialUser = null,
  initialNavCounts,
}: AdminTopNavbarProps) {
  const queryClient = useQueryClient()
  const pathname = usePathname()
  const heroRef = useRef<HTMLDivElement>(null)
  const heroBellRef = useRef<HTMLButtonElement>(null)
  const scrolledBellRef = useRef<HTMLButtonElement>(null)
  const [profile, setProfile] = useState<AdminProfile | null>(initialProfile)
  const [user, setUser] = useState<any>(initialUser)
  const { data: navCounts } = useAdminNavCounts(initialNavCounts)
  const { data: mailCredits } = useQuery<{
    configured: boolean
    provider: string
    creditsRemaining: number | null
    dailyLimit: number | null
    percentRemaining: number | null
  }>({
    queryKey: ["admin", "email-credits"],
    queryFn: async () => {
      const res = await fetch("/api/admin/email/credits")
      if (!res.ok) throw new Error("Failed to load email credits")
      return res.json()
    },
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  })
  const newQuotesCount = navCounts?.newQuotesCount ?? 0
  const unreadNotifCount = navCounts?.unreadNotifCount ?? 0
  const [isNotificationOpen, setIsNotificationOpen] = useState<boolean>(false)
  const [greetingPhrase, setGreetingPhrase] = useState<string>("Good Afternoon")
  const [scrollY, setScrollY] = useState(0)
  const [heroHeight, setHeroHeight] = useState(125)
  const [isScrolled, setIsScrolled] = useState(false)
  const [isRefreshingDashboard, setIsRefreshingDashboard] = useState(false)

  // Track window scroll: navbar sticks and transitions EXACTLY when it touches the top of viewport
  useEffect(() => {
    const handleScroll = () => {
      const y = window.scrollY || document.documentElement.scrollTop
      setScrollY(y)

      if (heroRef.current) {
        const rect = heroRef.current.getBoundingClientRect()
        const h = heroRef.current.offsetHeight
        if (h > 0 && h !== heroHeight) {
          setHeroHeight(h)
        }
        // Transitions precisely at the instant the hero scrolls completely out of view (touches top)
        setIsScrolled(rect.bottom <= 1)
      } else {
        setIsScrolled(y >= 125)
      }
    }

    handleScroll()
    window.addEventListener("scroll", handleScroll, { passive: true })
    window.addEventListener("resize", handleScroll, { passive: true })
    return () => {
      window.removeEventListener("scroll", handleScroll)
      window.removeEventListener("resize", handleScroll)
    }
  }, [heroHeight])

  // Auto-refresh greeting based on current time
  useEffect(() => {
    const updateTime = () => {
      setGreetingPhrase(getLocalGreetingPhrase(new Date().getHours()))
    }
    updateTime()
    const timer = setInterval(updateTime, 60_000)
    return () => clearInterval(timer)
  }, [])

  // Load admin profile only when not already hydrated from SSR layout
  useEffect(() => {
    if (initialUser) return
    let active = true
    getCurrentAdminAction().then((res) => {
      if (active && res.success) {
        setProfile(res.profile || null)
        setUser(res.user)
      }
    })
    return () => {
      active = false
    }
  }, [initialUser])

  const triggerGlobalSearch = () => {
    const event = new KeyboardEvent("keydown", {
      key: "j",
      ctrlKey: true,
      bubbles: true,
    })
    document.dispatchEvent(event)
  }

  const isRouteActive = (href: string) => {
    const norm = pathname ? pathname.replace(/\/$/, "") : "/admin"
    if (href === "/admin") {
      return norm === "/admin" || norm === "" || norm === "/admin/login"
    }
    if (href === "/admin/catalog") {
      return norm === "/admin/catalog" || isCataloguePathname(norm)
    }
    return norm === href || norm.startsWith(`${href}/`)
  }

  const displayName = profile?.display_name || user?.email?.split("@")[0] || "Admin"
  const roleLabel = profile?.role ? profile.role.replace("_", " ") : "Administrator"
  const getInitial = (name: string) => name?.trim()?.charAt(0)?.toUpperCase() || "A"

  return (
    <>
      {/* 1. Stationary Hero Background Image (Fixed in place at top, does not move while scrolling) */}
      <div
        className="fixed top-0 left-0 w-full pointer-events-none z-0 overflow-hidden"
        style={{
          height: `${heroHeight + 50}px`,
        }}
        aria-hidden="true"
      >
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: `url('/images/hero/admin-hero-bg.webp')`,
          }}
        />
        {/* Dark gradient overlay for contrast */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-black/45 to-black/80" />
      </div>

      {/* 2. Hero Content Container (Sits over the fixed background image, scrolls away naturally) */}
      <div
        ref={heroRef}
        className="relative z-10 w-full overflow-hidden bg-transparent min-h-[124px] sm:min-h-[148px] lg:min-h-[180px] flex flex-col justify-between px-4 sm:px-8 lg:px-10 xl:px-12 pt-3.5 sm:pt-5 pb-1.5 sm:pb-2 transition-opacity duration-150"
        style={{
          opacity: Math.max(0, 1 - scrollY / Math.max(heroHeight - 30, 80)),
        }}
      >
        {/* Top Row: Logo (Left) and 3 Icons (Right) - straight across on the exact same horizontal baseline */}
        <div className="w-full flex items-center justify-between gap-4">
          {/* Left: Cedar Elevators Logo */}
          <div className="flex items-center gap-2">
            <div className="relative h-5 w-5 flex-shrink-0">
              <NextImage
                src="/logo/CEIicon.png"
                alt="Cedar Elevators"
                fill
                className="object-contain"
              />
            </div>
            <span className="text-[12px] font-semibold tracking-wider text-white/90 uppercase">
              Cedar Elevators Industries
            </span>
          </div>

          {/* Right: Mail Credit Ring, Bell, Settings, Profile - straight across from the Logo */}
          <div className="flex items-center gap-3">
            {/* Brevo Mail Service Daily Credit Ring (Hero only) */}
            {mailCredits?.configured &&
              typeof mailCredits.percentRemaining === "number" &&
              typeof mailCredits.creditsRemaining === "number" && (() => {
                const dailyLimit = mailCredits.dailyLimit ?? 300
                const usedCount = Math.max(0, dailyLimit - mailCredits.creditsRemaining)
                const ringColor =
                  mailCredits.percentRemaining > 50
                    ? "#4ADE80"
                    : mailCredits.percentRemaining >= 20
                      ? "#FACC15"
                      : "#F87171"

                return (
                  <Popover>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        title={`Mail Service (${mailCredits.provider.toUpperCase()}): ${mailCredits.creditsRemaining}/${dailyLimit} left (${mailCredits.percentRemaining}%)`}
                        aria-label={`Mail credits: ${mailCredits.creditsRemaining} of ${dailyLimit} left`}
                        className="cedar-admin-glass-btn relative cursor-pointer transition-colors hover:bg-white/25"
                      >
                        <svg
                          viewBox="0 0 20 20"
                          className="h-4 w-4 -rotate-90"
                          aria-hidden="true"
                        >
                          <circle
                            cx="10"
                            cy="10"
                            r="7"
                            fill="none"
                            stroke="rgba(255,255,255,0.22)"
                            strokeWidth="2.4"
                          />
                          <circle
                            cx="10"
                            cy="10"
                            r="7"
                            fill="none"
                            stroke={ringColor}
                            strokeWidth="2.4"
                            strokeLinecap="round"
                            strokeDasharray={2 * Math.PI * 7}
                            strokeDashoffset={
                              2 * Math.PI * 7 * (1 - mailCredits.percentRemaining / 100)
                            }
                          />
                        </svg>
                      </button>
                    </PopoverTrigger>
                    <PopoverContent
                      align="end"
                      sideOffset={8}
                      className="w-56 rounded-xl border border-neutral-200 bg-white p-3 text-neutral-900 shadow-lg"
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-xs font-semibold text-neutral-900">
                          Mail Credits
                        </span>
                        <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-neutral-600">
                          {mailCredits.provider}
                        </span>
                      </div>

                      <div className="flex items-baseline justify-between mb-1.5">
                        <span className="text-base font-bold tabular-nums text-neutral-900">
                          {mailCredits.creditsRemaining}
                          <span className="text-xs font-normal text-neutral-500">
                            {" "}
                            / {dailyLimit}
                          </span>
                        </span>
                        <span className="text-xs font-medium tabular-nums text-neutral-600">
                          {mailCredits.percentRemaining}% left
                        </span>
                      </div>

                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100 mb-2">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${mailCredits.percentRemaining}%`,
                            backgroundColor: ringColor,
                          }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-neutral-500">
                        <span>{usedCount} sent today</span>
                        <button
                          type="button"
                          onClick={() =>
                            queryClient.invalidateQueries({ queryKey: ["admin", "email-credits"] })
                          }
                          className="inline-flex items-center gap-1 font-medium text-neutral-700 hover:text-neutral-950 cursor-pointer"
                        >
                          <RefreshCw className="h-3 w-3" />
                          Refresh
                        </button>
                      </div>
                    </PopoverContent>
                  </Popover>
                )
              })()}

            {/* Notifications / Bell Trigger */}
            <button
              ref={heroBellRef}
              type="button"
              onClick={() => setIsNotificationOpen((prev) => !prev)}
              title={unreadNotifCount > 0 ? `${unreadNotifCount} unread notifications` : "Notifications"}
              aria-label="Notifications"
              aria-expanded={isNotificationOpen}
              className={cn(
                "cedar-admin-glass-btn relative cursor-pointer transition-colors",
                isNotificationOpen && "bg-white/30 text-white"
              )}
            >
              <Bell className="h-4 w-4" />
              {unreadNotifCount > 0 && (
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#E85A24] ring-2 ring-black/40" />
              )}
            </button>

            {/* Settings icon */}
            <Link
              href="/admin/settings"
              title="System Settings"
              aria-label="System Settings"
              className="cedar-admin-glass-btn"
            >
              <Settings className="h-4 w-4" />
            </Link>

            {/* Polished Minimal Profile Avatar (clean pure white bg, subtle ring, NO green dot) */}
            <Link
              href="/admin/settings/profile"
              title={`${displayName} (${roleLabel}) - View Profile`}
              aria-label="View Admin Profile"
              className="relative group rounded-full ring-1 ring-white/30 hover:ring-white transition-all shadow-sm cursor-pointer block"
            >
              <div className="h-8 w-8 rounded-full bg-white flex items-center justify-center overflow-hidden border border-white/60 shadow-sm transition-transform group-hover:scale-105">
                <Avatar className="h-full w-full bg-white">
                  <AvatarImage
                    src={profile?.avatar_url || "/avatars/admin.png"}
                    alt={displayName}
                    className="object-contain p-0.5 bg-white"
                  />
                  <AvatarFallback className="bg-white text-[#171717] font-semibold text-xs">
                    {getInitial(displayName)}
                  </AvatarFallback>
                </Avatar>
              </div>
            </Link>
          </div>
        </div>

        {/* Greetings on the Left - centered equally between top logo and bottom nav tabs */}
        <div className="flex-1 flex items-center py-2 sm:py-2.5">
          <h1 className="font-cedar-serif text-2xl sm:text-3xl lg:text-[34px] font-normal text-white tracking-tight leading-tight drop-shadow-sm min-h-[1.25em] flex items-center flex-wrap">
            <span>{greetingPhrase},&nbsp;</span>
            <span className="cedar-admin-greeting-name">
              {displayName}
            </span>
          </h1>
        </div>
      </div>

      {/* 3. Sticky Navigation Bar (Moves above the stationary background image with the card, sticks at top: 0, NO divider line) */}
      <header
        className={cn(
          "sticky top-0 z-40 w-full transition-colors duration-150 px-4 sm:px-8 lg:px-10 xl:px-12",
          isScrolled
            ? "bg-white/95 backdrop-blur-md border-b border-[#EAE8E2] shadow-sm py-2.5"
            : "bg-transparent pt-1.5 pb-0"
        )}
        style={{
          position: "sticky",
          top: 0,
          zIndex: 40,
        }}
      >
        <div className="w-full flex items-end justify-between gap-2.5 sm:gap-4">
          {/* Left: Nav Tabs */}
          <div className="flex items-end gap-3 min-w-0 flex-1">
            {isScrolled && (
              <Link
                href="/admin"
                className="flex items-center gap-2 mr-1 sm:mr-2 mb-1.5 min-w-0 transition-opacity"
              >
                <div className="relative h-6 w-6 flex-shrink-0">
                  <NextImage
                    src="/logo/CEIicon.png"
                    alt="Cedar Elevators"
                    fill
                    className="object-contain"
                  />
                </div>
                <span
                  className={cn(
                    "text-[11px] sm:text-[13px] font-semibold text-[#171717] truncate",
                    isCataloguePathname(pathname) && "hidden xl:inline"
                  )}
                >
                  Cedar Elevators Industries
                </span>
              </Link>
            )}

            <nav
              aria-label="Admin Navigation"
              className="hidden lg:flex items-end gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar"
            >
              {navItems.map((item) => {
                const active = isRouteActive(item.href)
                const Icon = item.icon
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "inline-flex items-center gap-1.5",
                      isScrolled
                        ? cn(
                          "cedar-admin-sticky-tab",
                          active && "cedar-admin-sticky-tab-active"
                        )
                        : cn(
                          active
                            ? "cedar-admin-hero-tab-merged"
                            : "cedar-admin-hero-tab mb-1"
                        )
                    )}
                  >
                    {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
                    <span>{item.title}</span>
                    {/* Quotes Notification Badge (Soft Pastel Bubble) */}
                    {item.badge && newQuotesCount > 0 && (
                      <span
                        aria-label={`${newQuotesCount} new quotes`}
                        className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1.5 text-[10.5px] font-semibold leading-none shadow-sm"
                        style={{
                          backgroundColor: active && !isScrolled ? "#FFE4D4" : "#FCE7D6",
                          color: "#9C4C1D",
                        }}
                      >
                        {newQuotesCount}
                      </span>
                    )}
                  </Link>
                )
              })}
            </nav>

            <AdminMobileCatalogueTabs isScrolled={isScrolled} />

            {!isScrolled && isRouteActive("/admin") && (
              <p className="block lg:!hidden text-[11.5px] sm:text-xs text-white/80 leading-snug mb-2 truncate">
                Here&apos;s what&apos;s happening today.
              </p>
            )}
          </div>

          {/* Right: Search Button (8px corners matching navbar, bottom padding adjusted) */}
          <div className="flex items-center gap-2 sm:gap-2.5 flex-shrink-0 mb-2">
            {isRouteActive("/admin") && (
              <button
                type="button"
                onClick={() => {
                  setIsRefreshingDashboard(true)
                  window.dispatchEvent(new CustomEvent("cedar-admin-dashboard-refresh"))
                  setTimeout(() => setIsRefreshingDashboard(false), 700)
                }}
                title="Refresh dashboard"
                aria-label="Refresh dashboard"
                className={cn(
                  "lg:hidden inline-flex items-center justify-center h-[34px] w-[34px] rounded-[8px] transition-colors cursor-pointer",
                  isScrolled
                    ? "bg-[#F5F4F0] border border-[#E4E1DA] text-[#77736D] hover:text-[#171717] hover:bg-white hover:border-[#D0CCC2]"
                    : "bg-white/15 backdrop-blur-md border border-white/25 text-white hover:bg-white/25"
                )}
              >
                <RefreshCw
                  className={cn("h-3.5 w-3.5", isRefreshingDashboard && "animate-spin")}
                />
              </button>
            )}
            <button
              type="button"
              onClick={triggerGlobalSearch}
              className={cn(
                "transition-all duration-200 cursor-pointer rounded-[8px] max-lg:h-[34px] max-lg:w-[34px] max-lg:!px-0 max-lg:justify-center",
                isScrolled
                  ? "inline-flex items-center gap-2 h-[34px] px-3.5 pb-0.5 rounded-[8px] bg-[#F5F4F0] border border-[#E4E1DA] text-[#171717] text-xs font-medium hover:bg-white hover:border-[#D0CCC2] shadow-none"
                  : "cedar-admin-search-pill max-lg:!bg-white/15 max-lg:backdrop-blur-md max-lg:!border max-lg:!border-white/25 max-lg:!text-white max-lg:hover:!bg-white/25 max-lg:!shadow-none"
              )}
              title="Search quotations, products, categories (Ctrl+J)"
              aria-label="Search quotations, products, categories"
            >
              <span className="hidden lg:inline">Search</span>
              <Search
                className={cn(
                  "h-3.5 w-3.5 shrink-0",
                  !isScrolled && "max-lg:!text-white"
                )}
                style={{ color: isScrolled ? "#77736D" : "#171717" }}
              />
              <kbd
                className={cn(
                  "hidden lg:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium ml-1",
                  isScrolled ? "bg-white border border-[#EAE8E2] text-[#77736D]" : "bg-[#EAE8E2] text-[#77736D]"
                )}
              >
                <Command className="h-2.5 w-2.5" />J
              </kbd>
            </button>

            {/* When scrolled, notification bell & profile shortcuts */}
            {isScrolled && (
              <>
                <button
                  ref={scrolledBellRef}
                  type="button"
                  onClick={() => setIsNotificationOpen((prev) => !prev)}
                  title={unreadNotifCount > 0 ? `${unreadNotifCount} unread notifications` : "Notifications"}
                  aria-label="Notifications"
                  aria-expanded={isNotificationOpen}
                  className={cn(
                    "relative inline-flex items-center justify-center h-[34px] w-[34px] rounded-[8px] bg-[#F5F4F0] border border-[#E4E1DA] text-[#171717] hover:bg-white hover:border-[#D0CCC2] transition-colors cursor-pointer",
                    isNotificationOpen && "bg-white border-[#D0CCC2]"
                  )}
                >
                  <Bell className="h-3.5 w-3.5 text-[#77736D]" />
                  {unreadNotifCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#E85A24] ring-2 ring-white" />
                  )}
                </button>

                <Link
                  href="/admin/settings"
                  title="System Settings"
                  aria-label="System Settings"
                  className="inline-flex items-center justify-center h-[34px] w-[34px] rounded-[8px] bg-[#F5F4F0] border border-[#E4E1DA] text-[#77736D] hover:text-[#171717] hover:bg-white hover:border-[#D0CCC2] transition-colors cursor-pointer"
                >
                  <Settings className="h-3.5 w-3.5" />
                </Link>

                <Link
                  href="/admin/settings/profile"
                  title={`${displayName} (${roleLabel})`}
                  aria-label="View Admin Profile"
                  className="rounded-full ring-1 ring-[#DCD8CE] hover:ring-[#171717] transition-all ml-0.5 block"
                >
                  <div className="h-7 w-7 rounded-full bg-white flex items-center justify-center overflow-hidden border border-[#E4E1DA]">
                    <Avatar className="h-full w-full bg-white">
                      <AvatarImage
                        src={profile?.avatar_url || "/avatars/admin.png"}
                        alt={displayName}
                        className="object-contain p-0.5 bg-white"
                      />
                      <AvatarFallback className="bg-[#171717] text-white font-semibold text-[10px]">
                        {getInitial(displayName)}
                      </AvatarFallback>
                    </Avatar>
                  </div>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Global Search Dialog instance */}
      <GlobalSearch />

      {/* Admin Notification Floating Drawer */}
      <AdminNotificationDrawer
        isOpen={isNotificationOpen}
        onClose={() => setIsNotificationOpen(false)}
        onUnreadCountChange={(count) =>
          queryClient.setQueryData<AdminNavCounts>(["admin-nav-counts"], (prev) => ({
            newQuotesCount: prev?.newQuotesCount ?? 0,
            unreadNotifCount: count,
          }))
        }
        triggerRef={isScrolled ? scrolledBellRef : heroBellRef}
      />
    </>
  )
}
