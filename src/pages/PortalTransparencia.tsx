import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Shield, Search, Users, Clock, CheckCircle2, AlertCircle,
  Eye, Lock, FileText, Info, Loader2, MapPin, XCircle, ChevronDown, ChevronRight, Filter
} from 'lucide-react';
import { fmtDate } from '@/lib/dateUtils';
import { HelpSystem } from '@/components/HelpSystem';

interface FilaAgrupada {
  procedimento: string;
  solicitados: number;
  agendados: number;
  realizados: number;
  prioritario: number;
  eletivo: number;
  total: number;
  subs?: FilaAgrupada[]; // sub-especialidades dentro do grupo
}

interface ConsultaIndividual {
  protocolo: string | null;
  prioridade: string;
  status: string;
  data_solicitacao: string;
  data_agendamento: string | null;
  procedimento: string;
  posicao_fila: number | null;
}

interface Municipio { id: string; nome: string; estado: string; codigo_ibge: string; }

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  pendente:   { label: 'Aguardando',  color: 'bg-orange-100 text-orange-700' },
  em_analise: { label: 'Em Análise',  color: 'bg-blue-100 text-blue-700' },
  aprovada:   { label: 'Aprovada',    color: 'bg-green-100 text-green-700' },
  negada:     { label: 'Negada',      color: 'bg-red-100 text-red-700' },
  cancelada:  { label: 'Cancelada',   color: 'bg-gray-100 text-gray-700' },
  agendada:   { label: 'Agendada',    color: 'bg-purple-100 text-purple-700' },
  realizada:  { label: 'Realizada',   color: 'bg-teal-100 text-teal-700' },
};

const PRIORIDADE_LABELS: Record<string, { label: string; color: string }> = {
  prioritario: { label: 'Prioritário', color: 'bg-yellow-100 text-yellow-700' },
  eletivo:     { label: 'Eletivo',     color: 'bg-blue-100 text-blue-700' },
};

export default function PortalTransparencia() {
  const { ibge } = useParams<{ ibge: string }>();
  const navigate = useNavigate();

  const [municipio, setMunicipio] = useState<Municipio | null>(null);
  const [loadingMunicipio, setLoadingMunicipio] = useState(true);
  const [municipioNaoEncontrado, setMunicipioNaoEncontrado] = useState(false);
  const [abaAtiva, setAbaAtiva] = useState<'fila' | 'consulta'>('fila');

  const [stats, setStats] = useState({ naFila: 0, agendados: 0, realizados: 0 });
  const [fila, setFila] = useState<FilaAgrupada[]>([]);
  const [loadingStats, setLoadingStats] = useState(false);
  const [buscaFila, setBuscaFila] = useState('');
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());

  // Consulta individual
  const [cpf, setCpf] = useState('');
  const [dataNasc, setDataNasc] = useState('');
  const [consultando, setConsultando] = useState(false);
  const [resultados, setResultados] = useState<ConsultaIndividual[] | null>(null);
  const [nomePaciente, setNomePaciente] = useState('');
  const [erroConsulta, setErroConsulta] = useState('');
  const [tentativas, setTentativas] = useState(0);
  const [bloqueado, setBloqueado] = useState(false);
  const [consentiu, setConsentiu] = useState(false);

  // ── Carregar município pelo IBGE ──
  useEffect(() => {
    if (!ibge) {
      setMunicipioNaoEncontrado(true);
      setLoadingMunicipio(false);
      return;
    }
    setLoadingMunicipio(true);
    supabase
      .from('municipios')
      .select('id, nome, estado, codigo_ibge')
      .eq('codigo_ibge', ibge)
      .eq('ativo', true)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setMunicipio(data as Municipio);
          carregarDados(data.id);
        } else {
          setMunicipioNaoEncontrado(true);
        }
        setLoadingMunicipio(false);
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ibge]);

  const getLabel = (sol: any): string => {
    const obs = sol.observacoes ?? '';
    // 1) Especialidade importada (DS_CBO_OCUPACAO) — ESP: ou CBO:
    const espMatch = obs.match(/ESP:\s*([^|]+)/);
    if (espMatch) return espMatch[1].trim();
    const cboMatch = obs.match(/CBO:\s*([^|]+)/);
    if (cboMatch) return cboMatch[1].trim();
    // 2) Procedimento SIGTAP vinculado
    if (sol.procedimentos) return `${sol.procedimentos.codigo ?? ''} — ${sol.procedimentos.descricao}`.replace(/^\s*—\s*/, '');
    // 3) Hipótese diagnóstica / CID
    if (sol.hipotese_diagnostica) return sol.hipotese_diagnostica;
    if (sol.cid10) return `CID: ${sol.cid10}`;
    return 'Procedimento não especificado';
  };

  /** Agrupa especialidades por categoria médica */
  const getGroupLabel = (label: string): string => {
    const upper = label.toUpperCase();
    const groups: [string[], string][] = [
      // Imagem
      [['ULTRASSONOGRAFIA', 'ULTRASSOM', 'BIOMETRIA ULTRASSÔNICA', 'PAQUIMETRIA ULTRASSÔNICA'], 'ULTRASSONOGRAFIA'],
      [['TOMOGRAFIA'], 'TOMOGRAFIA'],
      [['RESSONÂNCIA', 'RESSONANCIA'], 'RESSONÂNCIA MAGNÉTICA'],
      [['RAIO-X', 'RAIO X', 'RADIOGRAFIA'], 'RADIOGRAFIA / RAIO-X'],
      [['MAMOGRAFIA'], 'MAMOGRAFIA'],
      [['CINTILOGRAFIA', 'PET-CT'], 'CINTILOGRAFIA / MEDICINA NUCLEAR'],
      [['DENSITOMETRIA'], 'DENSITOMETRIA ÓSSEA'],
      // Oftalmologia
      [['OFTALMOLOGIA', 'CATARATA', 'RETINOGRAFIA', 'FUNDOSCOPIA', 'MAPEAMENTO DE RETINA', 'CAMPIMETRIA', 'BIOMICROSCOPIA', 'GONIOSCOPIA', 'TONOMETRIA', 'MICROSCOPIA ESPECULAR', 'LENTE INTRAOCULAR', 'ÓCULOS', 'LENTES CORRETIVAS', 'POTENCIAL DE ACUIDADE', 'ANGIOFLUORESCEINOGRAFIA', 'CURVA TENSIONAL'], 'OFTALMOLOGIA'],
      // Cardiologia
      [['CARDIOLOGIA', 'ECOCARDIOGRA', 'ECODOPPLERCARDIOGRA', 'ELETROCARDIOGRAMA', 'HOLTER', 'TESTE ERGOMÉTRICO', 'MAPA (MONIT'], 'CARDIOLOGIA'],
      // Otorrino / Audiologia
      [['OTORRINOLARINGOLOGIA', 'AUDIOMETRIA', 'IMPEDANCIOMETRIA', 'TIMPANOMETRIA', 'BERA', 'PEATE', 'POTENCIAL EVOCADO AUDITIVO', 'APARELHO AUDITIVO', 'LARINGOSCOPIA', 'OTONEUROLÓGICO', 'SEPTOPLASTIA', 'AMIGDALECTOMIA'], 'OTORRINOLARINGOLOGIA / AUDIOLOGIA'],
      // Ortopedia / Traumatologia
      [['ORTOPEDIA', 'TRAUMATOLOGIA', 'ARTRODESE', 'ARTROPLASTIA', 'PRÓTESE ARTICULAR', 'ARTROSCOPIA', 'ÓRTESE', 'PRÓTESE DE MEMBRO'], 'ORTOPEDIA / TRAUMATOLOGIA'],
      // Neurologia
      [['NEUROLOGIA', 'NEUROCIRURGIA', 'ELETROENCEFALOGRAMA', 'ELETRONEUROMIOGRAFIA', 'ELETROMIOGRAFIA', 'POLISSONOGRAFIA', 'ELETROENCEFALOGRAFIA', 'HÉRNIA DE DISCO'], 'NEUROLOGIA / NEUROCIRURGIA'],
      // Endoscopia / Gastro
      [['ENDOSCOPIA', 'COLONOSCOPIA', 'GASTROENTEROLOGIA', 'COLPOSCOPIA', 'HISTEROSCOPIA', 'CISTOSCOPIA', 'URETROCISTOSCOPIA'], 'ENDOSCOPIA / GASTROENTEROLOGIA'],
      // Oncologia
      [['ONCOLOGIA', 'QUIMIOTERAPIA', 'RADIOTERAPIA', 'BRAQUITERAPIA', 'MASTOLOGIA'], 'ONCOLOGIA / MASTOLOGIA'],
      // Cirurgias
      [['COLECISTECTOMIA', 'HERNIOPLASTIA', 'HISTERECTOMIA'], 'CIRURGIAS'],
      // Exames laboratoriais
      [['HEMOGRAMA', 'GLICOSE', 'GLICEMIA', 'CREATININA', 'ÁCIDO ÚRICO', 'BILIRRUBINA', 'FOSFATASE', 'GAMA-GLUTAMIL', 'LIPIDOGRAMA', 'COLESTEROL', 'TRIGLICERÍDEO', 'HEMOGLOBINA GLICADA', 'PSA', 'ANTÍGENO PROSTÁTICO', 'HORMÔNIO', 'TESTOSTERONA', 'TIREOIDI', 'T3', 'T4', 'PROTEÍNA C REATIVA', 'PROTEÍNAS TOTAIS', 'IMUNOFENOTIPAGEM', 'ANTIBIOGRAMA', 'CULTURA DE', 'PARASITOLÓGICO', 'PARCIAL DE URINA', 'SANGUE OCULTO', 'DOSAGEM'], 'EXAMES LABORATORIAIS'],
      // Biópsia / Punção
      [['BIÓPSIA', 'BIOPSIA', 'PAAF', 'PUNÇÃO ASPIRATIVA'], 'BIÓPSIA / PUNÇÃO'],
      // Pneumologia
      [['PNEUMOLOGIA', 'ESPIROMETRIA', 'FUNÇÃO PULMONAR'], 'PNEUMOLOGIA'],
      // Fisio / Fono
      [['FISIOTERAPIA', 'FONOAUDIOLOGIA'], 'FISIOTERAPIA / FONOAUDIOLOGIA'],
      // Dispositivos
      [['CADEIRA DE RODAS'], 'DISPOSITIVOS ASSISTIVOS'],
      // Consultas médicas genéricas (fallback para CONSULTA EM ...)
      [['CONSULTA EM DERMATOLOGIA'], 'DERMATOLOGIA'],
      [['CONSULTA EM ENDOCRINOLOGIA'], 'ENDOCRINOLOGIA'],
      [['CONSULTA EM GINECOLOGIA', 'OBSTETRÍCIA'], 'GINECOLOGIA / OBSTETRÍCIA'],
      [['CONSULTA EM HEMATOLOGIA'], 'HEMATOLOGIA'],
      [['CONSULTA EM INFECTOLOGIA'], 'INFECTOLOGIA'],
      [['CONSULTA EM NEFROLOGIA'], 'NEFROLOGIA'],
      [['CONSULTA EM PEDIATRIA'], 'PEDIATRIA'],
      [['CONSULTA EM PROCTOLOGIA'], 'PROCTOLOGIA'],
      [['CONSULTA EM PSIQUIATRIA'], 'PSIQUIATRIA'],
      [['CONSULTA EM REUMATOLOGIA'], 'REUMATOLOGIA'],
      [['CONSULTA EM CIRURGIA VASCULAR', 'ANGIOLOGIA'], 'CIRURGIA VASCULAR'],
      [['CONSULTA EM GERIATRIA'], 'GERIATRIA'],
      [['ALERGISTA', 'IMUNOLOGISTA'], 'ALERGOLOGIA / IMUNOLOGIA'],
      [['ANATOMOPATOLOGISTA'], 'ANATOMIA PATOLÓGICA'],
      [['ANESTESIOLOGISTA'], 'ANESTESIOLOGIA'],
      [['RADIOLOGIA E DIAGNÓSTICO'], 'RADIOLOGIA'],
      [['MEDICINA NUCLEAR'], 'MEDICINA NUCLEAR'],
    ];
    for (const [keywords, group] of groups) {
      for (const kw of keywords) {
        if (upper.includes(kw)) return group;
      }
    }
    return label;
  };

  const carregarDados = async (mid: string) => {
    setLoadingStats(true);

    // Buscar TODAS as solicitações paginando em blocos de 1000 (limite padrão do Supabase)
    const PAGE = 1000;
    let allSols: any[] = [];
    let page = 0;
    let hasMore = true;
    while (hasMore) {
      const { data } = await supabase
        .from('solicitacoes')
        .select('prioridade, status, procedimento_id, observacoes, hipotese_diagnostica, cid10, procedimentos(codigo, descricao)')
        .eq('municipio_id', mid)
        .in('status', ['pendente', 'em_analise', 'agendada', 'realizada'])
        .range(page * PAGE, (page + 1) * PAGE - 1);
      const batch = data ?? [];
      allSols = allSols.concat(batch);
      hasMore = batch.length === PAGE;
      page++;
    }

    const sols = allSols;

    // Stats
    const naFila = sols.filter(s => ['pendente', 'em_analise'].includes(s.status)).length;
    const agendados = sols.filter(s => s.status === 'agendada').length;
    const realizados = sols.filter(s => s.status === 'realizada').length;
    setStats({ naFila, agendados, realizados });

    // Agrupar por categoria + sub-especialidade
    const grouped: Record<string, { main: FilaAgrupada; subs: Record<string, FilaAgrupada> }> = {};
    for (const sol of sols as any[]) {
      const rawLabel = getLabel(sol);
      const groupName = getGroupLabel(rawLabel);
      if (!grouped[groupName]) {
        grouped[groupName] = {
          main: { procedimento: groupName, solicitados: 0, agendados: 0, realizados: 0, prioritario: 0, eletivo: 0, total: 0, subs: [] },
          subs: {}
        };
      }
      const g = grouped[groupName].main;
      // Sub-especialidade (se diferente do grupo)
      const subName = rawLabel !== groupName ? rawLabel : groupName;
      if (!grouped[groupName].subs[subName]) {
        grouped[groupName].subs[subName] = { procedimento: subName, solicitados: 0, agendados: 0, realizados: 0, prioritario: 0, eletivo: 0, total: 0 };
      }
      const sub = grouped[groupName].subs[subName];
      // Status
      if (['pendente', 'em_analise'].includes(sol.status)) { g.solicitados += 1; sub.solicitados += 1; }
      else if (sol.status === 'agendada') { g.agendados += 1; sub.agendados += 1; }
      else if (sol.status === 'realizada') { g.realizados += 1; sub.realizados += 1; }
      // Prioridade
      const prio = sol.prioridade === 'urgente' ? 'prioritario' : sol.prioridade;
      g[prio as 'prioritario' | 'eletivo'] += 1;
      sub[prio as 'prioritario' | 'eletivo'] += 1;
      g.total += 1;
      sub.total += 1;
    }
    const agrupada = Object.values(grouped)
      .map(({ main, subs }) => ({
        ...main,
        subs: Object.values(subs).sort((a, b) => b.total - a.total),
      }))
      .sort((a, b) => b.total - a.total);
    setFila(agrupada);
    setLoadingStats(false);
  };

  const formatarCPF = (v: string) => {
    const nums = v.replace(/\D/g, '').slice(0, 11);
    if (nums.length <= 3) return nums;
    if (nums.length <= 6) return `${nums.slice(0,3)}.${nums.slice(3)}`;
    if (nums.length <= 9) return `${nums.slice(0,3)}.${nums.slice(3,6)}.${nums.slice(6)}`;
    return `${nums.slice(0,3)}.${nums.slice(3,6)}.${nums.slice(6,9)}-${nums.slice(9)}`;
  };

  const consultarPaciente = async () => {
    if (bloqueado || !municipio) return;
    const novasTentativas = tentativas + 1;
    if (novasTentativas > 5) {
      setBloqueado(true);
      setErroConsulta('Muitas tentativas. Aguarde 10 minutos ou procure a secretaria de saúde.');
      return;
    }

    const cpfLimpo = cpf.replace(/\D/g, '');
    if (cpfLimpo.length !== 11) { setErroConsulta('CPF inválido. Digite os 11 dígitos.'); return; }
    if (!dataNasc) { setErroConsulta('Informe a data de nascimento.'); return; }

    setConsultando(true);
    setErroConsulta('');
    setResultados(null);
    setNomePaciente('');

    // Log LGPD
    const cpfHash = btoa(cpfLimpo).slice(0, 20);
    await supabase.from('portal_consultas_log').insert({ cpf_hash: cpfHash, municipio_id: municipio.id });

    // Busca por CPF sem máscara OU com máscara (para cobrir ambos os formatos cadastrados)
    const cpfFormatado = formatarCPF(cpf);
    const { data: pacientes } = await supabase
      .from('pacientes')
      .select('id, nome, data_nascimento, cpf')
      .eq('municipio_id', municipio.id)
      .eq('ativo', true)
      .or(`cpf.eq.${cpfLimpo},cpf.eq.${cpfFormatado}`);

    if (!pacientes || pacientes.length === 0) {
      setTentativas(novasTentativas);
      setErroConsulta('Nenhum paciente encontrado com este CPF neste município.');
      setConsultando(false);
      return;
    }

    const paciente = pacientes.find(p => p.data_nascimento?.slice(0, 10) === dataNasc);
    if (!paciente) {
      setTentativas(novasTentativas);
      setErroConsulta('Data de nascimento não confere. Verifique os dados.');
      setConsultando(false);
      return;
    }

    setNomePaciente(paciente.nome);

    // Buscar solicitações do paciente com procedimento
    const { data: sols } = await supabase
      .from('solicitacoes')
      .select('id, protocolo, prioridade, status, data_solicitacao, data_agendamento, procedimento_id, hipotese_diagnostica, cid10, observacoes, procedimentos(codigo, descricao)')
      .eq('paciente_id', paciente.id)
      .order('created_at', { ascending: false })
      .limit(20);

    // Para cada solicitação pendente/em_analise, calcular posição na fila do procedimento
    const solsComPosicao: ConsultaIndividual[] = [];
    for (const sol of (sols ?? []) as any[]) {
      let posicao: number | null = null;
      if (['pendente', 'em_analise'].includes(sol.status)) {
        // Posição na fila POR ESPECIALIDADE (procedimento_id)
        let q = supabase
          .from('solicitacoes')
          .select('id', { count: 'exact', head: true })
          .eq('municipio_id', municipio.id)
          .in('status', ['pendente', 'em_analise'])
          .lte('data_solicitacao', sol.data_solicitacao);
        if (sol.procedimento_id) {
          q = q.eq('procedimento_id', sol.procedimento_id);
        }
        const { count } = await q;
        posicao = count ?? null;
      }
      const procName = getLabel(sol);
      solsComPosicao.push({
        protocolo: sol.protocolo,
        prioridade: sol.prioridade,
        status: sol.status,
        data_solicitacao: sol.data_solicitacao,
        data_agendamento: sol.data_agendamento,
        procedimento: procName,
        posicao_fila: posicao,
      });
    }

    setResultados(solsComPosicao);
    setTentativas(0);
    setConsultando(false);
  };

  // ── Loading ──
  if (loadingMunicipio) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <p className="text-sm">Carregando portal...</p>
        </div>
      </div>
    );
  }

  // ── Município não encontrado ──
  if (municipioNaoEncontrado) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-md w-full shadow-lg border-destructive/20">
          <CardContent className="p-8 flex flex-col items-center gap-4 text-center">
            <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center">
              <XCircle className="w-8 h-8 text-destructive" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">Município não encontrado</h1>
              <p className="text-sm text-muted-foreground mt-2">
                O código IBGE <strong className="font-mono">{ibge}</strong> não corresponde a nenhum município cadastrado neste sistema.
              </p>
            </div>
            <p className="text-xs text-muted-foreground bg-muted rounded-lg p-3 w-full">
              Se você recebeu este link de uma prefeitura e está com dificuldades, entre em contato com a Secretaria Municipal de Saúde.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ── Portal ──
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center flex-shrink-0">
              <Shield className="w-5 h-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="font-bold text-lg text-foreground leading-tight">Portal da Transparência em Saúde</h1>
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-xs text-muted-foreground">Regulação Municipal · Acesso Público</p>
                <span className="text-xs text-muted-foreground">·</span>
                <span className="flex items-center gap-1 text-xs font-semibold text-primary">
                  <MapPin className="w-3 h-3" />
                  {municipio?.nome} — {municipio?.estado}
                </span>
              </div>
            </div>
          </div>
          <Badge variant="outline" className="text-xs gap-1 flex-shrink-0">
            <Lock className="w-3 h-3" />LGPD Compliant
          </Badge>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8 space-y-8">

        {/* Seletor de Seção */}
        <div className="flex gap-3">
          <button
            onClick={() => setAbaAtiva('fila')}
            className={`flex-1 flex items-center justify-center gap-2 px-6 py-4 rounded-xl border-2 font-semibold text-sm transition-all ${
              abaAtiva === 'fila'
                ? 'bg-primary text-primary-foreground border-primary shadow-md'
                : 'bg-card text-muted-foreground border-border hover:border-primary/50 hover:text-foreground'
            }`}
          >
            <Users className={`w-5 h-5 ${abaAtiva === 'fila' ? 'text-primary-foreground' : 'text-primary'}`} />
            Fila de Regulação
          </button>
          <button
            onClick={() => setAbaAtiva('consulta')}
            className={`flex-1 flex items-center justify-center gap-2 px-6 py-4 rounded-xl border-2 font-semibold text-sm transition-all ${
              abaAtiva === 'consulta'
                ? 'bg-primary text-primary-foreground border-primary shadow-md'
                : 'bg-card text-muted-foreground border-border hover:border-primary/50 hover:text-foreground'
            }`}
          >
            <Eye className={`w-5 h-5 ${abaAtiva === 'consulta' ? 'text-primary-foreground' : 'text-primary'}`} />
            Consulta Individual
          </button>
        </div>

        {/* Aviso LGPD */}
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-5 flex gap-4">
          <div className="flex-shrink-0 mt-0.5">
            <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center">
              <Lock className="w-4 h-4 text-primary" />
            </div>
          </div>
          <div className="space-y-1.5">
            <p className="text-sm font-semibold text-foreground">Proteção de Dados Pessoais — LGPD (Lei nº 13.709/2018)</p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Este portal é operado pela Secretaria Municipal de Saúde em conformidade com a Lei Geral de Proteção de Dados Pessoais. As informações da fila de regulação são exibidas de forma anonimizada, sem qualquer dado que permita a identificação do paciente. A consulta individual requer verificação dupla de identidade (CPF + data de nascimento) e cada acesso é registrado em log de auditoria para fins de segurança. Nenhum dado é compartilhado com terceiros.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />Dados anonimizados na fila pública
              </span>
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />Consulta individual com verificação dupla
              </span>
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />Acessos registrados em auditoria
              </span>
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />Nenhum dado compartilhado com terceiros
              </span>
            </div>
          </div>
        </div>


        {/* Seção: Fila de Regulação */}
        {abaAtiva === 'fila' && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { label: 'Na Fila', value: stats.naFila, icon: Clock, colorClass: 'text-orange-600' },
                { label: 'Agendados', value: stats.agendados, icon: CheckCircle2, colorClass: 'text-green-600' },
                { label: 'Realizados', value: stats.realizados, icon: FileText, colorClass: 'text-teal-600' },
              ].map(c => (
                <Card key={c.label} className="shadow-card border-border">
                  <CardContent className="p-4 flex items-center gap-3">
                    <c.icon className={`w-8 h-8 ${c.colorClass} opacity-80`} />
                    <div>
                      <p className="text-xs text-muted-foreground">{c.label}</p>
                      <p className={`text-2xl font-bold ${c.colorClass}`}>{loadingStats ? '...' : c.value}</p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            <Card className="shadow-card border-border">
              <CardHeader className="pb-4">
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Users className="w-4 h-4 text-primary" />Fila de Regulação por Especialidade
                  </CardTitle>
                  <Button variant="outline" size="sm" onClick={() => municipio && carregarDados(municipio.id)} className="h-8">
                    <Search className="w-3.5 h-3.5 mr-1" />Atualizar
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">Clique em uma categoria para ver as subespecialidades. Use o filtro para buscar um exame específico.</p>
                <div className="relative mt-2">
                  <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="Filtrar por subespecialidade (ex: ultrassonografia de tireoide, ecocardiograma...)"
                    value={buscaFila}
                    onChange={e => setBuscaFila(e.target.value)}
                    className="pl-9 h-9 text-sm"
                  />
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40">
                      <TableHead>Especialidade / Exame</TableHead>
                      <TableHead className="text-center text-orange-600">Solicitados</TableHead>
                      <TableHead className="text-center text-purple-600">Agendados</TableHead>
                      <TableHead className="text-center text-teal-600">Realizados</TableHead>
                      <TableHead className="text-center text-yellow-700">Prioritário</TableHead>
                      <TableHead className="text-center text-blue-700">Eletivo</TableHead>
                      <TableHead className="text-center font-bold">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loadingStats ? (
                      <TableRow><TableCell colSpan={7} className="text-center py-8">
                        <Loader2 className="w-5 h-5 animate-spin mx-auto text-muted-foreground" />
                      </TableCell></TableRow>
                    ) : (() => {
                      const searchLower = buscaFila.toLowerCase().trim();
                      const filtered = searchLower
                        ? fila.filter(f =>
                            f.procedimento.toLowerCase().includes(searchLower) ||
                            f.subs?.some(s => s.procedimento.toLowerCase().includes(searchLower))
                          )
                        : fila;
                      if (filtered.length === 0) return (
                        <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                          Nenhuma solicitação encontrada.
                        </TableCell></TableRow>
                      );
                      const toggleGroup = (name: string) => {
                        setExpandedGroups(prev => {
                          const next = new Set(prev);
                          next.has(name) ? next.delete(name) : next.add(name);
                          return next;
                        });
                      };
                      const renderBadge = (val: number, cls: string) =>
                        val > 0
                          ? <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${cls}`}>{val}</span>
                          : <span className="text-muted-foreground text-xs">0</span>;
                      return filtered.map((f, i) => {
                        const hasSubs = f.subs && f.subs.length > 1;
                        const isExpanded = expandedGroups.has(f.procedimento) || (searchLower && hasSubs);
                        const subsToShow = searchLower && hasSubs
                          ? f.subs!.filter(s => s.procedimento.toLowerCase().includes(searchLower))
                          : f.subs;
                        return (
                          <React.Fragment key={i}>
                            <TableRow
                              className={`hover:bg-muted/30 ${hasSubs ? 'cursor-pointer' : ''}`}
                              onClick={() => hasSubs && toggleGroup(f.procedimento)}
                            >
                              <TableCell className="text-sm font-semibold text-foreground">
                                <div className="flex items-center gap-1.5">
                                  {hasSubs && (isExpanded
                                    ? <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                                    : <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                                  )}
                                  {f.procedimento}
                                  {hasSubs && <span className="text-xs text-muted-foreground ml-1">({f.subs!.length})</span>}
                                </div>
                              </TableCell>
                              <TableCell className="text-center">{renderBadge(f.solicitados, 'bg-orange-100 text-orange-700')}</TableCell>
                              <TableCell className="text-center">{renderBadge(f.agendados, 'bg-purple-100 text-purple-700')}</TableCell>
                              <TableCell className="text-center">{renderBadge(f.realizados, 'bg-teal-100 text-teal-700')}</TableCell>
                              <TableCell className="text-center">{renderBadge(f.prioritario, 'bg-yellow-100 text-yellow-700')}</TableCell>
                              <TableCell className="text-center">{renderBadge(f.eletivo, 'bg-blue-100 text-blue-700')}</TableCell>
                              <TableCell className="text-center font-bold text-foreground">{f.total}</TableCell>
                            </TableRow>
                            {isExpanded && subsToShow?.map((s, j) => (
                              <TableRow key={`${i}-${j}`} className="bg-muted/20">
                                <TableCell className="text-xs text-muted-foreground pl-10">{s.procedimento}</TableCell>
                                <TableCell className="text-center">{renderBadge(s.solicitados, 'bg-orange-50 text-orange-600')}</TableCell>
                                <TableCell className="text-center">{renderBadge(s.agendados, 'bg-purple-50 text-purple-600')}</TableCell>
                                <TableCell className="text-center">{renderBadge(s.realizados, 'bg-teal-50 text-teal-600')}</TableCell>
                                <TableCell className="text-center">{renderBadge(s.prioritario, 'bg-yellow-50 text-yellow-600')}</TableCell>
                                <TableCell className="text-center">{renderBadge(s.eletivo, 'bg-blue-50 text-blue-600')}</TableCell>
                                <TableCell className="text-center text-xs font-medium text-foreground">{s.total}</TableCell>
                              </TableRow>
                            ))}
                          </React.Fragment>
                        );
                      });
                    })()}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            {/* Legenda */}
            <div className="flex flex-wrap items-center gap-4 px-1">
              <span className="text-xs text-muted-foreground font-medium">Legenda:</span>
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="w-5 h-5 rounded-full bg-yellow-100 text-yellow-700 text-[10px] font-bold flex items-center justify-center">N</span>
                Prioritário — condição que requer atenção breve
              </span>
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 text-[10px] font-bold flex items-center justify-center">N</span>
                Eletivo — procedimento agendável sem urgência
              </span>
            </div>
          </>
        )}



        {/* Seção: Consulta Individual */}
        {abaAtiva === 'consulta' && (
          <Card className="shadow-card border-border">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2 text-base">
                <Eye className="w-4 h-4 text-primary" />Consulta Individual de Procedimentos
              </CardTitle>
              <p className="text-sm text-muted-foreground">Informe seu CPF e data de nascimento para consultar suas solicitações em {municipio?.nome}.</p>
            </CardHeader>
            <CardContent className="space-y-4">
              {!consentiu ? (
                <div className="bg-muted/50 rounded-lg p-4 space-y-3 border border-border">
                  <div className="flex gap-2 items-start">
                    <Lock className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-foreground">
                      <strong>Aviso de Privacidade (LGPD):</strong> Ao consultar seus dados, você concorda que seu CPF será verificado apenas para identificação e o acesso será registrado para auditoria de segurança. Seus dados não serão compartilhados com terceiros.
                    </p>
                  </div>
                  <Button size="sm" onClick={() => setConsentiu(true)} className="gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />Entendi e Concordo
                  </Button>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <Label>CPF *</Label>
                      <Input placeholder="000.000.000-00" value={cpf} onChange={e => setCpf(formatarCPF(e.target.value))} disabled={bloqueado} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Data de Nascimento *</Label>
                      <Input type="date" value={dataNasc} onChange={e => setDataNasc(e.target.value)} disabled={bloqueado} />
                    </div>
                    <div className="flex items-end">
                      <Button onClick={consultarPaciente} disabled={consultando || bloqueado} className="w-full gap-2">
                        {consultando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                        Consultar
                      </Button>
                    </div>
                  </div>

                  {erroConsulta && (
                    <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-3 flex gap-2 items-center">
                      <AlertCircle className="w-4 h-4 text-destructive flex-shrink-0" />
                      <p className="text-sm text-destructive">{erroConsulta}</p>
                    </div>
                  )}

                  {resultados !== null && (
                    <div className="space-y-3">
                      <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                          <Users className="w-5 h-5 text-primary" />
                        </div>
                        <div>
                          <p className="text-lg font-bold text-foreground">{nomePaciente}</p>
                          <p className="text-xs text-muted-foreground">
                            {resultados.length === 0
                              ? 'Nenhuma solicitação encontrada.'
                              : `${resultados.length} solicitação(ões) encontrada(s)`}
                          </p>
                        </div>
                      </div>
                      {resultados.length > 0 && (
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-muted/40">
                              <TableHead>Protocolo</TableHead>
                              <TableHead>Especialidade / Exame</TableHead>
                              <TableHead>Posição na Fila</TableHead>
                              <TableHead>Prioridade</TableHead>
                              <TableHead>Status</TableHead>
                              <TableHead>Solicitação</TableHead>
                              <TableHead>Agendamento</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {resultados.map((r, i) => {
                              const s = STATUS_LABELS[r.status] ?? { label: r.status, color: 'bg-muted text-muted-foreground' };
                              const p = PRIORIDADE_LABELS[r.prioridade] ?? PRIORIDADE_LABELS['prioritario'];
                              return (
                                <TableRow key={i} className="hover:bg-muted/30">
                                  <TableCell className="font-mono text-sm font-medium text-primary">{r.protocolo ?? '—'}</TableCell>
                                  <TableCell className="text-sm text-foreground">{r.procedimento}</TableCell>
                                  <TableCell className="text-center">
                                    {r.posicao_fila != null
                                      ? <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-primary/10 text-primary">#{r.posicao_fila}</span>
                                      : <span className="text-xs text-muted-foreground">—</span>}
                                  </TableCell>
                                  <TableCell><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${p.color}`}>{p.label}</span></TableCell>
                                  <TableCell><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${s.color}`}>{s.label}</span></TableCell>
                                  <TableCell className="text-sm text-muted-foreground whitespace-nowrap">{fmtDate(r.data_solicitacao)}</TableCell>
                                  <TableCell className="text-sm text-muted-foreground whitespace-nowrap">{fmtDate(r.data_agendamento)}</TableCell>
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                      )}
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        )}

        {/* Footer */}
        <div className="text-center text-xs text-muted-foreground py-4 border-t border-border">
          <p>Portal da Transparência em Saúde · {municipio?.nome} — {municipio?.estado}</p>
          <p className="mt-1">Código IBGE: <span className="font-mono">{municipio?.codigo_ibge}</span> · Dados protegidos pela LGPD (Lei nº 13.709/2018)</p>
        </div>
      </main>
      <HelpSystem context="portal" />
    </div>
  );
}

