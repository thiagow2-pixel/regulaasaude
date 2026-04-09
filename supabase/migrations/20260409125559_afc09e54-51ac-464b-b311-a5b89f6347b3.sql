-- Composite index for the most common query pattern: status + date ordering
CREATE INDEX IF NOT EXISTS idx_solicitacoes_status_data ON public.solicitacoes (status, data_solicitacao DESC);

-- Composite for municipio + status + date (used by RLS + filters)
CREATE INDEX IF NOT EXISTS idx_solicitacoes_mun_status_data ON public.solicitacoes (municipio_id, status, data_solicitacao DESC);

-- For patient search by name (lower case)
CREATE INDEX IF NOT EXISTS idx_pacientes_nome_lower ON public.pacientes (municipio_id, lower(nome) text_pattern_ops);

-- Composite for paciente lookups in portal (cpf + data_nascimento)
CREATE INDEX IF NOT EXISTS idx_pacientes_cpf_nasc ON public.pacientes (municipio_id, cpf, data_nascimento);

-- Index for portal_consultas_log rate limiting
CREATE INDEX IF NOT EXISTS idx_portal_log_rate ON public.portal_consultas_log (cpf_hash, municipio_id, created_at DESC);