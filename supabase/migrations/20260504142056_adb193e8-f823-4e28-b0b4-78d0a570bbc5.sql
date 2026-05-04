-- Backfill: substituir o "ESP:" das observações pelo nome oficial do procedimento (SIGTAP)
-- nas solicitações que JÁ têm procedimento_id vinculado.
-- Isso garante que o Portal da Transparência exiba o nome correto e padronizado.
UPDATE public.solicitacoes s
SET observacoes = CASE
  WHEN s.observacoes ~ 'ESP:\s*[^|]+' THEN
    regexp_replace(s.observacoes, 'ESP:\s*[^|]+', 'ESP: ' || p.descricao || ' ')
  ELSE
    'ESP: ' || p.descricao || ' | ' || COALESCE(s.observacoes, '')
END
FROM public.procedimentos p
WHERE s.procedimento_id = p.id
  AND (
    s.observacoes IS NULL
    OR substring(s.observacoes from 'ESP:\s*([^|]+)') IS NULL
    OR upper(trim(substring(s.observacoes from 'ESP:\s*([^|]+)'))) <> upper(trim(p.descricao))
  );