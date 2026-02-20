
-- Fix: Restringir audit_logs INSERT para usuários autenticados
DROP POLICY IF EXISTS "audit_insert" ON public.audit_logs;

CREATE POLICY "audit_insert" ON public.audit_logs
  FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);
