import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { HelpCircle, X, ChevronRight, MessageCircle, BookOpen, Phone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface HelpTopic {
  question: string;
  answer: string;
}

interface PageHelp {
  title: string;
  description: string;
  topics: HelpTopic[];
}

const helpContent: Record<string, PageHelp> = {
  '/dashboard': {
    title: 'Painel Principal',
    description: 'O Dashboard mostra um resumo geral do sistema com indicadores importantes.',
    topics: [
      { question: 'O que são os cards coloridos?', answer: 'Cada card mostra uma contagem importante: pacientes cadastrados, solicitações pendentes, viagens programadas etc. Clique neles para ir direto ao módulo.' },
      { question: 'Como atualizar os dados?', answer: 'Os dados são atualizados automaticamente. Basta recarregar a página se quiser uma atualização manual.' },
    ],
  },
  '/pacientes': {
    title: 'Pacientes',
    description: 'Aqui você cadastra e gerencia todos os pacientes do município.',
    topics: [
      { question: 'Como cadastrar um novo paciente?', answer: 'Clique no botão "Novo Paciente" (canto superior direito). Preencha os dados obrigatórios como nome, CPF e data de nascimento e clique em Salvar.' },
      { question: 'Como encontrar um paciente?', answer: 'Use a barra de busca no topo da lista. Você pode pesquisar pelo nome, CPF ou CNS do paciente.' },
      { question: 'O que é CNS?', answer: 'CNS é o Cartão Nacional de Saúde, um número único que identifica o paciente no sistema público de saúde.' },
    ],
  },
  '/solicitacoes': {
    title: 'Solicitações',
    description: 'Gerencie as solicitações de procedimentos médicos dos pacientes.',
    topics: [
      { question: 'Como criar uma solicitação?', answer: 'Clique em "Nova Solicitação", escolha o paciente, o procedimento solicitado e a prioridade (Urgente, Prioritário ou Eletivo).' },
      { question: 'O que significa a prioridade?', answer: 'Urgente = precisa de atendimento imediato. Prioritário = pode esperar um pouco. Eletivo = pode ser agendado normalmente.' },
      { question: 'Como acompanhar o status?', answer: 'Cada solicitação tem um status: Pendente, Em Análise, Aprovada, Agendada ou Realizada. O status muda conforme o processo avança.' },
    ],
  },
  '/fila-regulacao': {
    title: 'Fila de Regulação',
    description: 'Visualize e gerencie a ordem dos pacientes aguardando regulação.',
    topics: [
      { question: 'O que é regulação?', answer: 'Regulação é o processo de avaliar e ordenar as solicitações de acordo com a prioridade médica do paciente.' },
      { question: 'Como priorizar um paciente?', answer: 'Clique no paciente na fila e altere a prioridade para "Urgente" ou "Prioritário" conforme a necessidade clínica.' },
    ],
  },
  '/solicitacao-viagem': {
    title: 'Solicitação de Viagem',
    description: 'Solicite transporte para pacientes que precisam se deslocar para consultas ou exames.',
    topics: [
      { question: 'Como solicitar uma viagem?', answer: 'Clique em "Nova Solicitação", busque o paciente pelo nome, informe o destino, a data e o horário da consulta.' },
      { question: 'O que é acompanhante?', answer: 'É a pessoa que vai junto com o paciente. Se o acompanhante estiver cadastrado no sistema, o CPF é preenchido automaticamente.' },
      { question: 'O que é o campo SIA?', answer: 'SIA é o Sistema de Informações Ambulatoriais. Esses dados são usados para registro oficial do atendimento.' },
    ],
  },
  '/programacao-viagem': {
    title: 'Programação de Viagem',
    description: 'Organize e visualize as viagens programadas por data e destino.',
    topics: [
      { question: 'Como imprimir a programação?', answer: 'Selecione a data desejada e clique no botão "Imprimir". O documento será gerado em formato A4 paisagem.' },
      { question: 'Como filtrar por data?', answer: 'Use o seletor de data no topo da página para visualizar as viagens de um dia específico.' },
    ],
  },
  '/vacinacao': {
    title: 'Vacinação',
    description: 'Registre e acompanhe as aplicações de vacinas e campanhas.',
    topics: [
      { question: 'Como registrar uma vacina?', answer: 'Busque o paciente, selecione a vacina aplicada, informe o lote e a dose (D1, D2, reforço etc.).' },
      { question: 'O que são campanhas?', answer: 'Campanhas são programas de vacinação em massa, como a campanha anual de gripe ou COVID-19.' },
    ],
  },
  '/farmacia': {
    title: 'Farmácia',
    description: 'Controle a dispensação de medicamentos aos pacientes.',
    topics: [
      { question: 'Como registrar uma dispensação?', answer: 'Busque o paciente, selecione o medicamento e informe a quantidade entregue. O estoque é descontado automaticamente.' },
      { question: 'O que acontece quando o estoque está baixo?', answer: 'O sistema exibe um alerta visual em vermelho quando o estoque de um medicamento está abaixo do mínimo configurado.' },
    ],
  },
  '/almoxarifado': {
    title: 'Almoxarifado',
    description: 'Gerencie o estoque de materiais e insumos de saúde.',
    topics: [
      { question: 'Como registrar uma entrada de material?', answer: 'Selecione o produto, escolha o tipo "Entrada", informe a quantidade e o fornecedor.' },
      { question: 'Como registrar uma saída?', answer: 'Selecione o produto, escolha o tipo "Saída" e informe a quantidade retirada.' },
    ],
  },
  '/vigilancia': {
    title: 'Vigilância Epidemiológica',
    description: 'Registre e monitore notificações de doenças de notificação compulsória.',
    topics: [
      { question: 'O que é notificação compulsória?', answer: 'São doenças que, por lei, precisam ser informadas às autoridades de saúde quando diagnosticadas, como dengue, tuberculose e COVID-19.' },
      { question: 'Como registrar uma notificação?', answer: 'Clique em "Nova Notificação", informe o paciente, a doença (com código CID-10) e a data dos primeiros sintomas.' },
    ],
  },
  '/transferencias': {
    title: 'Transferências',
    description: 'Gerencie transferências de pacientes entre unidades de saúde.',
    topics: [
      { question: 'Como solicitar uma transferência?', answer: 'Busque o paciente, selecione a unidade de origem e destino e descreva o motivo da transferência.' },
    ],
  },
  '/relatorios': {
    title: 'Relatórios',
    description: 'Visualize relatórios e estatísticas do sistema.',
    topics: [
      { question: 'Como exportar um relatório?', answer: 'Selecione o tipo de relatório e o período desejado. Use o botão de exportar para baixar em PDF ou Excel.' },
    ],
  },
  '/configuracoes': {
    title: 'Configurações',
    description: 'Ajuste as configurações do sistema e do seu perfil.',
    topics: [
      { question: 'Como alterar minha senha?', answer: 'Acesse Configurações → Perfil → Alterar Senha. Informe a senha atual e a nova senha duas vezes.' },
    ],
  },
};

const defaultHelp: PageHelp = {
  title: 'Ajuda Geral',
  description: 'Bem-vindo ao RegulaSaúde! Como podemos ajudar?',
  topics: [
    { question: 'Como navegar pelo sistema?', answer: 'Use o menu lateral esquerdo para navegar entre os módulos. Clique em qualquer item do menu para acessar a seção.' },
    { question: 'Preciso de suporte?', answer: 'Entre em contato com o administrador do sistema do seu município para obter suporte técnico.' },
  ],
};

export function HelpSystem() {
  const [open, setOpen] = useState(false);
  const [activeTopic, setActiveTopic] = useState<HelpTopic | null>(null);
  const location = useLocation();

  const pageHelp = helpContent[location.pathname] ?? defaultHelp;

  return (
    <>
      {/* Floating button */}
      <button
        onClick={() => { setOpen(o => !o); setActiveTopic(null); }}
        aria-label="Abrir ajuda"
        aria-expanded={open}
        className={cn(
          'fixed bottom-6 right-6 z-50 w-12 h-12 rounded-full shadow-lg flex items-center justify-center transition-all duration-300',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
          open
            ? 'bg-destructive text-destructive-foreground rotate-0'
            : 'text-white hover:scale-110'
        )}
        style={!open ? { background: 'linear-gradient(135deg, hsl(var(--primary)), hsl(var(--secondary)))' } : {}}
      >
        {open ? <X className="w-5 h-5" /> : <HelpCircle className="w-6 h-6" />}
      </button>

      {/* Panel */}
      {open && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label="Painel de ajuda"
          className={cn(
            'fixed bottom-0 right-0 left-0 z-50 w-full rounded-t-2xl shadow-2xl border-t border-border bg-card text-card-foreground',
            'animate-fade-up overflow-hidden'
          )}
          style={{ maxHeight: '60vh' }}
        >
          {/* Header */}
          <div className="p-4 border-b border-border"
            style={{ background: 'linear-gradient(135deg, hsl(var(--primary)), hsl(var(--secondary)))' }}>
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-white" />
              <span className="font-semibold text-white text-sm">Central de Ajuda</span>
            </div>
            <p className="text-white/80 text-xs mt-1">{pageHelp.title}</p>
          </div>

          <div className="p-4 overflow-y-auto" style={{ maxHeight: 'calc(60vh - 110px)' }}>
            {!activeTopic ? (
              <>
                <p className="text-xs text-muted-foreground mb-3">{pageHelp.description}</p>
                <div className="space-y-1.5">
                  {pageHelp.topics.map((topic, i) => (
                    <button
                      key={i}
                      onClick={() => setActiveTopic(topic)}
                      className="w-full text-left flex items-center justify-between gap-2 p-2.5 rounded-lg hover:bg-muted transition-colors text-sm"
                      aria-label={`Ajuda: ${topic.question}`}
                    >
                      <span className="flex items-start gap-2">
                        <MessageCircle className="w-3.5 h-3.5 mt-0.5 text-primary flex-shrink-0" />
                        <span>{topic.question}</span>
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <button
                  onClick={() => setActiveTopic(null)}
                  className="flex items-center gap-1 text-xs text-primary mb-3 hover:underline"
                  aria-label="Voltar para lista de ajuda"
                >
                  ← Voltar
                </button>
                <h3 className="font-semibold text-sm mb-2">{activeTopic.question}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{activeTopic.answer}</p>
              </>
            )}
          </div>

          {/* Footer */}
          <div className="p-3 border-t border-border bg-muted/30">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Phone className="w-3 h-3" />
              <span>Dúvidas? Contate seu administrador municipal.</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
