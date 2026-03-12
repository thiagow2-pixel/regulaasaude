
-- Limpar fila_regulacao primeiro (FK para solicitacoes)
DELETE FROM public.fila_regulacao;

-- Limpar viagem_passageiros que referencia solicitacoes
DELETE FROM public.viagem_passageiros WHERE solicitacao_id IS NOT NULL;

-- Limpar solicitacoes
DELETE FROM public.solicitacoes;
