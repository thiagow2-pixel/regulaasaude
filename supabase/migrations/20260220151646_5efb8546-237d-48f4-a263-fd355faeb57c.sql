
-- ============================================================
-- SECURITY FIX: Criar tabela user_roles separada
-- Roles NÃO devem ficar em profiles para evitar privilege escalation
-- ============================================================

-- 1. Criar tabela user_roles
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  role user_role NOT NULL,
  municipio_id UUID REFERENCES public.municipios(id),
  posto_id UUID REFERENCES public.postos_saude(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (user_id, role)
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Apenas master e admins podem ver/gerenciar roles
CREATE POLICY "user_roles_select" ON public.user_roles FOR SELECT
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
      AND ur.role IN ('master_saas', 'admin_municipal')
    )
  );

CREATE POLICY "user_roles_manage" ON public.user_roles FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
      AND ur.role = 'master_saas'
    )
  );

-- 2. Recriar funções SECURITY DEFINER usando user_roles
CREATE OR REPLACE FUNCTION public.get_user_municipio_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT municipio_id FROM public.user_roles WHERE user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.user_roles WHERE user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_master_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'master_saas'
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
    SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('master_saas', 'admin_municipal')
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
    SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('master_saas', 'admin_municipal', 'operacional', 'unidade')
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
    SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'posto_saude'
  );
$$;

CREATE OR REPLACE FUNCTION public.get_user_posto_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT posto_id FROM public.user_roles WHERE user_id = auth.uid() LIMIT 1;
$$;

-- 3. Função has_role para uso em políticas RLS
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role user_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  );
$$;

-- 4. Atualizar trigger de novo usuário para inserir em user_roles também
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role user_role;
  v_municipio_id UUID;
BEGIN
  v_role := COALESCE((NEW.raw_user_meta_data->>'role')::user_role, 'operacional');
  v_municipio_id := (NEW.raw_user_meta_data->>'municipio_id')::UUID;

  -- Inserir em profiles (dados de exibição apenas)
  INSERT INTO public.profiles (id, nome, email, role, municipio_id)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'nome', NEW.email),
    NEW.email,
    v_role,
    v_municipio_id
  )
  ON CONFLICT (id) DO NOTHING;

  -- Inserir em user_roles (AUTORIZAÇÃO real)
  INSERT INTO public.user_roles (user_id, role, municipio_id)
  VALUES (NEW.id, v_role, v_municipio_id)
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;

-- 5. Índices para performance
CREATE INDEX idx_user_roles_user_id ON public.user_roles(user_id);
CREATE INDEX idx_user_roles_role ON public.user_roles(role);
CREATE INDEX idx_user_roles_municipio ON public.user_roles(municipio_id);
