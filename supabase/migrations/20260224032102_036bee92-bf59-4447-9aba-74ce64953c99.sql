
-- 1. Remove public access policies exposing patient and medical data (may already be gone)
DROP POLICY IF EXISTS "portal_pacientes_public_select" ON public.pacientes;
DROP POLICY IF EXISTS "portal_solicitacoes_public_select" ON public.solicitacoes;

-- 2. Fix overly permissive INSERT policy on portal_consultas_log
-- Replace WITH CHECK (true) with proper auth check
DROP POLICY IF EXISTS "portal_log_insert" ON public.portal_consultas_log;
CREATE POLICY "portal_log_insert" ON public.portal_consultas_log
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
