
ALTER TABLE public.viagens
  ADD COLUMN IF NOT EXISTS telefone_paciente text,
  ADD COLUMN IF NOT EXISTS cpf_acompanhante text;
