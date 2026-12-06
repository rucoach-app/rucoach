-- Additive, zero-downtime columns to preserve the exact unit and weight typed by the client
-- while keeping weight_kg as the single canonical source of truth for charts, 1RM, PRs, and volume.

ALTER TABLE public.exercise_logs
  ADD COLUMN IF NOT EXISTS input_unit text NOT NULL DEFAULT 'kg',
  ADD COLUMN IF NOT EXISTS input_weight numeric(7,2);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'exercise_logs_input_unit_check'
      AND conrelid = 'public.exercise_logs'::regclass
  ) THEN
    ALTER TABLE public.exercise_logs
      ADD CONSTRAINT exercise_logs_input_unit_check
      CHECK (input_unit IN ('kg', 'lb'));
  END IF;
END $$;
