import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth/require-admin'

const CREDITS_CACHE_TTL_MS = 30_000
let cachedCredits: { payload: Record<string, unknown>; expiresAt: number } | null = null

export async function GET() {
  const auth = await requireAdmin('staff')
  if (!auth.authorized) {
    return NextResponse.json(
      { error: auth.error || 'Unauthorized' },
      {
        status: auth.status || 401,
        headers: { 'Cache-Control': 'private, no-store' },
      }
    )
  }

  const brevoKey = process.env.BREVO_API_KEY?.trim()
  if (!brevoKey) {
    return NextResponse.json(
      {
        configured: false,
        provider: process.env.RESEND_API_KEY?.trim() ? 'resend' : 'none',
        creditsRemaining: null,
        dailyLimit: null,
        percentRemaining: null,
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    )
  }

  if (cachedCredits && cachedCredits.expiresAt > Date.now()) {
    return NextResponse.json(cachedCredits.payload, {
      headers: { 'Cache-Control': 'private, no-store' },
    })
  }

  try {
    const res = await fetch('https://api.brevo.com/v3/account', {
      headers: {
        'api-key': brevoKey,
        Accept: 'application/json',
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    })

    if (!res.ok) {
      return NextResponse.json(
        {
          configured: true,
          provider: 'brevo',
          creditsRemaining: null,
          dailyLimit: 300,
          percentRemaining: null,
        },
        { headers: { 'Cache-Control': 'private, no-store' } }
      )
    }

    const data = await res.json()
    const plans = Array.isArray(data?.plan) ? data.plan : []
    const activePlan = plans.find((p: any) => typeof p?.credits === 'number') || plans[0]
    const creditsRemaining =
      typeof activePlan?.credits === 'number' ? Math.max(0, activePlan.credits) : 300
    const planType = String(activePlan?.type || 'free').toLowerCase()
    const dailyLimit = planType === 'free' ? Math.max(300, creditsRemaining) : Math.max(creditsRemaining, 300)
    const percentRemaining = Math.max(
      0,
      Math.min(100, Math.round((creditsRemaining / dailyLimit) * 100))
    )

    const payload = {
      configured: true,
      provider: 'brevo',
      plan: planType,
      creditsRemaining,
      dailyLimit,
      percentRemaining,
    }
    cachedCredits = {
      payload,
      expiresAt: Date.now() + CREDITS_CACHE_TTL_MS,
    }

    return NextResponse.json(payload, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch {
    return NextResponse.json(
      {
        configured: true,
        provider: 'brevo',
        creditsRemaining: null,
        dailyLimit: 300,
        percentRemaining: null,
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    )
  }
}
