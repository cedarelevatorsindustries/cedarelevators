import type { Metadata, Viewport } from "next"
import { GeistSans } from "geist/font/sans"
import "@/styles/globals.css"
import { JsonLd } from "@/components/seo/json-ld"
import { generateOrganizationSchema, generateWebSiteSchema } from "@/lib/seo/structured-data"
import { Toaster } from "@/components/ui/sonner"
import { PwaInstallPrompt } from "@/components/pwa/pwa-install-prompt"
import { SwManager } from "@/components/pwa/sw-manager"
import { ConnectivityBanner } from "@/components/pwa/connectivity-banner"
import { QueryProvider } from "@/components/providers/query-provider"
import { getSiteUrl } from "@/lib/config/urls"

const SITE_URL = getSiteUrl()

export const metadata: Metadata = {
  title: {
    default: "Cedar Elevators - Elevator Components & Parts",
    template: "%s | Cedar Elevators"
  },
  description: "Shop quality elevator components and spare parts online. Find safety gear, door operators, controllers, and more for your elevator maintenance and installation needs.",
  keywords: "elevator components, lift parts, elevator safety gear, door operators, controllers, elevator maintenance, spare parts, elevator installation",
  authors: [{ name: "Cedar Elevators" }],
  creator: "Cedar Elevators",
  publisher: "Cedar Elevators",
  metadataBase: new URL(SITE_URL),
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: SITE_URL,
    siteName: 'Cedar Elevators',
    title: 'Cedar Elevators - Elevator Components & Parts',
    description: 'Quality elevator components and parts for maintenance, repair, and installation',
    images: [
      {
        url: `${SITE_URL}/og-image.png`,
        width: 1200,
        height: 630,
        alt: 'Cedar Elevators',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Cedar Elevators - Elevator Components & Parts',
    description: 'Quality elevator components and parts for maintenance, repair, and installation',
    images: [`${SITE_URL}/og-image.png`],
    creator: '@cedarelevators',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || '',
  },
  category: 'E-commerce',
  // PWA Configuration
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Cedar Elevators',
  },
  applicationName: 'Cedar Elevators',
  icons: {
    icon: [
      { url: '/web-app-manifest-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/web-app-manifest-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
  // Mobile-specific format detection
  formatDetection: {
    telephone: true,
    email: true,
    address: true,
  },
}

// Viewport configuration for mobile optimization
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: 'cover',
  themeColor: '#F97316',
}

// GeistSans is self-hosted locally via the official `geist` package (variable font supporting 200, 300, 400)

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
      <html lang="en" className={GeistSans.variable} suppressHydrationWarning>
        <head>
          {/* Structured Data */}
          <JsonLd data={generateOrganizationSchema()} />
          <JsonLd data={generateWebSiteSchema()} />

          {/* Preconnect to external domains */}
          <link rel="preconnect" href="https://res.cloudinary.com" />
        </head>
        <body className={`${GeistSans.className} antialiased`}>
          <QueryProvider>
            {children}
            <SwManager />
            <ConnectivityBanner />
            <PwaInstallPrompt />
          </QueryProvider>
          <Toaster />
        </body>
      </html>
  )
}

