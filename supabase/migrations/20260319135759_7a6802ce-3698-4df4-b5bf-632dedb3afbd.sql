-- Adicionar campo especialidade aos atendimentos
ALTER TABLE public.atendimentos ADD COLUMN IF NOT EXISTS especialidade text DEFAULT 'clinico_geral';

-- Tabela de especialidades disponíveis por município
CREATE TABLE IF NOT EXISTS public.especialidades_policlinica (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  municipio_id uuid NOT NULL REFERENCES public.municipios(id),
  nome text NOT NULL,
  codigo text NOT NULL,
  ativo boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.especialidades_policlinica ENABLE ROW LEVEL SECURITY;

CREATE POLICY "especialidades_manage" ON public.especialidades_policlinica
  FOR ALL USING (municipio_id = get_user_municipio_id());

CREATE POLICY "especialidades_select" ON public.especialidades_policlinica
  FOR SELECT USING (is_master_user() OR municipio_id = get_user_municipio_id());