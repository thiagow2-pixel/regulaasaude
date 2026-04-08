-- Fix birth dates: subtract 100 years from dates incorrectly in the future (>= 2025)
UPDATE public.pacientes
SET data_nascimento = (data_nascimento - interval '100 years')::date,
    updated_at = now()
WHERE data_nascimento >= '2025-01-01';
