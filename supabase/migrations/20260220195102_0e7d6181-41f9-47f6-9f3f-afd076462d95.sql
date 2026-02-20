
-- Corrigir constraint: adicionar unique em (user_id, municipio_id) 
-- e remover a constraint única só em user_id (um usuário pode ter permissões em múltiplos municípios no futuro)
ALTER TABLE public.permissoes_usuario DROP CONSTRAINT IF EXISTS permissoes_usuario_user_id_key;
ALTER TABLE public.permissoes_usuario ADD CONSTRAINT permissoes_usuario_user_id_municipio_id_key UNIQUE (user_id, municipio_id);
