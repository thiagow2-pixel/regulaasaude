-- Fix solicitações with dates before year 2000 by adding 100 years
UPDATE solicitacoes 
SET data_solicitacao = data_solicitacao + INTERVAL '100 years',
    updated_at = now()
WHERE data_solicitacao < '2000-01-01';