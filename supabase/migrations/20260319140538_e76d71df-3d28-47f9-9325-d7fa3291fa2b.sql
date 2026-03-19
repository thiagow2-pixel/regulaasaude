-- Adicionar campos médicos ao profile
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS crm text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS especialidade text;