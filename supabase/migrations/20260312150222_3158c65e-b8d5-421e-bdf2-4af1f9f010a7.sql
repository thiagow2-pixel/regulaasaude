DELETE FROM public.fila_regulacao;
DELETE FROM public.viagem_passageiros WHERE solicitacao_id IS NOT NULL;
DELETE FROM public.solicitacoes;