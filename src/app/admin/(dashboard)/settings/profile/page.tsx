"use client"

import { useEffect, useState, useRef, useMemo } from "react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import {
  getCurrentAdminAction,
  updateAdminProfileAction,
  uploadAdminAvatarAction,
} from "@/lib/actions/admin-auth"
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

  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    loadProfile()
    return () => {
      setIsDirty(false)
    }
  }, [setIsDirty])

  const loadProfile = async () => {
    try {
      const result = await getCurrentAdminAction()
      if (result?.profile && result?.user) {
        setProfile(result.profile)
        setUser(result.user)
        const name = result.profile.display_name || ""
        setDisplayName(name)
        setInitialDisplayName(name)
      }
    } catch (error) {
      console.error("Error loading profile:", error)
      toast.error("Failed to load profile")
    } finally {
      setIsLoading(false)
    }
  }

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
        await loadProfile()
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
        await loadProfile()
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
        Unable to load profile.
      </div>
    )
  }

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
          {/* Avatar */}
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

          {/* Read-only Role & Status Badges */}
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

        {/* Full Name Form + Read-only Email & Member Since */}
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
              disabled={
                !newPassword || !confirmPassword || isUpdatingPassword
              }
              className="cedar-admin-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium rounded-xl disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer w-full sm:w-auto justify-center"
            >
              {isUpdatingPassword ? (
                <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Lock className="h-3.5 w-3.5" />
              )}
              <span>
                {isUpdatingPassword ? "Updating..." : "Change Password"}
              </span>
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
