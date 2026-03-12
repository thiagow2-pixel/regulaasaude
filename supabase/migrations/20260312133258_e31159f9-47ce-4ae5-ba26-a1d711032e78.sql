-- Portal da Transparência: permitir acesso anônimo (público) para leitura
-- Solicitações: leitura anônima para fila pública e consulta individual
CREATE POLICY "portal_solicitacoes_anon_select"
  ON public.solicitacoes
  FOR SELECT
  TO anon
  USING (true);

-- Pacientes: leitura anônima para consulta individual (CPF + data nascimento)
CREATE POLICY "portal_pacientes_anon_select"
  ON public.pacientes
  FOR SELECT
  TO anon
  USING (ativo = true);

-- Procedimentos: leitura anônima para exibir nomes de procedimentos
CREATE POLICY "portal_procedimentos_anon_select"
  ON public.procedimentos
  FOR SELECT
  TO anon
  USING (true);

-- Portal consultas log: permitir INSERT anônimo para LGPD logging
CREATE POLICY "portal_log_anon_insert"
  ON public.portal_consultas_log
  FOR INSERT
  TO anon
  WITH CHECK (true);