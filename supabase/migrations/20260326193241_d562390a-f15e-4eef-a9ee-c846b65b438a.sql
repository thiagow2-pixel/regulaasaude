-- 1. Fix audit_logs INSERT policy: restrict to own user_id and municipio_id
DROP POLICY IF EXISTS "audit_insert" ON public.audit_logs;
CREATE POLICY "audit_insert" ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    usuario_id = auth.uid()
    AND (municipio_id IS NULL OR municipio_id = public.get_user_municipio_id())
  );

-- 2. Remove the anon insert policy on portal_consultas_log (will be handled server-side)
DROP POLICY IF EXISTS "portal_log_anon_insert" ON public.portal_consultas_log;

-- 3. Update portal_consulta_paciente RPC to handle rate limiting and logging server-side
CREATE OR REPLACE FUNCTION public.portal_consulta_paciente(p_cpf text, p_data_nascimento date, p_municipio_id uuid)
 RETURNS TABLE(nome_paciente text, protocolo text, prioridade text, status text, data_solicitacao timestamp with time zone, data_agendamento timestamp with time zone, procedimento_descricao text, procedimento_codigo text, hipotese_diagnostica text, cid10 text, observacoes text, posicao_fila bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_paciente_id uuid;
  v_nome text;
  v_cpf_limpo text;
  v_cpf_hash text;
  v_recent_attempts int;
BEGIN
  -- Clean CPF
  v_cpf_limpo := regexp_replace(p_cpf, '[^0-9]', '', 'g');

  -- Generate a proper SHA-256 hash of the CPF for logging
  v_cpf_hash := encode(digest(v_cpf_limpo || 'regula_salt_2024', 'sha256'), 'hex');

  -- Server-side rate limiting: count attempts in last 10 minutes for this CPF hash + municipio
  SELECT count(*) INTO v_recent_attempts
  FROM public.portal_consultas_log
  WHERE cpf_hash = v_cpf_hash
    AND municipio_id = p_municipio_id
    AND created_at > (now() - interval '10 minutes');

  -- Log the attempt (server-side with proper hash)
  INSERT INTO public.portal_consultas_log (cpf_hash, municipio_id, ip_address)
  VALUES (v_cpf_hash, p_municipio_id, current_setting('request.headers', true)::json->>'x-forwarded-for');

  -- Block if too many attempts
  IF v_recent_attempts >= 5 THEN
    RAISE EXCEPTION 'RATE_LIMIT_EXCEEDED: Muitas tentativas. Aguarde 10 minutos.';
  END IF;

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
$function$;

-- 4. Need pgcrypto for digest function
CREATE EXTENSION IF NOT EXISTS pgcrypto;