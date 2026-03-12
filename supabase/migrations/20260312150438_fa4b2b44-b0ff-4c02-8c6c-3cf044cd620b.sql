-- Limpar tabelas dependentes primeiro
DELETE FROM public.fila_regulacao;
DELETE FROM public.viagem_passageiros;
DELETE FROM public.aplicacoes_vacinacao;
DELETE FROM public.dispensacoes;
DELETE FROM public.movimentacoes_almoxarifado;
DELETE FROM public.notificacoes_epidemiologicas;
DELETE FROM public.transferencias;
DELETE FROM public.credenciais_logs;
DELETE FROM public.portal_consultas_log;
DELETE FROM public.esus_sync_log;

-- Tabelas principais
DELETE FROM public.solicitacoes;
DELETE FROM public.viagens;
DELETE FROM public.pacientes;
DELETE FROM public.vacinas;
DELETE FROM public.medicamentos;
DELETE FROM public.produtos_almoxarifado;
DELETE FROM public.campanhas_vacinacao;