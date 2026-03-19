DROP INDEX IF EXISTS idx_pacientes_nome_trgm;
DROP EXTENSION IF EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS pg_trgm SCHEMA extensions;
CREATE INDEX IF NOT EXISTS idx_pacientes_nome_trgm ON pacientes USING gin (nome extensions.gin_trgm_ops);