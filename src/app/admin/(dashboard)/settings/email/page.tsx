"use client"

import { useEffect, useState, useMemo } from "react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { toast } from "sonner"
import {
  getStoreSettings,
  updateStoreSettings,
  getEmailServiceStatusAction,
} from "@/lib/services/settings"
import { getCurrentAdminAction } from "@/lib/actions/admin-auth"
import type { AdminProfile } from "@/lib/admin-auth-client"
import { Tier2Guard } from "@/components/admin/settings-guards"
import { EmailTemplatePreviewPanel } from "@/components/admin/email-template-preview-panel"
import { useSettings } from "@/modules/admin/settings/settings-context"
import { LoaderCircle, Save, CheckCircle2, AlertCircle } from "lucide-react"

interface EmailSettingsFormState {
  email_sender_name: string
  email_sender_address: string
  email_reply_to: string
  admin_notification_email: string
  notify_customer_quote_confirmation: boolean
  notify_admin_new_quote: boolean
  notify_customer_quote_issued: boolean
  enquiry_notification_email: string
  notify_customer_enquiry_confirmation: boolean
}

export default function EmailSettingsPage() {
  const { setIsDirty } = useSettings()
  const [profile, setProfile] = useState<AdminProfile | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [resendConfigured, setResendConfigured] = useState<boolean | null>(null)
  const [settingsId, setSettingsId] = useState<string | null>(null)
  const [initialState, setInitialState] = useState<EmailSettingsFormState | null>(null)
  const [formData, setFormData] = useState<EmailSettingsFormState>({
    email_sender_name: "Cedar Elevators",
    email_sender_address: "noreply@updates.cedarelevators.in",
    email_reply_to: "",
    admin_notification_email: "",
    notify_customer_quote_confirmation: true,
    notify_admin_new_quote: true,
    notify_customer_quote_issued: true,
    enquiry_notification_email: "",
    notify_customer_enquiry_confirmation: true,
  })

  useEffect(() => {
    let active = true
    async function load() {
      setIsLoading(true)
      try {
        const [authRes, storeRes, statusRes] = await Promise.all([
          getCurrentAdminAction(),
          getStoreSettings(),
          getEmailServiceStatusAction(),
        ])

        if (!active) return
        if (authRes?.profile) setProfile(authRes.profile)
        setResendConfigured(statusRes.configured)

        if (storeRes.success && storeRes.data) {
          const d = storeRes.data
          setSettingsId(d.id)
          const loaded: EmailSettingsFormState = {
            email_sender_name: d.email_sender_name || "Cedar Elevators",
            email_sender_address:
              d.email_sender_address || "noreply@updates.cedarelevators.in",
            email_reply_to: d.email_reply_to || "",
            admin_notification_email: d.admin_notification_email || "",
            notify_customer_quote_confirmation:
              d.notify_customer_quote_confirmation ?? true,
            notify_admin_new_quote: d.notify_admin_new_quote ?? true,
            notify_customer_quote_issued: d.notify_customer_quote_issued ?? true,
            enquiry_notification_email: d.enquiry_notification_email || "",
            notify_customer_enquiry_confirmation:
              d.notify_customer_enquiry_confirmation ?? true,
          }
          setFormData(loaded)
          setInitialState(loaded)
        }
      } catch (err) {
        console.error("Failed to load email settings:", err)
        toast.error("Failed to load email settings")
      } finally {
        if (active) setIsLoading(false)
      }
    }
    load()
    return () => {
      active = false
      setIsDirty(false)
    }
  }, [setIsDirty])

  const hasChanges = useMemo(() => {
    if (!initialState) return false
    return JSON.stringify(formData) !== JSON.stringify(initialState)
  }, [formData, initialState])

  useEffect(() => {
    setIsDirty(hasChanges)
  }, [hasChanges, setIsDirty])

  const updateField = <K extends keyof EmailSettingsFormState>(
    field: K,
    value: EmailSettingsFormState[K]
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const validate = (): string | null => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!formData.email_sender_name.trim()) {
      return "Sender Name is required."
    }
    if (!emailRegex.test(formData.email_sender_address.trim())) {
      return "Please enter a valid Sender Email address."
    }
    if (
      formData.email_reply_to.trim() &&
      !emailRegex.test(formData.email_reply_to.trim())
    ) {
      return "Please enter a valid Reply-To Email address."
    }
    if (
      formData.admin_notification_email.trim() &&
      !emailRegex.test(formData.admin_notification_email.trim())
    ) {
      return "Please enter a valid quotation admin recipient email."
    }
    if (
      formData.enquiry_notification_email.trim() &&
      !emailRegex.test(formData.enquiry_notification_email.trim())
    ) {
      return "Please enter a valid general enquiry recipient email."
    }
    return null
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!settingsId || isSaving || !hasChanges) return

    const err = validate()
    if (err) {
      toast.error(err)
      return
    }

    setIsSaving(true)
    try {
      const result = await updateStoreSettings(settingsId, {
        email_sender_name: formData.email_sender_name.trim(),
        email_sender_address: formData.email_sender_address.trim(),
        email_reply_to: formData.email_reply_to.trim() || null,
        admin_notification_email: formData.admin_notification_email.trim() || null,
        notify_customer_quote_confirmation:
          formData.notify_customer_quote_confirmation,
        notify_admin_new_quote: formData.notify_admin_new_quote,
        notify_customer_quote_issued: formData.notify_customer_quote_issued,
        enquiry_notification_email:
          formData.enquiry_notification_email.trim() || null,
        notify_customer_enquiry_confirmation:
          formData.notify_customer_enquiry_confirmation,
      })

      if (result.success) {
        setInitialState(formData)
        setIsDirty(false)
        toast.success("Email & notification settings saved")
      } else {
        toast.error(result.error || "Failed to save email settings")
      }
    } catch (error) {
      console.error("Error saving email settings:", error)
      toast.error("An error occurred while saving")
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <LoaderCircle className="h-6 w-6 animate-spin text-[#E85A24]" />
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="text-center py-12 text-xs text-[#77736D]">
        Unable to load administrator profile.
      </div>
    )
  }

  return (
    <Tier2Guard userRole={profile.role}>
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* A. Email Identity Card (Full Width 12 cols) */}
          <section className="lg:col-span-12 cedar-settings-card space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#EAE8E2] pb-3.5">
              <div>
                <h2 className="text-[15px] font-semibold text-[#171717]">Email Identity</h2>
                <p className="text-xs text-[#77736D] mt-1">
                  Transactional sender identity powered by Resend. API credentials remain server-side.
                </p>
              </div>

              {resendConfigured !== null && (
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border w-fit ${
                    resendConfigured
                      ? "bg-[#EAF6ED] text-[#27865A] border-[#CDEED5]"
                      : "bg-[#FDF2F1] text-[#D84B45] border-[#F9CFCC]"
                  }`}
                >
                  {resendConfigured ? (
                    <>
                      <CheckCircle2 className="h-3 w-3" /> Resend Connected
                    </>
                  ) : (
                    <>
                      <AlertCircle className="h-3 w-3" /> Resend Key Missing
                    </>
                  )}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="senderName">Sender Name</Label>
                <Input
                  id="senderName"
                  placeholder="Cedar Elevators"
                  value={formData.email_sender_name}
                  onChange={(e) => updateField("email_sender_name", e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="senderEmail">Sender Email</Label>
                <Input
                  id="senderEmail"
                  type="email"
                  placeholder="noreply@updates.cedarelevators.in"
                  value={formData.email_sender_address}
                  onChange={(e) => updateField("email_sender_address", e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="replyToEmail">Reply-To Email</Label>
                <Input
                  id="replyToEmail"
                  type="email"
                  placeholder="support@cedarelevators.in"
                  value={formData.email_reply_to}
                  onChange={(e) => updateField("email_reply_to", e.target.value)}
                />
              </div>
            </div>
          </section>

          {/* B. Quotation Notifications Card (7 cols on desktop) */}
          <section className="lg:col-span-7 cedar-settings-card space-y-5">
            <div className="border-b border-[#EAE8E2] pb-3.5">
              <h2 className="text-[15px] font-semibold text-[#171717]">
                Quotation Notifications
              </h2>
              <p className="text-xs text-[#77736D] mt-1">
                Automated emails sent during the Phase 1 quotation lifecycle.
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-4 p-3 rounded-xl bg-[#FAF9F6] border border-[#EAE8E2]">
                <div>
                  <Label htmlFor="toggleCustomerQuoteConfirm" className="font-medium text-[#171717] cursor-pointer">
                    Customer quotation submission confirmation
                  </Label>
                  <p className="text-[11px] text-[#77736D] mt-0.5">
                    Send an acknowledgement email when a customer submits a quote request.
                  </p>
                </div>
                <Switch
                  id="toggleCustomerQuoteConfirm"
                  checked={formData.notify_customer_quote_confirmation}
                  onCheckedChange={(v) =>
                    updateField("notify_customer_quote_confirmation", v)
                  }
                />
              </div>

              <div className="flex items-center justify-between gap-4 p-3 rounded-xl bg-[#FAF9F6] border border-[#EAE8E2]">
                <div>
                  <Label htmlFor="toggleAdminNewQuote" className="font-medium text-[#171717] cursor-pointer">
                    Admin new quotation notification
                  </Label>
                  <p className="text-[11px] text-[#77736D] mt-0.5">
                    Notify the admin team immediately when a new quotation arrives.
                  </p>
                </div>
                <Switch
                  id="toggleAdminNewQuote"
                  checked={formData.notify_admin_new_quote}
                  onCheckedChange={(v) => updateField("notify_admin_new_quote", v)}
                />
              </div>

              <div className="flex items-center justify-between gap-4 p-3 rounded-xl bg-[#FAF9F6] border border-[#EAE8E2]">
                <div>
                  <Label htmlFor="toggleCustomerQuoteIssued" className="font-medium text-[#171717] cursor-pointer">
                    Customer quotation issued notification
                  </Label>
                  <p className="text-[11px] text-[#77736D] mt-0.5">
                    Send the finalized quotation PDF and link to the customer once issued.
                  </p>
                </div>
                <Switch
                  id="toggleCustomerQuoteIssued"
                  checked={formData.notify_customer_quote_issued}
                  onCheckedChange={(v) =>
                    updateField("notify_customer_quote_issued", v)
                  }
                />
              </div>

              <div className="space-y-1.5 pt-2">
                <Label htmlFor="adminRecipientEmail">
                  Admin Notification Recipient Email
                </Label>
                <Input
                  id="adminRecipientEmail"
                  type="email"
                  placeholder="quotes@cedarelevators.in"
                  value={formData.admin_notification_email}
                  onChange={(e) =>
                    updateField("admin_notification_email", e.target.value)
                  }
                />
              </div>
            </div>
          </section>

          {/* C. General Enquiry Notifications Card (5 cols on desktop) */}
          <section className="lg:col-span-5 cedar-settings-card space-y-5">
            <div className="border-b border-[#EAE8E2] pb-3.5">
              <h2 className="text-[15px] font-semibold text-[#171717]">
                General Enquiry Notifications
              </h2>
              <p className="text-xs text-[#77736D] mt-1">
                Routing and confirmation settings for general contact enquiries.
              </p>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="enquiryRecipientEmail">
                  Admin Notification Recipient Email
                </Label>
                <Input
                  id="enquiryRecipientEmail"
                  type="email"
                  placeholder="enquiries@cedarelevators.in"
                  value={formData.enquiry_notification_email}
                  onChange={(e) =>
                    updateField("enquiry_notification_email", e.target.value)
                  }
                />
              </div>

              <div className="flex items-center justify-between gap-4 p-3 rounded-xl bg-[#FAF9F6] border border-[#EAE8E2]">
                <div>
                  <Label htmlFor="toggleEnquiryConfirm" className="font-medium text-[#171717] cursor-pointer">
                    Customer enquiry confirmation
                  </Label>
                  <p className="text-[11px] text-[#77736D] mt-0.5">
                    Send an automated confirmation email when a visitor submits an enquiry.
                  </p>
                </div>
                <Switch
                  id="toggleEnquiryConfirm"
                  checked={formData.notify_customer_enquiry_confirmation}
                  onCheckedChange={(v) =>
                    updateField("notify_customer_enquiry_confirmation", v)
                  }
                />
              </div>
            </div>
          </section>
        </div>

        {/* Save Changes */}
        <div className="flex items-center justify-between gap-4 pt-2">
          <p className="text-xs text-[#77736D]">
            {hasChanges ? "You have unsaved changes." : "All email preferences are up to date."}
          </p>
          <button
            type="submit"
            disabled={!hasChanges || isSaving}
            className="cedar-admin-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium rounded-xl disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {isSaving ? (
              <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>{isSaving ? "Saving..." : "Save Changes"}</span>
          </button>
        </div>
      </form>
      {profile?.role === "super_admin" && <EmailTemplatePreviewPanel />}
    </Tier2Guard>
  )
}
