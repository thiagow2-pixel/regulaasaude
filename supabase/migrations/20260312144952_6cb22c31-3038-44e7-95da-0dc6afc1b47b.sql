
-- Remove duplicate solicitações keeping the oldest record (smallest created_at)
-- Duplicates are identified by: paciente_id + procedimento_id + cid10 + date part of data_solicitacao
DELETE FROM public.solicitacoes
WHERE id IN (
  SELECT id FROM (
    SELECT 
      id,
      ROW_NUMBER() OVER (
        PARTITION BY 
          paciente_id, 
          procedimento_id, 
          COALESCE(cid10, ''),
          COALESCE(LEFT(data_solicitacao::text, 10), '')
        ORDER BY created_at ASC
      ) AS rn
    FROM public.solicitacoes
  ) ranked
  WHERE rn > 1
);
