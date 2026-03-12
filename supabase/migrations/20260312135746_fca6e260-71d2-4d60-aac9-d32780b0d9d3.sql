
-- Remove duplicatas de solicitações mantendo o registro mais antigo (menor created_at)
-- Critério de duplicidade: mesmo paciente_id + mesmas observações (que contém ESP: e ID_LOCAL)
-- OU mesmo paciente_id + mesmo procedimento_id + mesma data_solicitacao

DELETE FROM public.solicitacoes
WHERE id IN (
  SELECT id FROM (
    SELECT 
      id,
      ROW_NUMBER() OVER (
        PARTITION BY paciente_id, municipio_id, 
          COALESCE(procedimento_id::text, ''), 
          COALESCE(cid10, ''),
          COALESCE(data_solicitacao::date::text, ''),
          COALESCE(
            substring(observacoes from 'ID_LOCAL:\s*([^|]+)'),
            ''
          )
        ORDER BY created_at ASC
      ) AS rn
    FROM public.solicitacoes
  ) dupes
  WHERE rn > 1
);
