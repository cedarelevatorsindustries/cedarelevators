"use client"

import { useEffect, useState, useRef, useMemo, useCallback } from "react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { OtpInput } from "@/components/matos-ui/otp-input"
import {
  getCurrentAdminAction,
  updateAdminProfileAction,
  uploadAdminAvatarAction,
} from "@/lib/actions/admin-auth"
import {
  getSecuritySettingsDashboardAction,
  startAdditionalTotpEnrollmentAction,
  verifyAdditionalTotpEnrollmentAction,
  removeTotpFactorAction,
  type TotpFactorSummary,
} from "@/lib/actions/admin-mfa"
import type { AdminProfile } from "@/lib/admin-auth-client"
import { createClient } from "@/lib/supabase/client"
import { useSettings } from "@/modules/admin/settings/settings-context"
import {
  LoaderCircle,
  Shield,
  Mail,
  Calendar,
  Camera,
  Save,
  Lock,
  Smartphone,
  CheckCircle2,
  Plus,
  Trash2,
  KeyRound,
  Copy,
  Check,
} from "lucide-react"
import { toast } from "sonner"

export default function AdminProfilePage() {
  const { setIsDirty } = useSettings()
  const [isLoading, setIsLoading] = useState(true)
  const [isSavingProfile, setIsSavingProfile] = useState(false)
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false)
  const [profile, setProfile] = useState<AdminProfile | null>(null)
  const [user, setUser] = useState<any>(null)
  const [displayName, setDisplayName] = useState("")
  const [initialDisplayName, setInitialDisplayName] = useState("")

  // Change Password state
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")

  // Minimal 2-Step Verification (TOTP) state
  const [totpFactors, setTotpFactors] = useState<TotpFactorSummary[]>([])
  const [enrollingTotp, setEnrollingTotp] = useState(false)
  const [totpEnrollData, setTotpEnrollData] = useState<{
    factorId: string
    qrCode: string
    secret: string
  } | null>(null)
  const [totpCode, setTotpCode] = useState("")
  const [totpBusy, setTotpBusy] = useState(false)
  const [secretCopied, setSecretCopied] = useState(false)

  // Remove/Disable factor state
  const [removingFactorId, setRemovingFactorId] = useState<string | null>(null)
  const [removeCode, setRemoveCode] = useState("")
  const [removeBusy, setRemoveBusy] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)

  const loadAccountData = useCallback(async () => {
    try {
      const [profileRes, secRes] = await Promise.all([
        getCurrentAdminAction(),
        getSecuritySettingsDashboardAction(),
      ])

      if (profileRes?.profile && profileRes?.user) {
        setProfile(profileRes.profile)
        setUser(profileRes.user)
        const name = profileRes.profile.display_name || ""
        setDisplayName(name)
        setInitialDisplayName(name)
      }

      if (secRes?.success && secRes.myTotp) {
        setTotpFactors(secRes.myTotp.factors || [])
      }
    } catch (error) {
      console.error("Error loading account:", error)
      toast.error("Failed to load account settings")
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAccountData()
    return () => {
      setIsDirty(false)
    }
  }, [loadAccountData, setIsDirty])

  const isProfileDirty = useMemo(() => {
    return displayName.trim() !== initialDisplayName.trim()
  }, [displayName, initialDisplayName])

  useEffect(() => {
    setIsDirty(isProfileDirty)
  }, [isProfileDirty, setIsDirty])

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isProfileDirty || isSavingProfile) return
    if (!displayName.trim()) {
      toast.error("Full name cannot be empty.")
      return
    }

    setIsSavingProfile(true)
    try {
      const result = await updateAdminProfileAction({
        display_name: displayName.trim(),
      })
      if (result.success) {
        setInitialDisplayName(displayName.trim())
        setIsDirty(false)
        toast.success("Profile name updated")
        await loadAccountData()
      } else {
        toast.error(result.error || "Failed to update profile")
      }
    } catch {
      toast.error("An error occurred while updating profile")
    } finally {
      setIsSavingProfile(false)
    }
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file.")
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Profile image must be 5MB or less.")
      return
    }

    const formData = new FormData()
    formData.append("file", file)
    const toastId = toast.loading("Uploading avatar...")

    try {
      const result = await uploadAdminAvatarAction(formData)
      if (result.success && result.publicUrl) {
        await updateAdminProfileAction({ avatar_url: result.publicUrl })
        toast.success("Profile photo updated", { id: toastId })
        await loadAccountData()
      } else {
        toast.error(result.error || "Upload failed", { id: toastId })
      }
    } catch {
      toast.error("Upload failed", { id: toastId })
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isUpdatingPassword) return

    if (newPassword.length < 8) {
      toast.error("Password must be at least 8 characters long.")
      return
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match.")
      return
    }

    setIsUpdatingPassword(true)
    try {
      const supabase = createClient()
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) {
        toast.error(error.message || "Failed to update password")
        return
      }
      setNewPassword("")
      setConfirmPassword("")
      toast.success("Password updated successfully")
    } catch (err: any) {
      toast.error(err?.message || "An error occurred while updating password")
    } finally {
      setIsUpdatingPassword(false)
    }
  }

  const handleStartTotpSetup = async () => {
    setTotpBusy(true)
    try {
      const label = totpFactors.length === 0 ? "Authenticator App" : "Backup Authenticator"
      const res = await startAdditionalTotpEnrollmentAction(label)
      if (!res.success || !res.factorId || !res.qrCode || !res.secret) {
        toast.error(res.error || "Unable to start authenticator setup")
        return
      }
      setTotpEnrollData({
        factorId: res.factorId,
        qrCode: res.qrCode,
        secret: res.secret,
      })
      setTotpCode("")
      setEnrollingTotp(true)
    } finally {
      setTotpBusy(false)
    }
  }

  const handleVerifyTotpSetup = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!totpEnrollData) return
    setTotpBusy(true)
    try {
      const res = await verifyAdditionalTotpEnrollmentAction(totpEnrollData.factorId, totpCode)
      if (!res.success) {
        toast.error(res.error || "Invalid 6-digit code")
        return
      }
      toast.success("2-Step Verification enabled")
      setEnrollingTotp(false)
      setTotpEnrollData(null)
      setTotpCode("")
      await loadAccountData()
    } finally {
      setTotpBusy(false)
    }
  }

  const handleRemoveFactor = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!removingFactorId) return
    setRemoveBusy(true)
    try {
      const res = await removeTotpFactorAction(removingFactorId, removeCode)
      if (!res.success) {
        toast.error(res.error || "Verification failed")
        return
      }
      toast.success(
        totpFactors.length <= 1
          ? "2-Step Verification disabled"
          : "Authenticator removed"
      )
      setRemovingFactorId(null)
      setRemoveCode("")
      await loadAccountData()
    } finally {
      setRemoveBusy(false)
    }
  }

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case "super_admin":
        return "bg-[#FDF2F1] text-[#D84B45] border-[#F9CFCC]"
      case "admin":
        return "bg-[#FEF6EE] text-[#E85A24] border-[#FCE2CC]"
      case "manager":
        return "bg-blue-50 text-blue-700 border-blue-200"
      default:
        return "bg-[#F4F3EE] text-[#57534E] border-[#EAE8E2]"
    }
  }

  const getInitial = (email: string) => {
    return email?.charAt(0)?.toUpperCase() || "A"
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <LoaderCircle className="h-6 w-6 animate-spin text-[#E85A24]" />
      </div>
    )
  }

  if (!profile || !user) {
    return (
      <div className="text-center py-12 text-xs text-[#77736D]">
        Unable to load account.
      </div>
    )
  }

  const isTotpEnabled = totpFactors.length > 0

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* A. Profile Card (7 columns on desktop) */}
      <section className="lg:col-span-7 cedar-settings-card space-y-5">
        <div className="border-b border-[#EAE8E2] pb-3.5">
          <h2 className="text-[15px] font-semibold text-[#171717]">Profile</h2>
          <p className="text-xs text-[#77736D] mt-1">
            Personal administrator identity, role, and account status.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
          <div className="relative group shrink-0">
            <Avatar className="h-16 w-16 border-2 border-white shadow-sm">
              <AvatarImage src={profile.avatar_url || ""} />
              <AvatarFallback className="bg-[#FEF6EE] text-[#E85A24] text-xl font-semibold">
                {getInitial(user.email)}
              </AvatarFallback>
            </Avatar>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="absolute -bottom-1 -right-1 p-1.5 bg-[#E85A24] text-white rounded-full hover:bg-[#D14C1A] transition-colors shadow-xs cursor-pointer"
              title="Change profile photo"
            >
              <Camera className="h-3 w-3" />
            </button>
            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              accept="image/*"
              onChange={handleFileChange}
            />
          </div>

          <div className="space-y-1.5 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className={getRoleBadgeColor(profile.role)}>
                <Shield className="h-3 w-3 mr-1" />
                {profile.role.replace("_", " ")}
              </Badge>
              <Badge
                variant="outline"
                className={
                  profile.is_active
                    ? "bg-[#EAF6ED] text-[#27865A] border-[#CDEED5]"
                    : "bg-[#F4F3EE] text-[#77736D] border-[#EAE8E2]"
                }
              >
                {profile.is_active ? "Active" : "Suspended"}
              </Badge>
            </div>
            <p className="text-xs text-[#77736D]">
              Role and account status are managed by a Super Admin.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveName} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="displayName">Full Name</Label>
              <Input
                id="displayName"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Enter your full name"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-[#8E8B85]" />
                Email Address
              </Label>
              <Input value={user.email || ""} disabled readOnly className="opacity-75" />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#EAE8E2]">
            <span className="text-xs text-[#77736D] flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-[#8E8B85]" />
              Member since{" "}
              {new Date(profile.created_at).toLocaleDateString("en-IN", {
                year: "numeric",
                month: "short",
                day: "numeric",
              })}
            </span>

            <button
              type="submit"
              disabled={!isProfileDirty || isSavingProfile}
              className="cedar-admin-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium rounded-xl disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer w-fit"
            >
              {isSavingProfile ? (
                <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>{isSavingProfile ? "Saving..." : "Save Profile"}</span>
            </button>
          </div>
        </form>
      </section>

      {/* B. Password Card (5 columns on desktop) */}
      <section className="lg:col-span-5 cedar-settings-card space-y-5">
        <div className="border-b border-[#EAE8E2] pb-3.5">
          <h2 className="text-[15px] font-semibold text-[#171717]">Password</h2>
          <p className="text-xs text-[#77736D] mt-1">
            Update your administrator login password via Supabase Auth.
          </p>
        </div>

        <form onSubmit={handleChangePassword} className="space-y-4">
          <div className="space-y-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="newPassword">New Password</Label>
              <Input
                id="newPassword"
                type="password"
                placeholder="Minimum 8 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirmPassword">Confirm New Password</Label>
              <Input
                id="confirmPassword"
                type="password"
                placeholder="Re-enter new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
              />
            </div>
          </div>

          <div className="flex justify-end pt-3 border-t border-[#EAE8E2]">
            <button
              type="submit"
              disabled={!newPassword || !confirmPassword || isUpdatingPassword}
              className="cedar-admin-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium rounded-xl disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer w-full sm:w-auto justify-center"
            >
              {isUpdatingPassword ? (
                <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Lock className="h-3.5 w-3.5" />
              )}
              <span>{isUpdatingPassword ? "Updating..." : "Change Password"}</span>
            </button>
          </div>
        </form>
      </section>

      {/* C. Minimal 2-Step Verification Card (Full Width 12 cols) */}
      <section className="lg:col-span-12 cedar-settings-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#EAE8E2] pb-3.5">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#FFF4EE] text-[#E85A24] flex items-center justify-center shrink-0 mt-0.5">
              <Smartphone className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-[15px] font-semibold text-[#171717]">
                2-Step Verification
              </h2>
              <p className="text-xs text-[#77736D] mt-0.5">
                Use an authenticator app (Google Authenticator, Microsoft Authenticator, or 1Password) after Email OTP on sign-in.
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border w-fit ${
              isTotpEnabled
                ? "bg-[#EAF6ED] text-[#27865A] border-[#CDEED5]"
                : "bg-[#FAF9F6] text-[#77736D] border-[#EAE8E2]"
            }`}
          >
            {isTotpEnabled ? (
              <>
                <CheckCircle2 className="h-3 w-3" /> Enabled
              </>
            ) : (
              "Off"
            )}
          </span>
        </div>

        {/* Active authenticators list */}
        {isTotpEnabled && (
          <div className="space-y-2.5">
            {totpFactors.map((factor) => (
              <div
                key={factor.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-[#EAE8E2] bg-[#FAF9F6]/60"
              >
                <div>
                  <p className="text-xs font-semibold text-[#171717]">{factor.friendlyName}</p>
                  <p className="text-[11px] text-[#77736D] mt-0.5">
                    Added{" "}
                    {new Date(factor.createdAt).toLocaleDateString("en-IN", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </p>
                </div>

                {removingFactorId === factor.id ? (
                  <form onSubmit={handleRemoveFactor} className="flex flex-wrap items-center gap-2.5">
                    <OtpInput
                      length={6}
                      groupSize={3}
                      size="sm"
                      type="numeric"
                      value={removeCode}
                      onChange={setRemoveCode}
                      disabled={removeBusy}
                    />
                    <button
                      type="submit"
                      disabled={removeBusy || removeCode.length !== 6}
                      className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium disabled:opacity-50 cursor-pointer"
                    >
                      {removeBusy ? "Confirming..." : "Confirm"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRemovingFactorId(null)
                        setRemoveCode("")
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-[#EAE8E2] bg-white text-xs text-[#77736D] hover:text-[#171717] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setRemovingFactorId(factor.id)
                      setRemoveCode("")
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#EAE8E2] bg-white text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer w-fit"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{totpFactors.length <= 1 ? "Disable" : "Remove"}</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Enrollment flow or clean trigger button */}
        {!enrollingTotp ? (
          <div className="flex items-center justify-between gap-3 pt-1">
            <p className="text-xs text-[#77736D]">
              {isTotpEnabled
                ? "You can add a backup authenticator on a second device."
                : "Set up an authenticator app to turn on 2-Step Verification."}
            </p>
            <button
              type="button"
              onClick={handleStartTotpSetup}
              disabled={totpBusy}
              className="cedar-admin-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl disabled:opacity-50 cursor-pointer shrink-0"
            >
              {totpBusy ? (
                <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              <span>{isTotpEnabled ? "Add Backup" : "Set up Authenticator"}</span>
            </button>
          </div>
        ) : (
          totpEnrollData && (
            <div className="rounded-xl border border-[#EAE8E2] bg-[#FAF9F6] p-4 space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[#171717]">
                  Scan QR code with your authenticator app
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEnrollingTotp(false)
                    setTotpEnrollData(null)
                    setTotpCode("")
                  }}
                  className="text-xs text-[#77736D] hover:text-[#171717] cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-5">
                <div className="p-2.5 bg-white rounded-xl border border-[#EAE8E2] shrink-0">
                  <img
                    src={totpEnrollData.qrCode}
                    alt="Authenticator QR code"
                    className="w-36 h-36 object-contain"
                  />
                </div>

                <div className="space-y-3 flex-1 w-full">
                  <div className="flex items-center gap-2 p-2.5 rounded-lg bg-white border border-[#EAE8E2]">
                    <KeyRound className="h-3.5 w-3.5 text-[#E85A24] shrink-0" />
                    <code className="text-xs font-mono text-[#171717] break-all flex-1">
                      {totpEnrollData.secret}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(totpEnrollData.secret)
                        setSecretCopied(true)
                        setTimeout(() => setSecretCopied(false), 2000)
                      }}
                      className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded bg-[#FAF9F6] border border-[#EAE8E2] text-[11px] cursor-pointer"
                    >
                      {secretCopied ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span>{secretCopied ? "Copied" : "Copy"}</span>
                    </button>
                  </div>

                  <form onSubmit={handleVerifyTotpSetup} className="flex flex-wrap items-center gap-3">
                    <OtpInput
                      length={6}
                      groupSize={3}
                      size="sm"
                      type="numeric"
                      value={totpCode}
                      onChange={setTotpCode}
                      disabled={totpBusy}
                    />
                    <button
                      type="submit"
                      disabled={totpBusy || totpCode.length !== 6}
                      className="cedar-admin-btn-primary px-4 py-2 rounded-xl text-xs font-medium disabled:opacity-50 cursor-pointer"
                    >
                      {totpBusy ? "Verifying..." : "Verify & Enable"}
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )
        )}
      </section>
    </div>
  )
}
