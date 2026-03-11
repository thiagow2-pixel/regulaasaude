-- Fix postos_manage to filter by municipio_id for non-master users
DROP POLICY IF EXISTS "postos_manage" ON public.postos_saude;
CREATE POLICY "postos_manage" ON public.postos_saude
FOR ALL
TO public
USING (
  is_master_user() OR (is_admin_municipal() AND municipio_id = get_user_municipio_id())
)
WITH CHECK (
  is_master_user() OR (is_admin_municipal() AND municipio_id = get_user_municipio_id())
);