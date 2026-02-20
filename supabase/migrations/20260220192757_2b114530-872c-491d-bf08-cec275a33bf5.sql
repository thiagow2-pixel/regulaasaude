
-- =========================================================
-- FUNÇÃO GENÉRICA DE AUDITORIA (SECURITY DEFINER)
-- Registra INSERT, UPDATE e DELETE em todas as tabelas
-- =========================================================

CREATE OR REPLACE FUNCTION public.audit_trigger_function()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_acao TEXT;
  v_dados_anteriores JSONB;
  v_dados_novos JSONB;
  v_registro_id TEXT;
  v_municipio_id UUID;
BEGIN
  -- Determinar a ação
  v_acao := TG_OP;

  -- Capturar dados conforme operação
  IF TG_OP = 'INSERT' THEN
    v_dados_novos     := to_jsonb(NEW);
    v_dados_anteriores := NULL;
    v_registro_id     := NEW.id::TEXT;
    v_municipio_id    := (v_dados_novos->>'municipio_id')::UUID;

  ELSIF TG_OP = 'UPDATE' THEN
    v_dados_anteriores := to_jsonb(OLD);
    v_dados_novos      := to_jsonb(NEW);
    v_registro_id      := NEW.id::TEXT;
    v_municipio_id     := (v_dados_novos->>'municipio_id')::UUID;

  ELSIF TG_OP = 'DELETE' THEN
    v_dados_anteriores := to_jsonb(OLD);
    v_dados_novos      := NULL;
    v_registro_id      := OLD.id::TEXT;
    v_municipio_id     := (v_dados_anteriores->>'municipio_id')::UUID;
  END IF;

  -- Inserir no log de auditoria
  INSERT INTO public.audit_logs (
    acao,
    tabela,
    registro_id,
    dados_anteriores,
    dados_novos,
    usuario_id,
    municipio_id,
    created_at
  ) VALUES (
    v_acao,
    TG_TABLE_NAME,
    v_registro_id,
    v_dados_anteriores,
    v_dados_novos,
    auth.uid(),
    v_municipio_id,
    now()
  );

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

-- =========================================================
-- TRIGGERS EM TODAS AS TABELAS PRINCIPAIS
-- =========================================================

-- pacientes
DROP TRIGGER IF EXISTS audit_pacientes ON public.pacientes;
CREATE TRIGGER audit_pacientes
  AFTER INSERT OR UPDATE OR DELETE ON public.pacientes
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_function();

-- solicitacoes
DROP TRIGGER IF EXISTS audit_solicitacoes ON public.solicitacoes;
CREATE TRIGGER audit_solicitacoes
  AFTER INSERT OR UPDATE OR DELETE ON public.solicitacoes
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_function();

-- viagens
DROP TRIGGER IF EXISTS audit_viagens ON public.viagens;
CREATE TRIGGER audit_viagens
  AFTER INSERT OR UPDATE OR DELETE ON public.viagens
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_function();

-- viagem_passageiros
DROP TRIGGER IF EXISTS audit_viagem_passageiros ON public.viagem_passageiros;
CREATE TRIGGER audit_viagem_passageiros
  AFTER INSERT OR UPDATE OR DELETE ON public.viagem_passageiros
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_function();

-- dispensacoes (farmácia)
DROP TRIGGER IF EXISTS audit_dispensacoes ON public.dispensacoes;
CREATE TRIGGER audit_dispensacoes
  AFTER INSERT OR UPDATE OR DELETE ON public.dispensacoes
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_function();

-- medicamentos
DROP TRIGGER IF EXISTS audit_medicamentos ON public.medicamentos;
CREATE TRIGGER audit_medicamentos
  AFTER INSERT OR UPDATE OR DELETE ON public.medicamentos
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_function();

-- aplicacoes_vacinacao
DROP TRIGGER IF EXISTS audit_aplicacoes_vacinacao ON public.aplicacoes_vacinacao;
CREATE TRIGGER audit_aplicacoes_vacinacao
  AFTER INSERT OR UPDATE OR DELETE ON public.aplicacoes_vacinacao
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_function();

-- vacinas
DROP TRIGGER IF EXISTS audit_vacinas ON public.vacinas;
CREATE TRIGGER audit_vacinas
  AFTER INSERT OR UPDATE OR DELETE ON public.vacinas
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_function();

-- campanhas_vacinacao
DROP TRIGGER IF EXISTS audit_campanhas_vacinacao ON public.campanhas_vacinacao;
CREATE TRIGGER audit_campanhas_vacinacao
  AFTER INSERT OR UPDATE OR DELETE ON public.campanhas_vacinacao
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_function();

-- transferencias
DROP TRIGGER IF EXISTS audit_transferencias ON public.transferencias;
CREATE TRIGGER audit_transferencias
  AFTER INSERT OR UPDATE OR DELETE ON public.transferencias
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_function();

-- fila_regulacao
DROP TRIGGER IF EXISTS audit_fila_regulacao ON public.fila_regulacao;
CREATE TRIGGER audit_fila_regulacao
  AFTER INSERT OR UPDATE OR DELETE ON public.fila_regulacao
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_function();

-- postos_saude
DROP TRIGGER IF EXISTS audit_postos_saude ON public.postos_saude;
CREATE TRIGGER audit_postos_saude
  AFTER INSERT OR UPDATE OR DELETE ON public.postos_saude
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_function();

-- unidades_saude
DROP TRIGGER IF EXISTS audit_unidades_saude ON public.unidades_saude;
CREATE TRIGGER audit_unidades_saude
  AFTER INSERT OR UPDATE OR DELETE ON public.unidades_saude
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_function();

-- veiculos
DROP TRIGGER IF EXISTS audit_veiculos ON public.veiculos;
CREATE TRIGGER audit_veiculos
  AFTER INSERT OR UPDATE OR DELETE ON public.veiculos
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_function();

-- produtos_almoxarifado
DROP TRIGGER IF EXISTS audit_produtos_almoxarifado ON public.produtos_almoxarifado;
CREATE TRIGGER audit_produtos_almoxarifado
  AFTER INSERT OR UPDATE OR DELETE ON public.produtos_almoxarifado
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_function();

-- movimentacoes_almoxarifado
DROP TRIGGER IF EXISTS audit_movimentacoes_almoxarifado ON public.movimentacoes_almoxarifado;
CREATE TRIGGER audit_movimentacoes_almoxarifado
  AFTER INSERT OR UPDATE OR DELETE ON public.movimentacoes_almoxarifado
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_function();

-- notificacoes_epidemiologicas
DROP TRIGGER IF EXISTS audit_notificacoes_epidemiologicas ON public.notificacoes_epidemiologicas;
CREATE TRIGGER audit_notificacoes_epidemiologicas
  AFTER INSERT OR UPDATE OR DELETE ON public.notificacoes_epidemiologicas
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_function();

-- profiles (alterações de perfil)
DROP TRIGGER IF EXISTS audit_profiles ON public.profiles;
CREATE TRIGGER audit_profiles
  AFTER INSERT OR UPDATE OR DELETE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_function();
