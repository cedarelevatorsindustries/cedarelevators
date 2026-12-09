import fs from 'node:fs'
import path from 'node:path'
import { defineConfig, devices } from '@playwright/test'

const PROD_REF = 'hbkdbrxzqaraarivudej'
const STAGING_REF = 'mtvulfnznwocubnnoicv'

function loadStagingEnv(): Record<string, string> {
  const file = path.resolve('.env.staging.local')
  const out: Record<string, string> = {}
  if (fs.existsSync(file)) {
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      const t = line.trim()
      if (!t || t.startsWith('#')) continue
      const eq = t.indexOf('=')
      if (eq > 0) out[t.slice(0, eq).trim()] = t.slice(eq + 1).trim()
    }
  }
  const url = out.STAGING_SUPABASE_URL || process.env.STAGING_SUPABASE_URL || ''
  if (url.toLowerCase().includes(PROD_REF)) {
    throw new Error(`SAFETY BLOCK: Playwright refused to start against Production (${PROD_REF}).`)
  }
  if (url && !url.toLowerCase().includes(STAGING_REF)) {
    throw new Error(`SAFETY BLOCK: Playwright target URL does not match Staging (${STAGING_REF}).`)
  }
  return out
}

const stagingEnv = loadStagingEnv()
const baseURL = process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:3100'
if (/cedarelevators\.in/i.test(baseURL) && !/staging\.cedarelevators\.in/i.test(baseURL)) {
  throw new Error(`SAFETY BLOCK: PLAYWRIGHT_BASE_URL cannot target Production (${baseURL}).`)
}

const bypassSecret =
  process.env.VERCEL_AUTOMATION_BYPASS_SECRET || stagingEnv.VERCEL_AUTOMATION_BYPASS_SECRET || ''

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  timeout: 45_000,
  reporter: [
    ['list'],
    ['json', { outputFile: 'test-results/playwright-results.json' }],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
  ],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
    ...(process.env.PLAYWRIGHT_BASE_URL && bypassSecret
      ? {
          extraHTTPHeaders: {
            'x-vercel-protection-bypass': bypassSecret,
            'x-vercel-set-bypass-cookie': 'true',
          },
        }
      : {}),
  },
  projects: [
    {
      name: 'desktop-chrome',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'mobile-chrome',
      use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } },
      testMatch: /01-storefront-and-responsive\.spec\.ts/,
    },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: 'pnpm exec next start -p 3100 -H 127.0.0.1',
        url: 'http://127.0.0.1:3100',
        reuseExistingServer: false,
        timeout: 90_000,
        env: {
          ...process.env,
          NEXT_PUBLIC_SUPABASE_URL: stagingEnv.STAGING_SUPABASE_URL || `https://${STAGING_REF}.supabase.co`,
          NEXT_PUBLIC_SUPABASE_ANON_KEY: stagingEnv.STAGING_SUPABASE_ANON_KEY || '',
          SUPABASE_SERVICE_ROLE_KEY: stagingEnv.STAGING_SUPABASE_SERVICE_ROLE_KEY || '',
          GUEST_QUOTE_SECRET: 'staging-e2e-only-guest-quote-secret-32chars-min-001',
          CRON_SECRET: 'staging-e2e-only-cron-secret-value-001',
          ADMIN_NOTIFICATION_EMAIL: 'delivered@resend.dev',
          CLOUDINARY_FOLDER_PREFIX: 'cedar-staging',
          NEXT_PUBLIC_SITE_URL: 'http://127.0.0.1:3100',
          NEXT_PUBLIC_APP_URL: 'http://127.0.0.1:3100',
          NEXT_PUBLIC_ADMIN_URL: 'http://127.0.0.1:3100/admin',
        },
      },
})
