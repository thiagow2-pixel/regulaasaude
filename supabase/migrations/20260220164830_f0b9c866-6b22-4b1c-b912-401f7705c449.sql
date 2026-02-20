-- Adicionar campos para integração e-SUS Filas Eletivas na tabela solicitacoes
ALTER TABLE public.solicitacoes 
  ADD COLUMN IF NOT EXISTS numero_sisreg text,
  ADD COLUMN IF NOT EXISTS cnes_solicitante text,
  ADD COLUMN IF NOT EXISTS cnes_executante text,
  ADD COLUMN IF NOT EXISTS competencia text,
  ADD COLUMN IF NOT EXISTS esus_sincronizado boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS esus_sincronizado_em timestamp with time zone,
  ADD COLUMN IF NOT EXISTS esus_erro text;

-- Índice para facilitar consulta de solicitações pendentes de sincronização
CREATE INDEX IF NOT EXISTS idx_solicitacoes_esus_sync 
  ON public.solicitacoes (municipio_id, esus_sincronizado) 
  WHERE esus_sincronizado = false;

-- Tabela de configuração da integração e-SUS por município
CREATE TABLE IF NOT EXISTS public.esus_configuracao (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  municipio_id uuid NOT NULL UNIQUE,
  url_servidor text,
  token_acesso text,
  cnes_padrao text,
  competencia_atual text,
  ativo boolean DEFAULT false,
  ultima_sincronizacao timestamp with time zone,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

ALTER TABLE public.esus_configuracao ENABLE ROW LEVEL SECURITY;

CREATE POLICY "esus_config_manage" ON public.esus_configuracao
  FOR ALL USING (is_admin_municipal() OR is_master_user());

CREATE POLICY "esus_config_select" ON public.esus_configuracao
  FOR SELECT USING (is_admin_municipal() OR is_master_user() OR municipio_id = get_user_municipio_id());

-- Tabela de log de sincronizações e-SUS
CREATE TABLE IF NOT EXISTS public.esus_sync_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  municipio_id uuid NOT NULL,
  tipo text NOT NULL, -- 'envio', 'retorno', 'erro'
  solicitacoes_enviadas integer DEFAULT 0,
  solicitacoes_retornadas integer DEFAULT 0,
  erros integer DEFAULT 0,
  detalhes jsonb,
  created_at timestamp with time zone DEFAULT now()
);

ALTER TABLE public.esus_sync_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "esus_log_manage" ON public.esus_sync_log
  FOR ALL USING (is_admin_municipal() OR is_master_user());

CREATE POLICY "esus_log_select" ON public.esus_sync_log
  FOR SELECT USING (municipio_id = get_user_municipio_id() OR is_master_user());

-- Trigger updated_at para esus_configuracao
CREATE TRIGGER update_esus_config_updated_at
  BEFORE UPDATE ON public.esus_configuracao
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();