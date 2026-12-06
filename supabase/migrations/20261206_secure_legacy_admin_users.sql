-- ============================================================================
-- Migration: Secure legacy public.admin_users table (Phase 1 Security Remediation)
-- Purpose:   Block anonymous / PUBLIC access to legacy Clerk-era admin_users
--            while preserving service_role and database-owner access and leaving
--            active Phase 1 admin_profiles untouched.
-- ============================================================================

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.admin_users FROM anon;
REVOKE ALL ON TABLE public.admin_users FROM PUBLIC;

COMMENT ON TABLE public.admin_users IS
  'DEPRECATED (Legacy Clerk-era admin table). Active Phase 1 admin auth uses public.admin_profiles. Preserved with RLS enabled and anon/PUBLIC revoked.';
