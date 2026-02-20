-- Adiciona campo acompanhante à tabela viagens
ALTER TABLE public.viagens ADD COLUMN IF NOT EXISTS acompanhante TEXT NULL;

-- Adiciona campos para futura integração SIA/Transporta SUS
ALTER TABLE public.viagens ADD COLUMN IF NOT EXISTS sia_exportado BOOLEAN DEFAULT FALSE NULL;
ALTER TABLE public.viagens ADD COLUMN IF NOT EXISTS sia_exportado_em TIMESTAMP WITH TIME ZONE NULL;
ALTER TABLE public.viagens ADD COLUMN IF NOT EXISTS sia_competencia TEXT NULL;
ALTER TABLE public.viagens ADD COLUMN IF NOT EXISTS sia_cns_paciente TEXT NULL;
ALTER TABLE public.viagens ADD COLUMN IF NOT EXISTS sia_cns_acompanhante TEXT NULL;
ALTER TABLE public.viagens ADD COLUMN IF NOT EXISTS sia_cid10 TEXT NULL;
ALTER TABLE public.viagens ADD COLUMN IF NOT EXISTS sia_procedimento TEXT NULL;
