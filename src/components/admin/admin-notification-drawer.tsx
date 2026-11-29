"use client"

import { useState, useEffect, useRef, useTransition } from "react"
import { useRouter } from "next/navigation"
import { motion, AnimatePresence } from "framer-motion"
import {
  Bell,
  X,
  CheckCheck,
  FileText,
  CheckCircle2,
  Clock,
  AlertCircle,
  Package,
  MessageSquare,
  Loader2,
} from "lucide-react"
import {
  getAdminNotificationsAction,
  markNotificationAsReadAction,
  markAllNotificationsAsReadAction,
  type AdminNotification,
  type GroupedNotifications,
  type NotificationType,
} from "@/lib/actions/admin-notifications"
import { cn } from "@/lib/utils"

interface AdminNotificationDrawerProps {
  isOpen: boolean
  onClose: () => void
  onUnreadCountChange?: (count: number) => void
  triggerRef?: React.RefObject<HTMLElement | null>
}

// Format relative time concisely: "2m ago", "1h ago", "Yesterday", "Nov 26"
function formatRelativeTime(dateString: string): string {
  try {
    const date = new Date(dateString)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / (1000 * 60))
    const diffHours = Math.floor(diffMins / 60)
    const diffDays = Math.floor(diffHours / 24)

    if (diffMins < 1) return "Just now"
    if (diffMins < 60) return `${diffMins}m ago`
    if (diffHours < 24) return `${diffHours}h ago`
    if (diffDays === 1) return "Yesterday"
    if (diffDays < 7) return `${diffDays}d ago`

    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" })
  } catch {
    return "Recent"
  }
}

// Contextual notification icon & color badge
function getNotificationVisual(type: NotificationType) {
  switch (type) {
    case "quote_request":
      return {
        icon: FileText,
        bg: "bg-[#FFF2EA]",
        color: "text-[#E85A24]",
        ring: "ring-[#FED7AA]",
      }
    case "general_enquiry":
      return {
        icon: MessageSquare,
        bg: "bg-[#FFF7ED]",
        color: "text-[#EA580C]",
        ring: "ring-[#FFEDD5]",
      }
    case "quote_status_updated":
      return {
        icon: Clock,
        bg: "bg-[#FEFCE8]",
        color: "text-[#CA8A04]",
        ring: "ring-[#FEF08A]",
      }
    case "quote_issued":
      return {
        icon: CheckCircle2,
        bg: "bg-[#ECFDF5]",
        color: "text-[#10B981]",
        ring: "ring-[#A7F3D0]",
      }
    case "quote_email_failed":
      return {
        icon: AlertCircle,
        bg: "bg-[#FEF2F2]",
        color: "text-[#EF4444]",
        ring: "ring-[#FECACA]",
      }
    case "product_created":
    case "product_updated":
      return {
        icon: Package,
        bg: "bg-[#EFF6FF]",
        color: "text-[#3B82F6]",
        ring: "ring-[#BFDBFE]",
      }
    default:
      return {
        icon: Bell,
        bg: "bg-[#F4F4F5]",
        color: "text-[#71717A]",
        ring: "ring-[#E4E4E7]",
      }
  }
}

export function AdminNotificationDrawer({
  isOpen,
  onClose,
  onUnreadCountChange,
  triggerRef,
}: AdminNotificationDrawerProps) {
  const router = useRouter()
  const drawerRef = useRef<HTMLDivElement>(null)
  const [filter, setFilter] = useState<"all" | "unread">("all")
  const [loading, setLoading] = useState<boolean>(true)
  const [notifications, setNotifications] = useState<AdminNotification[]>([])
  const [unreadCount, setUnreadCount] = useState<number>(0)
  const [isPending, startTransition] = useTransition()

  // Load notifications from server
  const loadNotifications = async (currentFilter: "all" | "unread" = filter) => {
    try {
      setLoading(true)
      const res = await getAdminNotificationsAction({ filter: currentFilter })
      if (res.success) {
        setNotifications(res.notifications)
        setUnreadCount(res.unreadCount)
        onUnreadCountChange?.(res.unreadCount)
      }
    } finally {
      setLoading(false)
    }
  }

  // Reload when drawer opens or filter changes
  useEffect(() => {
    if (isOpen) {
      loadNotifications(filter)
    }
  }, [isOpen, filter])

  // Click outside and Escape key listeners
  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose()
      }
    }

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node
      // Ignore clicks on drawer itself
      if (drawerRef.current && drawerRef.current.contains(target)) {
        return
      }
      // Ignore clicks on trigger bell button
      if (triggerRef?.current && triggerRef.current.contains(target)) {
        return
      }
      onClose()
    }

    document.addEventListener("keydown", handleKeyDown)
    document.addEventListener("mousedown", handleClickOutside)
    return () => {
      document.removeEventListener("keydown", handleKeyDown)
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [isOpen, onClose, triggerRef])

  // Mark single notification read & navigate
  const handleItemClick = (item: AdminNotification) => {
    if (!item.is_read) {
      // Optimistic update
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n))
      )
      const newUnread = Math.max(0, unreadCount - 1)
      setUnreadCount(newUnread)
      onUnreadCountChange?.(newUnread)

      markNotificationAsReadAction(item.id).catch(() => {})
    }

    onClose()
    if (item.link) {
      router.push(item.link)
    }
  }

  // Mark all as read
  const handleMarkAllRead = () => {
    startTransition(async () => {
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })))
      setUnreadCount(0)
      onUnreadCountChange?.(0)
      await markAllNotificationsAsReadAction()
    })
  }

  // Filter items for display
  const displayedItems = filter === "unread"
    ? notifications.filter((n) => !n.is_read)
    : notifications

  // Group displayed items
  const now = new Date()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const yesterdayStart = todayStart - 24 * 60 * 60 * 1000

  const grouped: GroupedNotifications = {
    today: [],
    yesterday: [],
    earlier: [],
  }

  displayedItems.forEach((item) => {
    const itemTime = new Date(item.created_at).getTime()
    if (itemTime >= todayStart) {
      grouped.today.push(item)
    } else if (itemTime >= yesterdayStart) {
      grouped.yesterday.push(item)
    } else {
      grouped.earlier.push(item)
    }
  })

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Subtle Mobile Overlay (tap to dismiss on small screens) */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-40 bg-black/20 backdrop-blur-[1px] sm:hidden"
            aria-hidden="true"
          />

          {/* Floating Notification Drawer Container */}
          <motion.div
            ref={drawerRef}
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={{ type: "spring", stiffness: 420, damping: 30 }}
            className={cn(
              "fixed top-16 sm:top-[68px] lg:top-[72px] right-2 sm:right-4 md:right-5 lg:right-6 xl:right-8 z-50",
              "w-[calc(100vw-20px)] sm:w-[390px] md:w-[410px]",
              "max-h-[80vh] flex flex-col",
              "bg-white rounded-[16px] border border-[#EAE8E2]",
              "shadow-[0_20px_60px_-15px_rgba(0,0,0,0.14),0_4px_16px_rgba(0,0,0,0.05)]",
              "overflow-hidden font-sans select-none"
            )}
            role="dialog"
            aria-label="Admin Notifications"
          >
            {/* Header: Title, Mark All Read & Filter Tabs */}
            <div className="flex flex-col gap-2.5 px-4.5 pt-4 pb-3 border-b border-[#F0EEE9] bg-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h3 className="text-[15px] font-semibold tracking-tight text-[#171717]">
                    Notifications
                  </h3>
                  {unreadCount > 0 && (
                    <span className="inline-flex items-center justify-center h-4.5 min-w-[18px] px-1.5 rounded-full bg-[#FFF0E8] text-[#E85A24] text-[10.5px] font-bold">
                      {unreadCount}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      disabled={isPending}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11.5px] font-medium text-[#736E65] hover:text-[#171717] hover:bg-[#F5F4F0] transition-colors cursor-pointer"
                      title="Mark all notifications as read"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      <span>Mark all read</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onClose}
                    className="p-1 rounded-full text-[#8E8B85] hover:text-[#171717] hover:bg-[#F5F4F0] transition-colors cursor-pointer"
                    aria-label="Close notifications drawer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Filter Tabs: All vs Unread (matching design reference) */}
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#F5F4F0] w-fit">
                <button
                  type="button"
                  onClick={() => setFilter("all")}
                  className={cn(
                    "px-3 py-1 rounded-[6px] text-xs font-medium transition-all cursor-pointer",
                    filter === "all"
                      ? "bg-white text-[#171717] shadow-xs font-semibold"
                      : "text-[#736E65] hover:text-[#171717]"
                  )}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setFilter("unread")}
                  className={cn(
                    "px-3 py-1 rounded-[6px] text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer",
                    filter === "unread"
                      ? "bg-white text-[#171717] shadow-xs font-semibold"
                      : "text-[#736E65] hover:text-[#171717]"
                  )}
                >
                  <span>Unread</span>
                  {unreadCount > 0 && (
                    <span
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        filter === "unread" ? "bg-[#E85A24]" : "bg-[#A8A29E]"
                      )}
                    />
                  )}
                </button>
              </div>
            </div>

            {/* Notification List Scroll Area */}
            <div className="flex-1 overflow-y-auto overscroll-contain py-2 px-2.5 pb-3.5 no-scrollbar">
              {loading && notifications.length === 0 ? (
                <div className="py-12 flex flex-col items-center justify-center text-center">
                  <Loader2 className="h-5 w-5 animate-spin text-[#E85A24] mb-2" />
                  <p className="text-xs text-[#8E8B85]">Checking notifications...</p>
                </div>
              ) : displayedItems.length === 0 ? (
                /* Clean Empty State */
                <div className="py-14 px-6 flex flex-col items-center justify-center text-center">
                  <div className="h-11 w-11 rounded-full bg-[#FAF9F5] border border-[#EAE8E2] flex items-center justify-center text-[#A8A29E] mb-3 shadow-xs">
                    <Bell className="h-5 w-5 text-[#8E8B85]" />
                  </div>
                  <h4 className="text-[13.5px] font-medium text-[#171717] mb-1">
                    {filter === "unread" ? "No unread notifications" : "All caught up"}
                  </h4>
                  <p className="text-xs text-[#8E8B85] max-w-[220px] leading-relaxed">
                    {filter === "unread"
                      ? "You have reviewed all incoming notifications."
                      : "New quote requests and system events will appear here."}
                  </p>
                </div>
              ) : (
                /* Grouped Notification List */
                <div className="space-y-3 pb-2">
                  {/* Today Group */}
                  {grouped.today.length > 0 && (
                    <div>
                      <div className="px-3 pt-2 pb-1 text-[11px] font-semibold text-[#9C978D] uppercase tracking-wider">
                        Today
                      </div>
                      <div className="space-y-1">
                        {grouped.today.map((item) => (
                          <NotificationRow
                            key={item.id}
                            item={item}
                            onClick={() => handleItemClick(item)}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Yesterday Group */}
                  {grouped.yesterday.length > 0 && (
                    <div>
                      <div className="px-3 pt-2 pb-1 text-[11px] font-semibold text-[#9C978D] uppercase tracking-wider">
                        Yesterday
                      </div>
                      <div className="space-y-1">
                        {grouped.yesterday.map((item) => (
                          <NotificationRow
                            key={item.id}
                            item={item}
                            onClick={() => handleItemClick(item)}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Earlier Group */}
                  {grouped.earlier.length > 0 && (
                    <div>
                      <div className="px-3 pt-2 pb-1 text-[11px] font-semibold text-[#9C978D] uppercase tracking-wider">
                        Earlier
                      </div>
                      <div className="space-y-1">
                        {grouped.earlier.map((item) => (
                          <NotificationRow
                            key={item.id}
                            item={item}
                            onClick={() => handleItemClick(item)}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}

// Individual Notification Row Item
function NotificationRow({
  item,
  onClick,
}: {
  item: AdminNotification
  onClick: () => void
}) {
  const visual = getNotificationVisual(item.type)
  const Icon = visual.icon

  return (
    <div
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onClick()
        }
      }}
      className={cn(
        "group relative flex items-start gap-3 p-2.5 rounded-xl transition-all cursor-pointer",
        item.is_read
          ? "hover:bg-[#F7F6F2] opacity-80 hover:opacity-100"
          : "bg-[#FFFBF8] hover:bg-[#FFF5EE] shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
      )}
    >
      {/* Icon Badge */}
      <div
        className={cn(
          "h-8 w-8 rounded-full flex-shrink-0 flex items-center justify-center ring-1 transition-transform group-hover:scale-105",
          visual.bg,
          visual.color,
          visual.ring
        )}
      >
        <Icon className="h-4 w-4" />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0 pr-1">
        <div className="flex items-center justify-between gap-2">
          <h4
            className={cn(
              "text-[12.5px] truncate leading-tight",
              item.is_read ? "font-medium text-[#292524]" : "font-semibold text-[#171717]"
            )}
          >
            {item.title}
          </h4>
          <span className="text-[10.5px] text-[#A8A29E] font-normal flex-shrink-0">
            {formatRelativeTime(item.created_at)}
          </span>
        </div>

        <p className="text-[11.5px] text-[#736E65] line-clamp-2 leading-relaxed mt-0.5">
          {item.message}
        </p>
      </div>

      {/* Restrained Orange Indicator for Unread */}
      {!item.is_read && (
        <div className="flex-shrink-0 self-center">
          <span className="block h-2 w-2 rounded-full bg-[#E85A24] ring-2 ring-[#FFF5EE]" />
        </div>
      )}
    </div>
  )
}
