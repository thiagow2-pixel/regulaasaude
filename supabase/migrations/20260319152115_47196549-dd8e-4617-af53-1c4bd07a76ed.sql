-- Fix CROSS-TENANT vulnerabilities: restrict admin_municipal to their own municipality

-- 1. profiles: fix manage policy
DROP POLICY IF EXISTS "profiles_manage_admin" ON public.profiles;
CREATE POLICY "profiles_manage_admin"
  ON public.profiles FOR ALL TO public
  USING (is_master_user() OR (is_admin_municipal() AND municipio_id = get_user_municipio_id()))
  WITH CHECK (is_master_user() OR (is_admin_municipal() AND municipio_id = get_user_municipio_id()));

-- 2. esus_configuracao: fix manage and select policies
DROP POLICY IF EXISTS "esus_config_manage" ON public.esus_configuracao;
CREATE POLICY "esus_config_manage"
  ON public.esus_configuracao FOR ALL TO public
  USING (is_master_user() OR (is_admin_municipal() AND municipio_id = get_user_municipio_id()))
  WITH CHECK (is_master_user() OR (is_admin_municipal() AND municipio_id = get_user_municipio_id()));

DROP POLICY IF EXISTS "esus_config_select" ON public.esus_configuracao;
CREATE POLICY "esus_config_select"
  ON public.esus_configuracao FOR SELECT TO public
  USING (is_master_user() OR (is_admin_municipal() AND municipio_id = get_user_municipio_id()) OR municipio_id = get_user_municipio_id());

-- 3. permissoes_usuario: fix manage and select policies
DROP POLICY IF EXISTS "permissoes_manage" ON public.permissoes_usuario;
CREATE POLICY "permissoes_manage"
  ON public.permissoes_usuario FOR ALL TO public
  USING (is_master_user() OR (is_admin_municipal() AND municipio_id = get_user_municipio_id()))
  WITH CHECK (is_master_user() OR (is_admin_municipal() AND municipio_id = get_user_municipio_id()));

DROP POLICY IF EXISTS "permissoes_select" ON public.permissoes_usuario;
CREATE POLICY "permissoes_select"
  ON public.permissoes_usuario FOR SELECT TO public
  USING (user_id = auth.uid() OR is_master_user() OR (is_admin_municipal() AND municipio_id = get_user_municipio_id()));

-- 4. unidades_saude: fix manage policy
DROP POLICY IF EXISTS "unidades_manage" ON public.unidades_saude;
CREATE POLICY "unidades_manage"
  ON public.unidades_saude FOR ALL TO public
  USING (is_master_user() OR (is_admin_municipal() AND municipio_id = get_user_municipio_id()))
  WITH CHECK (is_master_user() OR (is_admin_municipal() AND municipio_id = get_user_municipio_id()));

-- 5. esus_sync_log: fix manage policy
DROP POLICY IF EXISTS "esus_log_manage" ON public.esus_sync_log;
CREATE POLICY "esus_log_manage"
  ON public.esus_sync_log FOR ALL TO public
  USING (is_master_user() OR (is_admin_municipal() AND municipio_id = get_user_municipio_id()))
  WITH CHECK (is_master_user() OR (is_admin_municipal() AND municipio_id = get_user_municipio_id()));

-- 6. Fix portal_consultas_log: always-true INSERT policy
DROP POLICY IF EXISTS "portal_log_anon_insert" ON public.portal_consultas_log;
CREATE POLICY "portal_log_anon_insert"
  ON public.portal_consultas_log FOR INSERT TO anon
  WITH CHECK (cpf_hash IS NOT NULL AND cpf_hash <> '');