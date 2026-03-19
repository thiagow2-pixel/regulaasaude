-- Habilitar extensão pg_trgm para busca textual rápida
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Indexes para acelerar buscas de pacientes
CREATE INDEX IF NOT EXISTS idx_pacientes_nome_trgm ON pacientes USING gin (nome gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_pacientes_cpf ON pacientes (cpf) WHERE cpf IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_pacientes_cns ON pacientes (cns) WHERE cns IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_pacientes_municipio_ativo ON pacientes (municipio_id, ativo);

-- Indexes para solicitacoes
CREATE INDEX IF NOT EXISTS idx_solicitacoes_data ON solicitacoes (data_solicitacao DESC);
CREATE INDEX IF NOT EXISTS idx_solicitacoes_municipio_status ON solicitacoes (municipio_id, status);
CREATE INDEX IF NOT EXISTS idx_solicitacoes_paciente ON solicitacoes (paciente_id);
CREATE INDEX IF NOT EXISTS idx_solicitacoes_protocolo ON solicitacoes (protocolo) WHERE protocolo IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_solicitacoes_cnes_sol ON solicitacoes (cnes_solicitante) WHERE cnes_solicitante IS NOT NULL;

-- Indexes para procedimentos
CREATE INDEX IF NOT EXISTS idx_procedimentos_codigo ON procedimentos (codigo);
CREATE INDEX IF NOT EXISTS idx_procedimentos_ativo ON procedimentos (ativo) WHERE ativo = true;

-- Indexes para fila_regulacao
CREATE INDEX IF NOT EXISTS idx_fila_municipio ON fila_regulacao (municipio_id);
CREATE INDEX IF NOT EXISTS idx_fila_solicitacao ON fila_regulacao (solicitacao_id);

-- Indexes para postos_saude
CREATE INDEX IF NOT EXISTS idx_postos_cnes ON postos_saude (cnes) WHERE cnes IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_postos_municipio ON postos_saude (municipio_id, ativo);