
-- ============================================================
-- RegulaSaúde - Schema Completo Multi-Tenant
-- ============================================================

-- 1. Tipos ENUM
CREATE TYPE user_role AS ENUM ('master_saas', 'admin_municipal', 'operacional', 'posto_saude', 'unidade');
CREATE TYPE prioridade_tipo AS ENUM ('urgente', 'prioritario', 'eletivo');
CREATE TYPE status_solicitacao AS ENUM ('pendente', 'em_analise', 'aprovada', 'negada', 'cancelada', 'agendada', 'realizada');
CREATE TYPE status_transferencia AS ENUM ('pendente', 'aprovada', 'em_transporte', 'concluida', 'cancelada');
CREATE TYPE status_viagem AS ENUM ('programada', 'em_andamento', 'concluida', 'cancelada');
CREATE TYPE tipo_movimento AS ENUM ('entrada', 'saida', 'ajuste');
CREATE TYPE sexo_tipo AS ENUM ('M', 'F', 'I');

-- 2. Municípios (gerenciado pelo master_saas)
CREATE TABLE public.municipios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome TEXT NOT NULL,
  codigo_ibge TEXT NOT NULL UNIQUE,
  estado TEXT NOT NULL,
  ativo BOOLEAN DEFAULT true,
  plano TEXT DEFAULT 'basico',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Perfis de Usuário
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY, -- matches auth.users.id
  municipio_id UUID REFERENCES public.municipios(id),
  nome TEXT NOT NULL,
  email TEXT NOT NULL,
  role user_role NOT NULL DEFAULT 'operacional',
  cpf TEXT,
  telefone TEXT,
  ativo BOOLEAN DEFAULT true,
  primeiro_acesso BOOLEAN DEFAULT true,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Postos de Saúde
CREATE TABLE public.postos_saude (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  municipio_id UUID NOT NULL REFERENCES public.municipios(id),
  nome TEXT NOT NULL,
  cnes TEXT,
  endereco TEXT,
  telefone TEXT,
  email TEXT,
  responsavel TEXT,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 5. Unidades de Saúde
CREATE TABLE public.unidades_saude (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  municipio_id UUID NOT NULL REFERENCES public.municipios(id),
  posto_id UUID REFERENCES public.postos_saude(id),
  nome TEXT NOT NULL,
  cnes TEXT,
  tipo TEXT,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Vincular perfis a postos/unidades
ALTER TABLE public.profiles
  ADD COLUMN posto_id UUID REFERENCES public.postos_saude(id),
  ADD COLUMN unidade_id UUID REFERENCES public.unidades_saude(id);

-- 6. Pacientes
CREATE TABLE public.pacientes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  municipio_id UUID NOT NULL REFERENCES public.municipios(id),
  posto_id UUID REFERENCES public.postos_saude(id),
  nome TEXT NOT NULL,
  cns TEXT,
  cpf TEXT,
  data_nascimento DATE,
  sexo sexo_tipo,
  nome_mae TEXT,
  telefone TEXT,
  email TEXT,
  endereco TEXT,
  bairro TEXT,
  cep TEXT,
  cidade TEXT,
  estado TEXT,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 7. Procedimentos (SIGTAP)
CREATE TABLE public.procedimentos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  municipio_id UUID REFERENCES public.municipios(id),
  codigo TEXT NOT NULL,
  descricao TEXT NOT NULL,
  grupo TEXT,
  subgrupo TEXT,
  complexidade TEXT,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 8. Solicitações de Regulação
CREATE TABLE public.solicitacoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  municipio_id UUID NOT NULL REFERENCES public.municipios(id),
  protocolo TEXT UNIQUE,
  paciente_id UUID NOT NULL REFERENCES public.pacientes(id),
  procedimento_id UUID REFERENCES public.procedimentos(id),
  posto_origem_id UUID REFERENCES public.postos_saude(id),
  unidade_destino_id UUID REFERENCES public.unidades_saude(id),
  prioridade prioridade_tipo NOT NULL DEFAULT 'eletivo',
  status status_solicitacao NOT NULL DEFAULT 'pendente',
  cid10 TEXT,
  hipotese_diagnostica TEXT,
  observacoes TEXT,
  data_solicitacao TIMESTAMPTZ DEFAULT now(),
  data_agendamento TIMESTAMPTZ,
  solicitante_id UUID REFERENCES public.profiles(id),
  regulador_id UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 9. Fila de Regulação
CREATE TABLE public.fila_regulacao (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  municipio_id UUID NOT NULL REFERENCES public.municipios(id),
  solicitacao_id UUID NOT NULL REFERENCES public.solicitacoes(id),
  posicao INTEGER,
  prioridade prioridade_tipo NOT NULL DEFAULT 'eletivo',
  entrada_fila TIMESTAMPTZ DEFAULT now(),
  saida_fila TIMESTAMPTZ,
  observacoes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 10. Transferências
CREATE TABLE public.transferencias (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  municipio_id UUID NOT NULL REFERENCES public.municipios(id),
  paciente_id UUID NOT NULL REFERENCES public.pacientes(id),
  posto_origem_id UUID REFERENCES public.postos_saude(id),
  posto_destino_id UUID REFERENCES public.postos_saude(id),
  status status_transferencia DEFAULT 'pendente',
  motivo TEXT,
  observacoes TEXT,
  data_transferencia TIMESTAMPTZ,
  solicitante_id UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 11. Veículos de Transporte
CREATE TABLE public.veiculos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  municipio_id UUID NOT NULL REFERENCES public.municipios(id),
  placa TEXT NOT NULL,
  modelo TEXT,
  tipo TEXT,
  capacidade INTEGER DEFAULT 1,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 12. Programação de Viagens
CREATE TABLE public.viagens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  municipio_id UUID NOT NULL REFERENCES public.municipios(id),
  veiculo_id UUID REFERENCES public.veiculos(id),
  motorista_nome TEXT,
  destino TEXT NOT NULL,
  data_saida TIMESTAMPTZ,
  data_retorno TIMESTAMPTZ,
  status status_viagem DEFAULT 'programada',
  observacoes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Passageiros da viagem
CREATE TABLE public.viagem_passageiros (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  viagem_id UUID NOT NULL REFERENCES public.viagens(id),
  paciente_id UUID NOT NULL REFERENCES public.pacientes(id),
  solicitacao_id UUID REFERENCES public.solicitacoes(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 13. Vacinação - Campanhas
CREATE TABLE public.campanhas_vacinacao (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  municipio_id UUID NOT NULL REFERENCES public.municipios(id),
  nome TEXT NOT NULL,
  descricao TEXT,
  data_inicio DATE,
  data_fim DATE,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Vacinas
CREATE TABLE public.vacinas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  municipio_id UUID NOT NULL REFERENCES public.municipios(id),
  nome TEXT NOT NULL,
  fabricante TEXT,
  lote TEXT,
  validade DATE,
  estoque INTEGER DEFAULT 0,
  estoque_minimo INTEGER DEFAULT 10,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Aplicações de Vacinas
CREATE TABLE public.aplicacoes_vacinacao (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  municipio_id UUID NOT NULL REFERENCES public.municipios(id),
  campanha_id UUID REFERENCES public.campanhas_vacinacao(id),
  paciente_id UUID NOT NULL REFERENCES public.pacientes(id),
  vacina_id UUID NOT NULL REFERENCES public.vacinas(id),
  posto_id UUID REFERENCES public.postos_saude(id),
  aplicador_id UUID REFERENCES public.profiles(id),
  data_aplicacao TIMESTAMPTZ DEFAULT now(),
  dose TEXT,
  observacoes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 14. Farmácia - Medicamentos
CREATE TABLE public.medicamentos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  municipio_id UUID NOT NULL REFERENCES public.municipios(id),
  nome TEXT NOT NULL,
  principio_ativo TEXT,
  apresentacao TEXT,
  codigo_ggrem TEXT,
  estoque INTEGER DEFAULT 0,
  estoque_minimo INTEGER DEFAULT 5,
  unidade TEXT DEFAULT 'cp',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Dispensações
CREATE TABLE public.dispensacoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  municipio_id UUID NOT NULL REFERENCES public.municipios(id),
  paciente_id UUID NOT NULL REFERENCES public.pacientes(id),
  medicamento_id UUID NOT NULL REFERENCES public.medicamentos(id),
  posto_id UUID REFERENCES public.postos_saude(id),
  dispensado_por UUID REFERENCES public.profiles(id),
  quantidade INTEGER NOT NULL,
  data_dispensacao TIMESTAMPTZ DEFAULT now(),
  observacoes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 15. Almoxarifado - Produtos
CREATE TABLE public.produtos_almoxarifado (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  municipio_id UUID NOT NULL REFERENCES public.municipios(id),
  nome TEXT NOT NULL,
  categoria TEXT,
  unidade TEXT DEFAULT 'un',
  estoque INTEGER DEFAULT 0,
  estoque_minimo INTEGER DEFAULT 5,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Movimentações de Almoxarifado
CREATE TABLE public.movimentacoes_almoxarifado (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  municipio_id UUID NOT NULL REFERENCES public.municipios(id),
  produto_id UUID NOT NULL REFERENCES public.produtos_almoxarifado(id),
  tipo tipo_movimento NOT NULL,
  quantidade INTEGER NOT NULL,
  nota_fiscal TEXT,
  fornecedor TEXT,
  responsavel_id UUID REFERENCES public.profiles(id),
  observacoes TEXT,
  data_movimentacao TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 16. Vigilância Epidemiológica
CREATE TABLE public.notificacoes_epidemiologicas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  municipio_id UUID NOT NULL REFERENCES public.municipios(id),
  paciente_id UUID REFERENCES public.pacientes(id),
  doenca TEXT NOT NULL,
  cid10 TEXT,
  data_notificacao TIMESTAMPTZ DEFAULT now(),
  data_sintomas DATE,
  status TEXT DEFAULT 'aberta',
  notificador_id UUID REFERENCES public.profiles(id),
  observacoes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 17. Logs de Auditoria
CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  municipio_id UUID REFERENCES public.municipios(id),
  usuario_id UUID REFERENCES public.profiles(id),
  acao TEXT NOT NULL,
  tabela TEXT,
  registro_id TEXT,
  dados_anteriores JSONB,
  dados_novos JSONB,
  ip_address TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- FUNÇÕES SECURITY DEFINER (Multi-tenant core)
-- ============================================================

CREATE OR REPLACE FUNCTION public.get_user_municipio_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT municipio_id FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_master_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'master_saas'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin_municipal()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('master_saas', 'admin_municipal')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_health_professional()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('master_saas', 'admin_municipal', 'operacional', 'unidade')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_posto_saude_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'posto_saude'
  );
$$;

CREATE OR REPLACE FUNCTION public.get_user_posto_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT posto_id FROM public.profiles WHERE id = auth.uid();
$$;

-- ============================================================
-- TRIGGER: Gerar protocolo automático
-- ============================================================
CREATE OR REPLACE FUNCTION public.gerar_protocolo()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  mun_codigo TEXT;
  seq_num TEXT;
BEGIN
  SELECT codigo_ibge INTO mun_codigo FROM public.municipios WHERE id = NEW.municipio_id;
  seq_num := LPAD(NEXTVAL('public.protocolo_seq')::TEXT, 6, '0');
  NEW.protocolo := 'REG-' || COALESCE(mun_codigo, '000000') || '-' || TO_CHAR(now(), 'YYYYMMDD') || '-' || seq_num;
  RETURN NEW;
END;
$$;

CREATE SEQUENCE IF NOT EXISTS public.protocolo_seq START 1;

CREATE TRIGGER trg_gerar_protocolo
  BEFORE INSERT ON public.solicitacoes
  FOR EACH ROW
  WHEN (NEW.protocolo IS NULL)
  EXECUTE FUNCTION public.gerar_protocolo();

-- ============================================================
-- TRIGGER: updated_at automático
-- ============================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_updated_municipios BEFORE UPDATE ON public.municipios FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_updated_profiles BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_updated_postos BEFORE UPDATE ON public.postos_saude FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_updated_pacientes BEFORE UPDATE ON public.pacientes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_updated_solicitacoes BEFORE UPDATE ON public.solicitacoes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_updated_transferencias BEFORE UPDATE ON public.transferencias FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_updated_viagens BEFORE UPDATE ON public.viagens FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_updated_medicamentos BEFORE UPDATE ON public.medicamentos FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_updated_vacinas BEFORE UPDATE ON public.vacinas FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================
-- TRIGGER: Criar profile ao registrar usuário
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, nome, email, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'nome', NEW.email),
    NEW.email,
    COALESCE((NEW.raw_user_meta_data->>'role')::user_role, 'operacional')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE public.municipios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.postos_saude ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.unidades_saude ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pacientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.procedimentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.solicitacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fila_regulacao ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transferencias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.veiculos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.viagens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.viagem_passageiros ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campanhas_vacinacao ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vacinas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.aplicacoes_vacinacao ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medicamentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dispensacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.produtos_almoxarifado ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.movimentacoes_almoxarifado ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notificacoes_epidemiologicas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Municípios: master vê todos, admin vê o seu
CREATE POLICY "municipios_select" ON public.municipios FOR SELECT USING (
  public.is_master_user() OR id = public.get_user_municipio_id()
);
CREATE POLICY "municipios_manage" ON public.municipios FOR ALL USING (public.is_master_user());

-- Profiles: usuário vê o próprio, admin vê do município, master vê todos
CREATE POLICY "profiles_select" ON public.profiles FOR SELECT USING (
  id = auth.uid()
  OR public.is_master_user()
  OR (public.is_admin_municipal() AND municipio_id = public.get_user_municipio_id())
);
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE USING (id = auth.uid());
CREATE POLICY "profiles_manage_admin" ON public.profiles FOR ALL USING (
  public.is_master_user() OR public.is_admin_municipal()
);

-- Postos de Saúde
CREATE POLICY "postos_select" ON public.postos_saude FOR SELECT USING (
  public.is_master_user() OR municipio_id = public.get_user_municipio_id()
);
CREATE POLICY "postos_manage" ON public.postos_saude FOR ALL USING (
  public.is_master_user() OR public.is_admin_municipal()
);

-- Unidades
CREATE POLICY "unidades_select" ON public.unidades_saude FOR SELECT USING (
  public.is_master_user() OR municipio_id = public.get_user_municipio_id()
);
CREATE POLICY "unidades_manage" ON public.unidades_saude FOR ALL USING (
  public.is_master_user() OR public.is_admin_municipal()
);

-- Pacientes: posto_saude vê só do seu posto
CREATE POLICY "pacientes_select" ON public.pacientes FOR SELECT USING (
  public.is_master_user()
  OR (
    municipio_id = public.get_user_municipio_id()
    AND (
      NOT public.is_posto_saude_user()
      OR posto_id = public.get_user_posto_id()
    )
  )
);
CREATE POLICY "pacientes_insert" ON public.pacientes FOR INSERT WITH CHECK (
  municipio_id = public.get_user_municipio_id()
);
CREATE POLICY "pacientes_update" ON public.pacientes FOR UPDATE USING (
  municipio_id = public.get_user_municipio_id()
);
CREATE POLICY "pacientes_delete" ON public.pacientes FOR DELETE USING (
  public.is_admin_municipal()
);

-- Procedimentos
CREATE POLICY "procedimentos_select" ON public.procedimentos FOR SELECT USING (
  public.is_master_user() OR municipio_id IS NULL OR municipio_id = public.get_user_municipio_id()
);
CREATE POLICY "procedimentos_manage" ON public.procedimentos FOR ALL USING (
  public.is_master_user() OR public.is_admin_municipal()
);

-- Solicitações
CREATE POLICY "solicitacoes_select" ON public.solicitacoes FOR SELECT USING (
  public.is_master_user() OR municipio_id = public.get_user_municipio_id()
);
CREATE POLICY "solicitacoes_insert" ON public.solicitacoes FOR INSERT WITH CHECK (
  municipio_id = public.get_user_municipio_id()
);
CREATE POLICY "solicitacoes_update" ON public.solicitacoes FOR UPDATE USING (
  municipio_id = public.get_user_municipio_id()
);

-- Fila de Regulação
CREATE POLICY "fila_select" ON public.fila_regulacao FOR SELECT USING (
  public.is_master_user() OR municipio_id = public.get_user_municipio_id()
);
CREATE POLICY "fila_manage" ON public.fila_regulacao FOR ALL USING (
  municipio_id = public.get_user_municipio_id()
);

-- Transferências
CREATE POLICY "transferencias_select" ON public.transferencias FOR SELECT USING (
  public.is_master_user() OR municipio_id = public.get_user_municipio_id()
);
CREATE POLICY "transferencias_manage" ON public.transferencias FOR ALL USING (
  municipio_id = public.get_user_municipio_id()
);

-- Veículos e Viagens
CREATE POLICY "veiculos_select" ON public.veiculos FOR SELECT USING (
  public.is_master_user() OR municipio_id = public.get_user_municipio_id()
);
CREATE POLICY "veiculos_manage" ON public.veiculos FOR ALL USING (
  public.is_admin_municipal() OR public.is_master_user()
);
CREATE POLICY "viagens_select" ON public.viagens FOR SELECT USING (
  public.is_master_user() OR municipio_id = public.get_user_municipio_id()
);
CREATE POLICY "viagens_manage" ON public.viagens FOR ALL USING (
  municipio_id = public.get_user_municipio_id()
);
CREATE POLICY "viagem_passageiros_select" ON public.viagem_passageiros FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.viagens v WHERE v.id = viagem_id AND (public.is_master_user() OR v.municipio_id = public.get_user_municipio_id()))
);
CREATE POLICY "viagem_passageiros_manage" ON public.viagem_passageiros FOR ALL USING (
  EXISTS (SELECT 1 FROM public.viagens v WHERE v.id = viagem_id AND v.municipio_id = public.get_user_municipio_id())
);

-- Vacinação
CREATE POLICY "campanhas_select" ON public.campanhas_vacinacao FOR SELECT USING (
  public.is_master_user() OR municipio_id = public.get_user_municipio_id()
);
CREATE POLICY "campanhas_manage" ON public.campanhas_vacinacao FOR ALL USING (
  municipio_id = public.get_user_municipio_id()
);
CREATE POLICY "vacinas_select" ON public.vacinas FOR SELECT USING (
  public.is_master_user() OR municipio_id = public.get_user_municipio_id()
);
CREATE POLICY "vacinas_manage" ON public.vacinas FOR ALL USING (
  municipio_id = public.get_user_municipio_id()
);
CREATE POLICY "aplicacoes_select" ON public.aplicacoes_vacinacao FOR SELECT USING (
  public.is_master_user() OR municipio_id = public.get_user_municipio_id()
);
CREATE POLICY "aplicacoes_manage" ON public.aplicacoes_vacinacao FOR ALL USING (
  municipio_id = public.get_user_municipio_id()
);

-- Farmácia
CREATE POLICY "medicamentos_select" ON public.medicamentos FOR SELECT USING (
  public.is_master_user() OR municipio_id = public.get_user_municipio_id()
);
CREATE POLICY "medicamentos_manage" ON public.medicamentos FOR ALL USING (
  municipio_id = public.get_user_municipio_id()
);
CREATE POLICY "dispensacoes_select" ON public.dispensacoes FOR SELECT USING (
  public.is_master_user() OR municipio_id = public.get_user_municipio_id()
);
CREATE POLICY "dispensacoes_manage" ON public.dispensacoes FOR ALL USING (
  municipio_id = public.get_user_municipio_id()
);

-- Almoxarifado
CREATE POLICY "produtos_alm_select" ON public.produtos_almoxarifado FOR SELECT USING (
  public.is_master_user() OR municipio_id = public.get_user_municipio_id()
);
CREATE POLICY "produtos_alm_manage" ON public.produtos_almoxarifado FOR ALL USING (
  municipio_id = public.get_user_municipio_id()
);
CREATE POLICY "movimentacoes_select" ON public.movimentacoes_almoxarifado FOR SELECT USING (
  public.is_master_user() OR municipio_id = public.get_user_municipio_id()
);
CREATE POLICY "movimentacoes_manage" ON public.movimentacoes_almoxarifado FOR ALL USING (
  municipio_id = public.get_user_municipio_id()
);

-- Vigilância Epidemiológica
CREATE POLICY "notificacoes_select" ON public.notificacoes_epidemiologicas FOR SELECT USING (
  public.is_master_user() OR municipio_id = public.get_user_municipio_id()
);
CREATE POLICY "notificacoes_manage" ON public.notificacoes_epidemiologicas FOR ALL USING (
  municipio_id = public.get_user_municipio_id()
);

-- Audit Logs
CREATE POLICY "audit_select" ON public.audit_logs FOR SELECT USING (
  public.is_master_user()
  OR (public.is_admin_municipal() AND municipio_id = public.get_user_municipio_id())
);
CREATE POLICY "audit_insert" ON public.audit_logs FOR INSERT WITH CHECK (true);

-- ============================================================
-- Índices de performance
-- ============================================================
CREATE INDEX idx_profiles_municipio ON public.profiles(municipio_id);
CREATE INDEX idx_profiles_role ON public.profiles(role);
CREATE INDEX idx_pacientes_municipio ON public.pacientes(municipio_id);
CREATE INDEX idx_pacientes_cns ON public.pacientes(cns);
CREATE INDEX idx_pacientes_cpf ON public.pacientes(cpf);
CREATE INDEX idx_solicitacoes_municipio ON public.solicitacoes(municipio_id);
CREATE INDEX idx_solicitacoes_protocolo ON public.solicitacoes(protocolo);
CREATE INDEX idx_solicitacoes_status ON public.solicitacoes(status);
CREATE INDEX idx_fila_municipio ON public.fila_regulacao(municipio_id);
CREATE INDEX idx_fila_prioridade ON public.fila_regulacao(prioridade);
CREATE INDEX idx_audit_municipio ON public.audit_logs(municipio_id);
CREATE INDEX idx_audit_created ON public.audit_logs(created_at DESC);
