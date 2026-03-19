import React, { useState, useEffect, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Shield, Search, Users, Clock, CheckCircle2, AlertCircle,
  Eye, Lock, FileText, Loader2, MapPin, XCircle, ChevronDown, ChevronRight, Filter, Eraser
} from 'lucide-react';
import { fmtDate } from '@/lib/dateUtils';
import { HelpSystem } from '@/components/HelpSystem';

/* ────────── Types ────────── */
interface FilaAgrupada {
  procedimento: string;
  solicitados: number;
  agendados: number;
  realizados: number;
  prioritario: number;
  eletivo: number;
  total: number;
  subs?: FilaAgrupada[];
}

interface FilaIndividual {
  ordem: number;
  data_solicitacao: string;
  cpf_masked: string;
  codigo_procedimento: string;
  descricao_procedimento: string;
  cid: string;
  modalidade: string;
  protocolo: string;
  prioridade: string;
  status: string;
  especialidade: string;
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

/* ────────── Helpers ────────── */
const maskCPF = (cpf: string | null): string => {
  if (!cpf) return '—';
  const nums = cpf.replace(/\D/g, '');
  if (nums.length < 11) return '***.***.***-**';
  return `${nums.slice(0, 3)}.XXX.XXX-${nums.slice(9, 11)}`;
};

const getLabel = (sol: any): string => {
  const obs = sol.observacoes ?? '';
  const espMatch = obs.match(/ESP:\s*([^|]+)/);
  if (espMatch) return espMatch[1].trim();
  const cboMatch = obs.match(/CBO:\s*([^|]+)/);
  if (cboMatch) return cboMatch[1].trim();
  if (sol.procedimentos) return `${sol.procedimentos.codigo ?? ''} — ${sol.procedimentos.descricao}`.replace(/^\s*—\s*/, '');
  if (sol.hipotese_diagnostica) return sol.hipotese_diagnostica;
  if (sol.cid10) return `CID: ${sol.cid10}`;
  return 'Procedimento não especificado';
};

const getGroupLabel = (label: string): string => {
  const upper = label.toUpperCase();
  const groups: [string[], string][] = [
    [['ULTRASSONOGRAFIA', 'ULTRASSOM', 'BIOMETRIA ULTRASSÔNICA', 'PAQUIMETRIA ULTRASSÔNICA'], 'ULTRASSONOGRAFIA'],
    [['TOMOGRAFIA'], 'TOMOGRAFIA'],
    [['RESSONÂNCIA', 'RESSONANCIA'], 'RESSONÂNCIA MAGNÉTICA'],
    [['RAIO-X', 'RAIO X', 'RADIOGRAFIA'], 'RADIOGRAFIA / RAIO-X'],
    [['MAMOGRAFIA'], 'MAMOGRAFIA'],
    [['CINTILOGRAFIA', 'PET-CT'], 'CINTILOGRAFIA / MEDICINA NUCLEAR'],
    [['DENSITOMETRIA'], 'DENSITOMETRIA ÓSSEA'],
    [['OFTALMOLOGIA', 'CATARATA', 'RETINOGRAFIA', 'FUNDOSCOPIA', 'MAPEAMENTO DE RETINA', 'CAMPIMETRIA', 'BIOMICROSCOPIA', 'GONIOSCOPIA', 'TONOMETRIA', 'MICROSCOPIA ESPECULAR', 'LENTE INTRAOCULAR', 'ÓCULOS', 'LENTES CORRETIVAS', 'POTENCIAL DE ACUIDADE', 'ANGIOFLUORESCEINOGRAFIA', 'CURVA TENSIONAL'], 'OFTALMOLOGIA'],
    [['CARDIOLOGIA', 'ECOCARDIOGRA', 'ECODOPPLERCARDIOGRA', 'ELETROCARDIOGRAMA', 'HOLTER', 'TESTE ERGOMÉTRICO', 'MAPA (MONIT'], 'CARDIOLOGIA'],
    [['OTORRINOLARINGOLOGIA', 'AUDIOMETRIA', 'IMPEDANCIOMETRIA', 'TIMPANOMETRIA', 'BERA', 'PEATE', 'POTENCIAL EVOCADO AUDITIVO', 'APARELHO AUDITIVO', 'LARINGOSCOPIA', 'OTONEUROLÓGICO', 'SEPTOPLASTIA', 'AMIGDALECTOMIA'], 'OTORRINOLARINGOLOGIA / AUDIOLOGIA'],
    [['ORTOPEDIA', 'TRAUMATOLOGIA', 'ARTRODESE', 'ARTROPLASTIA', 'PRÓTESE ARTICULAR', 'ARTROSCOPIA', 'ÓRTESE', 'PRÓTESE DE MEMBRO'], 'ORTOPEDIA / TRAUMATOLOGIA'],
    [['NEUROLOGIA', 'NEUROCIRURGIA', 'ELETROENCEFALOGRAMA', 'ELETRONEUROMIOGRAFIA', 'ELETROMIOGRAFIA', 'POLISSONOGRAFIA', 'ELETROENCEFALOGRAFIA', 'HÉRNIA DE DISCO'], 'NEUROLOGIA / NEUROCIRURGIA'],
    [['ENDOSCOPIA', 'COLONOSCOPIA', 'GASTROENTEROLOGIA', 'COLPOSCOPIA', 'HISTEROSCOPIA', 'CISTOSCOPIA', 'URETROCISTOSCOPIA'], 'ENDOSCOPIA / GASTROENTEROLOGIA'],
    [['ONCOLOGIA', 'QUIMIOTERAPIA', 'RADIOTERAPIA', 'BRAQUITERAPIA', 'MASTOLOGIA'], 'ONCOLOGIA / MASTOLOGIA'],
    [['COLECISTECTOMIA', 'HERNIOPLASTIA', 'HISTERECTOMIA'], 'CIRURGIAS'],
    [['HEMOGRAMA', 'GLICOSE', 'GLICEMIA', 'CREATININA', 'ÁCIDO ÚRICO', 'BILIRRUBINA', 'FOSFATASE', 'GAMA-GLUTAMIL', 'LIPIDOGRAMA', 'COLESTEROL', 'TRIGLICERÍDEO', 'HEMOGLOBINA GLICADA', 'PSA', 'ANTÍGENO PROSTÁTICO', 'HORMÔNIO', 'TESTOSTERONA', 'TIREOIDI', 'T3', 'T4', 'PROTEÍNA C REATIVA', 'PROTEÍNAS TOTAIS', 'IMUNOFENOTIPAGEM', 'ANTIBIOGRAMA', 'CULTURA DE', 'PARASITOLÓGICO', 'PARCIAL DE URINA', 'SANGUE OCULTO', 'DOSAGEM'], 'EXAMES LABORATORIAIS'],
    [['BIÓPSIA', 'BIOPSIA', 'PAAF', 'PUNÇÃO ASPIRATIVA'], 'BIÓPSIA / PUNÇÃO'],
    [['PNEUMOLOGIA', 'ESPIROMETRIA', 'FUNÇÃO PULMONAR'], 'PNEUMOLOGIA'],
    [['FISIOTERAPIA', 'FONOAUDIOLOGIA'], 'FISIOTERAPIA / FONOAUDIOLOGIA'],
    [['CADEIRA DE RODAS'], 'DISPOSITIVOS ASSISTIVOS'],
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

/* ────────── Pagination ────────── */
const ITEMS_PER_PAGE = 50;

/* ────────── Component ────────── */
export default function PortalTransparencia() {
  const { ibge } = useParams<{ ibge: string }>();

  const [municipio, setMunicipio] = useState<Municipio | null>(null);
  const [loadingMunicipio, setLoadingMunicipio] = useState(true);
  const [municipioNaoEncontrado, setMunicipioNaoEncontrado] = useState(false);
  const [abaAtiva, setAbaAtiva] = useState<'fila' | 'atendidos' | 'consulta'>('fila');
  const [ultimaAtualizacao, setUltimaAtualizacao] = useState<string>('');

  // Raw data
  const [allSols, setAllSols] = useState<any[]>([]);
  const [loadingStats, setLoadingStats] = useState(false);

  // Aggregated
  const [stats, setStats] = useState({ naFila: 0, agendados: 0, realizados: 0 });
  const [fila, setFila] = useState<FilaAgrupada[]>([]);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());

  // Individual records view
  const [filaIndividual, setFilaIndividual] = useState<FilaIndividual[]>([]);
  const [atendidosIndividual, setAtendidosIndividual] = useState<FilaIndividual[]>([]);

  // Filters
  const [buscaFila, setBuscaFila] = useState('');
  const [filtroEspecialidade, setFiltroEspecialidade] = useState('todas');
  const [filtroProcedimento, setFiltroProcedimento] = useState('todos');
  const [buscaCPF, setBuscaCPF] = useState('');
  const [buscaProtocolo, setBuscaProtocolo] = useState('');
  const [buscaTipo, setBuscaTipo] = useState<'procedimento' | 'cpf' | 'protocolo'>('procedimento');
  const [paginaFila, setPaginaFila] = useState(1);
  const [paginaAtendidos, setPaginaAtendidos] = useState(1);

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
    if (!ibge) { setMunicipioNaoEncontrado(true); setLoadingMunicipio(false); return; }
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

  const carregarDados = async (mid: string) => {
    setLoadingStats(true);
    const PAGE = 1000;
    let sols: any[] = [];
    let page = 0;
    let hasMore = true;
    while (hasMore) {
      const { data } = await supabase
        .from('solicitacoes')
        .select('prioridade, status, procedimento_id, observacoes, hipotese_diagnostica, cid10, protocolo, data_solicitacao, procedimentos(codigo, descricao), pacientes!inner(cpf)')
        .eq('municipio_id', mid)
        .in('status', ['pendente', 'em_analise', 'agendada', 'realizada'])
        .order('data_solicitacao', { ascending: true })
        .range(page * PAGE, (page + 1) * PAGE - 1);
      const batch = data ?? [];
      sols = sols.concat(batch);
      hasMore = batch.length === PAGE;
      page++;
    }
    setAllSols(sols);
    setUltimaAtualizacao(new Date().toLocaleString('pt-BR'));

    // Stats
    const naFila = sols.filter(s => ['pendente', 'em_analise'].includes(s.status)).length;
    const agendados = sols.filter(s => s.status === 'agendada').length;
    const realizados = sols.filter(s => s.status === 'realizada').length;
    setStats({ naFila, agendados, realizados });

    // Build individual records with real queue position (only who is waiting)
    const filaItems: FilaIndividual[] = [];
    const atendidosItems: FilaIndividual[] = [];
    // Queue counter per procedure (real fila da especialidade/procedimento)
    const filaCounterByProc = new Map<string, number>();
    const atendidosCounterByEsp = new Map<string, number>();

    for (const sol of sols as any[]) {
      const rawLabel = getLabel(sol);
      const groupName = getGroupLabel(rawLabel);
      const procCode = sol.procedimentos?.codigo ?? '—';
      const procDesc = sol.procedimentos?.descricao ?? rawLabel;
      const cpfVal = (sol as any).pacientes?.cpf ?? null;
      const procKey = sol.procedimento_id ?? `${groupName}::${procCode}::${procDesc}`;

      const item = {
        data_solicitacao: sol.data_solicitacao,
        cpf_masked: maskCPF(cpfVal),
        codigo_procedimento: procCode,
        descricao_procedimento: procDesc,
        cid: sol.cid10 ?? '—',
        modalidade: sol.prioridade === 'prioritario' || sol.prioridade === 'urgente' ? 'PRIORITÁRIO' : 'AMBULATORIAL ESPECIALIZADA',
        protocolo: sol.protocolo ?? '—',
        prioridade: sol.prioridade,
        status: sol.status,
        especialidade: groupName,
      };

      if (['pendente', 'em_analise'].includes(sol.status)) {
        const pos = (filaCounterByProc.get(procKey) ?? 0) + 1;
        filaCounterByProc.set(procKey, pos);
        filaItems.push({ ...item, ordem: pos });
      } else if (sol.status === 'realizada') {
        const pos = (atendidosCounterByEsp.get(groupName) ?? 0) + 1;
        atendidosCounterByEsp.set(groupName, pos);
        atendidosItems.push({ ...item, ordem: pos });
      }
    }

    setFilaIndividual(filaItems);
    setAtendidosIndividual(atendidosItems);

    // Aggregated groups (keep existing logic)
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
      const subName = rawLabel !== groupName ? rawLabel : groupName;
      if (!grouped[groupName].subs[subName]) {
        grouped[groupName].subs[subName] = { procedimento: subName, solicitados: 0, agendados: 0, realizados: 0, prioritario: 0, eletivo: 0, total: 0 };
      }
      const sub = grouped[groupName].subs[subName];
      if (['pendente', 'em_analise'].includes(sol.status)) { g.solicitados += 1; sub.solicitados += 1; }
      else if (sol.status === 'agendada') { g.agendados += 1; sub.agendados += 1; }
      else if (sol.status === 'realizada') { g.realizados += 1; sub.realizados += 1; }
      const prio = sol.prioridade === 'urgente' ? 'prioritario' : sol.prioridade;
      g[prio as 'prioritario' | 'eletivo'] += 1;
      sub[prio as 'prioritario' | 'eletivo'] += 1;
      g.total += 1;
      sub.total += 1;
    }
    const agrupada = Object.values(grouped)
      .map(({ main, subs }) => ({ ...main, subs: Object.values(subs).sort((a, b) => b.total - a.total) }))
      .sort((a, b) => b.total - a.total);
    setFila(agrupada);
    setLoadingStats(false);
  };

  // Extract unique specialties for filter
  const especialidadesUnicas = useMemo(() => {
    const set = new Set<string>();
    filaIndividual.concat(atendidosIndividual).forEach(f => set.add(f.especialidade));
    return Array.from(set).sort();
  }, [filaIndividual, atendidosIndividual]);

  const procedimentosUnicos = useMemo(() => {
    const items = abaAtiva === 'fila' ? filaIndividual : atendidosIndividual;
    const filtered = filtroEspecialidade !== 'todas' ? items.filter(i => i.especialidade === filtroEspecialidade) : items;
    const set = new Set<string>();
    filtered.forEach(f => set.add(f.descricao_procedimento));
    return Array.from(set).sort();
  }, [filaIndividual, atendidosIndividual, filtroEspecialidade, abaAtiva]);

  // Apply filters to individual records
  const filterItems = (items: FilaIndividual[]) => {
    let filtered = items;
    if (filtroEspecialidade !== 'todas') {
      filtered = filtered.filter(i => i.especialidade === filtroEspecialidade);
    }
    if (filtroProcedimento !== 'todos') {
      filtered = filtered.filter(i => i.descricao_procedimento === filtroProcedimento);
    }
    if (buscaTipo === 'cpf' && buscaCPF.trim()) {
      const cpfSearch = buscaCPF.replace(/\D/g, '');
      filtered = filtered.filter(i => i.cpf_masked.replace(/\D/g, '').includes(cpfSearch));
    }
    if (buscaTipo === 'protocolo' && buscaProtocolo.trim()) {
      filtered = filtered.filter(i => i.protocolo.includes(buscaProtocolo.trim()));
    }
    if (buscaTipo === 'procedimento' && buscaFila.trim()) {
      const search = buscaFila.toLowerCase();
      filtered = filtered.filter(i =>
        i.descricao_procedimento.toLowerCase().includes(search) ||
        i.especialidade.toLowerCase().includes(search) ||
        i.codigo_procedimento.toLowerCase().includes(search)
      );
    }
    return filtered;
  };

  const filaFiltrada = useMemo(() => filterItems(filaIndividual), [filaIndividual, filtroEspecialidade, filtroProcedimento, buscaCPF, buscaProtocolo, buscaFila, buscaTipo]);
  const atendidosFiltrados = useMemo(() => filterItems(atendidosIndividual), [atendidosIndividual, filtroEspecialidade, filtroProcedimento, buscaCPF, buscaProtocolo, buscaFila, buscaTipo]);

  const limparFiltros = () => {
    setFiltroEspecialidade('todas');
    setFiltroProcedimento('todos');
    setBuscaCPF('');
    setBuscaProtocolo('');
    setBuscaFila('');
    setPaginaFila(1);
    setPaginaAtendidos(1);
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

    const cpfHash = btoa(cpfLimpo).slice(0, 20);
    await supabase.from('portal_consultas_log').insert({ cpf_hash: cpfHash, municipio_id: municipio.id });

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

    const { data: sols } = await supabase
      .from('solicitacoes')
      .select('id, protocolo, prioridade, status, data_solicitacao, data_agendamento, procedimento_id, hipotese_diagnostica, cid10, observacoes, procedimentos(codigo, descricao)')
      .eq('paciente_id', paciente.id)
      .order('created_at', { ascending: false })
      .limit(20);

    const solsComPosicao: ConsultaIndividual[] = [];
    for (const sol of (sols ?? []) as any[]) {
      let posicao: number | null = null;
      if (['pendente', 'em_analise'].includes(sol.status)) {
        let q = supabase
          .from('solicitacoes')
          .select('id', { count: 'exact', head: true })
          .eq('municipio_id', municipio.id)
          .in('status', ['pendente', 'em_analise'])
          .lte('data_solicitacao', sol.data_solicitacao);
        if (sol.procedimento_id) q = q.eq('procedimento_id', sol.procedimento_id);
        const { count } = await q;
        posicao = count ?? null;
      }
      solsComPosicao.push({
        protocolo: sol.protocolo,
        prioridade: sol.prioridade,
        status: sol.status,
        data_solicitacao: sol.data_solicitacao,
        data_agendamento: sol.data_agendamento,
        procedimento: getLabel(sol),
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
                O código IBGE <strong className="font-mono">{ibge}</strong> não corresponde a nenhum município cadastrado.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ── Render individual table ──
  const renderIndividualTable = (items: FilaIndividual[], pagina: number, setPagina: (p: number) => void, titulo: string) => {
    const totalPaginas = Math.ceil(items.length / ITEMS_PER_PAGE);
    const paginado = items.slice((pagina - 1) * ITEMS_PER_PAGE, pagina * ITEMS_PER_PAGE);

    return (
      <Card className="shadow-card border-border">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="w-4 h-4 text-primary" />{titulo}
            </CardTitle>
            <div className="flex items-center gap-3">
              <span className="text-xs text-muted-foreground">
                {items.length} registro(s)
              </span>
              <Button variant="outline" size="sm" onClick={() => municipio && carregarDados(municipio.id)} className="h-8">
                <Search className="w-3.5 h-3.5 mr-1" />Atualizar
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-primary/10">
                  <TableHead className="text-center font-bold text-foreground w-16">Ordem</TableHead>
                  <TableHead className="font-bold text-foreground">Data Solicitação</TableHead>
                  <TableHead className="font-bold text-foreground">CPF</TableHead>
                  <TableHead className="font-bold text-foreground text-center">Cód. Procedimento</TableHead>
                  <TableHead className="font-bold text-foreground">Descrição Procedimento</TableHead>
                  <TableHead className="font-bold text-foreground">CID</TableHead>
                  <TableHead className="font-bold text-foreground">Modalidade</TableHead>
                  <TableHead className="font-bold text-foreground">Nº Protocolo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginado.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                      Nenhum registro encontrado com os filtros aplicados.
                    </TableCell>
                  </TableRow>
                ) : paginado.map((item, i) => (
                  <TableRow key={i} className="hover:bg-muted/30">
                    <TableCell className="text-center font-bold text-primary">{item.ordem}</TableCell>
                    <TableCell className="text-sm text-foreground whitespace-nowrap">{fmtDate(item.data_solicitacao)}</TableCell>
                    <TableCell className="text-sm font-mono text-muted-foreground">{item.cpf_masked}</TableCell>
                    <TableCell className="text-center text-sm font-mono text-foreground">{item.codigo_procedimento}</TableCell>
                    <TableCell className="text-sm text-foreground max-w-[250px] truncate" title={item.descricao_procedimento}>{item.descricao_procedimento}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{item.cid}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{item.modalidade}</TableCell>
                    <TableCell className="text-sm font-mono text-primary">{item.protocolo}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {totalPaginas > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-border">
              <span className="text-xs text-muted-foreground">
                Página {pagina} de {totalPaginas}
              </span>
              <div className="flex gap-1">
                <Button variant="outline" size="sm" disabled={pagina === 1} onClick={() => setPagina(pagina - 1)} className="h-7 text-xs">Anterior</Button>
                <Button variant="outline" size="sm" disabled={pagina === totalPaginas} onClick={() => setPagina(pagina + 1)} className="h-7 text-xs">Próxima</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-primary shadow-md">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-foreground/20 flex items-center justify-center flex-shrink-0">
              <Shield className="w-5 h-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="font-bold text-lg text-primary-foreground leading-tight">Portal da Transparência em Saúde</h1>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="flex items-center gap-1 text-xs text-primary-foreground/80">
                  <MapPin className="w-3 h-3" />
                  {municipio?.nome} — {municipio?.estado}
                </span>
                <span className="text-xs text-primary-foreground/60">· Secretaria Municipal de Saúde</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {ultimaAtualizacao && (
              <div className="text-right border border-primary-foreground/30 rounded-lg px-3 py-1.5 bg-primary-foreground/10">
                <p className="text-[10px] text-primary-foreground/70 font-medium">Última Atualização</p>
                <p className="text-xs text-primary-foreground font-bold">{ultimaAtualizacao}</p>
              </div>
            )}
            <Badge variant="outline" className="text-xs gap-1 flex-shrink-0 border-primary-foreground/30 text-primary-foreground">
              <Lock className="w-3 h-3" />LGPD
            </Badge>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">

        {/* Tabs */}
        <div className="flex gap-2 flex-wrap">
          {[
            { key: 'fila' as const, label: 'Fila de Procedimentos Eletivos', icon: Clock },
            { key: 'atendidos' as const, label: 'Procedimentos Atendidos', icon: CheckCircle2 },
            { key: 'consulta' as const, label: 'Consulta Individual', icon: Eye },
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => { setAbaAtiva(tab.key); setPaginaFila(1); setPaginaAtendidos(1); }}
              className={`flex items-center gap-2 px-5 py-3 rounded-xl border-2 font-semibold text-sm transition-all ${
                abaAtiva === tab.key
                  ? 'bg-primary text-primary-foreground border-primary shadow-md'
                  : 'bg-card text-muted-foreground border-border hover:border-primary/50 hover:text-foreground'
              }`}
            >
              <tab.icon className={`w-4 h-4 ${abaAtiva === tab.key ? 'text-primary-foreground' : 'text-primary'}`} />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search Options (for fila & atendidos) */}
        {(abaAtiva === 'fila' || abaAtiva === 'atendidos') && (
          <Card className="shadow-card border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Search className="w-4 h-4 text-primary" />Opções de Pesquisa
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Search type buttons */}
              <div className="flex gap-2 justify-center flex-wrap">
                {[
                  { key: 'cpf' as const, label: 'Busca por CPF' },
                  { key: 'protocolo' as const, label: 'Busca por Protocolo' },
                  { key: 'procedimento' as const, label: 'Busca por Procedimento' },
                ].map(b => (
                  <Button
                    key={b.key}
                    variant={buscaTipo === b.key ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setBuscaTipo(b.key)}
                    className="rounded-full"
                  >
                    {b.label}
                  </Button>
                ))}
              </div>

              {/* Search input based on type */}
              {buscaTipo === 'cpf' && (
                <div className="max-w-md mx-auto">
                  <Input
                    placeholder="Digite os 3 primeiros dígitos do CPF..."
                    value={buscaCPF}
                    onChange={e => { setBuscaCPF(e.target.value); setPaginaFila(1); setPaginaAtendidos(1); }}
                  />
                </div>
              )}
              {buscaTipo === 'protocolo' && (
                <div className="max-w-md mx-auto">
                  <Input
                    placeholder="Digite o número do protocolo..."
                    value={buscaProtocolo}
                    onChange={e => { setBuscaProtocolo(e.target.value); setPaginaFila(1); setPaginaAtendidos(1); }}
                  />
                </div>
              )}
              {buscaTipo === 'procedimento' && (
                <div className="max-w-md mx-auto">
                  <Input
                    placeholder="Buscar por nome do procedimento..."
                    value={buscaFila}
                    onChange={e => { setBuscaFila(e.target.value); setPaginaFila(1); setPaginaAtendidos(1); }}
                  />
                </div>
              )}

              {/* Specialty & Procedure filters */}
              <div className="flex gap-4 items-end flex-wrap">
                <div className="flex-1 min-w-[200px] space-y-1">
                  <Label className="text-xs font-bold text-foreground">Especialidade</Label>
                  <Select value={filtroEspecialidade} onValueChange={v => { setFiltroEspecialidade(v); setFiltroProcedimento('todos'); setPaginaFila(1); setPaginaAtendidos(1); }}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todas">Todas as Especialidades</SelectItem>
                      {especialidadesUnicas.map(e => (
                        <SelectItem key={e} value={e}>{e}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex-1 min-w-[200px] space-y-1">
                  <Label className="text-xs font-bold text-foreground">Procedimento</Label>
                  <Select value={filtroProcedimento} onValueChange={v => { setFiltroProcedimento(v); setPaginaFila(1); setPaginaAtendidos(1); }}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todos os Procedimentos</SelectItem>
                      {procedimentosUnicos.map(p => (
                        <SelectItem key={p} value={p}>{p}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button variant="outline" size="sm" onClick={limparFiltros} className="h-9 gap-1.5">
                  <Eraser className="w-4 h-4" />Limpar Pesquisa
                </Button>
              </div>
            </CardContent>
          </Card>
        )}


        {/* Fila de Procedimentos Eletivos */}
        {abaAtiva === 'fila' && (
          loadingStats ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          ) : (filtroEspecialidade !== 'todas' || filtroProcedimento !== 'todos' || buscaCPF.trim() || buscaProtocolo.trim() || buscaFila.trim()) ? (
            renderIndividualTable(filaFiltrada, paginaFila, setPaginaFila, 'Fila de Procedimentos Eletivos')
          ) : (
            <Card className="shadow-card border-border">
              <CardContent className="p-12 text-center text-muted-foreground">
                <Search className="w-10 h-10 mx-auto mb-3 opacity-25" />
                <p className="font-medium">Utilize os filtros acima para consultar a fila</p>
                <p className="text-sm mt-1">Selecione uma especialidade, procedimento ou faça uma busca para visualizar os registros.</p>
              </CardContent>
            </Card>
          )
        )}

        {/* Procedimentos Atendidos */}
        {abaAtiva === 'atendidos' && (
          loadingStats ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          ) : (filtroEspecialidade !== 'todas' || filtroProcedimento !== 'todos' || buscaCPF.trim() || buscaProtocolo.trim() || buscaFila.trim()) ? (
            renderIndividualTable(atendidosFiltrados, paginaAtendidos, setPaginaAtendidos, 'Procedimentos Atendidos')
          ) : (
            <Card className="shadow-card border-border">
              <CardContent className="p-12 text-center text-muted-foreground">
                <Search className="w-10 h-10 mx-auto mb-3 opacity-25" />
                <p className="font-medium">Utilize os filtros acima para consultar os procedimentos atendidos</p>
                <p className="text-sm mt-1">Selecione uma especialidade, procedimento ou faça uma busca para visualizar os registros.</p>
              </CardContent>
            </Card>
          )
        )}

        {/* Consulta Individual */}
        {abaAtiva === 'consulta' && (
          <>
            {/* LGPD Notice */}
            <div className="rounded-xl border border-primary/20 bg-primary/5 p-5 flex gap-4">
              <div className="flex-shrink-0 mt-0.5">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center">
                  <Lock className="w-4 h-4 text-primary" />
                </div>
              </div>
              <div className="space-y-1.5">
                <p className="text-sm font-semibold text-foreground">Proteção de Dados Pessoais — LGPD (Lei nº 13.709/2018)</p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Este portal é operado pela Secretaria Municipal de Saúde. As informações da fila são exibidas com CPF parcialmente oculto. A consulta individual requer verificação dupla (CPF + data de nascimento) e cada acesso é registrado.
                </p>
                <div className="flex flex-wrap gap-3 pt-1">
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />CPF parcialmente oculto na fila pública
                  </span>
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />Consulta individual com verificação dupla
                  </span>
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />Acessos registrados em auditoria
                  </span>
                </div>
              </div>
            </div>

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
                        <strong>Aviso de Privacidade (LGPD):</strong> Ao consultar seus dados, você concorda que seu CPF será verificado apenas para identificação e o acesso será registrado.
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
                              {resultados.length === 0 ? 'Nenhuma solicitação encontrada.' : `${resultados.length} solicitação(ões) encontrada(s)`}
                            </p>
                          </div>
                        </div>
                        {resultados.length > 0 && (
                          <Table>
                            <TableHeader>
                              <TableRow className="bg-primary/10">
                                <TableHead className="font-bold text-foreground">Protocolo</TableHead>
                                <TableHead className="font-bold text-foreground">Especialidade / Exame</TableHead>
                                <TableHead className="font-bold text-foreground text-center">Posição na Fila</TableHead>
                                <TableHead className="font-bold text-foreground">Prioridade</TableHead>
                                <TableHead className="font-bold text-foreground">Status</TableHead>
                                <TableHead className="font-bold text-foreground">Solicitação</TableHead>
                                <TableHead className="font-bold text-foreground">Agendamento</TableHead>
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
          </>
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
