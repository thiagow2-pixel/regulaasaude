-- 1. Revogar acesso público direto a tabelas sensíveis
REVOKE ALL ON public.audit_logs FROM anon, authenticated;
REVOKE ALL ON public.user_roles FROM anon, authenticated;

-- 2. Garantir acesso apenas via funções controladas ou perfis específicos
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

GRANT SELECT ON public.audit_logs TO authenticated;
GRANT ALL ON public.audit_logs TO service_role;

-- 3. Reforçar RLS na tabela de perfis para evitar vazamento de e-mails/CPFs
DROP POLICY IF EXISTS "profiles_select" ON public.profiles;
CREATE POLICY "profiles_select_secure" ON public.profiles FOR SELECT USING (
  id = auth.uid() 
  OR public.is_master_user() 
  OR (public.is_admin_municipal() AND municipio_id = public.get_user_municipio_id())
);

-- 4. Proteção contra Deleção Acidental (Soft Delete)
-- (Exemplo: Impedir deleção de municípios se houver dados vinculados)
CREATE OR REPLACE FUNCTION public.check_municipio_deletion()
RETURNS TRIGGER AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.pacientes WHERE municipio_id = OLD.id) THEN
    RAISE EXCEPTION 'Não é possível excluir um município com pacientes cadastrados.';
  END IF;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_protect_municipio
BEFORE DELETE ON public.municipios
FOR EACH ROW EXECUTE FUNCTION public.check_municipio_deletion();
