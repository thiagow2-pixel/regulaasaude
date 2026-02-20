
ALTER TABLE public.viagens
  ADD COLUMN IF NOT EXISTS local_embarque TEXT,
  ADD COLUMN IF NOT EXISTS horario_consulta TEXT,
  ADD COLUMN IF NOT EXISTS cidade_destino TEXT,
  ADD COLUMN IF NOT EXISTS nome_paciente TEXT;
