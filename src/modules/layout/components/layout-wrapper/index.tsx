import Layout from "@/modules/layout"
import Footer from "@/modules/layout/components/desktop/footer"
import { FloatingActionCard } from "@/components/ui/floating-actions"
import { getCachedCategories } from "@/lib/data/cached-catalog"
import { getPublicStoreSettings } from "@/lib/data/store-config"
import { PriceVisibilityProvider } from "@/lib/context/price-visibility-context"
import type { NavbarConfig } from "@/modules/layout/components/desktop/navbar/config"

interface LayoutWrapperProps {
  children: React.ReactNode
  customConfig?: Partial<NavbarConfig>
}

export default async function LayoutWrapper({ children, customConfig }: LayoutWrapperProps) {
  const [categories, publicSettings] = await Promise.all([
    getCachedCategories(),
    getPublicStoreSettings(),
  ])

  const isLoggedIn = false
  const userType = "guest" as const
  const companyName = null

  return (
    <PriceVisibilityProvider
      showPrices={publicSettings?.show_product_prices ?? true}
      hiddenMessage={publicSettings?.hidden_price_message ?? undefined}
    >
      <div className="min-h-screen flex flex-col">
        <Layout
          categories={categories}
          customConfig={customConfig}
          isLoggedIn={isLoggedIn}
          userType={userType}
          companyName={companyName}
        />
        <main className="flex-1 profile-page-main">
          {children}
        </main>

        {/* Universal Responsive Footer */}
        <Footer isAuthenticated={isLoggedIn} />

        {/* Floating Action Buttons */}
        <FloatingActionCard
          whatsappNumber={process.env.NEXT_PUBLIC_WHATSAPP_NUMBER}
          showSurvey={false}
        />
      </div>
    </PriceVisibilityProvider>
  )
}

