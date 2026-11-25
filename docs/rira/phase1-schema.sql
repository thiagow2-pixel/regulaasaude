SET lock_timeout='5s';
ALTER TABLE public.solicitacoes
 ADD COLUMN IF NOT EXISTS modalidade_assistencial text CHECK (modalidade_assistencial IN ('04','09')),
 ADD COLUMN IF NOT EXISTS carater_solicitacao text CHECK (carater_solicitacao IN ('routine','urgent')),
 ADD COLUMN IF NOT EXISTS cbo_executante text CHECK (cbo_executante ~ '^[0-9]{6}$'),
 ADD COLUMN IF NOT EXISTS ciap2 text CHECK (ciap2 ~ '^[A-Z][0-9]{2}$'),
 ADD COLUMN IF NOT EXISTS cnes_regulador text CHECK (cnes_regulador ~ '^[0-9]{7}$'),
 ADD COLUMN IF NOT EXISTS data_autorizacao timestamptz,
 ADD COLUMN IF NOT EXISTS data_execucao_prevista timestamptz,
 ADD COLUMN IF NOT EXISTS data_execucao_fim_prevista timestamptz,
 ADD COLUMN IF NOT EXISTS realizado_em timestamptz,
 ADD COLUMN IF NOT EXISTS status_alterado_em timestamptz;
COMMENT ON COLUMN public.solicitacoes.data_execucao_prevista IS 'RIRA Appointment.start: horário previsto, não confirmação de atendimento';
COMMENT ON COLUMN public.solicitacoes.carater_solicitacao IS 'RIRA: caráter explícito, independente da prioridade interna';
CREATE OR REPLACE FUNCTION public.rira_registrar_evento() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
BEGIN
 IF TG_OP='INSERT' THEN
   NEW.status_alterado_em := now();
 ELSE
   IF NEW.status IS DISTINCT FROM OLD.status THEN
     NEW.status_alterado_em := now();
     IF NEW.status::text='realizada' THEN NEW.realizado_em := now(); END IF;
   ELSE
     NEW.status_alterado_em := OLD.status_alterado_em;
     NEW.realizado_em := OLD.realizado_em;
   END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.rira_registrar_evento() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER rira_registrar_evento BEFORE INSERT OR UPDATE ON public.solicitacoes FOR EACH ROW EXECUTE FUNCTION public.rira_registrar_evento();