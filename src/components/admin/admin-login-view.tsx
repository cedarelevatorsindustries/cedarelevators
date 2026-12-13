'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  Eye,
  EyeOff,
  ArrowLeft,
  AlertCircle,
  Loader2,
  UserCircle2,
} from 'lucide-react'
import { toast } from 'sonner'
import { BlurVignette, BlurVignetteArticle } from '@/components/ui/blur-vignette'
import { OtpInput } from '@/components/matos-ui/otp-input'
import { adminLoginAction } from '@/lib/actions/admin-auth'
import {
  verifyTotpLoginAction,
  sendAdminEmailOtpAction,
  verifyAdminEmailOtpAction,
} from '@/lib/actions/admin-mfa'
import { performAdminLogout } from '@/lib/auth/admin-logout'

export type LoginFlowStep = 'credentials' | 'email_otp' | 'totp_verify'

interface AdminLoginViewProps {
  initialStep?: LoginFlowStep
  initialMaskedEmail?: string
  onLoginSuccess?: () => void
}

export function AdminLoginView({
  initialStep = 'credentials',
  initialMaskedEmail = '',
  onLoginSuccess,
}: AdminLoginViewProps) {
  const router = useRouter()

  const [step, setStep] = useState<LoginFlowStep>(initialStep)
  const [showPassword, setShowPassword] = useState(false)
  const [formData, setFormData] = useState({ username: '', password: '' })
  const [rememberMe, setRememberMe] = useState(true)
  const [isLoading, setIsLoading] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)
  const [inlineError, setInlineError] = useState('')

  // Step 2: Email OTP state
  const [maskedEmail, setMaskedEmail] = useState(initialMaskedEmail)
  const [emailOtpCode, setEmailOtpCode] = useState('')
  const [otpSending, setOtpSending] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const [otpExpiresInMinutes, setOtpExpiresInMinutes] = useState(5)
  const emailOtpAutoSentRef = useRef(false)

  // Step 3: 2-Step Verification (TOTP — only when enabled)
  const [totpCode, setTotpCode] = useState('')

  useEffect(() => {
    setStep(initialStep)
  }, [initialStep])

  useEffect(() => {
    if (initialMaskedEmail) {
      setMaskedEmail(initialMaskedEmail)
    }
  }, [initialMaskedEmail])

  // Countdown timer for Email OTP resend cooldown
  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => clearInterval(timer)
  }, [resendCooldown])

  // Dispatch Email OTP automatically upon entering Step 2
  const dispatchEmailOtp = useCallback(async (isResend: boolean) => {
    setOtpSending(true)
    setInlineError('')
    try {
      const res = await sendAdminEmailOtpAction(isResend)
      if (res.success) {
        if (res.maskedEmail) setMaskedEmail(res.maskedEmail)
        if (res.resendCooldownSeconds !== undefined) {
          setResendCooldown(res.resendCooldownSeconds)
        }
        if (res.expiresInSeconds) {
          setOtpExpiresInMinutes(Math.max(1, Math.ceil(res.expiresInSeconds / 60)))
        }
        if (isResend) {
          toast.success('New verification code sent')
        }
      } else {
        if (res.retryAfterSeconds) {
          setResendCooldown(res.retryAfterSeconds)
        }
        setInlineError(res.error || 'Unable to send verification code.')
      }
    } catch {
      setInlineError('Failed to send verification code. Please try again.')
    } finally {
      setOtpSending(false)
    }
  }, [])

  useEffect(() => {
    if (step === 'email_otp' && !emailOtpAutoSentRef.current) {
      emailOtpAutoSentRef.current = true
      dispatchEmailOtp(false)
    }
    if (step !== 'email_otp') {
      emailOtpAutoSentRef.current = false
    }
  }, [step, dispatchEmailOtp])

  const completeLogin = () => {
    setIsSuccess(true)
    toast.success('Signed in')
    if (onLoginSuccess) {
      onLoginSuccess()
    } else {
      router.push('/admin')
      router.refresh()
    }
  }

  // Step 1: Username + Password
  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setInlineError('')

    const username = formData.username.trim()
    const password = formData.password

    if (!username) {
      setInlineError('Enter your username.')
      return
    }
    if (!password) {
      setInlineError('Enter your password.')
      return
    }

    setIsLoading(true)
    try {
      const result = await adminLoginAction(username, password, rememberMe)
      if (!result.success) {
        setInlineError(result.error || 'Invalid username or password.')
        return
      }

      if (result.maskedEmail) setMaskedEmail(result.maskedEmail)
      setEmailOtpCode('')
      setStep('email_otp')
    } catch (err: any) {
      setInlineError(err?.message || 'Sign in failed. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  // Step 2: Email OTP
  const handleEmailOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setInlineError('')

    const clean = emailOtpCode.replace(/\D/g, '')
    if (clean.length !== 6) {
      setInlineError('Enter the 6-digit code sent to your email.')
      return
    }

    setIsLoading(true)
    try {
      const res = await verifyAdminEmailOtpAction(clean)
      if (!res.success) {
        setInlineError(res.error || 'Invalid or expired code.')
        return
      }

      if (res.nextStep === 'totp_verify') {
        setTotpCode('')
        setStep('totp_verify')
      } else {
        completeLogin()
      }
    } catch {
      setInlineError('Verification failed. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  // Step 3: 2-Step Verification (TOTP — only when enabled on account)
  const handleTotpVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setInlineError('')

    const clean = totpCode.replace(/\D/g, '')
    if (clean.length !== 6) {
      setInlineError('Enter the 6-digit code from your authenticator app.')
      return
    }

    setIsLoading(true)
    try {
      const res = await verifyTotpLoginAction(clean)
      if (!res.success) {
        setInlineError(res.error || 'Wrong code. Try again.')
        return
      }

      completeLogin()
    } catch {
      setInlineError('Verification failed. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleSwitchAccount = async () => {
    await performAdminLogout()
  }

  // Google-style identity pill shown on Step 2 and Step 3
  const renderIdentityPill = () => (
    <div className="mb-6 flex items-center justify-between gap-2 rounded-full border border-zinc-800 bg-zinc-900/70 pl-2.5 pr-3 py-1.5 w-fit max-w-full">
      <div className="flex items-center gap-2 min-w-0">
        <UserCircle2 className="w-4 h-4 text-zinc-400 shrink-0" />
        <span
          className="text-xs font-medium text-zinc-200 truncate"
          data-testid="admin-masked-email"
        >
          {maskedEmail || formData.username || 'Administrator'}
        </span>
      </div>
      <button
        type="button"
        onClick={handleSwitchAccount}
        className="text-[11px] font-medium text-zinc-400 hover:text-white transition-colors pl-2 border-l border-zinc-800 shrink-0 cursor-pointer"
      >
        Switch
      </button>
    </div>
  )

  const renderAuthStageForm = (variant: 'desktop' | 'mobile') => {
    const inputBg = variant === 'desktop' ? 'bg-[#121316]' : 'bg-[#16171b]'

    return (
      <div>
        {inlineError && (
          <div
            className="mb-4 rounded-lg border border-red-500/30 bg-red-950/40 px-3.5 py-2.5 flex items-start gap-2.5"
            role="alert"
            data-testid="admin-auth-error"
          >
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <p className="text-xs text-red-200 leading-relaxed">{inlineError}</p>
          </div>
        )}

        {/* ======================================================= */}
        {/* STEP 1: USERNAME + PASSWORD                             */}
        {/* ======================================================= */}
        {step === 'credentials' && (
          <>
            <div className="mb-6">
              <h1
                className={`${
                  variant === 'desktop' ? 'text-3xl' : 'text-2xl'
                } font-semibold text-white tracking-tight`}
              >
                Welcome back.
              </h1>
              <p className="text-sm text-zinc-400 mt-1.5 font-normal">
                Sign in to access your admin workspace.
              </p>
            </div>

            <form onSubmit={handleCredentialsSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor={`${variant}-username`}
                  className="block text-xs font-medium text-zinc-300 mb-1.5"
                >
                  Username <span className="text-orange-500">*</span>
                </label>
                <input
                  id={`${variant}-username`}
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  placeholder="Enter your username"
                  className={`w-full h-12 px-4 rounded-lg text-sm text-zinc-100 placeholder-zinc-500 ${inputBg} border border-zinc-800 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500/40 transition-all`}
                  required
                  disabled={isLoading || isSuccess}
                  data-testid="admin-login-username"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor={`${variant}-password`}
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
                    id={`${variant}-password`}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    placeholder="Enter your password"
                    className={`w-full h-12 pl-4 pr-11 rounded-lg text-sm text-zinc-100 placeholder-zinc-500 ${inputBg} border border-zinc-800 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500/40 transition-all`}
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

              {/* Remember Me */}
              <div className="pt-0.5">
                <label
                  htmlFor={`${variant}-remember-me`}
                  className="flex items-start gap-2.5 cursor-pointer select-none"
                >
                  <input
                    id={`${variant}-remember-me`}
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    disabled={isLoading || isSuccess}
                    className="mt-0.5 h-4 w-4 rounded border-zinc-700 bg-zinc-900 accent-orange-600 focus:ring-orange-500/40 cursor-pointer"
                    data-testid="admin-login-remember-me"
                  />
                  <span className="text-xs leading-snug text-zinc-300">
                    <span className="font-medium text-zinc-200">Keep me signed in for 30 days</span>
                    <span className="block text-[11px] text-zinc-500 mt-0.5">
                      Expires after 7 days of inactivity. New devices require full verification.
                    </span>
                  </span>
                </label>
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={isLoading || isSuccess}
                  className="w-full h-12 bg-orange-600 hover:bg-orange-500 active:bg-orange-700 text-white font-medium text-sm rounded-lg transition duration-150 shadow-md shadow-orange-950/40 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
                  data-testid="admin-login-submit"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    'Sign in'
                  )}
                </button>
              </div>

              <p className="text-center text-xs text-zinc-400 font-medium pt-1">
                Authorized personnel only
              </p>
            </form>
          </>
        )}

        {/* ======================================================= */}
        {/* STEP 2: EMAIL OTP VERIFICATION (Google-style minimal)   */}
        {/* ======================================================= */}
        {step === 'email_otp' && (
          <div data-testid="admin-email-otp-step">
            <div className="mb-4">
              <h1
                className={`${
                  variant === 'desktop' ? 'text-3xl' : 'text-2xl'
                } font-semibold text-white tracking-tight`}
              >
                Verify it&apos;s you
              </h1>
              <p className="text-sm text-zinc-400 mt-1.5 font-normal">
                Enter the 6-digit verification code sent to your email.
              </p>
            </div>

            {renderIdentityPill()}

            <form onSubmit={handleEmailOtpSubmit} className="space-y-4">
              <div
                style={{
                  ['--background' as string]: variant === 'desktop' ? '#121316' : '#16171b',
                  ['--foreground' as string]: '#F4F4F5',
                  ['--border' as string]: '#27272A',
                  ['--muted' as string]: '#1C1D22',
                  ['--muted-foreground' as string]: '#A1A1AA',
                  ['--ring' as string]: '#EA580C',
                  ['--destructive' as string]: '#EF4444',
                }}
              >
                <div className="flex items-center justify-between mb-2">
                  <label
                    htmlFor={`${variant}-email-otp`}
                    className="block text-xs font-medium text-zinc-300"
                  >
                    Verification code
                  </label>
                  <span className="text-[11px] text-zinc-500">
                    Expires in {otpExpiresInMinutes}m
                  </span>
                </div>
                <OtpInput
                  id={`${variant}-email-otp`}
                  length={6}
                  groupSize={3}
                  size="md"
                  type="numeric"
                  autoFocus
                  value={emailOtpCode}
                  onChange={(val) => {
                    setEmailOtpCode(val)
                    if (inlineError) setInlineError('')
                  }}
                  invalid={Boolean(inlineError)}
                  disabled={isLoading || isSuccess}
                  containerClassName="mx-auto"
                  data-testid="admin-email-otp-input"
                />
              </div>

              <button
                type="submit"
                disabled={isLoading || isSuccess || emailOtpCode.length !== 6}
                className="w-full h-12 bg-orange-600 hover:bg-orange-500 active:bg-orange-700 text-white font-medium text-sm rounded-lg transition shadow-md shadow-orange-950/40 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
                data-testid="admin-email-otp-submit"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Verifying...</span>
                  </>
                ) : isSuccess ? (
                  'Opening workspace...'
                ) : (
                  'Continue'
                )}
              </button>

              <div className="flex items-center justify-center pt-1">
                <button
                  type="button"
                  onClick={() => dispatchEmailOtp(true)}
                  disabled={otpSending || resendCooldown > 0 || isLoading || isSuccess}
                  className="text-xs font-medium text-orange-400 hover:text-orange-300 disabled:text-zinc-500 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  data-testid="admin-email-otp-resend"
                >
                  {otpSending
                    ? 'Sending code...'
                    : resendCooldown > 0
                      ? `Resend code in ${resendCooldown}s`
                      : 'Resend code'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ======================================================= */}
        {/* STEP 3: 2-STEP VERIFICATION (ONLY IF TOTP ENABLED)      */}
        {/* ======================================================= */}
        {step === 'totp_verify' && (
          <div data-testid="admin-totp-verify-step">
            <div className="mb-4">
              <h1
                className={`${
                  variant === 'desktop' ? 'text-3xl' : 'text-2xl'
                } font-semibold text-white tracking-tight`}
              >
                2-Step Verification
              </h1>
              <p className="text-sm text-zinc-400 mt-1.5 font-normal">
                Get a verification code from your authenticator app.
              </p>
            </div>

            {renderIdentityPill()}

            <form onSubmit={handleTotpVerifySubmit} className="space-y-4">
              <div
                style={{
                  ['--background' as string]: variant === 'desktop' ? '#121316' : '#16171b',
                  ['--foreground' as string]: '#F4F4F5',
                  ['--border' as string]: '#27272A',
                  ['--muted' as string]: '#1C1D22',
                  ['--muted-foreground' as string]: '#A1A1AA',
                  ['--ring' as string]: '#EA580C',
                  ['--destructive' as string]: '#EF4444',
                }}
              >
                <label
                  htmlFor={`${variant}-totp-code`}
                  className="block text-xs font-medium text-zinc-300 mb-2"
                >
                  Authenticator code
                </label>
                <OtpInput
                  id={`${variant}-totp-code`}
                  length={6}
                  groupSize={3}
                  size="md"
                  type="numeric"
                  autoFocus
                  value={totpCode}
                  onChange={(val) => {
                    setTotpCode(val)
                    if (inlineError) setInlineError('')
                  }}
                  invalid={Boolean(inlineError)}
                  disabled={isLoading || isSuccess}
                  containerClassName="mx-auto"
                  data-testid="admin-totp-input"
                />
              </div>

              <button
                type="submit"
                disabled={isLoading || isSuccess || totpCode.length !== 6}
                className="w-full h-12 bg-orange-600 hover:bg-orange-500 active:bg-orange-700 text-white font-medium text-sm rounded-lg transition shadow-md shadow-orange-950/40 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
                data-testid="admin-totp-submit"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Verifying...</span>
                  </>
                ) : isSuccess ? (
                  'Opening workspace...'
                ) : (
                  'Verify'
                )}
              </button>

              <p className="text-center text-xs text-zinc-500 pt-1">
                Lost your authenticator? Contact a Super Admin for recovery.
              </p>
            </form>
          </div>
        )}
      </div>
    )
  }

  return (
    <div
      className="fixed inset-0 h-[100dvh] max-h-[100dvh] w-full flex items-center justify-center overflow-hidden selection:bg-orange-500 selection:text-white"
      style={{ backgroundColor: '#000000' }}
      data-testid="admin-login-screen"
    >
      {/* 1. DESKTOP VIEW */}
      <div
        className="hidden md:flex h-full w-full p-2 lg:p-3 items-stretch justify-between overflow-hidden"
        style={{ backgroundColor: '#000000' }}
      >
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

        <div className="w-1/2 h-full flex flex-col justify-between py-4 lg:py-6 px-6 lg:px-12 xl:px-16 max-w-[540px] mx-auto overflow-hidden">
          <div className="flex justify-end mb-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-white transition-colors py-1.5 px-3 rounded-lg hover:bg-zinc-900 border border-transparent hover:border-zinc-800"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to website</span>
            </Link>
          </div>

          <div className="w-full max-w-[400px] mx-auto my-auto py-2">
            {renderAuthStageForm('desktop')}

            <div className="mt-8 pt-4 border-t border-zinc-900 text-center">
              <p className="text-xs text-zinc-400 font-normal leading-relaxed">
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

      {/* 2. MOBILE VIEW */}
      <div className="flex md:hidden h-[100dvh] max-h-[100dvh] w-full relative overflow-hidden flex-col justify-center items-center p-4">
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
          <div className="absolute inset-0 bg-black/75 backdrop-blur-[3px]" />
        </div>

        <div className="relative z-10 flex flex-col items-center justify-center mb-4">
          <Link href="/" className="inline-block group">
            <img
              src="/logo/cedarelevators.webp"
              alt="Cedar Elevators"
              className="h-9 w-auto object-contain brightness-125 drop-shadow-[0_4px_16px_rgba(0,0,0,0.8)]"
              onError={(e) => {
                const target = e.target as HTMLImageElement
                target.src = '/logo/cedarelevators.png'
              }}
            />
          </Link>
        </div>

        <div
          className="relative z-10 w-full max-w-[390px] rounded-2xl p-5 sm:p-6 shadow-2xl border"
          style={{
            backgroundColor: 'rgba(12, 13, 16, 0.94)',
            borderColor: 'rgba(255, 255, 255, 0.1)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            boxShadow:
              '0 25px 50px -12px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(255, 255, 255, 0.05) inset',
          }}
        >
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

          {renderAuthStageForm('mobile')}
        </div>
      </div>
    </div>
  )
}
