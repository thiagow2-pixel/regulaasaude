
-- Limpar registros relacionados antes de deletar solicitações
DELETE FROM public.fila_regulacao 
WHERE solicitacao_id IN (
  SELECT id FROM public.solicitacoes 
  WHERE observacoes ILIKE '%ESP: Médico em radiologia e diagnóstico por imagem%'
     OR observacoes ILIKE '%ESP: Exame médico geral%'
     OR observacoes ILIKE '%ESP: Exame geral de rotina%'
     OR observacoes ILIKE '%ESP: Médico em eletroencefalografia%'
     OR observacoes ILIKE '%ESP: Osteoporose com fratura patológica%'
     OR observacoes ILIKE '%ESP: Lumbago com ciática%'
     OR observacoes ILIKE '%| Exame médico geral |%'
     OR observacoes ILIKE '%| Exame geral de rotina%'
     OR observacoes ILIKE '%| Osteoporose com fratura patológica%'
     OR observacoes ILIKE '%| Lumbago com ciática%'
     OR observacoes ILIKE '%| Médico em eletroencefalografia%'
     OR observacoes ILIKE '%| Médico em radiologia e diagnóstico por imagem%'
);

DELETE FROM public.viagem_passageiros 
WHERE solicitacao_id IN (
  SELECT id FROM public.solicitacoes 
  WHERE observacoes ILIKE '%ESP: Médico em radiologia e diagnóstico por imagem%'
     OR observacoes ILIKE '%ESP: Exame médico geral%'
     OR observacoes ILIKE '%ESP: Exame geral de rotina%'
     OR observacoes ILIKE '%ESP: Médico em eletroencefalografia%'
     OR observacoes ILIKE '%ESP: Osteoporose com fratura patológica%'
     OR observacoes ILIKE '%ESP: Lumbago com ciática%'
     OR observacoes ILIKE '%| Exame médico geral |%'
     OR observacoes ILIKE '%| Exame geral de rotina%'
     OR observacoes ILIKE '%| Osteoporose com fratura patológica%'
     OR observacoes ILIKE '%| Lumbago com ciática%'
     OR observacoes ILIKE '%| Médico em eletroencefalografia%'
     OR observacoes ILIKE '%| Médico em radiologia e diagnóstico por imagem%'
);

DELETE FROM public.solicitacoes 
WHERE observacoes ILIKE '%ESP: Médico em radiologia e diagnóstico por imagem%'
   OR observacoes ILIKE '%ESP: Exame médico geral%'
   OR observacoes ILIKE '%ESP: Exame geral de rotina%'
   OR observacoes ILIKE '%ESP: Médico em eletroencefalografia%'
   OR observacoes ILIKE '%ESP: Osteoporose com fratura patológica%'
   OR observacoes ILIKE '%ESP: Lumbago com ciática%'
   OR observacoes ILIKE '%| Exame médico geral |%'
   OR observacoes ILIKE '%| Exame geral de rotina%'
   OR observacoes ILIKE '%| Osteoporose com fratura patológica%'
   OR observacoes ILIKE '%| Lumbago com ciática%'
   OR observacoes ILIKE '%| Médico em eletroencefalografia%'
   OR observacoes ILIKE '%| Médico em radiologia e diagnóstico por imagem%';
