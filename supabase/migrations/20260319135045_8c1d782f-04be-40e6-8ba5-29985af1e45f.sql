-- ============================================
-- Módulo Policlínica: Prontuário Eletrônico
-- ============================================

-- Atendimentos (registro principal)
CREATE TABLE public.atendimentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  municipio_id uuid NOT NULL REFERENCES public.municipios(id),
  paciente_id uuid NOT NULL REFERENCES public.pacientes(id),
  profissional_id uuid REFERENCES public.profiles(id),
  posto_id uuid REFERENCES public.postos_saude(id),
  data_atendimento timestamptz DEFAULT now(),
  tipo text DEFAULT 'consulta',
  status text DEFAULT 'aguardando_triagem',
  observacoes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE public.atendimentos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "atendimentos_manage" ON public.atendimentos
  FOR ALL USING (municipio_id = get_user_municipio_id());

CREATE POLICY "atendimentos_select" ON public.atendimentos
  FOR SELECT USING (is_master_user() OR municipio_id = get_user_municipio_id());

-- Triagens
CREATE TABLE public.triagens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  atendimento_id uuid NOT NULL REFERENCES public.atendimentos(id) ON DELETE CASCADE,
  municipio_id uuid NOT NULL REFERENCES public.municipios(id),
  pressao_arterial text,
  temperatura numeric(4,1),
  frequencia_cardiaca integer,
  saturacao integer,
  peso numeric(5,2),
  altura numeric(3,2),
  queixa_principal text,
  observacoes text,
  enfermeiro_id uuid REFERENCES public.profiles(id),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.triagens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "triagens_manage" ON public.triagens
  FOR ALL USING (municipio_id = get_user_municipio_id());

CREATE POLICY "triagens_select" ON public.triagens
  FOR SELECT USING (is_master_user() OR municipio_id = get_user_municipio_id());

-- Evoluções Clínicas
CREATE TABLE public.evolucoes_clinicas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  atendimento_id uuid NOT NULL REFERENCES public.atendimentos(id) ON DELETE CASCADE,
  municipio_id uuid NOT NULL REFERENCES public.municipios(id),
  anamnese text,
  exame_fisico text,
  hipotese_diagnostica text,
  cid10 text,
  conduta text,
  profissional_id uuid REFERENCES public.profiles(id),
  profissional_nome text,
  profissional_crm text,
  assinatura_digital boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.evolucoes_clinicas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "evolucoes_manage" ON public.evolucoes_clinicas
  FOR ALL USING (municipio_id = get_user_municipio_id());

CREATE POLICY "evolucoes_select" ON public.evolucoes_clinicas
  FOR SELECT USING (is_master_user() OR municipio_id = get_user_municipio_id());

-- Prescrições
CREATE TABLE public.prescricoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  atendimento_id uuid NOT NULL REFERENCES public.atendimentos(id) ON DELETE CASCADE,
  municipio_id uuid NOT NULL REFERENCES public.municipios(id),
  tipo text DEFAULT 'medicamento',
  descricao text NOT NULL,
  posologia text,
  quantidade text,
  observacoes text,
  profissional_id uuid REFERENCES public.profiles(id),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.prescricoes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "prescricoes_manage" ON public.prescricoes
  FOR ALL USING (municipio_id = get_user_municipio_id());

CREATE POLICY "prescricoes_select" ON public.prescricoes
  FOR SELECT USING (is_master_user() OR municipio_id = get_user_municipio_id());

-- Trigger updated_at para atendimentos
CREATE TRIGGER set_updated_at_atendimentos
  BEFORE UPDATE ON public.atendimentos
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();