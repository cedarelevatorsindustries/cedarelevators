"use client"

import { useEffect, useState, useMemo } from "react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { toast } from "sonner"
import { getStoreSettings, updateStoreSettings } from "@/lib/services/settings"
import type { StoreSettings } from "@/lib/types/settings"
import { LoaderCircle, Save } from "lucide-react"
import { useSettings } from "@/modules/admin/settings/settings-context"

const DEFAULT_HIDDEN_PRICE_MESSAGE =
  "Pricing available on request. Submit a quotation enquiry to receive a customized price."

interface GeneralFormState {
  store_name: string
  support_email: string
  support_phone: string
  secondary_phone: string
  whatsapp_number: string
  address_line1: string
  address_line2: string
  city: string
  state: string
  postal_code: string
  country: string
  show_product_prices: boolean
  hidden_price_message: string
}

export function GeneralSettingsForm() {
  const { setIsDirty } = useSettings()
  const [isSaving, setIsSaving] = useState(false)
  const [isFetching, setIsFetching] = useState(true)
  const [settingsId, setSettingsId] = useState<string | null>(null)
  const [initialState, setInitialState] = useState<GeneralFormState | null>(null)
  const [formData, setFormData] = useState<GeneralFormState>({
    store_name: "",
    support_email: "",
    support_phone: "",
    secondary_phone: "",
    whatsapp_number: "",
    address_line1: "",
    address_line2: "",
    city: "",
    state: "",
    postal_code: "",
    country: "India",
    show_product_prices: true,
    hidden_price_message: DEFAULT_HIDDEN_PRICE_MESSAGE,
  })

  useEffect(() => {
    let active = true
    async function load() {
      setIsFetching(true)
      try {
        const result = await getStoreSettings()
        if (active && result.success && result.data) {
          const d: StoreSettings = result.data
          setSettingsId(d.id)
          const loaded: GeneralFormState = {
            store_name: d.store_name || "",
            support_email: d.support_email || "",
            support_phone: d.support_phone || "",
            secondary_phone: d.secondary_phone || "",
            whatsapp_number: d.whatsapp_number || "",
            address_line1: d.address_line1 || "",
            address_line2: d.address_line2 || "",
            city: d.city || "",
            state: d.state || "",
            postal_code: d.postal_code || "",
            country: d.country || "India",
            show_product_prices: d.show_product_prices ?? true,
            hidden_price_message:
              d.hidden_price_message?.trim() || DEFAULT_HIDDEN_PRICE_MESSAGE,
          }
          setFormData(loaded)
          setInitialState(loaded)
        }
      } catch (error) {
        console.error("Error fetching settings:", error)
        toast.error("Failed to load general settings")
      } finally {
        if (active) setIsFetching(false)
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

  const updateField = <K extends keyof GeneralFormState>(
    field: K,
    value: GeneralFormState[K]
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const validate = (): string | null => {
    if (!formData.store_name.trim()) {
      return "Store name is required."
    }
    if (
      formData.support_email.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.support_email.trim())
    ) {
      return "Please enter a valid support email address."
    }
    const phoneRegex = /^[+\d\s()-]{7,20}$/
    if (
      formData.support_phone.trim() &&
      !phoneRegex.test(formData.support_phone.trim())
    ) {
      return "Please enter a valid support phone number."
    }
    if (
      formData.secondary_phone.trim() &&
      !phoneRegex.test(formData.secondary_phone.trim())
    ) {
      return "Please enter a valid secondary phone number."
    }
    if (
      formData.whatsapp_number.trim() &&
      !phoneRegex.test(formData.whatsapp_number.trim())
    ) {
      return "Please enter a valid WhatsApp number."
    }
    if (!formData.show_product_prices && !formData.hidden_price_message.trim()) {
      return "Please enter a message to display when product prices are hidden."
    }
    return null
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!settingsId || isSaving || !hasChanges) return

    const validationError = validate()
    if (validationError) {
      toast.error(validationError)
      return
    }

    setIsSaving(true)
    try {
      const payload = {
        store_name: formData.store_name.trim(),
        support_email: formData.support_email.trim() || null,
        support_phone: formData.support_phone.trim() || null,
        secondary_phone: formData.secondary_phone.trim() || null,
        whatsapp_number: formData.whatsapp_number.trim() || null,
        address_line1: formData.address_line1.trim() || null,
        address_line2: formData.address_line2.trim() || null,
        city: formData.city.trim() || null,
        state: formData.state.trim() || null,
        postal_code: formData.postal_code.trim() || null,
        country: formData.country.trim() || "India",
        show_product_prices: formData.show_product_prices,
        hidden_price_message:
          formData.hidden_price_message.trim() || DEFAULT_HIDDEN_PRICE_MESSAGE,
      }

      const result = await updateStoreSettings(settingsId, payload)
      if (result.success) {
        setInitialState(formData)
        setIsDirty(false)
        toast.success("General settings saved")
      } else {
        toast.error(result.error || "Failed to save settings")
      }
    } catch (error) {
      console.error("Error saving general settings:", error)
      toast.error("An error occurred while saving")
    } finally {
      setIsSaving(false)
    }
  }

  if (isFetching) {
    return (
      <div className="flex items-center justify-center py-12">
        <LoaderCircle className="h-6 w-6 animate-spin text-[#E85A24]" />
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Main 12-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Row 1 Left (8 cols): Store Information Card */}
        <section className="lg:col-span-8 cedar-settings-card space-y-5">
          <div className="border-b border-[#EAE8E2] pb-3.5">
            <h2 className="text-[15px] font-semibold text-[#171717]">
              Store Information
            </h2>
            <p className="text-xs text-[#77736D] mt-1">
              Public-facing Cedar Elevators identity and customer contact channels.
            </p>
          </div>

          <div className="space-y-4">
            {/* Store Name (Full Width) */}
            <div className="space-y-1.5">
              <Label htmlFor="storeName">Store Name</Label>
              <Input
                id="storeName"
                placeholder="Cedar Elevators Industries"
                value={formData.store_name}
                onChange={(e) => updateField("store_name", e.target.value)}
              />
            </div>

            {/* 2-Column Contact Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="supportEmail">Support Email</Label>
                <Input
                  id="supportEmail"
                  type="email"
                  placeholder="support@cedarelevators.in"
                  value={formData.support_email}
                  onChange={(e) => updateField("support_email", e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="supportPhone">Support Phone</Label>
                <Input
                  id="supportPhone"
                  placeholder="+91 7871731844"
                  value={formData.support_phone}
                  onChange={(e) => updateField("support_phone", e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="secondaryPhone">
                  Secondary Phone{" "}
                  <span className="text-[#8E8B85] font-normal">(optional)</span>
                </Label>
                <Input
                  id="secondaryPhone"
                  placeholder="+04431622669"
                  value={formData.secondary_phone}
                  onChange={(e) => updateField("secondary_phone", e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="whatsappNumber">WhatsApp Number</Label>
                <Input
                  id="whatsappNumber"
                  placeholder="+91 7871731844"
                  value={formData.whatsapp_number}
                  onChange={(e) => updateField("whatsapp_number", e.target.value)}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Row 1 Right (4 cols): Product Price Visibility Card */}
        <section className="lg:col-span-4 cedar-settings-card space-y-5">
          <div className="border-b border-[#EAE8E2] pb-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold text-[#171717]">
                Product Price Visibility
              </h2>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                  formData.show_product_prices
                    ? "bg-[#EAF6ED] text-[#27865A] border-[#CDEED5]"
                    : "bg-[#FEF6EE] text-[#E85A24] border-[#FCE2CC]"
                }`}
              >
                {formData.show_product_prices ? "Prices Visible" : "Prices Hidden"}
              </span>
            </div>
            <p className="text-xs text-[#77736D] mt-1">
              Control price display across the public catalogue and product pages.
            </p>
          </div>

          <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E2]">
            <div className="space-y-0.5">
              <Label
                htmlFor="displayPricesSwitch"
                className="text-[13px] font-medium text-[#171717] cursor-pointer"
              >
                Display Product Prices
              </Label>
              <p className="text-[11px] text-[#77736D] leading-snug">
                {formData.show_product_prices
                  ? "Public visitors can see configured product prices."
                  : "Public prices are hidden behind your enquiry message."}
              </p>
            </div>
            <Switch
              id="displayPricesSwitch"
              checked={formData.show_product_prices}
              onCheckedChange={(checked) =>
                updateField("show_product_prices", checked)
              }
            />
          </div>

          {!formData.show_product_prices && (
            <div className="space-y-1.5">
              <Label htmlFor="hiddenPriceMessage">Hidden-Price Enquiry Message</Label>
              <Textarea
                id="hiddenPriceMessage"
                rows={3}
                placeholder={DEFAULT_HIDDEN_PRICE_MESSAGE}
                value={formData.hidden_price_message}
                onChange={(e) =>
                  updateField("hidden_price_message", e.target.value)
                }
                className="p-3"
              />
              <p className="text-[11px] text-[#8E8B85] leading-relaxed">
                Displayed in place of prices publicly. Admin pricing and quotations remain unaffected.
              </p>
            </div>
          )}
        </section>

        {/* Row 2 Full Width (12 cols): Business Address Card */}
        <section className="lg:col-span-12 cedar-settings-card space-y-5">
          <div className="border-b border-[#EAE8E2] pb-3.5">
            <h2 className="text-[15px] font-semibold text-[#171717]">
              Business Address
            </h2>
            <p className="text-xs text-[#77736D] mt-1">
              Registered office and showroom address shown in the website footer and quotation documents.
            </p>
          </div>

          <div className="space-y-4">
            {/* Address Line 1 & 2 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="addressLine1">Address Line 1</Label>
                <Input
                  id="addressLine1"
                  placeholder="20, Ground Floor, Vinayagar Koil Street"
                  value={formData.address_line1}
                  onChange={(e) => updateField("address_line1", e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="addressLine2">Address Line 2</Label>
                <Input
                  id="addressLine2"
                  placeholder="Kalaivanar Nagar, Padi"
                  value={formData.address_line2}
                  onChange={(e) => updateField("address_line2", e.target.value)}
                />
              </div>
            </div>

            {/* Balanced 2-Column Layout for City / State / Postal Code / Country */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="city">City</Label>
                <Input
                  id="city"
                  placeholder="Chennai"
                  value={formData.city}
                  onChange={(e) => updateField("city", e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="state">State</Label>
                <Input
                  id="state"
                  placeholder="Tamil Nadu"
                  value={formData.state}
                  onChange={(e) => updateField("state", e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="postalCode">Postal Code</Label>
                <Input
                  id="postalCode"
                  placeholder="600050"
                  value={formData.postal_code}
                  onChange={(e) => updateField("postal_code", e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="country">Country</Label>
                <Input
                  id="country"
                  placeholder="India"
                  value={formData.country}
                  onChange={(e) => updateField("country", e.target.value)}
                />
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Aligned Save Footer */}
      <div className="flex items-center justify-between gap-4 pt-2">
        <p className="text-xs text-[#77736D]">
          {hasChanges ? "You have unsaved changes." : "All general settings are up to date."}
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
  )
}
