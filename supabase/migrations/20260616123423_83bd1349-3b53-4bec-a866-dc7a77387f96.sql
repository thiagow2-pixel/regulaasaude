CREATE EXTENSION IF NOT EXISTS unaccent;

CREATE OR REPLACE FUNCTION public.buscar_pacientes(termo text)
RETURNS TABLE (id uuid, nome text, cpf text, cns text, telefone text)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
  SELECT p.id, p.nome, p.cpf, p.cns, p.telefone
  FROM public.pacientes p
  WHERE p.ativo = true
    AND (
      unaccent(lower(p.nome)) ILIKE '%' || unaccent(lower(termo)) || '%'
      OR p.cpf ILIKE '%' || regexp_replace(termo, '[^0-9]', '', 'g') || '%'
      OR p.cns ILIKE '%' || regexp_replace(termo, '[^0-9]', '', 'g') || '%'
    )
  ORDER BY p.nome
  LIMIT 30;
$$;

GRANT EXECUTE ON FUNCTION public.buscar_pacientes(text) TO authenticated;