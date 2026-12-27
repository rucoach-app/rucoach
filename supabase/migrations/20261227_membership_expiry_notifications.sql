-- Tracks automated membership expiration reminders (7, 3, and 1 day before membership_end)
-- Unique constraint guarantees idempotency: at most 1 notification per (client, cycle, milestone).

CREATE TABLE IF NOT EXISTS public.membership_expiry_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  membership_end date NOT NULL,
  days_before integer NOT NULL CHECK (days_before IN (7, 3, 1)),
  client_push_delivered integer NOT NULL DEFAULT 0,
  coach_push_delivered integer NOT NULL DEFAULT 0,
  email_sent boolean NOT NULL DEFAULT false,
  chat_message_sent boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (client_id, membership_end, days_before)
);

CREATE INDEX IF NOT EXISTS idx_membership_expiry_notifications_client
  ON public.membership_expiry_notifications (client_id, membership_end);

ALTER TABLE public.membership_expiry_notifications ENABLE ROW LEVEL SECURITY;

-- Coaches can read reminder logs for their own clients; writes happen via service_role cron
DROP POLICY IF EXISTS "Coaches can view expiry notifications for own clients" ON public.membership_expiry_notifications;
CREATE POLICY "Coaches can view expiry notifications for own clients"
  ON public.membership_expiry_notifications
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.clients c
      WHERE c.id = membership_expiry_notifications.client_id
        AND c.coach_id = (SELECT auth.uid())
    )
  );
