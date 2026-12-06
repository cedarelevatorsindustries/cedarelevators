'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  Eye,
  EyeOff,
  ArrowLeft,
} from 'lucide-react'
import { toast } from 'sonner'
import { BlurVignette, BlurVignetteArticle } from '@/components/ui/blur-vignette'
import { adminLoginAction } from '@/lib/actions/admin-auth'

interface AdminLoginViewProps {
  onLoginSuccess?: () => void
}

export function AdminLoginView({ onLoginSuccess }: AdminLoginViewProps) {
  const router = useRouter()
  const [showPassword, setShowPassword] = useState(false)
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  })
  const [isLoading, setIsLoading] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const email = formData.email.trim()
    const password = formData.password

    if (!email) {
      toast.error('Authentication Failed', {
        description: 'Please enter your administrator email address.',
      })
      return
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) {
      toast.error('Authentication Failed', {
        description: 'Please enter a valid email address.',
      })
      return
    }

    if (!password) {
      toast.error('Authentication Failed', {
        description: 'Please enter your password.',
      })
      return
    }

    setIsLoading(true)

    try {
      const result = await adminLoginAction(email, password)

      if (!result.success) {
        if (result.pending) {
          toast.error('Authentication Failed', {
            description: 'Your administrator account is pending approval.',
          })
          return
        }

        toast.error('Authentication Failed', {
          description: result.error || 'Invalid email or password.',
        })
        return
      }

      setIsSuccess(true)
      toast.success('Authenticated Successfully', {
        description: 'Opening admin workspace...',
      })
      router.push('/admin')
      if (onLoginSuccess) {
        onLoginSuccess()
      } else {
        router.refresh()
      }
    } catch (err: any) {
      toast.error('Authentication Failed', {
        description: err?.message || 'Authentication failed. Please try again.',
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 h-[100dvh] max-h-[100dvh] w-full flex items-center justify-center overflow-hidden selection:bg-orange-500 selection:text-white"
      style={{ backgroundColor: '#000000' }}
      data-testid="admin-login-screen"
    >
      {/* ========================================================================= */}
      {/* 1. DESKTOP VIEW (min-width: 768px): Split Card & Pure Black Workspace     */}
      {/* ========================================================================= */}
      <div
        className="hidden md:flex h-full w-full p-2 lg:p-3 items-stretch justify-between overflow-hidden"
        style={{ backgroundColor: '#000000' }}
      >
        {/* Left Side: Video Showcase Card with Apple-style BlurVignette */}
        <div
          className="w-1/2 relative rounded-xl lg:rounded-2xl overflow-hidden border border-zinc-800/80 shadow-2xl flex flex-col justify-between h-full"
          style={{ backgroundColor: '#090a0c' }}
        >
          <BlurVignette
            radius="16px"
            inset="10px"
            transitionLength="100px"
            blur="16px"
            classname="w-full h-full overflow-hidden absolute inset-0"
          >
            <video
              autoPlay
              loop
              muted
              playsInline
              preload="auto"
              ref={(el) => {
                if (el) {
                  el.defaultMuted = true
                  el.muted = true
                  el.play().catch(() => {})
                }
              }}
              className="w-full h-full object-cover object-center transition-all hover:scale-105 duration-700 pointer-events-none"
            >
              <source src="/videos/auth/elevator-machinery-showcase.mp4" type="video/mp4" />
            </video>
            <BlurVignetteArticle />
          </BlurVignette>

          {/* Top Left: Cedar Elevators Brand Logo */}
          <div className="relative z-20 p-5 lg:p-7">
            <Link href="/" className="inline-block group">
              <img
                src="/logo/cedarelevators.webp"
                alt="Cedar Elevators"
                className="h-9 lg:h-11 w-auto object-contain brightness-125 drop-shadow-xl group-hover:opacity-90 transition-opacity"
                onError={(e) => {
                  const target = e.target as HTMLImageElement
                  target.src = '/logo/cedarelevators.png'
                }}
              />
            </Link>
          </div>

          {/* Bottom-Aligned Minimal Brand Copy */}
          <div className="relative z-20 p-5 lg:p-7 text-white flex flex-col justify-end">
            <h2 className="text-xl lg:text-3xl font-semibold tracking-tight text-white leading-tight max-w-md drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
              Engineering Vertical Mobility.
            </h2>
            <p className="text-xs lg:text-sm text-zinc-200 mt-1.5 font-normal leading-relaxed max-w-md drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
              Precision components. Reliable solutions. Built for every journey.
            </p>
            <span className="text-[11px] font-semibold tracking-wider uppercase text-zinc-400 mt-2.5 drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
              CEDAR ELEVATORS INDUSTRIES
            </span>
          </div>
        </div>

        {/* Right Side: Clean Dark Form directly on Black Background (Matches Reference) */}
        <div className="w-1/2 h-full flex flex-col justify-between py-4 lg:py-6 px-6 lg:px-12 xl:px-16 max-w-[540px] mx-auto overflow-hidden">
          {/* Top Right: Subtle "Back to website" Link */}
          <div className="flex justify-end mb-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-white transition-colors py-1.5 px-3 rounded-lg hover:bg-zinc-900 border border-transparent hover:border-zinc-800"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to website</span>
            </Link>
          </div>

          {/* Centered Form Workspace */}
          <div className="w-full max-w-[400px] mx-auto my-auto py-2">
            <div className="mb-6">
              <h1 className="text-3xl font-semibold text-white tracking-tight">
                Welcome back.
              </h1>
              <p className="text-sm text-zinc-400 mt-1.5 font-normal">
                Sign in to access your admin workspace.
              </p>
            </div>

            {/* Desktop Form: Clean, spacious, modern fields matching reference */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Email Address */}
              <div>
                <label
                  htmlFor="desktop-email"
                  className="block text-xs font-medium text-zinc-300 mb-1.5"
                >
                  Email address <span className="text-orange-500">*</span>
                </label>
                <input
                  id="desktop-email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="name@cedarelevators.in"
                  className="w-full h-12 px-4 rounded-lg text-sm text-zinc-100 placeholder-zinc-500 bg-[#121316] border border-zinc-800 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500/40 transition-all"
                  required
                  disabled={isLoading || isSuccess}
                  data-testid="admin-login-email"
                />
              </div>

              {/* Password */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="desktop-password"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    Password <span className="text-orange-500">*</span>
                  </label>
                  <Link
                    href="/admin/recover"
                    className="text-xs font-medium text-orange-400 hover:text-orange-300 transition-colors"
                    data-testid="admin-login-recovery-link"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <input
                    id="desktop-password"
                    type={showPassword ? 'text' : 'password'}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    placeholder="Enter your password"
                    className="w-full h-12 pl-4 pr-11 rounded-lg text-sm text-zinc-100 placeholder-zinc-500 bg-[#121316] border border-zinc-800 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500/40 transition-all"
                    required
                    disabled={isLoading || isSuccess}
                    data-testid="admin-login-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200 transition-colors p-1"
                    disabled={isLoading || isSuccess}
                    data-testid="admin-login-toggle-password"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Primary Sign In Button: Full Width Rectangular with soft corners */}
              <div className="pt-1">
                <button
                  type="submit"
                  disabled={isLoading || isSuccess}
                  className="w-full h-12 bg-orange-600 hover:bg-orange-500 active:bg-orange-700 text-white font-medium text-sm rounded-lg transition duration-150 shadow-md shadow-orange-950/40 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
                  data-testid="admin-login-submit"
                >
                  {isLoading ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                          fill="none"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        />
                      </svg>
                      Signing in...
                    </span>
                  ) : isSuccess ? (
                    'Opening workspace...'
                  ) : (
                    'Sign in'
                  )}
                </button>
              </div>

              {/* Authorized Personnel Only */}
              <p className="text-center text-xs text-zinc-500 font-medium pt-1">
                Authorized personnel only
              </p>
            </form>

            {/* Terms and Privacy Policy Note (Matches Reference Image) */}
            <div className="mt-8 pt-4 border-t border-zinc-900 text-center">
              <p className="text-xs text-zinc-500 font-normal leading-relaxed">
                By signing in, you agree to our{' '}
                <Link
                  href="/terms"
                  className="text-zinc-400 hover:text-white underline underline-offset-2 transition-colors"
                >
                  Terms of Service
                </Link>{' '}
                and{' '}
                <Link
                  href="/privacy"
                  className="text-zinc-400 hover:text-white underline underline-offset-2 transition-colors"
                >
                  Privacy Policy
                </Link>
                .
              </p>
            </div>
          </div>

          <div className="h-2" />
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. MOBILE VIEW (below 768px): Sleek Dark Aesthetic Matching Reference 2   */}
      {/* ========================================================================= */}
      <div className="flex md:hidden h-[100dvh] max-h-[100dvh] w-full relative overflow-hidden flex-col justify-center items-center p-4">
        {/* Full Viewport Video Background with Dark Atmosphere Overlay */}
        <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
          <video
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            ref={(el) => {
              if (el) {
                el.defaultMuted = true
                el.muted = true
                el.play().catch(() => {})
              }
            }}
            className="absolute inset-0 w-full h-full object-cover object-center"
          >
            <source src="/videos/auth/elevator-machinery-showcase.mp4" type="video/mp4" />
          </video>
          {/* High-contrast dark backdrop overlay so dark card integrates seamlessly */}
          <div className="absolute inset-0 bg-black/70 backdrop-blur-[3px]" />
        </div>

        {/* Top Center Logo */}
        <div className="relative z-10 flex flex-col items-center justify-center mb-4">
          <Link href="/" className="inline-block group">
            <img
              src="/logo/cedarelevators.webp"
              alt="Cedar Elevators"
              className="h-9 w-auto object-contain brightness-125 drop-shadow-[0_4px_16px_rgba(0,0,0,0.8)] group-hover:scale-105 transition-transform"
              onError={(e) => {
                const target = e.target as HTMLImageElement
                target.src = '/logo/cedarelevators.png'
              }}
            />
          </Link>
        </div>

        {/* Centered Sleek Dark Card (Matches Reference Image 2) */}
        <div
          className="relative z-10 w-full max-w-[390px] rounded-2xl p-5 sm:p-6 shadow-2xl border"
          style={{
            backgroundColor: 'rgba(12, 13, 16, 0.92)',
            borderColor: 'rgba(255, 255, 255, 0.1)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(255, 255, 255, 0.05) inset'
          }}
        >
          {/* Header Row: Subtle Back to Website Link */}
          <div className="flex items-center justify-between gap-3 mb-3">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Admin Portal
            </span>
            <Link
              href="/"
              className="text-xs font-medium text-zinc-400 hover:text-white transition-colors inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to website</span>
            </Link>
          </div>

          {/* Heading */}
          <div className="mb-5">
            <h1 className="text-2xl font-semibold text-white tracking-tight">
              Welcome back.
            </h1>
            <p className="text-xs text-zinc-400 mt-1 font-normal">
              Sign in to access your admin workspace.
            </p>
          </div>

          {/* Mobile Form: Exact styling from Reference Image 2 */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email Address */}
            <div>
              <label
                htmlFor="mobile-email"
                className="block text-xs font-medium text-zinc-300 mb-1.5"
              >
                Email address <span className="text-orange-500">*</span>
              </label>
              <input
                id="mobile-email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="name@cedarelevators.in"
                className="w-full h-12 px-4 rounded-lg text-sm text-zinc-100 placeholder-zinc-500 bg-[#16171b] border border-zinc-800 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500/40 transition-all"
                required
                disabled={isLoading || isSuccess}
                data-testid="admin-login-email"
              />
            </div>

            {/* Password */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="mobile-password"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Password <span className="text-orange-500">*</span>
                </label>
                <Link
                  href="/admin/recover"
                  className="text-xs font-medium text-orange-400 hover:text-orange-300 transition-colors"
                  data-testid="admin-login-recovery-link"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="mobile-password"
                  type={showPassword ? 'text' : 'password'}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder="Enter your password"
                  className="w-full h-12 pl-4 pr-11 rounded-lg text-sm text-zinc-100 placeholder-zinc-500 bg-[#16171b] border border-zinc-800 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500/40 transition-all"
                  required
                  disabled={isLoading || isSuccess}
                  data-testid="admin-login-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200 transition-colors p-1"
                  disabled={isLoading || isSuccess}
                  data-testid="admin-login-toggle-password"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Submit Button: Full-width solid rectangular button with rounded-lg */}
            <div className="pt-1">
              <button
                type="submit"
                disabled={isLoading || isSuccess}
                className="w-full h-12 bg-orange-600 hover:bg-orange-500 active:bg-orange-700 text-white font-medium text-sm rounded-lg transition duration-150 shadow-md shadow-orange-950/30 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
                data-testid="admin-login-submit"
              >
                {isLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                        fill="none"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      />
                    </svg>
                    Signing in...
                  </span>
                ) : isSuccess ? (
                  'Opening workspace...'
                ) : (
                  'Sign in'
                )}
              </button>
            </div>

            {/* Authorized Personnel Only */}
            <p className="text-center text-xs text-zinc-500 font-medium pt-0.5">
              Authorized personnel only
            </p>
          </form>

          {/* Terms & Privacy Note matching Reference Image */}
          <div className="mt-5 pt-3.5 border-t border-zinc-800/80 text-center">
            <p className="text-xs text-zinc-500 font-normal leading-relaxed">
              By signing in, you agree to our{' '}
              <Link href="/terms" className="text-zinc-400 hover:text-white underline underline-offset-2 transition-colors">
                Terms of Service
              </Link>{' '}
              and{' '}
              <Link href="/privacy" className="text-zinc-400 hover:text-white underline underline-offset-2 transition-colors">
                Privacy Policy
              </Link>
              .
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
