-- Additive default weight unit preference on profiles (defaults to 'kg').
-- Clients can still switch kg/lb per exercise inside any active workout session.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS preferred_weight_unit text NOT NULL DEFAULT 'kg';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'profiles_preferred_weight_unit_check'
      AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_preferred_weight_unit_check
      CHECK (preferred_weight_unit IN ('kg', 'lb'));
  END IF;
END $$;
