import { redirect } from "next/navigation"

export default function SecuritySettingsRedirectPage() {
  redirect("/admin/settings/profile")
}
