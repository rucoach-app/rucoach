-- Idempotency key for offline-first workout sync
ALTER TABLE public.workout_sessions
ADD COLUMN IF NOT EXISTS client_session_id uuid;

CREATE UNIQUE INDEX IF NOT EXISTS workout_sessions_client_session_id_uidx
  ON public.workout_sessions (client_session_id)
  WHERE client_session_id IS NOT NULL;
