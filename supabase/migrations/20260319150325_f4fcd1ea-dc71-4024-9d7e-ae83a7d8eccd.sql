
-- 1. Remove dangerous anon policies that expose patient and medical data
DROP POLICY IF EXISTS "portal_pacientes_anon_select" ON public.pacientes;
DROP POLICY IF EXISTS "portal_solicitacoes_anon_select" ON public.solicitacoes;

-- 2. Restrict procedimentos anon policy to only active shared reference data
DROP POLICY IF EXISTS "portal_procedimentos_anon_select" ON public.procedimentos;
CREATE POLICY "portal_procedimentos_anon_select"
  ON public.procedimentos FOR SELECT TO anon
  USING (ativo = true AND municipio_id IS NULL);

-- 3. Create SECURITY DEFINER function for public portal fila data (masked CPFs, no raw PII)
CREATE OR REPLACE FUNCTION public.portal_fila_publica(p_municipio_id uuid)
RETURNS TABLE (
  prioridade text,
  status text,
  procedimento_codigo text,
  procedimento_descricao text,
  observacoes text,
  hipotese_diagnostica text,
  cid10 text,
  protocolo text,
  data_solicitacao timestamptz,
  cpf_masked text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT
    s.prioridade::text,
    s.status::text,
    p.codigo,
    p.descricao,
    s.observacoes,
    s.hipotese_diagnostica,
    s.cid10,
    s.protocolo,
    s.data_solicitacao,
    CASE
      WHEN pac.cpf IS NULL OR length(replace(pac.cpf, '.', '')) < 11 THEN '***.***.***-**'
      ELSE substring(replace(replace(pac.cpf, '.', ''), '-', ''), 1, 3) || '.XXX.XXX-' || substring(replace(replace(pac.cpf, '.', ''), '-', ''), 10, 2)
    END AS cpf_masked
  FROM public.solicitacoes s
  LEFT JOIN public.procedimentos p ON p.id = s.procedimento_id
  LEFT JOIN public.pacientes pac ON pac.id = s.paciente_id
  WHERE s.municipio_id = p_municipio_id
    AND s.status IN ('pendente', 'em_analise', 'agendada', 'realizada');
END;
$$;

-- Grant execute to anon for the portal
GRANT EXECUTE ON FUNCTION public.portal_fila_publica(uuid) TO anon;
GRANT EXECUTE ON FUNCTION public.portal_fila_publica(uuid) TO authenticated;

-- 4. Create SECURITY DEFINER function for individual patient lookup (validates CPF + DOB)
CREATE OR REPLACE FUNCTION public.portal_consulta_paciente(
  p_cpf text,
  p_data_nascimento date,
  p_municipio_id uuid
)
RETURNS TABLE (
  nome_paciente text,
  protocolo text,
  prioridade text,
  status text,
  data_solicitacao timestamptz,
  data_agendamento timestamptz,
  procedimento_descricao text,
  procedimento_codigo text,
  hipotese_diagnostica text,
  cid10 text,
  observacoes text,
  posicao_fila bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_paciente_id uuid;
  v_nome text;
  v_cpf_limpo text;
BEGIN
  -- Clean CPF
  v_cpf_limpo := regexp_replace(p_cpf, '[^0-9]', '', 'g');

  -- Find patient matching CPF and DOB
  SELECT pac.id, pac.nome INTO v_paciente_id, v_nome
  FROM public.pacientes pac
  WHERE pac.municipio_id = p_municipio_id
    AND pac.ativo = true
    AND regexp_replace(pac.cpf, '[^0-9]', '', 'g') = v_cpf_limpo
    AND pac.data_nascimento = p_data_nascimento
  LIMIT 1;

  IF v_paciente_id IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    v_nome,
    s.protocolo,
    s.prioridade::text,
    s.status::text,
    s.data_solicitacao,
    s.data_agendamento,
    COALESCE(pr.descricao, s.hipotese_diagnostica, 'Não especificado'),
    pr.codigo,
    s.hipotese_diagnostica,
    s.cid10,
    s.observacoes,
    CASE WHEN s.status IN ('pendente', 'em_analise') THEN
      (SELECT count(*) FROM public.solicitacoes s2
       WHERE s2.municipio_id = p_municipio_id
         AND s2.status IN ('pendente', 'em_analise')
         AND s2.data_solicitacao <= s.data_solicitacao
         AND (s.procedimento_id IS NULL OR s2.procedimento_id = s.procedimento_id))
    ELSE NULL END
  FROM public.solicitacoes s
  LEFT JOIN public.procedimentos pr ON pr.id = s.procedimento_id
  WHERE s.paciente_id = v_paciente_id
  ORDER BY s.created_at DESC
  LIMIT 20;
END;
$$;

GRANT EXECUTE ON FUNCTION public.portal_consulta_paciente(text, date, uuid) TO anon;
GRANT EXECUTE ON FUNCTION public.portal_consulta_paciente(text, date, uuid) TO authenticated;
