-- Admin Notifications Table & RLS Policies
CREATE TABLE IF NOT EXISTS public.admin_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  link TEXT,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  read_at TIMESTAMP WITH TIME ZONE,
  dedupe_key TEXT UNIQUE
);

CREATE INDEX IF NOT EXISTS idx_admin_notifications_created_at ON public.admin_notifications(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_notifications_is_read ON public.admin_notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_admin_notifications_dedupe_key ON public.admin_notifications(dedupe_key);

ALTER TABLE public.admin_notifications ENABLE ROW LEVEL SECURITY;

-- Admins can read notifications
DROP POLICY IF EXISTS "Admins can view admin notifications" ON public.admin_notifications;
CREATE POLICY "Admins can view admin notifications"
  ON public.admin_notifications
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_profiles
      WHERE admin_profiles.user_id = auth.uid()
      AND admin_profiles.is_active = true
    )
  );

-- Admins can update read status
DROP POLICY IF EXISTS "Admins can update admin notifications" ON public.admin_notifications;
CREATE POLICY "Admins can update admin notifications"
  ON public.admin_notifications
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_profiles
      WHERE admin_profiles.user_id = auth.uid()
      AND admin_profiles.is_active = true
    )
  );

-- Service role full access
DROP POLICY IF EXISTS "Service role can manage all admin notifications" ON public.admin_notifications;
CREATE POLICY "Service role can manage all admin notifications"
  ON public.admin_notifications
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
