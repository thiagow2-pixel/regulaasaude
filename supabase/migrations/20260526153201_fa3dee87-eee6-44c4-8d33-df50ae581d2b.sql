ALTER TABLE public.viagens 
ADD COLUMN IF NOT EXISTS tipo_veiculo TEXT DEFAULT 'comum',
ADD COLUMN IF NOT EXISTS motivo TEXT;

COMMENT ON COLUMN public.viagens.tipo_veiculo IS 'Tipo de veículo solicitado (comum, ambulancia, separado)';
COMMENT ON COLUMN public.viagens.motivo IS 'Motivo ou observação da solicitação de viagem';