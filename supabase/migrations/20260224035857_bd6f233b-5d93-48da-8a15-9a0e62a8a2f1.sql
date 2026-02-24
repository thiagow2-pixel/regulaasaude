
-- Mais solicitações
INSERT INTO public.solicitacoes (municipio_id, paciente_id, procedimento_id, posto_origem_id, solicitante_id, prioridade, status, hipotese_diagnostica, cid10, data_solicitacao, data_agendamento) VALUES
('82b8024b-b346-4409-bcd9-e41c5608796d', '4571337b-1534-4c40-a69c-252f79f23f04', 'dd75b41c-13ec-4b80-ad3f-53c13edb8447', 'bca07c6e-50ee-4364-ac4b-40545485986d', '83146094-cc04-47e6-a8d0-5415da692df8', 'urgente', 'pendente', 'Dor torácica', 'R07', now() - interval '2 days', NULL),
('82b8024b-b346-4409-bcd9-e41c5608796d', '924ee019-aa73-4a45-9eb9-782a91c6e637', '208cb3a4-8f10-471a-a4a6-688a808c7ddd', '09901d7d-6e42-409f-a6a8-a496daf15baa', '83146094-cc04-47e6-a8d0-5415da692df8', 'eletivo', 'pendente', 'Controle glicêmico', 'E11', now() - interval '5 days', NULL),
('82b8024b-b346-4409-bcd9-e41c5608796d', 'cb9c63de-a7ee-4cea-bcb5-3ac55e40b1eb', 'f68bd428-5263-44f4-ac42-42d83647262a', '09901d7d-6e42-409f-a6a8-a496daf15baa', '83146094-cc04-47e6-a8d0-5415da692df8', 'eletivo', 'pendente', 'Dislipidemia', 'E78', now() - interval '3 days', NULL),
('82b8024b-b346-4409-bcd9-e41c5608796d', 'd538d3eb-fb90-442c-a4d0-c7b91e75cc1c', 'c43027c1-4158-43d0-917f-bba65278237b', 'bca07c6e-50ee-4364-ac4b-40545485986d', '83146094-cc04-47e6-a8d0-5415da692df8', 'prioritario', 'agendada', 'Gravidez de alto risco', 'O09', now() - interval '15 days', now()),
('82b8024b-b346-4409-bcd9-e41c5608796d', '841bc38d-eea1-407b-a788-ac4736750f50', 'ee466eb5-c975-44fd-a680-eee0cf18d4b6', 'bca07c6e-50ee-4364-ac4b-40545485986d', '83146094-cc04-47e6-a8d0-5415da692df8', 'eletivo', 'agendada', 'Dor abdominal', 'R10', now() - interval '12 days', now() + interval '1 day'),
('82b8024b-b346-4409-bcd9-e41c5608796d', 'f56b2f7b-968a-4a5b-98d9-1a8c257f92c7', '16d719e7-5a07-414b-ba7b-1f018822fb21', '09901d7d-6e42-409f-a6a8-a496daf15baa', '83146094-cc04-47e6-a8d0-5415da692df8', 'urgente', 'agendada', 'Anemia severa', 'D64', now() - interval '7 days', now()),
('82b8024b-b346-4409-bcd9-e41c5608796d', 'f02c7cf2-552b-4043-8668-8b9036e7df61', 'f891e50a-cb87-43ed-a924-705b314fa200', '09901d7d-6e42-409f-a6a8-a496daf15baa', '83146094-cc04-47e6-a8d0-5415da692df8', 'eletivo', 'agendada', 'Insuficiência renal', 'N18', now() - interval '20 days', now() + interval '2 days'),
('82b8024b-b346-4409-bcd9-e41c5608796d', 'f3b3ab96-6166-4e04-9546-4053d98be5cf', 'f65235e5-dff2-4fae-b2f3-061e9a330e93', 'bca07c6e-50ee-4364-ac4b-40545485986d', '83146094-cc04-47e6-a8d0-5415da692df8', 'eletivo', 'realizada', 'Lombalgia', 'M54', now() - interval '30 days', now() - interval '5 days'),
('82b8024b-b346-4409-bcd9-e41c5608796d', '0ff836c4-e97f-4abb-a3f6-84d505754a3d', 'b7dcaa8a-5733-4c63-8127-bdb503c7d1d3', 'bca07c6e-50ee-4364-ac4b-40545485986d', '83146094-cc04-47e6-a8d0-5415da692df8', 'eletivo', 'realizada', 'Cefaleia crônica', 'G43', now() - interval '25 days', now() - interval '3 days'),
('82b8024b-b346-4409-bcd9-e41c5608796d', 'f4e9308f-a4b4-4fcb-9031-e02e18bdf9d4', 'dd75b41c-13ec-4b80-ad3f-53c13edb8447', '09901d7d-6e42-409f-a6a8-a496daf15baa', '83146094-cc04-47e6-a8d0-5415da692df8', 'prioritario', 'realizada', 'Arritmia cardíaca', 'I49', now() - interval '20 days', now() - interval '7 days'),
('82b8024b-b346-4409-bcd9-e41c5608796d', '97289958-f6cd-4d15-ba4d-971f78f5cb94', '208cb3a4-8f10-471a-a4a6-688a808c7ddd', 'bca07c6e-50ee-4364-ac4b-40545485986d', '83146094-cc04-47e6-a8d0-5415da692df8', 'eletivo', 'cancelada', 'Controle glicêmico', 'E11', now() - interval '15 days', NULL);

-- Fila de regulação para pendentes e agendadas
INSERT INTO public.fila_regulacao (municipio_id, solicitacao_id, prioridade, posicao, entrada_fila)
SELECT 
  '82b8024b-b346-4409-bcd9-e41c5608796d',
  id,
  prioridade,
  ROW_NUMBER() OVER (ORDER BY 
    CASE prioridade WHEN 'urgente' THEN 1 WHEN 'prioritario' THEN 2 ELSE 3 END,
    data_solicitacao
  ),
  data_solicitacao
FROM solicitacoes 
WHERE municipio_id = '82b8024b-b346-4409-bcd9-e41c5608796d' 
  AND status IN ('pendente', 'agendada');

-- Viagens (com cast correto para timestamptz)
INSERT INTO public.viagens (municipio_id, nome_paciente, destino, cidade_destino, local_embarque, horario_consulta, data_saida, status, telefone_paciente, acompanhante) VALUES
('82b8024b-b346-4409-bcd9-e41c5608796d', 'Maria Silva Santos', 'Hospital São Lucas', 'São Paulo', 'Praça Central', '08:00', (now()::date || ' 08:00:00')::timestamptz, 'programada', '(11) 99111-0001', 'José Santos'),
('82b8024b-b346-4409-bcd9-e41c5608796d', 'João Pedro Oliveira', 'Hospital das Clínicas', 'São Paulo', 'UBS Centro', '09:30', (now()::date || ' 09:30:00')::timestamptz, 'programada', '(11) 99111-0002', NULL),
('82b8024b-b346-4409-bcd9-e41c5608796d', 'Ana Beatriz Lima', 'Hospital São Lucas', 'São Paulo', 'Praça Central', '10:00', (now()::date || ' 10:00:00')::timestamptz, 'programada', '(11) 99111-0003', 'Pedro Lima'),
('82b8024b-b346-4409-bcd9-e41c5608796d', 'Carlos Eduardo Souza', 'Hospital Regional', 'Campinas', 'Rodoviária', '07:30', (now()::date || ' 07:30:00')::timestamptz, 'programada', '(11) 99111-0004', 'Teresa Souza'),
('82b8024b-b346-4409-bcd9-e41c5608796d', 'Amanda Vieira Cruz', 'Hospital das Clínicas', 'São Paulo', 'UBS Bela Vista', '14:00', (now()::date || ' 14:00:00')::timestamptz, 'programada', '(11) 99222-0001', NULL),
('82b8024b-b346-4409-bcd9-e41c5608796d', 'Diego Moreira Lopes', 'Hospital Regional', 'Campinas', 'Rodoviária', '15:30', (now()::date || ' 15:30:00')::timestamptz, 'programada', '(11) 99222-0002', 'Carla Moreira'),
('82b8024b-b346-4409-bcd9-e41c5608796d', 'Beatriz Nascimento Freitas', 'UNICAMP', 'Campinas', 'Rodoviária', '13:00', (now()::date || ' 13:00:00')::timestamptz, 'programada', '(11) 99222-0003', NULL),
('82b8024b-b346-4409-bcd9-e41c5608796d', 'Fernanda Costa Alves', 'Hospital Santa Casa', 'Sorocaba', 'Praça Central', '11:00', ((now() + interval '1 day')::date || ' 11:00:00')::timestamptz, 'programada', '(11) 99111-0005', 'Marcos Alves'),
('82b8024b-b346-4409-bcd9-e41c5608796d', 'Luciana Martins Rocha', 'Hospital São Lucas', 'São Paulo', 'UBS Centro', '08:30', ((now() + interval '1 day')::date || ' 08:30:00')::timestamptz, 'programada', '(11) 99111-0007', NULL),
('82b8024b-b346-4409-bcd9-e41c5608796d', 'Gustavo Henrique Dias', 'Hospital das Clínicas', 'São Paulo', 'UBS Bela Vista', '16:00', ((now() + interval '1 day')::date || ' 16:00:00')::timestamptz, 'programada', '(11) 99222-0006', 'Maria Dias');
