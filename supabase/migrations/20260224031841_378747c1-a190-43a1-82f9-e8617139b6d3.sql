
-- Remove dangerous public access policies that expose sensitive patient and medical data
DROP POLICY IF EXISTS "portal_pacientes_public_select" ON public.pacientes;
DROP POLICY IF EXISTS "portal_solicitacoes_public_select" ON public.solicitacoes;
