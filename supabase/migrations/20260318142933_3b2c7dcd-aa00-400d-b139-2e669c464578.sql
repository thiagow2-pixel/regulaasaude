
DELETE FROM viagem_passageiros WHERE solicitacao_id IN (
  SELECT id FROM solicitacoes WHERE municipio_id = '63fba8f7-4250-4cc0-a671-cfb6c4aa405d'
);

DELETE FROM fila_regulacao WHERE municipio_id = '63fba8f7-4250-4cc0-a671-cfb6c4aa405d';

DELETE FROM solicitacoes WHERE municipio_id = '63fba8f7-4250-4cc0-a671-cfb6c4aa405d';
