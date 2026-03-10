-- Fix dates imported with wrong century (1900s instead of 2000s)
UPDATE public.solicitacoes 
SET data_solicitacao = data_solicitacao + INTERVAL '100 years'
WHERE EXTRACT(year FROM data_solicitacao) < 1950;

UPDATE public.solicitacoes 
SET data_agendamento = data_agendamento + INTERVAL '100 years'
WHERE data_agendamento IS NOT NULL AND EXTRACT(year FROM data_agendamento) < 1950;

-- Fix patient birth dates in the future (2040s-2060s should be 1940s-1960s)
UPDATE public.pacientes 
SET data_nascimento = data_nascimento - INTERVAL '100 years'
WHERE data_nascimento IS NOT NULL AND data_nascimento > '2026-01-01';