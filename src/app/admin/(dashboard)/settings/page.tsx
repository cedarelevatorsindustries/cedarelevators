import { redirect } from "next/navigation"

export default function SettingsLandingPage() {
  redirect("/admin/settings/general")
}
