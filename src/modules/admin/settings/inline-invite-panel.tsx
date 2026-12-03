"use client"

import { useState, useEffect } from "react"
import { inviteAdminUserAction } from "@/lib/actions/admin-auth"
import { Mail, User, Send, AlertCircle, X, Copy, CheckCircle2 } from "lucide-react"
import { toast } from "sonner"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

export interface AssignableRoleOption {
  slug: string
  name: string
  description?: string
}

interface InlineInvitePanelProps {
  open: boolean
  onClose: () => void
  assignableRoles: AssignableRoleOption[]
  onInvited: () => Promise<void> | void
}

export function InlineInvitePanel({
  open,
  onClose,
  assignableRoles,
  onInvited,
}: InlineInvitePanelProps) {
  const defaultRoleSlug = assignableRoles[0]?.slug || "manager"
  const [fullName, setFullName] = useState("")
  const [email, setEmail] = useState("")
  const [roleSlug, setRoleSlug] = useState(defaultRoleSlug)
  const [isInviting, setIsInviting] = useState(false)
  const [error, setError] = useState("")
  const [lastCreatedLink, setLastCreatedLink] = useState<string | null>(null)
  const [lastDeliveryStatus, setLastDeliveryStatus] = useState<{
    sent: boolean
    message: string
  } | null>(null)

  useEffect(() => {
    if (assignableRoles.length > 0 && !assignableRoles.some((r) => r.slug === roleSlug)) {
      setRoleSlug(assignableRoles[0].slug)
    }
  }, [assignableRoles, roleSlug])

  if (!open) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isInviting) return

    const cleanName = fullName.trim()
    const cleanEmail = email.trim().toLowerCase()

    if (cleanName.length < 2) {
      setError("Please enter the employee's full name (at least 2 characters).")
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid email address.")
      return
    }
    if (!roleSlug) {
      setError("Please select a role to assign.")
      return
    }

    setIsInviting(true)
    setError("")
    setLastDeliveryStatus(null)
    setLastCreatedLink(null)

    try {
      const result = await inviteAdminUserAction(cleanEmail, roleSlug, cleanName)
      if (!result.success) {
        const msg = result.error || "Failed to create invitation."
        setError(msg)
        toast.error(msg)
        return
      }

      const emailSent = Boolean((result as any).emailSent)
      const emailError = (result as any).emailError
      const token = (result as any).token

      if (token) {
        setLastCreatedLink(`${window.location.origin}/admin/invite/${token}`)
      }

      if (emailSent) {
        setLastDeliveryStatus({
          sent: true,
          message: `Invitation email sent to ${cleanEmail}.`,
        })
        toast.success(`Invitation sent to ${cleanEmail}`)
      } else {
        setLastDeliveryStatus({
          sent: false,
          message: `Invitation created, but email delivery failed${
            emailError ? `: ${emailError}` : "."
          } Copy the link below to share manually.`,
        })
        toast.warning("Invitation created, but email delivery failed.")
      }

      setFullName("")
      setEmail("")
      await onInvited()
    } catch {
      setError("An unexpected error occurred while sending the invitation.")
      toast.error("An unexpected error occurred.")
    } finally {
      setIsInviting(false)
    }
  }

  return (
    <section
      aria-label="Invite Employee"
      className="cedar-settings-card border-[#E85A24]/30 bg-white space-y-4 transition-all"
    >
      <div className="flex items-start justify-between gap-4 border-b border-[#EAE8E2] pb-3.5">
        <div>
          <h2 className="text-[15px] font-medium text-[#171717]">
            Invite New Employee
          </h2>
          <p className="text-xs text-[#6B6760] mt-0.5">
            Send a single-use invitation link valid for 72 hours. Accounts activate only after acceptance.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="h-8 w-8 rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] hover:bg-[#F0EDE6] text-[#57534E] inline-flex items-center justify-center shrink-0 cursor-pointer"
          aria-label="Close invitation panel"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {lastDeliveryStatus && (
        <div
          className={`rounded-xl border px-3.5 py-3 text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
            lastDeliveryStatus.sent
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-amber-200 bg-amber-50 text-amber-900"
          }`}
        >
          <div className="flex items-start gap-2">
            {lastDeliveryStatus.sent ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            )}
            <span>{lastDeliveryStatus.message}</span>
          </div>
          {lastCreatedLink && (
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(lastCreatedLink)
                toast.success("Invite link copied to clipboard")
              }}
              className="px-3 py-1.5 rounded-lg border border-current/20 bg-white/80 hover:bg-white text-xs font-medium inline-flex items-center gap-1.5 shrink-0 w-fit cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy Invite Link
            </button>
          )}
        </div>
      )}

      {assignableRoles.length === 0 ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          No assignable roles are configured within your delegation scope. Contact a Super Admin to configure assignable roles.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
            <div className="md:col-span-4">
              <label className="block text-xs font-medium text-[#57534E] mb-1.5">
                Full Name <span className="text-[#E85A24]">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#8E8B85] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Karthik R"
                  required
                  disabled={isInviting}
                  className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#EAE8E2] bg-white text-xs text-[#171717] focus:outline-none focus:border-[#E85A24]"
                />
              </div>
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs font-medium text-[#57534E] mb-1.5">
                Email Address <span className="text-[#E85A24]">*</span>
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#8E8B85] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="colleague@cedarelevators.in"
                  required
                  disabled={isInviting}
                  className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#EAE8E2] bg-white text-xs text-[#171717] focus:outline-none focus:border-[#E85A24]"
                />
              </div>
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs font-medium text-[#57534E] mb-1.5">
                Assign Role <span className="text-[#E85A24]">*</span>
              </label>
              <Select
                value={roleSlug}
                onValueChange={setRoleSlug}
                disabled={isInviting}
              >
                <SelectTrigger className="w-full h-10 rounded-xl border-[#EAE8E2] bg-white text-xs">
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  {assignableRoles.map((role) => (
                    <SelectItem key={role.slug} value={role.slug}>
                      {role.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-[11px] text-[#8E8B85]">
              Super Admin cannot be assigned via invitations.
            </p>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={isInviting}
                className="h-9 px-4 rounded-xl border border-[#EAE8E2] bg-[#FAF9F6] hover:bg-[#F0EDE6] text-xs font-medium text-[#57534E] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isInviting}
                className="cedar-admin-btn-primary h-9 px-4 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                {isInviting ? "Sending..." : "Send Invitation"}
              </button>
            </div>
          </div>
        </form>
      )}
    </section>
  )
}
