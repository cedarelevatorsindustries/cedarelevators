import type { NextConfig } from "next";

// Bundle Analyzer (enable with ANALYZE=true)
const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
})

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'img.clerk.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'hbkdbrxzqaraarivudej.supabase.co',
        port: '',
        pathname: '/**',
      },
    ],
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256],
    minimumCacheTTL: 31536000, // 1 year cache for images
    dangerouslyAllowSVG: true,
    contentDispositionType: 'attachment',
  },
  // Externalize large native packages to reduce serverless function size
  serverExternalPackages: [
    'sharp',
  ],
  // Exclude unnecessary files from serverless function traces to reduce cold start time
  outputFileTracingExcludes: {
    '/**': [
      'node_modules/@next/swc-linux-x64-gnu/**',
      'node_modules/@next/swc-linux-x64-musl/**',
      'node_modules/lightningcss-linux-x64-gnu/**',
      'node_modules/lightningcss-linux-x64-musl/**',
      'node_modules/@tailwindcss/oxide-linux-x64-gnu/**',
      'node_modules/@tailwindcss/oxide-linux-x64-musl/**',
      'node_modules/@unrs/**',
    ],
  },
  // Performance optimizations
  compress: true,
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  // Turbopack configuration
  turbopack: {},
  // Experimental features
  experimental: {
    optimizePackageImports: [
      'lucide-react',
      '@radix-ui/react-icons',
      '@radix-ui/react-dialog',
      '@radix-ui/react-dropdown-menu',
      '@radix-ui/react-select',
      '@radix-ui/react-popover',
      '@radix-ui/react-tabs',
      'date-fns',
      '@tanstack/react-query',
      'framer-motion',
      'motion',
      'recharts',
      'sonner',
    ],
    serverActions: {
      bodySizeLimit: '50mb',
    },
    webpackBuildWorker: false,
  },
  // SEO-safe redirects for routing refactor
  async redirects() {
    return [
      {
        source: '/categories/:handle',
        destination: '/catalog/categories/:handle',
        permanent: true,
      },
    ]
  },
  // Performance and security headers
  async headers() {
    const isProd = process.env.NODE_ENV === 'production';

    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-DNS-Prefetch-Control', value: 'on' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'origin-when-cross-origin' },
        ],
      },
      {
        source: '/:path*.(jpg|jpeg|png|webp|avif|svg|ico|woff|woff2)',
        headers: [
          { key: 'Cache-Control', value: isProd ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate' },
        ],
      },
      {
        source: '/_next/static/:path*',
        headers: [
          { key: 'Cache-Control', value: isProd ? 'public, max-age=31536000, immutable' : 'no-store, must-revalidate' },
        ],
      },
      {
        source: '/sw.js',
        headers: [
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
      {
        source: '/workbox-:hash.js',
        headers: [
          { key: 'Cache-Control', value: isProd ? 'public, max-age=31536000, immutable' : 'no-store, must-revalidate' },
        ],
      },
      {
        source: '/fallback-:hash.js',
        headers: [
          { key: 'Cache-Control', value: isProd ? 'public, max-age=31536000, immutable' : 'no-store, must-revalidate' },
        ],
      },
      {
        source: '/worker-:hash.js',
        headers: [
          { key: 'Cache-Control', value: isProd ? 'public, max-age=31536000, immutable' : 'no-store, must-revalidate' },
        ],
      },
      {
        source: '/api/admin/:path*',
        headers: [
          { key: 'Cache-Control', value: 'private, no-store' },
        ],
      },
    ]
  },
};

type WorkboxMatcherContext = {
  url: URL;
  request: Request;
  sameOrigin: boolean;
};

const withPWA = require("@ducanh2912/next-pwa").default({
  dest: "public",
  disable: process.env.NODE_ENV === "development",
  register: false, // Registered explicitly via <SwManager /> for controlled updates without mid-form reloads
  cacheStartUrl: false, // Never blindly precache '/' (Admin subdomain root is /admin)
  dynamicStartUrl: false, // Prevent unscoped start-url NetworkFirst from overriding Admin exclusions
  cacheOnFrontEndNav: false,
  aggressiveFrontEndNavCaching: false,
  reloadOnOnline: false, // Never reload active pages (e.g. quote/admin forms) automatically on reconnect
  swcMinify: true,
  publicExcludes: ["!noprecache/**/*", "!videos/**/*", "!images/hero/*.png"],
  fallbacks: {
    document: "/~offline",
  },
  extendDefaultRuntimeCaching: false,
  workboxOptions: {
    disableDevLogs: true,
    skipWaiting: false,
    clientsClaim: true,
    cleanupOutdatedCaches: true,
    runtimeCaching: [
      // 1. STRICT SECURITY BOUNDARY: Never cache Admin host, admin routes, APIs, auth, quotes, profile, cart, or checkout
      {
        urlPattern: ({ url, request }: WorkboxMatcherContext) => {
          if (request.method !== "GET") return true;
          const h = url.hostname.toLowerCase();
          if (h === "admin.localhost" || h.startsWith("admin.")) {
            if (
              url.pathname.startsWith("/_next/static/") ||
              url.pathname.startsWith("/icons/") ||
              url.pathname.startsWith("/logo/")
            ) {
              return false;
            }
            return true;
          }
          if (
            url.pathname.startsWith("/admin") ||
            url.pathname.startsWith("/api/") ||
            url.pathname.startsWith("/auth/") ||
            url.pathname.startsWith("/profile") ||
            url.pathname.startsWith("/quotes") ||
            url.pathname.startsWith("/cart") ||
            url.pathname.startsWith("/checkout") ||
            url.pathname.startsWith("/sign-in") ||
            url.pathname.startsWith("/sign-up") ||
            url.pathname.startsWith("/sso-callback") ||
            url.pathname.startsWith("/verify-otp") ||
            url.pathname.startsWith("/forgot-password") ||
            url.pathname.startsWith("/reset-password") ||
            url.pathname.startsWith("/choose-type") ||
            url.pathname.startsWith("/individual-signup") ||
            url.pathname.startsWith("/business-signup") ||
            url.pathname.startsWith("/track") ||
            url.pathname.startsWith("/order-confirmation")
          ) {
            return true;
          }
          return false;
        },
        handler: "NetworkOnly",
        options: {
          plugins: [{ handlerDidError: async () => Response.error() }],
        },
      },
      // 2. Immutable Next.js build assets & local fonts
      {
        urlPattern: ({ url, sameOrigin }: WorkboxMatcherContext) =>
          sameOrigin && url.pathname.startsWith("/_next/static/"),
        handler: "CacheFirst",
        options: {
          cacheName: "cedar-next-static",
          expiration: {
            maxEntries: 128,
            maxAgeSeconds: 60 * 60 * 24 * 30,
          },
          plugins: [{ handlerDidError: async () => Response.error() }],
        },
      },
      {
        urlPattern: ({ url, sameOrigin }: WorkboxMatcherContext) =>
          sameOrigin && /\.(?:eot|otf|ttc|ttf|woff|woff2)$/i.test(url.pathname),
        handler: "CacheFirst",
        options: {
          cacheName: "cedar-local-fonts",
          expiration: {
            maxEntries: 24,
            maxAgeSeconds: 60 * 60 * 24 * 30,
          },
          plugins: [{ handlerDidError: async () => Response.error() }],
        },
      },
      {
        urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
        handler: "CacheFirst",
        options: {
          cacheName: "cedar-google-fonts-webfonts",
          expiration: {
            maxEntries: 16,
            maxAgeSeconds: 60 * 60 * 24 * 365,
          },
          cacheableResponse: { statuses: [0, 200] },
          plugins: [{ handlerDidError: async () => Response.error() }],
        },
      },
      {
        urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
        handler: "StaleWhileRevalidate",
        options: {
          cacheName: "cedar-google-fonts-stylesheets",
          expiration: {
            maxEntries: 8,
            maxAgeSeconds: 60 * 60 * 24 * 7,
          },
          cacheableResponse: { statuses: [0, 200] },
          plugins: [{ handlerDidError: async () => Response.error() }],
        },
      },
      // 3. Public product & branding images (strictly bounded, never authenticated/quote attachments)
      {
        urlPattern: ({ url, sameOrigin }: WorkboxMatcherContext) =>
          sameOrigin &&
          (url.pathname.startsWith("/icons/") ||
            url.pathname.startsWith("/logo/") ||
            url.pathname.startsWith("/images/") ||
            /^\/(?:web-app-manifest-|apple-icon|icon\d|favicon\.ico)/.test(url.pathname)),
        handler: "StaleWhileRevalidate",
        options: {
          cacheName: "cedar-public-static-images",
          expiration: {
            maxEntries: 64,
            maxAgeSeconds: 60 * 60 * 24 * 30,
          },
          plugins: [{ handlerDidError: async () => Response.error() }],
        },
      },
      {
        urlPattern: ({ url }: WorkboxMatcherContext) => url.hostname === "res.cloudinary.com",
        handler: "StaleWhileRevalidate",
        options: {
          cacheName: "cedar-public-cloudinary-images",
          expiration: {
            maxEntries: 120,
            maxAgeSeconds: 60 * 60 * 24 * 14,
          },
          cacheableResponse: { statuses: [0, 200] },
          plugins: [{ handlerDidError: async () => Response.error() }],
        },
      },
      {
        urlPattern: ({ url, sameOrigin }: WorkboxMatcherContext) =>
          sameOrigin &&
          url.pathname.startsWith("/_next/image") &&
          !url.hostname.toLowerCase().startsWith("admin.") &&
          !url.search.includes("quote-attachment"),
        handler: "StaleWhileRevalidate",
        options: {
          cacheName: "cedar-public-next-images",
          expiration: {
            maxEntries: 80,
            maxAgeSeconds: 60 * 60 * 24 * 7,
          },
          cacheableResponse: { statuses: [0, 200] },
          plugins: [{ handlerDidError: async () => Response.error() }],
        },
      },
      // 4. Selected public storefront document routes -> NetworkFirst + /~offline fallback
      {
        urlPattern: ({ url, request, sameOrigin }: WorkboxMatcherContext) => {
          if (!sameOrigin || request.method !== "GET") return false;
          const h = url.hostname.toLowerCase();
          if (h === "admin.localhost" || h.startsWith("admin.")) return false;
          if (request.mode !== "navigate") return false;
          return (
            url.pathname === "/" ||
            url.pathname.startsWith("/products") ||
            url.pathname.startsWith("/catalog") ||
            url.pathname.startsWith("/categories") ||
            url.pathname.startsWith("/search") ||
            url.pathname === "/about" ||
            url.pathname === "/contact" ||
            url.pathname === "/why-choose" ||
            url.pathname === "/warranty" ||
            url.pathname === "/privacy" ||
            url.pathname === "/terms" ||
            url.pathname === "/return-policy" ||
            url.pathname === "/shipping-policy" ||
            url.pathname.startsWith("/policies")
          );
        },
        handler: "NetworkFirst",
        options: {
          cacheName: "cedar-public-pages",
          networkTimeoutSeconds: 4,
          expiration: {
            maxEntries: 32,
            maxAgeSeconds: 60 * 60 * 24,
          },
          cacheableResponse: { statuses: [200] },
        },
      },
      // 5. Public storefront Next.js RSC navigations ONLY
      {
        urlPattern: ({ url, request, sameOrigin }: WorkboxMatcherContext) => {
          if (!sameOrigin || request.method !== "GET") return false;
          const h = url.hostname.toLowerCase();
          if (h === "admin.localhost" || h.startsWith("admin.")) return false;
          if (request.headers.get("RSC") !== "1") return false;
          return (
            url.pathname === "/" ||
            url.pathname.startsWith("/products") ||
            url.pathname.startsWith("/catalog") ||
            url.pathname.startsWith("/categories") ||
            url.pathname.startsWith("/search")
          );
        },
        handler: "NetworkFirst",
        options: {
          cacheName: "cedar-public-rsc",
          networkTimeoutSeconds: 4,
          expiration: {
            maxEntries: 32,
            maxAgeSeconds: 60 * 60 * 12,
          },
          cacheableResponse: { statuses: [200] },
          plugins: [{ handlerDidError: async () => Response.error() }],
        },
      },
      // 6. Catch-all NetworkOnly for anything else
      {
        urlPattern: () => true,
        handler: "NetworkOnly",
        options: {
          plugins: [{ handlerDidError: async () => Response.error() }],
        },
      },
    ],
  },
});

export default withBundleAnalyzer(withPWA(nextConfig));
