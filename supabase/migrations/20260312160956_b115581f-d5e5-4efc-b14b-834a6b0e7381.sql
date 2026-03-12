-- Primeiro criar constraint unique no codigo para poder usar ON CONFLICT
ALTER TABLE public.procedimentos ADD CONSTRAINT procedimentos_codigo_key UNIQUE (codigo);