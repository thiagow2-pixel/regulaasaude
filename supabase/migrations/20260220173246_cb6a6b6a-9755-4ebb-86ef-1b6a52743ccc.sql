
-- Permitir leitura pública de municípios ativos (para o portal da transparência)
CREATE POLICY "portal_municipios_public_select"
  ON public.municipios
  FOR SELECT
  TO anon
  USING (ativo = true);

-- Permitir leitura pública de solicitações (dados anonimizados para fila pública)
CREATE POLICY "portal_solicitacoes_public_select"
  ON public.solicitacoes
  FOR SELECT
  TO anon
  USING (true);

-- Permitir leitura pública de pacientes (para consulta individual com CPF + data nascimento)
CREATE POLICY "portal_pacientes_public_select"
  ON public.pacientes
  FOR SELECT
  TO anon
  USING (ativo = true);
