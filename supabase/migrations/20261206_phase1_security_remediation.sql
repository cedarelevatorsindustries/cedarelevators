-- ============================================================================
-- Migration: Phase 1 Security Remediation (RPC & Confidential Table RLS)
-- Source:    CEDAR_ELEVATORS_PHASE1_FINAL_DATABASE_HEALTH_REPORT.md
-- ============================================================================

-- 1. Restrict increment_quote_counter RPC strictly to service_role
REVOKE ALL ON FUNCTION public.increment_quote_counter(DATE, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_quote_counter(DATE, TEXT) TO service_role;

-- 2. Enable RLS & revoke anon/PUBLIC access on confidential tables
--    (Preserves existing service_role and authenticated policies)

-- 2a. users (contains PII: email, clerk_user_id)
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.users FROM anon, PUBLIC;

DROP POLICY IF EXISTS "Service role full access users" ON public.users;
CREATE POLICY "Service role full access users"
  ON public.users
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- 2b. carts & cart_items (already have authenticated_* and service_role_all_* policies; RLS was disabled)
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.carts FROM anon, PUBLIC;

ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.cart_items FROM anon, PUBLIC;

-- 2c. checkout_sessions
ALTER TABLE public.checkout_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.checkout_sessions FROM anon, PUBLIC;

DROP POLICY IF EXISTS "Service role full access checkout_sessions" ON public.checkout_sessions;
CREATE POLICY "Service role full access checkout_sessions"
  ON public.checkout_sessions
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- 2d. customer_meta
ALTER TABLE public.customer_meta ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.customer_meta FROM anon, PUBLIC;

DROP POLICY IF EXISTS "Service role full access customer_meta" ON public.customer_meta;
CREATE POLICY "Service role full access customer_meta"
  ON public.customer_meta
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- 2e. order_audit_log
ALTER TABLE public.order_audit_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.order_audit_log FROM anon, PUBLIC;

DROP POLICY IF EXISTS "Service role full access order_audit_log" ON public.order_audit_log;
CREATE POLICY "Service role full access order_audit_log"
  ON public.order_audit_log
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
