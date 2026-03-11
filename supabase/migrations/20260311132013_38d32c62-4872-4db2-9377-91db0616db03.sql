
ALTER TABLE public.movimentacoes_almoxarifado 
  ADD COLUMN destinatario_tipo text DEFAULT NULL,
  ADD COLUMN destinatario_nome text DEFAULT NULL,
  ADD COLUMN destinatario_id uuid DEFAULT NULL;

COMMENT ON COLUMN public.movimentacoes_almoxarifado.destinatario_tipo IS 'posto_saude, paciente, secretaria';
COMMENT ON COLUMN public.movimentacoes_almoxarifado.destinatario_nome IS 'Nome do posto/paciente/secretaria destino';
COMMENT ON COLUMN public.movimentacoes_almoxarifado.destinatario_id IS 'ID do posto ou paciente destino (opcional)';
