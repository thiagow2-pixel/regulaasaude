ALTER TABLE public.viagens ADD COLUMN IF NOT EXISTS operador_nome TEXT;
COMMENT ON COLUMN public.viagens.operador_nome IS 'Nome do operador que registrou a viagem para controle interno.';