import { describe, it } from 'vitest'
import assert from 'node:assert/strict'
import {
  generateSixDigitOtp,
  hashOtpCode,
  verifyOtpCodeHash,
  hashSessionVerificationToken,
  maskEmailAddress,
  extractSupabaseSessionId,
} from '@/lib/auth/admin-email-otp'
import {
  validateSecuritySettingsInput,
  getResendOtpEnvStatus,
} from '@/lib/auth/admin-security-settings'
import { renderAdminLoginOtpEmailHtml } from '@/lib/services/email'

describe('Admin Three-Layer Authentication Core Utilities', () => {
  describe('Email OTP Cryptography & Masking', () => {
    it('generates cryptographically random 6-digit numeric OTPs', () => {
      for (let i = 0; i < 20; i++) {
        const otp = generateSixDigitOtp()
        assert.match(otp, /^\d{6}$/)
      }
    })

    it('hashes OTP with salt + userId and verifies in constant time', () => {
      const otp = '482916'
      const salt = 'a1b2c3d4e5f60718293a4b5c6d7e8f90'
      const userId = '11111111-2222-3333-4444-555555555555'

      const hash = hashOtpCode(otp, salt, userId)
      assert.equal(hash.length, 64)
      assert.ok(!hash.includes(otp))

      assert.equal(verifyOtpCodeHash(otp, salt, userId, hash), true)
      assert.equal(verifyOtpCodeHash('482917', salt, userId, hash), false)
      assert.equal(verifyOtpCodeHash(otp, 'wrong-salt', userId, hash), false)
      assert.equal(verifyOtpCodeHash(otp, salt, 'different-user-id', hash), false)
    })

    it('hashes session verification tokens without returning plaintext', () => {
      const token = 'super-secret-opaque-token-1234567890'
      const hash = hashSessionVerificationToken(token)
      assert.equal(hash.length, 64)
      assert.ok(!hash.includes(token))
      assert.equal(hashSessionVerificationToken(token), hash)
    })

    it('masks email addresses safely', () => {
      assert.equal(maskEmailAddress('manikandan@cedarelevators.in'), 'm*****@cedarelevators.in')
      assert.equal(maskEmailAddress('ab@cedarelevators.in'), 'a***@cedarelevators.in')
      assert.equal(maskEmailAddress('a@cedarelevators.in'), 'a***@cedarelevators.in')
      assert.equal(maskEmailAddress(''), 'your registered email')
    })

    it('extracts session_id from valid Supabase JWT payload and rejects malformed tokens', () => {
      const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
      const payload = Buffer.from(
        JSON.stringify({ sub: 'user-1', session_id: 'sess-abc-123', aal: 'aal2' })
      ).toString('base64url')
      const fakeJwt = `${header}.${payload}.signature`

      assert.equal(extractSupabaseSessionId(fakeJwt), 'sess-abc-123')
      assert.equal(extractSupabaseSessionId('not-a-jwt'), null)
      assert.equal(extractSupabaseSessionId(null), null)
    })
  })

  describe('Security Policy Validation & Resend Secret Protection', () => {
    it('accepts valid policy configuration bounds', () => {
      const res = validateSecuritySettingsInput({
        session_timeout_minutes: 30,
        otp_expiry_minutes: 5,
        otp_resend_cooldown_seconds: 60,
        otp_max_attempts: 5,
        otp_max_resends: 5,
        otp_sender_name: 'Cedar Elevators Security',
        otp_sender_email: 'noreply@updates.cedarelevators.in',
        otp_reply_to_email: 'support@cedarelevators.in',
        otp_email_subject: 'Your Cedar Elevators Admin Verification Code',
      })
      assert.equal(res.valid, true)
    })

    it('rejects out-of-range security policy parameters', () => {
      assert.equal(validateSecuritySettingsInput({ session_timeout_minutes: 2 }).valid, false)
      assert.equal(validateSecuritySettingsInput({ otp_expiry_minutes: 60 }).valid, false)
      assert.equal(validateSecuritySettingsInput({ otp_resend_cooldown_seconds: 5 }).valid, false)
      assert.equal(validateSecuritySettingsInput({ otp_max_attempts: 1 }).valid, false)
      assert.equal(validateSecuritySettingsInput({ otp_sender_email: 'not-an-email' }).valid, false)
    })

    it('masks RESEND_API_KEY and never returns the raw secret', () => {
      const originalKey = process.env.RESEND_API_KEY
      process.env.RESEND_API_KEY = 're_test_1234567890abcdef9999'
      try {
        const status = getResendOtpEnvStatus({
          otp_sender_name: 'Cedar Security',
          otp_sender_email: 'noreply@updates.cedarelevators.in',
          otp_reply_to_email: null,
        })
        assert.equal(status.apiKeyConfigured, true)
        assert.equal(status.apiKeyMasked, 're_••••••••••••9999')
        assert.ok(!JSON.stringify(status).includes('re_test_1234567890abcdef9999'))
      } finally {
        if (originalKey === undefined) {
          delete process.env.RESEND_API_KEY
        } else {
          process.env.RESEND_API_KEY = originalKey
        }
      }
    })
  })

  describe('Admin Login OTP Email Template', () => {
    it('renders branded HTML with OTP, expiry, security notice, and escapes HTML injection', () => {
      const html = renderAdminLoginOtpEmailHtml({
        otp: '654321',
        adminName: '<script>alert(1)</script>',
        expiresInMinutes: 5,
        supportContact: 'support@cedarelevators.in',
      })

      assert.ok(html.includes('CEDAR ELEVATORS INDUSTRIES'))
      assert.ok(html.includes('654321'))
      assert.ok(html.includes('5 minutes'))
      assert.ok(html.includes('Never share this code'))
      assert.ok(html.includes('support@cedarelevators.in'))
      assert.ok(!html.includes('<script>alert(1)</script>'))
      assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'))
    })
  })
})
