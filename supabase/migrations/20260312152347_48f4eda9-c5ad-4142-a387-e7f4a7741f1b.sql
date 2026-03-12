
-- Limpar fila_regulacao e viagem_passageiros relacionados
DELETE FROM public.fila_regulacao 
WHERE solicitacao_id IN (
  SELECT id FROM public.solicitacoes 
  WHERE observacoes ILIKE '%Médico em radiologia e diagnóstico por imagem%'
     OR observacoes ILIKE '%Exame médico geral%'
     OR observacoes ILIKE '%Exame geral de rotina%'
     OR observacoes ILIKE '%Médico em eletroencefalografia%'
     OR observacoes ILIKE '%Osteoporose com fratura patológica%'
     OR observacoes ILIKE '%Lumbago com ciática%'
);

DELETE FROM public.viagem_passageiros 
WHERE solicitacao_id IN (
  SELECT id FROM public.solicitacoes 
  WHERE observacoes ILIKE '%Médico em radiologia e diagnóstico por imagem%'
     OR observacoes ILIKE '%Exame médico geral%'
     OR observacoes ILIKE '%Exame geral de rotina%'
     OR observacoes ILIKE '%Médico em eletroencefalografia%'
     OR observacoes ILIKE '%Osteoporose com fratura patológica%'
     OR observacoes ILIKE '%Lumbago com ciática%'
);

DELETE FROM public.solicitacoes 
WHERE observacoes ILIKE '%Médico em radiologia e diagnóstico por imagem%'
   OR observacoes ILIKE '%Exame médico geral%'
   OR observacoes ILIKE '%Exame geral de rotina%'
   OR observacoes ILIKE '%Médico em eletroencefalografia%'
   OR observacoes ILIKE '%Osteoporose com fratura patológica%'
   OR observacoes ILIKE '%Lumbago com ciática%';
