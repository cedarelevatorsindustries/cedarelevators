-- ============================================================================
-- Migration: Cedar Elevators Admin Three-Layer Authentication
-- Date: 2026-12-08
-- Purpose:
--   1. Add username identity mapping & MFA status timestamps to admin_profiles
--   2. Create singleton admin_auth_security_settings (non-secret policy & email config)
--   3. Create server-only admin_email_otp_transactions for Step 3 Email OTP &
--      session-bound verification state
--
-- Security Notes:
--   - NO plaintext passwords, NO plaintext OTPs, NO TOTP secrets, NO API keys
--   - Preserves existing admin_profiles, admin_roles, admin_permissions, RBAC
--   - Enforces strict server-only RLS on security settings and OTP transactions
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Extend public.admin_profiles with username and MFA verification timestamps
-- ----------------------------------------------------------------------------
ALTER TABLE public.admin_profiles
  ADD COLUMN IF NOT EXISTS username TEXT,
  ADD COLUMN IF NOT EXISTS last_mfa_verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_email_otp_verified_at TIMESTAMPTZ;

-- Enforce valid username format when present (3-64 chars, alphanumeric + . _ -)
DO $$ BEGIN
  ALTER TABLE public.admin_profiles
    ADD CONSTRAINT admin_profiles_username_format_check
    CHECK (
      username IS NULL
      OR (
        char_length(username) BETWEEN 3 AND 64
        AND username ~ '^[a-zA-Z0-9][a-zA-Z0-9._-]*$'
      )
    );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Case-insensitive unique username index
CREATE UNIQUE INDEX IF NOT EXISTS idx_admin_profiles_username_lower
  ON public.admin_profiles (LOWER(username))
  WHERE username IS NOT NULL;

-- Safe idempotent backfill of usernames for existing admin accounts from auth.users.email
DO $$
DECLARE
  rec RECORD;
  base_username TEXT;
  candidate TEXT;
  suffix INT;
BEGIN
  FOR rec IN
    SELECT ap.id, ap.user_id, u.email
    FROM public.admin_profiles ap
    JOIN auth.users u ON u.id = ap.user_id
    WHERE ap.username IS NULL
    ORDER BY ap.created_at ASC
  LOOP
    base_username := LOWER(REGEXP_REPLACE(SPLIT_PART(COALESCE(rec.email, ''), '@', 1), '[^a-zA-Z0-9._-]', '', 'g'));
    IF base_username IS NULL OR char_length(base_username) < 3 THEN
      base_username := 'admin_' || SUBSTRING(REPLACE(rec.user_id::TEXT, '-', ''), 1, 8);
    END IF;
    -- Ensure first character is alphanumeric
    IF base_username !~ '^[a-z0-9]' THEN
      base_username := 'a' || base_username;
    END IF;
    base_username := LEFT(base_username, 56);

    candidate := base_username;
    suffix := 1;
    WHILE EXISTS (
      SELECT 1 FROM public.admin_profiles
      WHERE LOWER(username) = LOWER(candidate)
        AND id <> rec.id
    ) LOOP
      suffix := suffix + 1;
      candidate := LEFT(base_username, 56) || '_' || suffix::TEXT;
    END LOOP;

    UPDATE public.admin_profiles
    SET username = candidate
    WHERE id = rec.id;
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 2. Create public.admin_auth_security_settings (Singleton, Server-Only)
--    NEVER stores RESEND_API_KEY or any secret credentials.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_auth_security_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton_guard BOOLEAN NOT NULL DEFAULT true,
  password_auth_enabled BOOLEAN NOT NULL DEFAULT true,
  totp_auth_enabled BOOLEAN NOT NULL DEFAULT true,
  email_otp_enabled BOOLEAN NOT NULL DEFAULT true,
  totp_required_for_all_admins BOOLEAN NOT NULL DEFAULT true,
  email_otp_required_for_all_admins BOOLEAN NOT NULL DEFAULT true,
  public_admin_registration_enabled BOOLEAN NOT NULL DEFAULT false,
  session_timeout_minutes INTEGER NOT NULL DEFAULT 30
    CHECK (session_timeout_minutes BETWEEN 5 AND 480),
  otp_expiry_minutes INTEGER NOT NULL DEFAULT 5
    CHECK (otp_expiry_minutes BETWEEN 1 AND 15),
  otp_resend_cooldown_seconds INTEGER NOT NULL DEFAULT 60
    CHECK (otp_resend_cooldown_seconds BETWEEN 30 AND 300),
  otp_max_attempts INTEGER NOT NULL DEFAULT 5
    CHECK (otp_max_attempts BETWEEN 3 AND 10),
  otp_max_resends INTEGER NOT NULL DEFAULT 5
    CHECK (otp_max_resends BETWEEN 1 AND 10),
  otp_sender_name TEXT NOT NULL DEFAULT 'Cedar Elevators Security',
  otp_sender_email TEXT NOT NULL DEFAULT 'noreply@updates.cedarelevators.in',
  otp_reply_to_email TEXT,
  otp_email_subject TEXT NOT NULL DEFAULT 'Your Cedar Elevators Admin Verification Code',
  otp_support_contact TEXT DEFAULT 'support@cedarelevators.in',
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT singleton_admin_auth_security_settings_check UNIQUE (singleton_guard)
);

-- Seed default singleton policy row
INSERT INTO public.admin_auth_security_settings (singleton_guard)
VALUES (true)
ON CONFLICT (singleton_guard) DO NOTHING;

-- Updated_at trigger
DROP TRIGGER IF EXISTS update_admin_auth_security_settings_updated_at ON public.admin_auth_security_settings;
CREATE TRIGGER update_admin_auth_security_settings_updated_at
  BEFORE UPDATE ON public.admin_auth_security_settings
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Strictly server-only RLS
ALTER TABLE public.admin_auth_security_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_auth_security_settings FROM PUBLIC;
REVOKE ALL ON TABLE public.admin_auth_security_settings FROM anon;
REVOKE ALL ON TABLE public.admin_auth_security_settings FROM authenticated;

DROP POLICY IF EXISTS "Service role full access to admin_auth_security_settings" ON public.admin_auth_security_settings;
CREATE POLICY "Service role full access to admin_auth_security_settings"
  ON public.admin_auth_security_settings
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ----------------------------------------------------------------------------
-- 3. Create public.admin_email_otp_transactions (Server-Only)
--    Stores SHA-256 hashed OTP codes and session-bound verification tokens.
--    NEVER stores plaintext OTPs.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_email_otp_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  supabase_session_id TEXT,
  purpose TEXT NOT NULL DEFAULT 'admin_login',
  otp_hash TEXT NOT NULL,
  otp_salt TEXT NOT NULL,
  otp_expires_at TIMESTAMPTZ NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 5,
  resend_count INTEGER NOT NULL DEFAULT 0,
  last_sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  consumed_at TIMESTAMPTZ,
  verified_at TIMESTAMPTZ,
  session_token_hash TEXT UNIQUE,
  session_expires_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_email_otp_tx_user_active
  ON public.admin_email_otp_transactions (user_id, created_at DESC)
  WHERE revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_admin_email_otp_tx_token_hash
  ON public.admin_email_otp_transactions (session_token_hash)
  WHERE session_token_hash IS NOT NULL AND revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_admin_email_otp_tx_expires
  ON public.admin_email_otp_transactions (otp_expires_at);

CREATE INDEX IF NOT EXISTS idx_admin_email_otp_tx_session_expires
  ON public.admin_email_otp_transactions (session_expires_at)
  WHERE session_expires_at IS NOT NULL;

-- Strictly server-only RLS
ALTER TABLE public.admin_email_otp_transactions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_email_otp_transactions FROM PUBLIC;
REVOKE ALL ON TABLE public.admin_email_otp_transactions FROM anon;
REVOKE ALL ON TABLE public.admin_email_otp_transactions FROM authenticated;

DROP POLICY IF EXISTS "Service role full access to admin_email_otp_transactions" ON public.admin_email_otp_transactions;
CREATE POLICY "Service role full access to admin_email_otp_transactions"
  ON public.admin_email_otp_transactions
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Cleanup function for stale/expired OTP transactions (older than 24h)
CREATE OR REPLACE FUNCTION public.cleanup_expired_admin_otp_transactions()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  DELETE FROM public.admin_email_otp_transactions
  WHERE (revoked_at IS NOT NULL AND revoked_at < NOW() - INTERVAL '24 hours')
     OR (verified_at IS NULL AND otp_expires_at < NOW() - INTERVAL '24 hours')
     OR (session_expires_at IS NOT NULL AND session_expires_at < NOW() - INTERVAL '24 hours');
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_expired_admin_otp_transactions() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.cleanup_expired_admin_otp_transactions() FROM anon;
REVOKE ALL ON FUNCTION public.cleanup_expired_admin_otp_transactions() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_admin_otp_transactions() TO service_role;

-- ----------------------------------------------------------------------------
-- 4. Ensure public.admin_activity_logs exists for security audit events
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id TEXT NOT NULL,
  admin_email TEXT NOT NULL,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT,
  details JSONB,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_admin_id ON public.admin_activity_logs(admin_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_action ON public.admin_activity_logs(action);
CREATE INDEX IF NOT EXISTS idx_activity_logs_resource_type ON public.admin_activity_logs(resource_type);
CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON public.admin_activity_logs(created_at DESC);

ALTER TABLE public.admin_activity_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access to admin_activity_logs" ON public.admin_activity_logs;
CREATE POLICY "Service role full access to admin_activity_logs"
  ON public.admin_activity_logs
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Reload PostgREST schema cache immediately
NOTIFY pgrst, 'reload schema';

