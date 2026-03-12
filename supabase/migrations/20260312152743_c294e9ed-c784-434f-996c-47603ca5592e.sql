
DELETE FROM public.fila_regulacao 
WHERE solicitacao_id IN (
  SELECT id FROM public.solicitacoes 
  WHERE observacoes ILIKE '%Neoplasia malígna da orofaringe%'
     OR observacoes ILIKE '%Catarata senil não especificada%'
     OR observacoes ILIKE '%Outras dores abdominais e as não especificadas%'
     OR observacoes ILIKE '%Dor lombar baixa%'
     OR observacoes ILIKE '%AMBULATORIAL ESPECIALIZADA%'
     OR procedimento_id IN (SELECT id FROM public.procedimentos WHERE codigo = '0205010032')
);

DELETE FROM public.viagem_passageiros 
WHERE solicitacao_id IN (
  SELECT id FROM public.solicitacoes 
  WHERE observacoes ILIKE '%Neoplasia malígna da orofaringe%'
     OR observacoes ILIKE '%Catarata senil não especificada%'
     OR observacoes ILIKE '%Outras dores abdominais e as não especificadas%'
     OR observacoes ILIKE '%Dor lombar baixa%'
     OR observacoes ILIKE '%AMBULATORIAL ESPECIALIZADA%'
     OR procedimento_id IN (SELECT id FROM public.procedimentos WHERE codigo = '0205010032')
);

DELETE FROM public.solicitacoes 
WHERE observacoes ILIKE '%Neoplasia malígna da orofaringe%'
   OR observacoes ILIKE '%Catarata senil não especificada%'
   OR observacoes ILIKE '%Outras dores abdominais e as não especificadas%'
   OR observacoes ILIKE '%Dor lombar baixa%'
   OR observacoes ILIKE '%AMBULATORIAL ESPECIALIZADA%'
   OR procedimento_id IN (SELECT id FROM public.procedimentos WHERE codigo = '0205010032');
