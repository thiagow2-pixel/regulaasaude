
-- Tabela para configuração do cabeçalho dos relatórios por município
CREATE TABLE public.config_cabecalho (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  municipio_id UUID NOT NULL UNIQUE,
  nome_prefeitura TEXT,
  endereco TEXT,
  telefone TEXT,
  email TEXT,
  cnpj TEXT,
  logo_url TEXT,
  info_adicional TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- RLS
ALTER TABLE public.config_cabecalho ENABLE ROW LEVEL SECURITY;

CREATE POLICY "config_cabecalho_select" ON public.config_cabecalho
  FOR SELECT USING (is_master_user() OR municipio_id = get_user_municipio_id());

CREATE POLICY "config_cabecalho_manage" ON public.config_cabecalho
  FOR ALL USING (is_admin_municipal() OR is_master_user());

-- Trigger updated_at
CREATE TRIGGER update_config_cabecalho_updated_at
  BEFORE UPDATE ON public.config_cabecalho
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Storage bucket para logos
INSERT INTO storage.buckets (id, name, public) VALUES ('logos', 'logos', true);

-- Policies de storage
CREATE POLICY "logos_select" ON storage.objects
  FOR SELECT USING (bucket_id = 'logos');

CREATE POLICY "logos_insert" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'logos' AND auth.uid() IS NOT NULL);

CREATE POLICY "logos_update" ON storage.objects
  FOR UPDATE USING (bucket_id = 'logos' AND auth.uid() IS NOT NULL);

CREATE POLICY "logos_delete" ON storage.objects
  FOR DELETE USING (bucket_id = 'logos' AND auth.uid() IS NOT NULL);
