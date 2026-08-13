# Guia de Segurança - RegulaSaúde

## Backend (Supabase)
- **RLS (Row Level Security)**: Ativado em todas as tabelas. O isolamento é feito via `municipio_id`.
- **User Roles**: Armazenadas na tabela `public.user_roles` (separada de profiles) para evitar escalação de privilégios.
- **Service Role**: A chave `service_role` NUNCA deve ser usada no frontend.
- **Edge Functions**: Usam `Authorization` header para validar permissões antes de executar ações administrativas (ex: criar usuário).

## Frontend
- **Variáveis de Ambiente**: Apenas prefixo `VITE_` é exposto. Nunca coloque segredos de API de terceiros ou chaves privadas aqui.
- **Sanitização**: As anamneses e campos de texto são sanitizados contra XSS.

## Próximos Passos Recomendados
1. Troque a senha do banco de dados no painel do Supabase periodicamente.
2. Ative 2FA (Autenticação de Dois Fatores) para contas administrativas.
3. Revise logs de auditoria (`audit_logs`) mensalmente.
