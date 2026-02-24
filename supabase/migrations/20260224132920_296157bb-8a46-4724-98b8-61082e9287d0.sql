
-- Tabela de credenciais governamentais para integrações com sistemas do governo
CREATE TABLE public.credenciais_governamentais (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  municipio_id UUID NOT NULL REFERENCES public.municipios(id),
  nome_sistema TEXT NOT NULL,
  tipo_sistema TEXT NOT NULL DEFAULT 'esus',
  api_key TEXT,
  api_secret TEXT,
  ambiente TEXT NOT NULL DEFAULT 'homologacao' CHECK (ambiente IN ('producao', 'homologacao')),
  certificado_base64 TEXT,
  certificado_nome TEXT,
  certificado_validade DATE,
  status_integracao TEXT NOT NULL DEFAULT 'inativo' CHECK (status_integracao IN ('ativo', 'inativo', 'erro', 'expirado')),
  url_endpoint TEXT,
  ultima_verificacao TIMESTAMP WITH TIME ZONE,
  observacoes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- RLS
ALTER TABLE public.credenciais_governamentais ENABLE ROW LEVEL SECURITY;

CREATE POLICY "credenciais_select"
ON public.credenciais_governamentais
FOR SELECT
USING (is_master_user() OR (is_admin_municipal() AND municipio_id = get_user_municipio_id()));

CREATE POLICY "credenciais_manage"
ON public.credenciais_governamentais
FOR ALL
USING (is_master_user() OR (is_admin_municipal() AND municipio_id = get_user_municipio_id()));

-- Logs de verificação/sincronização das credenciais
CREATE TABLE public.credenciais_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  credencial_id UUID NOT NULL REFERENCES public.credenciais_governamentais(id) ON DELETE CASCADE,
  municipio_id UUID NOT NULL REFERENCES public.municipios(id),
  tipo TEXT NOT NULL DEFAULT 'verificacao',
  status TEXT NOT NULL DEFAULT 'sucesso' CHECK (status IN ('sucesso', 'erro', 'aviso')),
  mensagem TEXT,
  detalhes JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.credenciais_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "cred_logs_select"
ON public.credenciais_logs
FOR SELECT
USING (is_master_user() OR (is_admin_municipal() AND municipio_id = get_user_municipio_id()));

CREATE POLICY "cred_logs_manage"
ON public.credenciais_logs
FOR ALL
USING (is_master_user() OR (is_admin_municipal() AND municipio_id = get_user_municipio_id()));

-- Trigger updated_at
CREATE TRIGGER set_credenciais_updated_at
BEFORE UPDATE ON public.credenciais_governamentais
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Audit triggers
CREATE TRIGGER audit_credenciais_governamentais
AFTER INSERT OR UPDATE OR DELETE ON public.credenciais_governamentais
FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_function();
