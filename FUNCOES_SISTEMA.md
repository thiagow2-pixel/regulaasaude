# RegulaSaúde - Sistema de Gestão Municipal de Saúde

Este documento descreve as funcionalidades e módulos implementados no sistema RegulaSaúde, uma plataforma SaaS multi-tenant focada na gestão da saúde pública municipal.

## 1. Módulos Principais

### 📋 Regulação em Saúde
- **Solicitações de Regulação**: Cadastro e gestão de pedidos de exames, consultas e procedimentos.
- **Fila de Regulação**: Organização automática de pacientes por procedimento, respeitando critérios de prioridade ('Prioritário' e 'Eletivo') e data de solicitação.
- **Protocolo de Regulação**: Geração automática de protocolos no formato `REG-IBGE-YYYYMMDD-SEQ`.
- **Portal da Transparência**: Consulta pública segura da posição na fila, acessível via CPF/CNS, garantindo conformidade com leis de transparência.

### 🚗 Logística de Transporte (Viagens)
- **Solicitação de Viagens**: Agendamento de transporte para pacientes e acompanhantes para tratamento fora do domicílio (TFD).
- **Cadastro Rápido**: Possibilidade de cadastrar novos pacientes diretamente na tela de solicitação de viagem.
- **Programação de Viagem**: Geração de roteiros de viagem organizados por cidade de destino, turno (manhã/tarde) e tipo de veículo.
- **Impressão Otimizada**: Exportação em PDF (formato A4 paisagem) com quebras automáticas por cidade e informações completas de CPF/CNS.
- **Tipos de Veículo**: Suporte para Van/Ônibus, Carro Baixo, Ambulância, etc.

### 🏥 Policlínica (PEC)
- **Recepção**: Gestão da chegada de pacientes.
- **Triagem**: Registro de sinais vitais e classificação inicial.
- **Consultas Especializadas**: Prontuário eletrônico com anamnese protegida contra XSS.

### 📦 Almoxarifado e Farmácia
- **Gestão de Estoque**: Controle de entrada e saída de materiais e medicamentos.
- **Importação de NFe**: Processamento de arquivos XML de notas fiscais para atualização automática de estoque.
- **Categorização**: Organização em 21 categorias distintas.
- **Dispensação**: Registro de entrega de medicamentos na farmácia municipal.

### 🦠 Vigilância Epidemiológica
- **Notificações**: Registro e monitoramento de doenças de notificação compulsória e agravos à saúde.

### 📊 Relatórios e Auditoria
- **Relatórios Gerenciais**: Exportação em PDF/CSV com filtros por período (dia, mês, ano).
- **Relatório de Viagens**: Visão resumida (por cidade, contando pacientes e dias de viagem) e completa.
- **Trilha de Auditoria**: Registro automático de todas as operações (INSERT/UPDATE/DELETE) com identificação do operador.

## 2. Gestão de Dados e Segurança

### 👥 Cadastro de Pacientes
- **Busca Avançada**: Pesquisa fonética e insensível a acentos (RPC `buscar_pacientes`).
- **Unificação de Duplicidades**: Ferramenta para identificar e mesclar registros duplicados (baseado em Nome, Data de Nascimento e CPF), transferindo históricos automaticamente.
- **Validação de Documentos**: Máscaras de entrada para CPF, CNS e Telefone.

### 🔐 Segurança e Acesso
- **Multi-tenancy**: Isolamento total de dados por município via RLS (Row Level Security) no Supabase.
- **Perfis de Acesso**: Níveis de permissão distintos (Master SaaS, Admin Municipal, Operador, Enfermeiro, Médico).
- **Integração SIGTAP**: Conversão automática de códigos SIGTAP para descrições legíveis de procedimentos.

### ⚙️ Configurações Municipais
- **Personalização**: Upload de logo e definição de cabeçalho oficial para documentos e impressões.
- **Integração e-SUS**: Painel para configuração de credenciais e sincronização de dados.

## 3. Assistente Virtual (Vita)
- **IA Integrada**: Chatbot inteligente para suporte ao usuário, processamento de CPF/Data de Nascimento e integração com síntese/reconhecimento de voz.

---
*Documento gerado em 13 de Agosto de 2026.*