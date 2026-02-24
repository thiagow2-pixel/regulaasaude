
-- Create is_enfermeiro helper function
CREATE OR REPLACE FUNCTION public.is_enfermeiro()
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'enfermeiro'
  );
$$;

-- Update is_health_professional to include enfermeiro
CREATE OR REPLACE FUNCTION public.is_health_professional()
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('master_saas', 'admin_municipal', 'operacional', 'unidade', 'enfermeiro')
  );
$$;

-- Update pacientes_select RLS to filter enfermeiro by posto (same as posto_saude)
DROP POLICY IF EXISTS "pacientes_select" ON public.pacientes;
CREATE POLICY "pacientes_select" ON public.pacientes
  FOR SELECT
  USING (
    is_master_user() 
    OR (
      municipio_id = get_user_municipio_id()
      AND (
        NOT (is_posto_saude_user() OR is_enfermeiro()) 
        OR posto_id = get_user_posto_id()
      )
    )
  );

-- Enfermeiro can view solicitações but not update them
DROP POLICY IF EXISTS "solicitacoes_update" ON public.solicitacoes;
CREATE POLICY "solicitacoes_update" ON public.solicitacoes
  FOR UPDATE
  USING (
    municipio_id = get_user_municipio_id()
    AND NOT is_enfermeiro()
  );

-- Enfermeiro cannot insert solicitações
DROP POLICY IF EXISTS "solicitacoes_insert" ON public.solicitacoes;
CREATE POLICY "solicitacoes_insert" ON public.solicitacoes
  FOR INSERT
  WITH CHECK (
    municipio_id = get_user_municipio_id()
    AND NOT is_enfermeiro()
  );
