/**
 * Robots.txt Generation
 * Configures search engine crawling rules
 */

import { MetadataRoute } from 'next'
import { getSiteUrl } from '@/lib/config/urls'

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl()

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/admin/*',
          '/api/*',
          '/dashboard/*',
          '/checkout/*',
          '/cart',
          '/profile/*',
          '/quotes/view/*',
          '/quotes/track/*',
          '/sign-in',
          '/sign-up',
          '/sso-callback',
          '/verify-otp',
          '/forgot-password',
          '/reset-password',
          '/*.json$',
          '/private/*',
        ],
      },
      {
        userAgent: 'Googlebot',
        allow: '/',
        disallow: [
          '/admin/*',
          '/api/*',
          '/dashboard/*',
          '/checkout/*',
          '/cart',
          '/profile/*',
          '/quotes/view/*',
          '/quotes/track/*',
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  }
}
