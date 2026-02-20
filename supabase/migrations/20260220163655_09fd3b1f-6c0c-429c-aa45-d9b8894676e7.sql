
-- Tabela de permissões de módulos por usuário de posto
CREATE TABLE IF NOT EXISTS public.permissoes_usuario (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  municipio_id uuid NOT NULL,
  modulos text[] NOT NULL DEFAULT '{}',
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT permissoes_usuario_user_id_key UNIQUE (user_id)
);

ALTER TABLE public.permissoes_usuario ENABLE ROW LEVEL SECURITY;

CREATE POLICY "permissoes_select" ON public.permissoes_usuario
  FOR SELECT USING (
    user_id = auth.uid() OR is_admin_municipal() OR is_master_user()
  );

CREATE POLICY "permissoes_manage" ON public.permissoes_usuario
  FOR ALL USING (is_admin_municipal() OR is_master_user());

-- Tabela de tokens de consulta do portal (LGPD - registro de acessos)
CREATE TABLE IF NOT EXISTS public.portal_consultas_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cpf_hash text NOT NULL,
  municipio_id uuid,
  ip_address text,
  created_at timestamp with time zone DEFAULT now()
);

ALTER TABLE public.portal_consultas_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "portal_log_insert" ON public.portal_consultas_log
  FOR INSERT WITH CHECK (true);

CREATE POLICY "portal_log_select" ON public.portal_consultas_log
  FOR SELECT USING (is_admin_municipal() OR is_master_user());

-- Trigger para updated_at em permissoes_usuario
CREATE TRIGGER update_permissoes_updated_at
  BEFORE UPDATE ON public.permissoes_usuario
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
