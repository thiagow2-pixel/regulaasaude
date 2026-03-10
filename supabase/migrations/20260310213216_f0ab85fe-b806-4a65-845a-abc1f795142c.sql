-- Limpar solicitações importadas e dados de pacientes para reimportação
DELETE FROM public.fila_regulacao;
DELETE FROM public.solicitacoes;
DELETE FROM public.pacientes;