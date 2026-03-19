-- Atualizar pacientes com posto_id baseado no CNES da solicitação
UPDATE pacientes p
SET posto_id = ps.id
FROM (
  SELECT DISTINCT ON (s.paciente_id) s.paciente_id, ps2.id
  FROM solicitacoes s
  JOIN postos_saude ps2 ON ps2.cnes = s.cnes_solicitante
  WHERE s.cnes_solicitante IS NOT NULL
  ORDER BY s.paciente_id, s.created_at DESC
) ps
WHERE p.id = ps.paciente_id
AND (p.posto_id IS NULL OR p.posto_id != ps.id);