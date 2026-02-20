-- Adiciona campo retorno e ajusta prioridade por procedimento nas solicitações
ALTER TABLE public.solicitacoes 
  ADD COLUMN IF NOT EXISTS retorno boolean NOT NULL DEFAULT false;