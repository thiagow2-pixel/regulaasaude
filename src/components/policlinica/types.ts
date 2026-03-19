export interface Atendimento {
  id: string;
  municipio_id: string;
  paciente_id: string;
  profissional_id: string | null;
  posto_id: string | null;
  data_atendimento: string;
  tipo: string;
  status: string;
  observacoes: string | null;
  created_at: string;
  updated_at: string;
  pacientes?: { nome: string; cpf: string | null; cns: string | null; data_nascimento: string | null };
  profissional?: { nome: string } | null;
}

export interface Triagem {
  id: string;
  atendimento_id: string;
  municipio_id: string;
  pressao_arterial: string | null;
  temperatura: number | null;
  frequencia_cardiaca: number | null;
  saturacao: number | null;
  peso: number | null;
  altura: number | null;
  queixa_principal: string | null;
  observacoes: string | null;
  enfermeiro_id: string | null;
  created_at: string;
}

export interface EvolucaoClinica {
  id: string;
  atendimento_id: string;
  municipio_id: string;
  anamnese: string | null;
  exame_fisico: string | null;
  hipotese_diagnostica: string | null;
  cid10: string | null;
  conduta: string | null;
  profissional_id: string | null;
  profissional_nome: string | null;
  profissional_crm: string | null;
  assinatura_digital: boolean;
  created_at: string;
}

export interface Prescricao {
  id: string;
  atendimento_id: string;
  municipio_id: string;
  tipo: string;
  descricao: string;
  posologia: string | null;
  quantidade: string | null;
  observacoes: string | null;
  profissional_id: string | null;
  created_at: string;
}

export const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  aguardando_triagem: { label: 'Aguardando Triagem', color: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300' },
  em_triagem: { label: 'Em Triagem', color: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300' },
  aguardando_consulta: { label: 'Aguardando Consulta', color: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300' },
  em_consulta: { label: 'Em Consulta', color: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300' },
  finalizado: { label: 'Finalizado', color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300' },
};
