
-- Step 1: Add 'enfermeiro' to user_role enum only
ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'enfermeiro';
