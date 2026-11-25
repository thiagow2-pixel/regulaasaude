import { useState, useRef, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { ProtocoloImpressao } from '@/components/ProtocoloImpressao';
import {
  Plus, Search, ClipboardList, Edit,
  ChevronLeft, ChevronRight, Clock, CheckCircle2,
  XCircle, Activity, Hash, Stethoscope, X, Trash2, AlertTriangle, RefreshCw,
  CalendarDays, Upload, FileSpreadsheet, Building2, MessageCircle, ArrowUpDown, ArrowUp, ArrowDown
} from 'lucide-react';
import { fmtDate } from '@/lib/dateUtils';
import { useDebounce } from '@/hooks/use-debounce';
import * as XLSX from 'xlsx';

// ─── Types ───────────────────────────────────────────────────────────────────
type Prioridade = 'prioritario' | 'eletivo';
type Status = 'pendente' | 'cancelada' | 'agendada' | 'realizada';

interface Solicitacao {
  modalidade_assistencial?: string | null;
  carater_solicitacao?: string | null;
  cbo_executante?: string | null;
  ciap2?: string | null;
  cnes_regulador?: string | null;
  id: string;
  protocolo: string | null;
  prioridade: Prioridade;
  status: Status;
  cid10: string | null;
  hipotese_diagnostica: string | null;
  observacoes: string | null;
  data_solicitacao: string;
  data_agendamento: string | null;
  paciente_id: string;
  procedimento_id: string | null;
  retorno: boolean;
  municipio_id: string;
  created_at: string;
  posto_origem_id: string | null;
  unidade_destino_id: string | null;
  cnes_solicitante: string | null;
  cnes_executante: string | null;
  competencia: string | null;
}

interface Paciente { id: string; nome: string; cns: string | null; cpf: string | null; telefone: string | null; }
interface PostoSaude { id: string; nome: string; cnes: string | null; }
interface UnidadeSaude { id: string; nome: string; cnes: string | null; }
interface Procedimento { id: string; codigo: string; descricao: string; complexidade: string | null; }

interface ProcItem {
  proc: Procedimento;
  prioridade: Prioridade;
  retorno: boolean;
  duplicado?: boolean;
}

// ─── Configs ─────────────────────────────────────────────────────────────────
const PAGE_SIZE = 15;

const prioridadeConfig: Record<Prioridade, { label: string; className: string; emoji: string }> = {
  prioritario:{ label: 'Prioritário', className: 'bg-yellow-100 text-yellow-700 border-yellow-200', emoji: '🟡' },
  eletivo:    { label: 'Eletivo',     className: 'bg-blue-100 text-blue-700 border-blue-200',    emoji: '🔵' },
};

const statusConfig: Record<Status, { label: string; icon: React.ElementType; className: string }> = {
  pendente:  { label: 'Pendente',   icon: Clock,         className: 'bg-orange-100 text-orange-700' },
  cancelada: { label: 'Cancelada',  icon: XCircle,       className: 'bg-gray-100 text-gray-700' },
  agendada:  { label: 'Agendada',   icon: CalendarDays,  className: 'bg-purple-100 text-purple-700' },
  realizada: { label: 'Realizada',  icon: CheckCircle2,  className: 'bg-teal-100 text-teal-700' },
};

const emptyForm = {
  modalidade_assistencial: '',
  carater_solicitacao: '',
  cbo_executante: '',
  ciap2: '',
  cnes_regulador: '',
  paciente_id: '',
  cid10: '',
  hipotese_diagnostica: '',
  observacoes: '',
  posto_origem_id: '',
  unidade_destino_id: '',
  cnes_solicitante: '',
  cnes_executante: '',
  competencia: new Date().toISOString().slice(0, 7).replace('-', ''), // AAAAMM
};

// ─── Status change dialog state ───────────────────────────────────────────────
interface StatusChange {
  sol: Solicitacao;
  novoStatus: Status;
}

// ─── Component ───────────────────────────────────────────────────────────────
export default function Solicitacoes() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 400);
  const [page, setPage] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Solicitacao | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>('todos');
  const [filterPrioridade, setFilterPrioridade] = useState<string>('todos');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [form, setForm] = useState(emptyForm);

  // Batch proc items (mode: create)
  const [procItems, setProcItems] = useState<ProcItem[]>([]);
  const [procSearch, setProcSearch] = useState('');
  const debouncedProcSearch = useDebounce(procSearch, 300);
  const [showProcSearch, setShowProcSearch] = useState(false);

  // Edit single proc
  const [editingProc, setEditingProc] = useState<Procedimento | null>(null);
  const [editingPrioridade, setEditingPrioridade] = useState<Prioridade>('eletivo');
  const [editingRetorno, setEditingRetorno] = useState(false);

  // Import Excel state
  const [showImport, setShowImport] = useState(false);
  const [importData, setImportData] = useState<Record<string, string>[]>([]);
  const [importFileName, setImportFileName] = useState('');
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Status change modal
  const [statusChange, setStatusChange] = useState<StatusChange | null>(null);
  const [cancelMotivo, setCancelMotivo] = useState('');
  const [agendamentoData, setAgendamentoData] = useState('');
  const [pacienteSearch, setPacienteSearch] = useState('');
  const [showPacienteList, setShowPacienteList] = useState(false);
  const debouncedPacienteSearch = useDebounce(pacienteSearch, 300);

  // ── Queries ──
  const { data: pacientes } = useQuery({
    queryKey: ['pacientes-search', profile.municipio_id, debouncedPacienteSearch],
    queryFn: async () => {
      const term = debouncedPacienteSearch.trim();
      if (term.length < 2) return [];
      const { data, error } = await supabase.rpc('buscar_pacientes', { termo: term });
      if (error) {
        console.error('[buscar_pacientes]', error);
        return [];
      }
      return (data ?? []).slice(0, 30) as Paciente[];
    },
    enabled: showForm && showPacienteList && debouncedPacienteSearch.trim().length >= 2,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
  });

  const { data: postos } = useQuery({
    queryKey: ['postos-select'],
    queryFn: async () => {
      const { data } = await supabase.from('postos_saude').select('id, nome, cnes').eq('ativo', true).order('nome');
      return (data ?? []) as PostoSaude[];
    },
  });

  const { data: unidades } = useQuery({
    queryKey: ['unidades-select'],
    queryFn: async () => {
      const { data } = await supabase.from('unidades_saude').select('id, nome, cnes').eq('ativo', true).order('nome');
      return (data ?? []) as UnidadeSaude[];
    },
  });

  const { data: procedimentos } = useQuery({
    queryKey: ['procedimentos-search', debouncedProcSearch.trim()],
    queryFn: async () => {
      const term = debouncedProcSearch.trim().replace(/[%_,()]/g, ' ');
      if (term.length < 2) return [];
      const { data, error } = await supabase.from('procedimentos')
        .select('id, codigo, descricao, complexidade')
        .or(`codigo.ilike.%${term}%,descricao.ilike.%${term}%`)
        .eq('ativo', true).order('codigo').limit(20);
      if (error) throw error;
      return (data ?? []) as Procedimento[];
    },
    enabled: showForm && debouncedProcSearch.trim().length >= 2,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['solicitacoes', profile.municipio_id, debouncedSearch, page, filterStatus, filterPrioridade, sortOrder],
    queryFn: async () => {
      const term = debouncedSearch.trim().replace(/[%_,()]/g, ' ');
      let matchingPatientIds: string[] = [];
      let matchingProcIds: string[] = [];

      if (term.length >= 2) {
        // Find patients matching by name or CPF
        const { data: matchedPacientes } = await supabase
          .from('pacientes')
          .select('id')
          .or(`nome.ilike.%${term}%,cpf.ilike.%${term}%`)
          .limit(200);
        matchingPatientIds = (matchedPacientes ?? []).map(p => p.id);

        // Find procedures matching by code or description (especialidade)
        const { data: matchedProcs } = await supabase
          .from('procedimentos')
          .select('id')
          .or(`codigo.ilike.%${term}%,descricao.ilike.%${term}%`)
          .eq('ativo', true)
          .limit(200);
        matchingProcIds = (matchedProcs ?? []).map(p => p.id);
      }

      let q = supabase.from('solicitacoes').select('*, pacientes(nome, cpf, telefone), procedimentos(codigo, descricao)', { count: 'exact' });
      if (filterStatus !== 'todos') q = q.eq('status', filterStatus as Status);
      if (filterPrioridade !== 'todos') q = q.eq('prioridade', filterPrioridade as Prioridade);

      if (term.length >= 2) {
        // Build filter: protocolo OR patient OR procedure OR observacoes (ESP:/CBO:)
        const filters: string[] = [
          `protocolo.ilike.%${term}%`,
          `observacoes.ilike.%${term}%`,
        ];
        if (matchingPatientIds.length > 0) {
          filters.push(`paciente_id.in.(${matchingPatientIds.join(',')})`);
        }
        if (matchingProcIds.length > 0) {
          filters.push(`procedimento_id.in.(${matchingProcIds.join(',')})`);
        }
        q = q.or(filters.join(','));
      }

      q = q.order('data_solicitacao', { ascending: sortOrder === 'asc' }).range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
      const { data, error, count } = await q;
      if (error) {
        console.error('Solicitacoes search error:', error);
        throw error;
      }
      return { data: data as any[], count: count ?? 0 };
    },
    staleTime: 15_000,
    gcTime: 2 * 60_000,
  });

  const { data: allProcedimentos } = useQuery({
    queryKey: ['procedimentos-all'],
    queryFn: async () => {
      const { data } = await supabase.from('procedimentos').select('id, codigo, descricao').eq('ativo', true);
      return (data ?? []) as Procedimento[];
    },
  });

  const filteredPacientes = pacientes ?? [];



  const { data: solsPaciente } = useQuery({
    queryKey: ['sols-paciente', form.paciente_id],
    queryFn: async () => {
      if (!form.paciente_id) return [];
      const { data } = await supabase.from('solicitacoes')
        .select('procedimento_id, status')
        .eq('paciente_id', form.paciente_id)
        .not('status', 'in', '("cancelada","realizada")');
      return data ?? [];
    },
    enabled: !!form.paciente_id,
  });

  // ── Mutations ──
  const createMutation = useMutation({
    mutationFn: async () => {
      const base = {
        paciente_id: form.paciente_id,
        modalidade_assistencial: form.modalidade_assistencial.trim() || null,
        carater_solicitacao: form.carater_solicitacao.trim() || null,
        cbo_executante: form.cbo_executante.trim() || null,
        ciap2: form.ciap2.trim() || null,
        cnes_regulador: form.cnes_regulador.trim() || null,
        cid10: form.cid10 || null,
        hipotese_diagnostica: form.hipotese_diagnostica || null,
        observacoes: form.observacoes || null,
        municipio_id: profile!.municipio_id!,
        solicitante_id: profile!.id,
        posto_origem_id: form.posto_origem_id || null,
        unidade_destino_id: form.unidade_destino_id || null,
        cnes_solicitante: form.cnes_solicitante || null,
        cnes_executante: form.cnes_executante || null,
        competencia: form.competencia || null,
      };

      if (editing) {
        const { error } = await supabase.from('solicitacoes').update({
          ...base,
          procedimento_id: editingProc?.id ?? null,
          prioridade: editingPrioridade,
          retorno: editingRetorno,
        }).eq('id', editing.id);
        if (error) throw error;
      } else {
        const items = procItems.length > 0 ? procItems : [{ proc: null, prioridade: 'eletivo' as Prioridade, retorno: false }];
        const rows = items.map(item => ({
          ...base,
          procedimento_id: item.proc?.id ?? null,
          prioridade: item.prioridade,
          retorno: item.retorno,
        }));
        const { error } = await supabase.from('solicitacoes').insert(rows);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['solicitacoes'] });
      const qtd = procItems.length;
      toast({ title: editing ? 'Solicitação atualizada!' : (qtd > 1 ? `${qtd} solicitações criadas!` : 'Solicitação criada!') });
      handleClose();
    },
    onError: (e: Error) => toast({ title: 'Erro', description: e.message, variant: 'destructive' }),
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status, observacoes, data_agendamento }: {
      id: string; status: Status; observacoes?: string; data_agendamento?: string | null;
    }) => {
      const payload: Record<string, unknown> = { status };
      if (observacoes !== undefined) payload.observacoes = observacoes;
      if (data_agendamento !== undefined) payload.data_agendamento = data_agendamento;
      const { error } = await supabase.from('solicitacoes').update(payload).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['solicitacoes'] });
      toast({ title: 'Status atualizado!' });
      setStatusChange(null);
      setCancelMotivo('');
      setAgendamentoData('');
    },
    onError: (e: Error) => toast({ title: 'Erro', description: e.message, variant: 'destructive' }),
  });

  // ── Status change handler ──
  // Returns which status options are available for a given sol
  // "Realizada" só pode ser marcada na Fila de Regulação
  const statusOptions = (_sol: Solicitacao): Status[] => {
    return ['pendente', 'agendada', 'cancelada'];
  };

  const handleStatusSelect = (sol: Solicitacao, novoStatus: Status) => {
    if (novoStatus === sol.status) return;
    if (novoStatus === 'cancelada' || novoStatus === 'agendada') {
      setStatusChange({ sol, novoStatus });
      setCancelMotivo(sol.observacoes ?? '');
      setAgendamentoData(sol.data_agendamento ? sol.data_agendamento.split('T')[0] : '');
      return;
    }
    updateStatusMutation.mutate({ id: sol.id, status: novoStatus });
  };

  const confirmStatusChange = () => {
    if (!statusChange) return;
    const { sol, novoStatus } = statusChange;

    if (novoStatus === 'cancelada') {
      if (!cancelMotivo.trim()) {
        toast({ title: 'Informe o motivo do cancelamento.', variant: 'destructive' }); return;
      }
      updateStatusMutation.mutate({ id: sol.id, status: 'cancelada', observacoes: cancelMotivo });
    } else if (novoStatus === 'agendada') {
      if (!agendamentoData) {
        toast({ title: 'Informe a data do agendamento.', variant: 'destructive' }); return;
      }
      // Salva ao meio-dia no horário de Brasília (UTC-3) para evitar virada de dia UTC
      updateStatusMutation.mutate({ id: sol.id, status: 'agendada', data_agendamento: agendamentoData + 'T12:00:00-03:00' });
    }
  };

  // ── Handlers ──
  const handleOpen = (sol?: Solicitacao) => {
    if (sol) {
      setEditing(sol);
      setForm({
        paciente_id: sol.paciente_id,
        modalidade_assistencial: sol.modalidade_assistencial ?? '',
        carater_solicitacao: sol.carater_solicitacao ?? '',
        cbo_executante: sol.cbo_executante ?? '',
        ciap2: sol.ciap2 ?? '',
        cnes_regulador: sol.cnes_regulador ?? '',
        cid10: sol.cid10 ?? '',
        hipotese_diagnostica: sol.hipotese_diagnostica ?? '',
        observacoes: sol.observacoes ?? '',
        posto_origem_id: sol.posto_origem_id ?? '',
        unidade_destino_id: sol.unidade_destino_id ?? '',
        cnes_solicitante: sol.cnes_solicitante ?? '',
        cnes_executante: sol.cnes_executante ?? '',
        competencia: sol.competencia ?? '',
      });
      const pac = pacientes?.find(p => p.id === sol.paciente_id);
      setPacienteSearch(pac ? pac.nome + (pac.cpf ? ` · CPF: ${pac.cpf}` : '') : '');
      setEditingPrioridade(sol.prioridade);
      setEditingRetorno(sol.retorno ?? false);
      if (sol.procedimento_id && allProcedimentos) {
        setEditingProc(allProcedimentos.find(p => p.id === sol.procedimento_id) ?? null);
      } else {
        setEditingProc(null);
      }
      setProcItems([]);
    } else {
      setEditing(null);
      setForm(emptyForm);
      setProcItems([]);
      setEditingProc(null);
      setEditingPrioridade('eletivo');
      setEditingRetorno(false);
      setPacienteSearch('');
    }
    setProcSearch('');
    setShowProcSearch(false);
    setShowForm(true);
  };

  const handleClose = () => {
    setShowForm(false);
    setEditing(null);
    setForm(emptyForm);
    setProcItems([]);
    setEditingProc(null);
    setProcSearch('');
    setShowProcSearch(false);
    setPacienteSearch('');
    setShowPacienteList(false);
  };

  const adicionarProc = (proc: Procedimento) => {
    if (editing) {
      setEditingProc(proc);
    } else {
      if (!procItems.find(p => p.proc?.id === proc.id)) {
        const isDup = (solsPaciente ?? []).some(s => s.procedimento_id === proc.id);
        setProcItems(prev => [...prev, { proc, prioridade: 'eletivo', retorno: false, duplicado: isDup }]);
      }
    }
    setShowProcSearch(false);
    setProcSearch('');
  };

  const removerProc = (id: string) => setProcItems(prev => prev.filter(p => p.proc?.id !== id));

  const updateProcItem = (id: string, changes: Partial<ProcItem>) => {
    setProcItems(prev => prev.map(p => p.proc?.id === id ? { ...p, ...changes } : p));
  };

  // ── Helpers ──
  const totalPages = Math.ceil((data?.count ?? 0) / PAGE_SIZE);
  const getPacienteName = (sol: any) => sol?.pacientes?.nome ?? pacientes?.find((p: any) => p.id === sol?.paciente_id)?.nome ?? '...';
  const getPacienteTelefone = (sol: any): string | null => {
    return sol?.pacientes?.telefone ?? pacientes?.find((p: any) => p.id === sol?.paciente_id)?.telefone ?? null;
  };
  const getEspecialidade = (sol: any): string | null => {
    const obs = sol?.observacoes ?? '';
    // Novo formato: ESP:
    const espMatch = obs.match(/ESP:\s*([^|]+)/);
    if (espMatch) return espMatch[1].trim();
    // Formato antigo: CBO:
    const cboMatch = obs.match(/CBO:\s*([^|]+)/);
    if (cboMatch) return cboMatch[1].trim();
    return null;
  };
  const getProcLabel = (sol: any) => {
    // 1) Especialidade importada (DS_CBO_OCUPACAO)
    const esp = getEspecialidade(sol);
    if (esp) return esp;
    // 2) Procedimento SIGTAP vinculado
    if (sol?.procedimentos) return `${sol.procedimentos.codigo} — ${sol.procedimentos.descricao}`;
    if (sol?.procedimento_id) {
      const p = allProcedimentos?.find((p: any) => p.id === sol.procedimento_id);
      if (p) return `${p.codigo} — ${p.descricao}`;
    }
    // 3) Hipótese diagnóstica / CID
    if (sol?.hipotese_diagnostica) return sol.hipotese_diagnostica;
    if (sol?.cid10) return `CID: ${sol.cid10}`;
    return null;
  };

  const gerarLinkWhatsApp = (sol: any) => {
    const telefone = getPacienteTelefone(sol);
    if (!telefone) return null;
    const num = telefone.replace(/\D/g, '');
    const fone = num.length <= 11 ? `55${num}` : num;
    const nome = getPacienteName(sol);
    const dataAg = sol.data_agendamento ? fmtDate(sol.data_agendamento) : '';
    const proc = getProcLabel(sol);
    const msg = encodeURIComponent(
      `Olá ${nome}! 🏥\n\nInformamos que sua consulta/procedimento${proc ? ` (${proc})` : ''} foi *agendada* para o dia *${dataAg}*.\n\nPor favor, compareça ao local indicado com seus documentos.\n\nQualquer dúvida, entre em contato conosco.\n\nAtenciosamente,\nSecretaria de Saúde`
    );
    return `https://wa.me/${fone}?text=${msg}`;
  };

  // ── Excel Import Handlers ──
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFileName(file.name);
    const reader = new FileReader();
    reader.onload = (evt) => {
      const rawData = evt.target?.result;
      // e-SUS CSV uses semicolon delimiter - parse manually to preserve exact values
      if (file.name.endsWith('.csv')) {
        // Remove BOM character if present
        let text = (rawData as string).replace(/^\uFEFF/, '');
        const lines = text.split(/\r?\n/).filter(l => l.trim());
        const headers = lines[0].split(';').map(h => h.trim());
        const cleaned: Record<string, string>[] = [];
        for (let i = 1; i < lines.length; i++) {
          const vals = lines[i].split(';');
          const obj: Record<string, string> = {};
          for (let j = 0; j < headers.length; j++) {
            obj[headers[j]] = (vals[j] ?? '').trim();
          }
          cleaned.push(obj);
        }
        console.log('[Import] Colunas detectadas:', headers);
        console.log('[Import] Primeira linha:', cleaned[0]);
        console.log('[Import] DT_SOLICITACAO amostra:', cleaned.slice(0, 5).map(r => r['DT_SOLICITACAO']));
        console.log('[Import] Total linhas:', cleaned.length);
        setImportData(cleaned);
      } else {
        const wb = XLSX.read(rawData, { type: 'binary' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json<Record<string, any>>(ws, { defval: '', raw: false });
        const cleaned = json.map(row => {
          const obj: Record<string, string> = {};
          for (const [key, val] of Object.entries(row)) {
            obj[String(key).trim()] = val == null ? '' : String(val);
          }
          return obj;
        });
        setImportData(cleaned);
      }
      setShowImport(true);
    };
    if (file.name.endsWith('.csv')) {
      reader.readAsText(file, 'UTF-8');
    } else {
      reader.readAsBinaryString(file);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleImportConfirm = async () => {
    if (!profile?.municipio_id || importData.length === 0) return;
    setImporting(true);
    try {
      const s = (v: any): string => (v == null ? '' : String(v));
      // Parse date from various formats to yyyy-mm-dd, returns '' if invalid
      const parseDate = (raw: string, isBirthDate = false): string => {
        if (!raw) return '';
        const t = raw.trim();
        let result = '';

        // Handle Excel serial date numbers (e.g., 44567 = 2022-01-01)
        if (/^\d{4,5}(\.\d+)?$/.test(t)) {
          const serial = parseFloat(t);
          const excelEpoch = new Date(1899, 11, 30);
          const msPerDay = 24 * 60 * 60 * 1000;
          const d = new Date(excelEpoch.getTime() + serial * msPerDay);
          let yy = d.getFullYear();
          const mm = String(d.getMonth() + 1).padStart(2, '0');
          const dd = String(d.getDate()).padStart(2, '0');
          // For birth dates, if year is in the future, subtract 100
          if (isBirthDate && yy > new Date().getFullYear()) {
            yy -= 100;
          }
          result = `${yy}-${mm}-${dd}`;
        } else if (t.includes('/')) {
          const parts = t.split('/');
          if (parts.length === 3) {
            const expandYear = (v: string, birth: boolean) => {
              if (v.length <= 2) {
                const n = parseInt(v, 10);
                // For birth dates: 2-digit years almost always mean 19xx
                if (birth) return `19${v.padStart(2,'0')}`;
                return n >= 26 ? `19${v.padStart(2,'0')}` : `20${v.padStart(2,'0')}`;
              }
              return v;
            };

            const n0 = parseInt(parts[0]), n1 = parseInt(parts[1]);

            if (parts[0].length === 4) {
              result = `${parts[0]}-${parts[1].padStart(2,'0')}-${parts[2].padStart(2,'0')}`;
            } else if (n1 > 12) {
              const year = expandYear(parts[2], isBirthDate);
              result = `${year}-${parts[0].padStart(2,'0')}-${parts[1].padStart(2,'0')}`;
            } else if (n0 > 12) {
              const year = expandYear(parts[2], isBirthDate);
              result = `${year}-${parts[1].padStart(2,'0')}-${parts[0].padStart(2,'0')}`;
            } else {
              const year = expandYear(parts[2], isBirthDate);
              result = `${year}-${parts[1].padStart(2,'0')}-${parts[0].padStart(2,'0')}`;
            }
          }
        } else if (t.includes('-')) {
          const dashParts = t.split('T')[0].split('-');
          if (dashParts.length === 3) {
            const expandYear = (v: string, birth: boolean) => {
              if (v.length <= 2) {
                const n = parseInt(v, 10);
                if (birth) return `19${v.padStart(2,'0')}`;
                return n >= 26 ? `19${v.padStart(2,'0')}` : `20${v.padStart(2,'0')}`;
              }
              return v;
            };
            if (dashParts[0].length === 4) {
              result = `${dashParts[0]}-${dashParts[1].padStart(2,'0')}-${dashParts[2].padStart(2,'0')}`;
            } else if (dashParts[2].length === 4 || (dashParts[2].length <= 2 && parseInt(dashParts[0]) <= 31)) {
              const year = expandYear(dashParts[2], isBirthDate);
              result = `${year}-${dashParts[1].padStart(2,'0')}-${dashParts[0].padStart(2,'0')}`;
            } else {
              result = t.split('T')[0];
            }
          } else {
            result = t.split('T')[0];
          }
        }

        // Validate result
        if (result) {
          const match = result.match(/^(\d{4})-(\d{2})-(\d{2})$/);
          if (match) {
            let yn = parseInt(match[1]);
            const mn = parseInt(match[2]), dn = parseInt(match[3]);
            if (mn < 1 || mn > 12 || dn < 1 || dn > 31) {
              console.warn(`[Import] Data inválida descartada: "${raw}" -> "${result}"`);
              return '';
            }
            // For birth dates: year must be between 1900 and current year
            if (isBirthDate) {
              const currentYear = new Date().getFullYear();
              if (yn > currentYear) {
                yn -= 100;
                console.warn(`[Import] Data nascimento corrigida: "${raw}" → ${yn}`);
              }
              if (yn < 1900 || yn > currentYear) {
                console.warn(`[Import] Data nascimento inválida: "${raw}" -> "${result}"`);
                return '';
              }
              return `${yn}-${match[2]}-${match[3]}`;
            }
            // For other dates (solicitacao, agendamento): accept 2000-2100
            if (yn < 2000 || yn > 2100) {
              if (yn >= 1900 && yn < 2000) {
                const fixedYear = yn + 100;
                if (fixedYear <= 2100) {
                  console.warn(`[Import] Data corrigida: "${raw}" ${yn} → ${fixedYear}`);
                  return `${fixedYear}-${match[2]}-${match[3]}`;
                }
              }
              console.warn(`[Import] Data inválida descartada: "${raw}" -> "${result}"`);
              return '';
            }
            return result;
          }
        }
        return '';
      };

      // ── 1) Pré-carregar TODOS os pacientes do município ──
      const allPacs: Array<{ id: string; cpf: string | null; cns: string | null; nome: string; data_nascimento: string | null }> = [];
      let off = 0;
      while (true) {
        const { data: batch } = await supabase
          .from('pacientes').select('id, cpf, cns, nome, data_nascimento')
          .eq('municipio_id', profile.municipio_id!)
          .range(off, off + 999);
        if (!batch || batch.length === 0) break;
        allPacs.push(...batch);
        if (batch.length < 1000) break;
        off += 1000;
      }

      // Indexar para busca eficiente
      const cpfIdx = new Map<string, string>();
      const cnsIdx = new Map<string, string>();
      const multiIdx = new Map<string, string>(); // Chave: nome|dob|cpf
      const nomeIdx = new Map<string, string>();

      for (const p of allPacs) {
        const normNome = p.nome.toLowerCase().trim();
        const dob = p.data_nascimento || '';
        const cpf = p.cpf ? p.cpf.replace(/\D/g, '') : '';
        const cns = p.cns ? p.cns.replace(/\D/g, '') : '';
        
        if (cpf) cpfIdx.set(cpf, p.id);
        if (cns) cnsIdx.set(cns, p.id);
        nomeIdx.set(normNome, p.id);
        
        // Chave única composta para evitar duplicados mesmo sem documentos únicos
        const key = `${normNome}|${dob}|${cpf}`;
        multiIdx.set(key, p.id);
      }

      // ── 2) Parsear todas as linhas e coletar pacientes novos ──
      interface Parsed {
        cpf: string; cns: string; nome: string;
        cid: string; hipotese: string; codigoSigtap: string;
        cnesSol: string | null; cnesExec: string | null;
        dataSol: string; dataAut: string; dataExec: string;
        prioridade: Prioridade; status: Status;
        obs: string; competencia: string | null;
        procIdFromEsp: string | null;
      }
      const parsedList: Parsed[] = [];
      const newPacsMap = new Map<string, Record<string, any>>();
      const updatePacsMap = new Map<string, Record<string, any>>();

      // ── Mapeamento CBO → Procedimento cadastrado ──
      // Converte nomes do CBO (ex: "Médico ortopedista e traumatologista") para
      // nomes de procedimentos do sistema (ex: "CONSULTA EM ORTOPEDIA/TRAUMATOLOGIA")
      const CBO_KEYWORDS: Record<string, string[]> = {
        'angiolog': ['angiolog', 'vascular'],
        'cardiolog': ['cardiolog'],
        'dermatolog': ['dermatolog'],
        'endocrinolog': ['endocrinolog'],
        'gastroenterolog': ['gastroenterolog', 'gastro'],
        'geriatr': ['geriatr'],
        'ginecolog': ['ginecolog'],
        'hematolog': ['hematolog'],
        'infectolog': ['infectolog'],
        'mastolog': ['mastolog'],
        'nefrol': ['nefrol'],
        'neurolog': ['neurolog'],
        'neurocirurg': ['neurocirurg'],
        'nutrol': ['nutrol', 'nutrolog'],
        'obstetr': ['obstetr'],
        'oftalmolog': ['oftalmolog'],
        'oncolog': ['oncolog'],
        'ortoped': ['ortoped', 'traumatolog'],
        'otorrinolaring': ['otorrinolaring', 'otorrino'],
        'pediatr': ['pediatr'],
        'pneumolog': ['pneumolog'],
        'proctolog': ['proctolog', 'coloproctolog'],
        'psiquiatr': ['psiquiatr'],
        'reumatolog': ['reumatolog'],
        'urolog': ['urolog'],
        'cirurg': ['cirurg'],
        'fisioter': ['fisioter', 'fisiatri'],
        'fonoaudi': ['fonoaudi'],
        'psicolog': ['psicolog'],
        'nutrici': ['nutrici', 'nutricao'],
        'alergolog': ['alergolog', 'alerg'],
        'radiol': ['radiol'],
        'ultrassonograf': ['ultrassonograf', 'ultrasson', 'ecograf'],
        'tomograf': ['tomograf'],
        'ressonância': ['ressonancia', 'ressonância'],
        'endoscop': ['endoscop'],
        'colonoscop': ['colonoscop'],
        'mamograf': ['mamograf'],
        'densitometr': ['densitometr'],
        'eletrocardiog': ['eletrocardiog', 'ecg'],
        'ecocardiog': ['ecocardiog'],
        'ergometr': ['ergometr', 'teste ergom'],
      };

      // Nomes amigáveis para quando CBO não casa com nenhum procedimento SIGTAP
      const CBO_FRIENDLY: Record<string, string> = {
        'angiolog': 'Consulta em Angiologia',
        'cardiolog': 'Consulta em Cardiologia',
        'dermatolog': 'Consulta em Dermatologia',
        'endocrinolog': 'Consulta em Endocrinologia',
        'gastroenterolog': 'Consulta em Gastroenterologia',
        'geriatr': 'Consulta em Geriatria',
        'ginecolog': 'Consulta em Ginecologia',
        'hematolog': 'Consulta em Hematologia',
        'infectolog': 'Consulta em Infectologia',
        'mastolog': 'Consulta em Mastologia',
        'nefrol': 'Consulta em Nefrologia',
        'neurolog': 'Consulta em Neurologia',
        'neurocirurg': 'Consulta em Neurocirurgia',
        'nutrol': 'Consulta em Nutrologia',
        'obstetr': 'Consulta em Obstetrícia',
        'oftalmolog': 'Consulta em Oftalmologia',
        'oncolog': 'Consulta em Oncologia',
        'ortoped': 'Consulta em Ortopedia',
        'otorrinolaring': 'Consulta em Otorrinolaringologia',
        'pediatr': 'Consulta em Pediatria',
        'pneumolog': 'Consulta em Pneumologia',
        'proctolog': 'Consulta em Proctologia',
        'psiquiatr': 'Consulta em Psiquiatria',
        'reumatolog': 'Consulta em Reumatologia',
        'urolog': 'Consulta em Urologia',
        'cirurg': 'Consulta em Cirurgia',
        'fisioter': 'Fisioterapia',
        'fonoaudi': 'Fonoaudiologia',
        'psicolog': 'Consulta em Psicologia',
        'nutrici': 'Consulta em Nutrição',
        'alergolog': 'Consulta em Alergologia',
        'radiol': 'Consulta em Radiologia',
        'ultrassonograf': 'Ultrassonografia',
        'tomograf': 'Tomografia',
        'ressonância': 'Ressonância Magnética',
        'endoscop': 'Endoscopia',
        'colonoscop': 'Colonoscopia',
        'mamograf': 'Mamografia',
        'densitometr': 'Densitometria',
        'eletrocardiog': 'Eletrocardiograma',
        'ecocardiog': 'Ecocardiograma',
        'ergometr': 'Teste Ergométrico',
      };

      const converterEspecialidade = (cboName: string): { nome: string; procId: string | null } => {
        if (!cboName || !allProcedimentos || allProcedimentos.length === 0) return { nome: cboName, procId: null };
        const cboLower = cboName.toLowerCase()
          .normalize('NFD').replace(/[\u0300-\u036f]/g, '');

        let matchKeywords: string[] = [];
        let matchedCboKey: string | null = null;
        for (const [cboKey, keywords] of Object.entries(CBO_KEYWORDS)) {
          if (cboLower.includes(cboKey.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))) {
            matchKeywords = keywords;
            matchedCboKey = cboKey;
            break;
          }
        }

        if (matchKeywords.length === 0) {
          matchKeywords = cboLower.replace(/medico|médico|de|e|do|da|em/gi, '').trim().split(/\s+/).filter(w => w.length > 3);
        }

        if (matchKeywords.length === 0) return { nome: cboName, procId: null };

        for (const proc of allProcedimentos) {
          const descLower = proc.descricao.toLowerCase()
            .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          for (const kw of matchKeywords) {
            const kwNorm = kw.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
            if (descLower.includes(kwNorm)) {
              console.log(`[Import] CBO "${cboName}" → Procedimento "${proc.descricao}" (id: ${proc.id})`);
              return { nome: proc.descricao, procId: proc.id };
            }
          }
        }

        // Fallback: usar nome amigável ao invés do CBO bruto
        if (matchedCboKey && CBO_FRIENDLY[matchedCboKey]) {
          console.log(`[Import] CBO "${cboName}" → Friendly "${CBO_FRIENDLY[matchedCboKey]}"`);
          return { nome: CBO_FRIENDLY[matchedCboKey], procId: null };
        }

        // Fallback final: limpar "Médico(a) em/de/do/da" e formatar como "Consulta em [Especialidade]"
        const cleaned = cboName
          .replace(/^m[eé]dico\(?a?\)?\s*(em|de|do|da|e)?\s*/i, '')
          .replace(/^cirurgi[aã]o\(?[aã]?\)?\s*(em|de|do|da|e)?\s*/i, '')
          .replace(/^profissional\s*(de|em)?\s*/i, '')
          .replace(/^t[eé]cnico\(?a?\)?\s*(em|de|do|da|e)?\s*/i, '')
          .trim();
        
        if (cleaned.length > 2) {
          const capitalizado = cleaned
            .split(' ')
            .map(w => w.length <= 2 ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
            .join(' ');
          const prefix = cboName.toLowerCase().includes('cirurg') ? '' : 'Consulta em ';
          const nomeFinal = `${prefix}${capitalizado}`;
          console.log(`[Import] CBO "${cboName}" → Auto-clean "${nomeFinal}"`);
          return { nome: nomeFinal, procId: null };
        }

        return { nome: cboName, procId: null };
      };

      for (const row of importData) {
        const cpfRaw = s(row['NU_CPF_PACIENTE'] || row['DOCUMENTO_PACIENTE'] || row['CPF']).replace(/\D/g, '');
        const cnsRaw = s(row['NU_CNS_PACIENTE'] || row['CNS']).replace(/\D/g, '');
        const nome = s(row['NO_PACIENTE'] || row['Nome'] || row['NOME'] || row['Paciente']);
        const cid = s(row['CO_CID'] || row['CID10'] || row['CID']);
        const cidNome = s(row['NO_CID']);
        const codigoSigtap = s(row['CO_PROCEDIMENTO'] || row['CODIGO_SIGTAP']).replace(/\D/g, '');
        const cnesSol = s(row['CO_CNES_SOLICITANTE'] || row['CNES_SOLICITANTE']).replace(/\D/g, '') || null;
        const cnesExec = s(row['CO_CNES_EXECUTANTE'] || row['CNES_EXECUTANTE']).replace(/\D/g, '') || null;
        const rawDtSol = s(row['DT_SOLICITACAO'] || row['DATA_SOLICITACAO']);
        const dataSol = parseDate(rawDtSol);
        if (parsedList.length < 5) console.log(`[Import Debug] DT_SOLICITACAO raw="${rawDtSol}" parsed="${dataSol}"`);
        const dataAut = parseDate(s(row['DT_AUTORIZACAO'] || row['DATA_AUTORIZACAO']));
        const dataExec = parseDate(s(row['DT_EXECUCAO'] || row['DATA_EXECUCAO']));
        const idLocal = s(row['CO_IDENTIFICADOR_LOCAL'] || row['IDENTIFICADOR_LOCAL']);
        const especialidadeRaw = s(row['DS_CBO_OCUPACAO']).trim();
        const espResult = converterEspecialidade(especialidadeRaw);
        const especialidade = espResult.nome;
        const procIdFromEsp = espResult.procId;
        const hipotese = cidNome || s(row['Diagnóstico'] || row['Hipótese'] || row['Diagnostico']);
        const nomeSol = s(row['NO_CNES_SOLICITANTE']);
        const nomeExec = s(row['NO_CNES_EXECUTANTE']);
        const cbo = s(row['CO_CBO_OCUPACAO']);
        const mod = s(row['NO_MODALIDADE_ASSISTENCIAL'] || row['CO_MODALIDADE_ASSISTENCIAL']);
        const just = s(row['DS_JUSTIFICATIVA']);

        const carater = s(row['CO_CARATER_SOLICITACAO'] || row['NO_CARATER_SOLICITACAO'] || row['CODIGO_CARTER_SOLICITACAO']);
        let prioridade: Prioridade = 'eletivo';
        if (carater === '2' || carater.toLowerCase().includes('urgente') || carater.toLowerCase().includes('urgên') || carater.toLowerCase().includes('priorit')) prioridade = 'prioritario';

        const stRaw = s(row['CO_STATUS'] || row['NO_STATUS'] || row['STATUS'] || '1');
        let status: Status = 'pendente';
        if (stRaw === '2' || stRaw.toLowerCase().includes('agendad')) status = 'agendada';
        else if (['3','4','7'].includes(stRaw) || stRaw.toLowerCase().includes('cancel') || stRaw.toLowerCase().includes('negad') || stRaw.toLowerCase().includes('devolvid')) status = 'cancelada';
        else if (stRaw === '5' || stRaw.toLowerCase().includes('atendid') || stRaw.toLowerCase().includes('realiz')) status = 'realizada';
        // CO_STATUS=6 indica ausência, não atendimento realizado. O schema atual
        // não possui status próprio para falta: preservar como cancelada e auditar.
        else if (stRaw === '6' || stRaw.toLowerCase().includes('ausên') || stRaw.toLowerCase().includes('faltou')) status = 'cancelada';

        const cpf = cpfRaw.length === 11 ? cpfRaw : '';
        const cns = cnsRaw.length === 15 ? cnsRaw : '';

        const dtNascRaw = s(row['DT_NASCIMENTO'] || row['DATA_NASCIMENTO'] || row['dt_nascimento']);
        const dtNasc = parseDate(dtNascRaw, true);
        if (parsedList.length < 5) console.log(`[Import Debug] DT_NASCIMENTO raw="${dtNascRaw}" parsed="${dtNasc}"`);
        const nmMae = s(row['NO_MAE_PACIENTE']);
        const sexoR = s(row['SEXO_PACIENTE']).toUpperCase();
        const sexoVal = sexoR === 'F' ? 'F' : sexoR === 'M' ? 'M' : null;

        // Se paciente não existe, marcar para criação em lote
        const normNome = nome.toLowerCase().trim();
        const comboKey = `${normNome}|${dtNasc}|${cpf}`;
        const existingId = (cns && cnsIdx.get(cns)) || (cpf && cpfIdx.get(cpf)) || multiIdx.get(comboKey);
        if (!existingId && (cpf || cns || nome)) {
          const key = cpf || cns || nome.toLowerCase();
          if (!newPacsMap.has(key)) {
            newPacsMap.set(key, {
              municipio_id: profile.municipio_id!,
              nome: nome.toUpperCase(),
              cpf: cpf || null,
              cns: cns || null,
              nome_mae: nmMae ? nmMae.toUpperCase() : null,
              data_nascimento: dtNasc || null,
              sexo: sexoVal,
            });
          }
        } else if (existingId && dtNasc) {
          // Update existing patient with birth date, sex, mother name if available
          const updateData: Record<string, any> = { data_nascimento: dtNasc };
          if (sexoVal) updateData.sexo = sexoVal;
          if (nmMae) updateData.nome_mae = nmMae.toUpperCase();
          updatePacsMap.set(existingId, updateData);
        }

        const obsArr = [
          especialidade ? `ESP: ${especialidade}` : '',
          idLocal ? `ID_LOCAL: ${idLocal}` : '', hipotese,
          cbo ? `CBO: ${cbo}` : '', mod ? `MOD: ${mod}` : '',
          nomeSol ? `SOL: ${nomeSol}` : '', nomeExec ? `EXEC: ${nomeExec}` : '',
          just ? `JUST: ${just}` : '',
          stRaw === '6' ? 'ESUS_STATUS: 6 (AUSENCIA)' : '',
        ].filter(Boolean);

        let competencia: string | null = null;
        if (dataSol && dataSol.length >= 7) competencia = dataSol.substring(0, 7);

        // ── Filtrar exames laboratoriais — manter apenas consultas, cirurgias e exames de imagem ──
        const espUpper = especialidade.toUpperCase();
        const LAB_KEYWORDS = [
          'ÁCIDO ÚRICO', 'ACIDO URICO', 'ANTIBIOGRAMA', 'BILIRRUBINA', 'CREATININA',
          'CULTURA DE', 'DOSAGEM', 'FOSFATASE', 'GAMA-GLUTAMIL', 'GLICOSE', 'GLICEMIA',
          'HEMOGLOBINA GLICADA', 'HEMOGRAMA', 'HORMÔNIO', 'HORMONIO', 'IMUNOFENOTIPAGEM',
          'LIPIDOGRAMA', 'COLESTEROL', 'TRIGLICERÍDEO', 'TRIGLICERIDEOS',
          'PARASITOLÓGICO', 'PARASITOLOGICO', 'PARCIAL DE URINA', 'EAS',
          'PESQUISA DE SANGUE OCULTO', 'PROTEÍNA C REATIVA', 'PROTEINA C REATIVA',
          'PROTEÍNAS TOTAIS', 'PROTEINAS TOTAIS', 'PSA', 'ANTÍGENO PROSTÁTICO',
          'ANTIGENO PROSTATICO', 'TESTOSTERONA', 'TIREOIDI', 'T3', 'T4',
          'HBA1C', 'PCR',
          // Ocupação de radiologia/imagem não significa exame laboratorial.
        ];
        const isLabExam = LAB_KEYWORDS.some(kw => espUpper.includes(kw));
        if (isLabExam) {
          continue; // Pular exames laboratoriais
        }

        parsedList.push({ cpf, cns, nome, cid, hipotese, codigoSigtap, cnesSol, cnesExec, dataSol, dataAut, dataExec, prioridade, status, obs: obsArr.join(' | '), competencia, procIdFromEsp });
      }

      // ── 3) Criar pacientes novos em lotes de 100 ──
      const newPacsList = Array.from(newPacsMap.values());
      let createdPacientes = 0;
      console.log(`[Import] ${allPacs.length} pacientes existentes, ${newPacsList.length} novos para cadastrar`);

      for (let i = 0; i < newPacsList.length; i += 100) {
        const batch = newPacsList.slice(i, i + 100);
        const { data: created, error: batchErr } = await supabase
          .from('pacientes')
          .insert(batch as any)
          .select('id, cpf, cns, nome');

        if (batchErr) {
          console.warn('[Import] Erro lote pacientes:', batchErr.message, '- tentando individualmente');
          for (const pac of batch) {
            const { data: single } = await supabase
              .from('pacientes').insert(pac as any).select('id, cpf, cns, nome').single();
            if (single) {
              createdPacientes++;
              if (single.cpf) cpfIdx.set(single.cpf.replace(/\D/g, ''), single.id);
              if (single.cns) cnsIdx.set(single.cns.replace(/\D/g, ''), single.id);
              nomeIdx.set(single.nome.toLowerCase(), single.id);
            }
          }
        } else if (created) {
          createdPacientes += created.length;
          for (const p of created) {
            if (p.cpf) cpfIdx.set(p.cpf.replace(/\D/g, ''), p.id);
            if (p.cns) cnsIdx.set(p.cns.replace(/\D/g, ''), p.id);
            nomeIdx.set(p.nome.toLowerCase(), p.id);
          }
        }
      }

      // ── 3.5) Atualizar pacientes existentes (data_nascimento, sexo, nome_mae) ──
      if (updatePacsMap.size > 0) {
        console.log(`[Import] Atualizando ${updatePacsMap.size} pacientes existentes`);
        const entries = Array.from(updatePacsMap.entries());
        for (let i = 0; i < entries.length; i += 50) {
          const batch = entries.slice(i, i + 50);
          await Promise.all(batch.map(([id, data]) =>
            supabase.from('pacientes').update(data).eq('id', id)
          ));
        }
      }

      // ── 4) Montar solicitações ──
      // ── 4b) Buscar solicitações existentes para evitar duplicatas ──
      // Buscar existentes com paginação para evitar o limite de 1000
      let allExistingSols: any[] = [];
      let page = 0;
      const PAGE_SIZE = 1000;
      while (true) {
        const { data: batch } = await supabase
          .from('solicitacoes')
          .select('id, paciente_id, procedimento_id, cid10, data_solicitacao, observacoes, status, data_agendamento, prioridade, cnes_executante, competencia')
          .eq('municipio_id', profile.municipio_id!)
          .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
        if (!batch || batch.length === 0) break;
        allExistingSols = allExistingSols.concat(batch);
        if (batch.length < PAGE_SIZE) break;
        page++;
      }

      const normKey = (v: string) => (v || '').trim().toUpperCase().replace(/\s+/g, ' ');
      const buildDupKey = (pacId: string, procId: string, cid: string, datePart: string, idLocal: string, esp: string) => {
        return `${pacId}|${procId}|${normKey(cid)}|${datePart}|${normKey(idLocal)}|${normKey(esp)}`;
      };

      const existingByKey = new Map<string, any>();
      for (const sol of allExistingSols) {
        const idLocal = sol.observacoes?.match(/ID_LOCAL:\s*([^|]+)/)?.[1] || '';
        const esp = sol.observacoes?.match(/ESP:\s*([^|]+)/)?.[1] || '';
        const datePart = sol.data_solicitacao ? sol.data_solicitacao.substring(0, 10) : '';
        existingByKey.set(buildDupKey(sol.paciente_id, sol.procedimento_id || '', sol.cid10 || '', datePart, idLocal, esp), sol);
        // Compatibilidade com importações anteriores: a especialidade pode ter sido
        // substituída pela descrição SIGTAP. CBO é uma chave mais estável.
        const cbo = sol.observacoes?.match(/CBO:\s*([^|]+)/)?.[1] || '';
        const sigtap = sol.observacoes?.match(/SIGTAP_ORIGINAL:\s*(\d+)/)?.[1] || '';
        if (cbo && sigtap) existingByKey.set(buildDupKey(sol.paciente_id, sigtap, sol.cid10 || '', datePart, idLocal, cbo), sol);
      }
      const seenImportKeys = new Set<string>();
      const updateRows: { id: string; values: Record<string, any> }[] = [];

      const solRows: any[] = [];
      let skippedCount = 0;
      let dupCount = 0;
      const labSkippedCount = importData.length - parsedList.length;

      for (const pr of parsedList) {
        let pacienteId = '';
        // CPF é a identidade primária do paciente; CNS é alternativa quando não há CPF.
        if (pr.cpf) pacienteId = cpfIdx.get(pr.cpf.replace(/\D/g, '')) || '';
        if (!pacienteId && pr.cns) pacienteId = cnsIdx.get(pr.cns.replace(/\D/g, '')) || '';
        // Não associar por nome se houver CPF/CNS informado mas não localizado:
        // homônimos podem receber a solicitação errada.
        if (!pacienteId && !pr.cpf && !pr.cns && pr.nome) pacienteId = nomeIdx.get(pr.nome.toLowerCase()) || '';
        if (!pacienteId) { skippedCount++; continue; }

        // O código SIGTAP informado no CSV é a fonte de verdade para o procedimento.
        // O CBO identifica a especialidade, mas não pode substituir um SIGTAP explícito.
        const sigtapMatch = pr.codigoSigtap && allProcedimentos
          ? allProcedimentos.find(p => p.codigo.replace(/\D/g, '') === pr.codigoSigtap)
          : null;
        let procId: string | null = pr.codigoSigtap
          ? (sigtapMatch?.id ?? null)
          : (pr.procIdFromEsp || null);
        let obsFixed = pr.obs;
        // Preservar o código original para auditoria e futura resolução do catálogo.
        if (pr.codigoSigtap) {
          obsFixed = `SIGTAP_ORIGINAL: ${pr.codigoSigtap} | ${obsFixed}`;
          if (!sigtapMatch) {
            obsFixed = `SIGTAP_NAO_LOCALIZADO: ${pr.codigoSigtap} | ${obsFixed}`;
            console.warn(`[Import] SIGTAP ${pr.codigoSigtap} não encontrado no catálogo; procedimento não associado automaticamente.`);
          }
        }
        // Para consultas médicas genéricas, manter a especialidade derivada do CBO
        // em ESP:; o nome oficial SIGTAP permanece no cadastro de procedimentos.
        // Caso contrário, a descrição genérica apagaria "Consulta em Cardiologia",
        // "Consulta em Neurologia" etc. da visualização pública.
        const consultaGenerica = ['0301010072', '0301010048'].includes(pr.codigoSigtap);
        if (procId && allProcedimentos && !consultaGenerica) {
          const procObj = allProcedimentos.find(p => p.id === procId);
          if (procObj) {
            if (/ESP:\s*[^|]+/.test(obsFixed)) {
              obsFixed = obsFixed.replace(/ESP:\s*[^|]+/, `ESP: ${procObj.descricao} `);
            } else {
              obsFixed = `ESP: ${procObj.descricao} | ${obsFixed}`;
            }
          }
        }

        // Verificar duplicata - chave normalizada (trim + uppercase) para robustez
        const norm = (v: string) => (v || '').trim().toUpperCase().replace(/\s+/g, ' ');
        const idLocal = norm(obsFixed.match(/ID_LOCAL:\s*([^|]+)/)?.[1] || '');
        const espFromObs = norm(obsFixed.match(/ESP:\s*([^|]+)/)?.[1] || '');
        const datePart = pr.dataSol || '';
        const dupKey = buildDupKey(pacienteId, procId || '', norm(pr.cid || ''), datePart, idLocal, espFromObs);
        const cboFromObs = norm(obsFixed.match(/CBO:\s*([^|]+)/)?.[1] || '');
        const stableKey = pr.codigoSigtap && cboFromObs
          ? buildDupKey(pacienteId, pr.codigoSigtap, pr.cid || '', datePart, idLocal, cboFromObs)
          : dupKey;
        if (seenImportKeys.has(stableKey)) { dupCount++; continue; }
        seenImportKeys.add(stableKey);
        const existing = existingByKey.get(stableKey) || existingByKey.get(dupKey);

        let dataAgendamento: string | null = null;
        const agStr = pr.dataExec || pr.dataAut;
        if (agStr && pr.status === 'agendada') {
          dataAgendamento = agStr + 'T12:00:00-03:00';
        }

        const parsedDataSol = pr.dataSol
          ? pr.dataSol + 'T12:00:00-03:00'
          : null;

        const newRow = {
          paciente_id: pacienteId,
          municipio_id: profile.municipio_id!,
          solicitante_id: profile.id,
          cid10: pr.cid || null,
          hipotese_diagnostica: pr.hipotese || null,
          observacoes: obsFixed || null,
          procedimento_id: procId,
          prioridade: pr.prioridade,
          retorno: false,
          cnes_solicitante: pr.cnesSol,
          cnes_executante: pr.cnesExec,
          data_solicitacao: parsedDataSol,
          data_agendamento: dataAgendamento,
          status: pr.status,
          competencia: pr.competencia,
        };
        if (existing?.id) {
          // Ausência de agendamento no novo arquivo NÃO cancela o agendamento anterior.
          // Status concluído/cancelado não deve regredir automaticamente por exportação parcial.
          const terminal = ['realizada', 'cancelada'];
          const regressao = terminal.includes(existing.status) && !terminal.includes(pr.status);
          const agendamentoAnterior = existing.data_agendamento || null;
          const statusAtualizado = regressao
            ? existing.status
            : (existing.status === 'agendada' && pr.status === 'pendente' && !dataAgendamento
              ? existing.status : pr.status);
          const values: Record<string, any> = {};
          if (statusAtualizado !== existing.status) values.status = statusAtualizado;
          if (dataAgendamento && dataAgendamento !== agendamentoAnterior) values.data_agendamento = dataAgendamento;
          if (obsFixed && obsFixed !== existing.observacoes) values.observacoes = obsFixed;
          if (pr.prioridade && pr.prioridade !== existing.prioridade) values.prioridade = pr.prioridade;
          if (pr.cnesExec && pr.cnesExec !== existing.cnes_executante) values.cnes_executante = pr.cnesExec;
          if (pr.competencia && pr.competencia !== existing.competencia) values.competencia = pr.competencia;
          if (procId && procId !== existing.procedimento_id) values.procedimento_id = procId;
          if (Object.keys(values).length > 0) updateRows.push({ id: existing.id, values });
        } else {
          solRows.push(newRow);
          existingByKey.set(stableKey, { id: null });
        }
      }

      if (dupCount > 0) console.log(`[Import] ${dupCount} duplicatas ignoradas`);
      if (labSkippedCount > 0) console.log(`[Import] ${labSkippedCount} exames laboratoriais ignorados`);
      console.log(`[Import] ${solRows.length} solicitações prontas, ${skippedCount} pulados, ${dupCount} duplicatas, ${labSkippedCount} lab ignorados, ${createdPacientes} pacientes criados`);

      if (solRows.length === 0 && updateRows.length === 0) {
        toast({ title: dupCount > 0 ? 'Todos já importados' : 'Nenhum registro importado', description: dupCount > 0 ? `${dupCount} registros já existem no sistema.` : `${skippedCount} registros não puderam ser associados.`, variant: dupCount > 0 ? 'default' : 'destructive' });
        setImporting(false);
        return;
      }

      // ── 5) Atualizar registros já importados, sem recriar solicitações ──
      for (const item of updateRows) {
        const { error } = await supabase.from('solicitacoes').update(item.values).eq('id', item.id).eq('municipio_id', profile.municipio_id!);
        if (error) throw error;
      }

      // ── 5b) Inserir solicitações novas em lotes de 500 ──
      for (let i = 0; i < solRows.length; i += 500) {
        const batch = solRows.slice(i, i + 500);
        const { error } = await supabase.from('solicitacoes').insert(batch);
        if (error) throw error;
      }

      // ── 6) Atualizar posto_id dos pacientes baseado no CNES solicitante ──
      const postosCnesMap = new Map<string, string>();
      (postos ?? []).forEach(p => { if (p.cnes) postosCnesMap.set(p.cnes, p.id); });
      
      const pacientePostoUpdates: { id: string; posto_id: string }[] = [];
      for (const sr of solRows) {
        if (sr.cnes_solicitante && postosCnesMap.has(sr.cnes_solicitante)) {
          pacientePostoUpdates.push({
            id: sr.paciente_id,
            posto_id: postosCnesMap.get(sr.cnes_solicitante)!,
          });
        }
      }
      // Deduplica por paciente (último CNES ganha)
      const uniqueUpdates = new Map<string, string>();
      pacientePostoUpdates.forEach(u => uniqueUpdates.set(u.id, u.posto_id));
      
      for (const [pacId, postoId] of uniqueUpdates) {
        await supabase.from('pacientes').update({ posto_id: postoId }).eq('id', pacId);
      }
      if (uniqueUpdates.size > 0) console.log(`[Import] ${uniqueUpdates.size} pacientes vinculados ao posto de saúde`);

      queryClient.invalidateQueries({ queryKey: ['solicitacoes'] });
      queryClient.invalidateQueries({ queryKey: ['pacientes'] });
      queryClient.invalidateQueries({ queryKey: ['pacientes-select'] });
      const parts = [`${solRows.length} novas`, `${updateRows.length} atualizadas`];
      if (dupCount > 0) parts.push(`${dupCount} duplicatas ignoradas`);
      if (labSkippedCount > 0) parts.push(`${labSkippedCount} exames laboratoriais filtrados`);
      if (createdPacientes > 0) parts.push(`${createdPacientes} pacientes criados`);
      toast({ title: `Importação concluída!`, description: parts.join(', ') + '.' });
      setShowImport(false);
      setImportData([]);
      setImportFileName('');
    } catch (err: any) {
      console.error('[Import] Erro:', err);
      toast({ title: 'Erro na importação', description: err.message, variant: 'destructive' });
    } finally {
      setImporting(false);
    }
  };

  const hasDuplicados = procItems.some(p => p.duplicado);


  // ── Render ──
  return (
    <div className="p-3 md:p-6 space-y-4 md:space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-foreground flex items-center gap-2">
            <ClipboardList className="w-5 h-5 md:w-6 md:h-6 text-primary" /> Solicitações de Regulação
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">{data?.count ?? 0} solicitações encontradas</p>
        </div>
        <div className="flex gap-2">
          <input type="file" ref={fileInputRef} accept=".xlsx,.xls,.csv" className="hidden" onChange={handleFileUpload} />
          <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} className="gap-2 text-xs md:text-sm">
            <Upload className="w-4 h-4" /> <span className="hidden sm:inline">Importar</span> Excel
          </Button>
          <Button size="sm" onClick={() => handleOpen()} className="gradient-primary text-primary-foreground gap-2 text-xs md:text-sm">
            <Plus className="w-4 h-4" /> Nova Solicitação
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="shadow-card border-border">
        <CardContent className="p-3 md:p-4 flex flex-col sm:flex-row flex-wrap gap-2 md:gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Buscar por nome, CPF, protocolo..." className="pl-9" value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} />
          </div>
          <div className="flex gap-2 flex-wrap">
            <Select value={filterStatus} onValueChange={v => { setFilterStatus(v); setPage(0); }}>
              <SelectTrigger className="w-36 md:w-44"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos os status</SelectItem>
                {Object.entries(statusConfig).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterPrioridade} onValueChange={v => { setFilterPrioridade(v); setPage(0); }}>
              <SelectTrigger className="w-36 md:w-44"><SelectValue placeholder="Prioridade" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todas prioridades</SelectItem>
                {Object.entries(prioridadeConfig).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 h-10"
              onClick={() => { setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc'); setPage(0); }}
            >
              {sortOrder === 'desc' ? <ArrowDown className="w-4 h-4" /> : <ArrowUp className="w-4 h-4" />}
              <span className="hidden sm:inline">{sortOrder === 'desc' ? 'Mais recente' : 'Mais antiga'}</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card className="shadow-card border-border overflow-hidden">
        <CardContent className="p-0 overflow-x-auto">
          <Table className="min-w-[900px]">
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead>Protocolo</TableHead>
                <TableHead>Paciente</TableHead>
                <TableHead>Especialidade / Exame</TableHead>
                <TableHead>Prioridade</TableHead>
                <TableHead>Retorno</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Solicitação</TableHead>
                <TableHead>Agendamento</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={i}>{Array.from({ length: 9 }).map((_, j) => <TableCell key={j}><div className="h-4 bg-muted rounded animate-pulse" /></TableCell>)}</TableRow>
                ))
              ) : data?.data?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-12 text-muted-foreground">
                    <ClipboardList className="w-10 h-10 mx-auto mb-3 opacity-30" />
                    <p>Nenhuma solicitação encontrada.</p>
                  </TableCell>
                </TableRow>
              ) : data?.data?.map(sol => {
                const pConf = prioridadeConfig[sol.prioridade as Prioridade] ?? prioridadeConfig.prioritario;
                const sConf = statusConfig[sol.status] ?? statusConfig['pendente'];
                const StatusIcon = sConf.icon;
                const procLabel = getProcLabel(sol);
                const opts = statusOptions(sol);

                return (
                  <TableRow key={sol.id} className="hover:bg-muted/30 transition-colors">
                    <TableCell>
                      <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-primary">
                        <Hash className="w-3 h-3" />{sol.protocolo ?? 'Gerando...'}
                      </div>
                    </TableCell>
                    <TableCell className="font-medium">{getPacienteName(sol)}</TableCell>
                    <TableCell className="text-xs max-w-[160px]">
                      {procLabel ? <span className="truncate block" title={procLabel}>{procLabel}</span> : <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${pConf.className}`}>
                        {pConf.emoji} {pConf.label}
                      </span>
                    </TableCell>
                    <TableCell>
                      {sol.retorno ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-accent text-accent-foreground border border-border">
                          <RefreshCw className="w-3 h-3" /> Retorno
                        </span>
                      ) : <span className="text-muted-foreground text-xs">—</span>}
                    </TableCell>
                    <TableCell>
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${sConf.className}`}>
                        <StatusIcon className="w-3 h-3" />{sConf.label}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                      {sol.data_solicitacao ? fmtDate(sol.data_solicitacao) : '—'}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                      {sol.data_agendamento ? fmtDate(sol.data_agendamento) : '—'}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        {/* Status selector — "Realizada" só na Fila de Regulação */}
                        {sol.status !== 'realizada' ? (
                          <Select
                            value={sol.status}
                            onValueChange={v => handleStatusSelect(sol, v as Status)}
                          >
                            <SelectTrigger className="h-7 w-32 text-xs"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {opts.map(k => (
                                <SelectItem key={k} value={k} className="text-xs">
                                  {statusConfig[k].label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${sConf.className}`}>
                            <StatusIcon className="w-3 h-3" />{sConf.label}
                          </span>
                        )}

                        {sol.protocolo && (
                          <ProtocoloImpressao
                            protocolo={sol.protocolo}
                            pacienteNome={getPacienteName(sol)}
                            procedimento={procLabel ?? undefined}
                            prioridade={sol.prioridade}
                            dataSolicitacao={sol.data_solicitacao}
                            tipo="solicitacao"
                          />
                        )}
                        {sol.status === 'agendada' && (() => {
                          const link = gerarLinkWhatsApp(sol);
                          return link ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 w-8 p-0 text-green-600 hover:text-green-700 hover:bg-green-50"
                              onClick={() => window.open(link, '_blank')}
                              title="Enviar agendamento via WhatsApp"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </Button>
                          ) : null;
                        })()}
                        <Button size="sm" variant="ghost" onClick={() => handleOpen(sol)} className="h-8 w-8 p-0">
                          <Edit className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
        {totalPages > 1 && (
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 px-3 md:px-4 py-3 border-t border-border">
            <p className="text-xs sm:text-sm text-muted-foreground">Página {page + 1} de {totalPages} · {data?.count} registros</p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}><ChevronLeft className="w-4 h-4" /></Button>
              <Button variant="outline" size="sm" disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)}><ChevronRight className="w-4 h-4" /></Button>
            </div>
          </div>
        )}
      </Card>

      {/* ── Form Dialog ── */}
      <Dialog open={showForm} onOpenChange={open => !open && handleClose()}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Editar Solicitação' : 'Nova Solicitação de Regulação'}</DialogTitle>
          </DialogHeader>

          <form onSubmit={e => { e.preventDefault(); if (form.paciente_id) createMutation.mutate(); }} className="space-y-4">

            {/* Paciente */}
            <div className="relative">
              <Label>Paciente *</Label>
              <div className="relative">
                <Input
                  placeholder="Digite o nome do paciente..."
                  value={pacienteSearch}
                  onChange={e => {
                    setPacienteSearch(e.target.value);
                    if (!e.target.value.trim()) setForm(f => ({ ...f, paciente_id: '' }));
                    setShowPacienteList(true);
                  }}
                  onFocus={() => setShowPacienteList(true)}
                />
                {form.paciente_id && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-1 top-1/2 -translate-y-1/2 h-6 w-6 p-0"
                    onClick={() => { setPacienteSearch(''); setForm(f => ({ ...f, paciente_id: '' })); }}
                  >
                    <X className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>
              {showPacienteList && pacienteSearch.trim().length >= 2 && (
                <div className="absolute z-50 mt-1 max-h-48 w-full overflow-y-auto rounded-md border border-border bg-popover shadow-md">
                  {filteredPacientes.length === 0 ? (
                    <div className="p-3 text-sm text-muted-foreground text-center">Nenhum paciente encontrado</div>
                  ) : (
                    filteredPacientes.slice(0, 30).map(p => (
                      <button
                        key={p.id}
                        type="button"
                        className={`w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors ${form.paciente_id === p.id ? 'bg-primary/10 font-semibold' : ''}`}
                        onClick={() => {
                          setForm(f => ({ ...f, paciente_id: p.id }));
                          setPacienteSearch(p.nome + (p.cpf ? ` · CPF: ${p.cpf}` : ''));
                          setShowPacienteList(false);
                        }}
                      >
                        {p.nome}{p.cpf ? <span className="text-muted-foreground"> · CPF: {p.cpf}</span> : ''}{p.cns ? <span className="text-muted-foreground"> · CNS: {p.cns}</span> : ''}
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* ── Procedimentos ── */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <Label>
                  {editing ? 'Procedimento SIGTAP' : 'Procedimentos SIGTAP'}
                  {!editing && <span className="ml-2 text-xs font-normal text-muted-foreground">— cada um gera uma solicitação separada</span>}
                </Label>
              </div>

              {editing && editingProc && (
                <div className="flex items-center gap-2 mb-2 p-2.5 rounded-lg border border-border bg-muted/30">
                  <Stethoscope className="w-4 h-4 text-primary flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-mono font-semibold text-primary">{editingProc.codigo}</p>
                    <p className="text-sm truncate">{editingProc.descricao}</p>
                  </div>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setEditingProc(null)} className="h-7 w-7 p-0"><X className="w-3.5 h-3.5" /></Button>
                </div>
              )}

              {/* Busca autocomplete */}
              <div className="relative">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="Buscar por código ou descrição (ex: 0101, consulta)..."
                    className="pl-9"
                    value={procSearch}
                    onChange={e => { setProcSearch(e.target.value); setShowProcSearch(true); }}
                    onFocus={() => setShowProcSearch(true)}
                  />
                </div>
                {showProcSearch && procSearch.length >= 2 && (
                  <div className="absolute z-50 w-full mt-1 border border-border rounded-lg bg-card shadow-lg max-h-52 overflow-y-auto">
                    {!procedimentos || procedimentos.length === 0 ? (
                      <div className="p-3 text-sm text-muted-foreground text-center">Nenhum procedimento encontrado. Importe pelo menu Procedimentos.</div>
                    ) : procedimentos.map(proc => {
                      const jaAdicionado = procItems.some(p => p.proc?.id === proc.id);
                      const isDup = (solsPaciente ?? []).some(s => s.procedimento_id === proc.id);
                      return (
                        <button
                          key={proc.id}
                          type="button"
                          disabled={jaAdicionado}
                          className="w-full text-left p-3 hover:bg-muted/50 transition-colors border-b border-border last:border-0 disabled:opacity-50 disabled:cursor-not-allowed"
                          onClick={() => adicionarProc(proc)}
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-primary bg-primary/10 px-1.5 py-0.5 rounded">{proc.codigo}</span>
                            <span className="text-sm flex-1">{proc.descricao}</span>
                            {jaAdicionado && <Badge variant="outline" className="text-xs">Adicionado</Badge>}
                            {isDup && !jaAdicionado && (
                              <Badge variant="outline" className="text-xs text-foreground border-border bg-muted gap-1">
                                <AlertTriangle className="w-3 h-3" /> Duplicado
                              </Badge>
                            )}
                          </div>
                          {proc.complexidade && <p className="text-xs text-muted-foreground mt-0.5">{proc.complexidade}</p>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Lista de procedimentos adicionados (modo criação) */}
              {!editing && procItems.length > 0 && (
                <div className="space-y-2 mt-3">
                  {procItems.map((item, idx) => (
                    <div key={item.proc?.id} className={`rounded-lg border p-3 space-y-2.5 ${item.duplicado ? 'border-destructive/30 bg-destructive/5' : 'border-border bg-muted/20'}`}>
                      {item.duplicado && (
                        <div className="flex items-center gap-2 text-xs text-destructive font-medium">
                          <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                          Este procedimento já possui solicitação ativa para este paciente.
                        </div>
                      )}
                      <div className="flex items-start gap-2">
                        <span className="text-xs text-muted-foreground w-5 text-center font-semibold mt-0.5">{idx + 1}</span>
                        <Stethoscope className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-mono font-semibold text-primary">{item.proc?.codigo}</p>
                          <p className="text-sm truncate">{item.proc?.descricao}</p>
                          {item.proc?.complexidade && <p className="text-xs text-muted-foreground">{item.proc.complexidade}</p>}
                        </div>
                        <Button type="button" size="sm" variant="ghost" onClick={() => removerProc(item.proc?.id!)} className="h-7 w-7 p-0 text-destructive hover:text-destructive flex-shrink-0">
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                      <div className="flex items-center gap-4 pl-7">
                        <div className="flex items-center gap-2">
                          <Label className="text-xs whitespace-nowrap">Prioridade</Label>
                          <Select value={item.prioridade} onValueChange={(v: Prioridade) => updateProcItem(item.proc?.id!, { prioridade: v })}>
                            <SelectTrigger className="h-7 w-36 text-xs"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {Object.entries(prioridadeConfig).map(([k, v]) => (
                                <SelectItem key={k} value={k} className="text-xs">{v.emoji} {v.label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="flex items-center gap-2">
                          <Switch
                            id={`retorno-${item.proc?.id}`}
                            checked={item.retorno}
                            onCheckedChange={checked => updateProcItem(item.proc?.id!, { retorno: checked })}
                            className="scale-90"
                          />
                          <Label htmlFor={`retorno-${item.proc?.id}`} className="text-xs cursor-pointer flex items-center gap-1">
                            <RefreshCw className="w-3 h-3 text-primary" /> Retorno
                          </Label>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Prioridade + Retorno na edição */}
              {editing && (
                <div className="flex items-center gap-4 mt-3 p-3 rounded-lg border border-border bg-muted/20">
                  <div className="flex items-center gap-2 flex-1">
                    <Label className="text-xs whitespace-nowrap">Prioridade</Label>
                    <Select value={editingPrioridade} onValueChange={(v: Prioridade) => setEditingPrioridade(v)}>
                      <SelectTrigger className="h-8 flex-1 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {Object.entries(prioridadeConfig).map(([k, v]) => (
                          <SelectItem key={k} value={k} className="text-xs">{v.emoji} {v.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch id="retorno-edit" checked={editingRetorno} onCheckedChange={setEditingRetorno} className="scale-90" />
                    <Label htmlFor="retorno-edit" className="text-xs cursor-pointer flex items-center gap-1">
                      <RefreshCw className="w-3 h-3 text-primary" /> Retorno
                    </Label>
                  </div>
                </div>
              )}

              <p className="text-xs text-muted-foreground mt-1">
                {editing ? 'Selecione o procedimento, prioridade e se é retorno.' : 'Adicione procedimentos. Configure prioridade e retorno individualmente.'}
              </p>
            </div>

            {hasDuplicados && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-sm text-destructive">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>Há procedimentos com solicitação ativa para este paciente. Verifique antes de confirmar.</span>
              </div>
            )}

            {/* ── Origem / Destino (e-SUS Regulação) ── */}
            <div className="space-y-3 p-3 rounded-lg border border-border bg-muted/20">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5" /> Dados para e-SUS Regulação
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Posto de Origem (Solicitante)</Label>
                  <Select value={form.posto_origem_id} onValueChange={v => {
                    const posto = postos?.find(p => p.id === v);
                    setForm(f => ({ ...f, posto_origem_id: v, cnes_solicitante: posto?.cnes ?? f.cnes_solicitante }));
                  }}>
                    <SelectTrigger className="h-9"><SelectValue placeholder="Selecionar posto..." /></SelectTrigger>
                    <SelectContent>
                      {postos?.map(p => <SelectItem key={p.id} value={p.id}>{p.nome}{p.cnes ? ` · ${p.cnes}` : ''}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Unidade de Destino (Executante)</Label>
                  <Select value={form.unidade_destino_id} onValueChange={v => {
                    const unid = unidades?.find(u => u.id === v);
                    setForm(f => ({ ...f, unidade_destino_id: v, cnes_executante: unid?.cnes ?? f.cnes_executante }));
                  }}>
                    <SelectTrigger className="h-9"><SelectValue placeholder="Selecionar unidade..." /></SelectTrigger>
                    <SelectContent>
                      {unidades?.map(u => <SelectItem key={u.id} value={u.id}>{u.nome}{u.cnes ? ` · ${u.cnes}` : ''}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <Label className="text-xs">CNES Solicitante</Label>
                  <Input placeholder="0000000" value={form.cnes_solicitante} onChange={e => setForm(f => ({ ...f, cnes_solicitante: e.target.value }))} maxLength={7} className="h-9 font-mono text-xs" />
                </div>
                <div>
                  <Label className="text-xs">CNES Executante</Label>
                  <Input placeholder="0000000" value={form.cnes_executante} onChange={e => setForm(f => ({ ...f, cnes_executante: e.target.value }))} maxLength={7} className="h-9 font-mono text-xs" />
                </div>
                <div>
                  <Label className="text-xs">Competência (AAAAMM)</Label>
                  <Input placeholder="202603" value={form.competencia} onChange={e => setForm(f => ({ ...f, competencia: e.target.value }))} maxLength={6} className="h-9 font-mono text-xs" />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="cid10">CID-10</Label>
                <Input id="cid10" placeholder="Ex: J18.9" value={form.cid10} onChange={e => setForm(f => ({ ...f, cid10: e.target.value.toUpperCase() }))} />
              </div>
              <div>
                <Label htmlFor="hipotese">Hipótese Diagnóstica</Label>
                <Input id="hipotese" placeholder="Ex: Pneumonia" value={form.hipotese_diagnostica} onChange={e => setForm(f => ({ ...f, hipotese_diagnostica: e.target.value }))} />
              </div>
            </div>

            <section className="border p-3 space-y-3">
              <h3 className="font-semibold">Dados para integração RNDS / RIRA</h3>
              <p className="text-xs text-muted-foreground">Informe os dados confirmados. Campos ausentes serão pendências de integração; não atribua códigos por suposição.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div><Label>Modalidade assistencial</Label><Select value={form.modalidade_assistencial || 'nao_informado'} onValueChange={v=>setForm(f=>({...f,modalidade_assistencial:v==='nao_informado'?'':v}))}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="nao_informado">Não informado</SelectItem><SelectItem value="04">04 — Atenção hospitalar</SelectItem><SelectItem value="09">09 — Assistência ambulatorial</SelectItem></SelectContent></Select></div>
                <div><Label>Caráter da solicitação</Label><Select value={form.carater_solicitacao || 'nao_informado'} onValueChange={v=>setForm(f=>({...f,carater_solicitacao:v==='nao_informado'?'':v}))}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="nao_informado">Não informado</SelectItem><SelectItem value="routine">Eletivo</SelectItem><SelectItem value="urgent">Urgência</SelectItem></SelectContent></Select></div>
                <div><Label>CBO executante (6 dígitos)</Label><Input value={form.cbo_executante} maxLength={6} pattern="[0-9]{6}" inputMode="numeric" onChange={e=>setForm(f=>({...f,cbo_executante:e.target.value.replace(/[^0-9]/g,'')}))}/></div>
                <div><Label>CIAP-2 (alternativa ao CID)</Label><Input value={form.ciap2} maxLength={3} pattern="[A-Z][0-9]{2}" onChange={e=>setForm(f=>({...f,ciap2:e.target.value.toUpperCase()}))}/></div>
                <div><Label>CNES regulador (7 dígitos)</Label><Input value={form.cnes_regulador} maxLength={7} pattern="[0-9]{7}" inputMode="numeric" onChange={e=>setForm(f=>({...f,cnes_regulador:e.target.value.replace(/[^0-9]/g,'')}))}/></div>
              </div>
            </section>
            <div>
              <Label htmlFor="obs">Observações</Label>
              <Textarea id="obs" rows={2} placeholder="Informações adicionais..." value={form.observacoes} onChange={e => setForm(f => ({ ...f, observacoes: e.target.value }))} />
            </div>

            {!editing && procItems.length > 1 && (
              <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 text-sm text-primary">
                <strong>{procItems.length} solicitações</strong> serão criadas, uma para cada procedimento, cada uma com seu próprio protocolo.
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleClose}>Cancelar</Button>
              <Button type="submit" className="gradient-primary text-primary-foreground" disabled={createMutation.isPending || !form.paciente_id}>
                {createMutation.isPending ? 'Salvando...' : editing ? 'Atualizar' : procItems.length > 1 ? `Criar ${procItems.length} Solicitações` : 'Criar Solicitação'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Status Change Modal ── */}
      <Dialog open={!!statusChange} onOpenChange={open => { if (!open) { setStatusChange(null); setCancelMotivo(''); setAgendamentoData(''); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {statusChange?.novoStatus === 'cancelada' && 'Cancelar Solicitação'}
              {statusChange?.novoStatus === 'agendada' && 'Agendar Solicitação'}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {statusChange?.novoStatus === 'cancelada' && (
              <div className="space-y-2">
                <Label htmlFor="motivo-cancel">Motivo do cancelamento *</Label>
                <Textarea
                  id="motivo-cancel"
                  rows={4}
                  placeholder="Descreva o motivo do cancelamento..."
                  value={cancelMotivo}
                  onChange={e => setCancelMotivo(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">O motivo ficará registrado nas observações da solicitação.</p>
              </div>
            )}

            {statusChange?.novoStatus === 'agendada' && (
              <div className="space-y-2">
                <Label htmlFor="data-agendamento">Data do agendamento *</Label>
                <Input
                  id="data-agendamento"
                  type="date"
                  value={agendamentoData}
                  onChange={e => setAgendamentoData(e.target.value)}
                  min={new Date().toISOString().split('T')[0]}
                />
                <p className="text-xs text-muted-foreground">
                  A opção "Realizada" ficará disponível a partir desta data.
                  {statusChange?.sol?.data_agendamento && ' Você pode corrigir a data se necessário.'}
                </p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => { setStatusChange(null); setCancelMotivo(''); setAgendamentoData(''); }}>
              Voltar
            </Button>
            <Button
              onClick={confirmStatusChange}
              disabled={updateStatusMutation.isPending}
              className={statusChange?.novoStatus === 'cancelada' ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90' : 'gradient-primary text-primary-foreground'}
            >
              {updateStatusMutation.isPending ? 'Salvando...' : statusChange?.novoStatus === 'cancelada' ? 'Confirmar Cancelamento' : 'Confirmar Agendamento'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Import Excel Dialog ── */}
      <Dialog open={showImport} onOpenChange={open => { if (!open) { setShowImport(false); setImportData([]); setImportFileName(''); } }}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-primary" /> Importar Solicitações do Excel
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="p-3 rounded-lg bg-muted/50 border border-border">
              <p className="text-sm font-medium flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-primary" /> {importFileName}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {importData.length} registros encontrados no arquivo
              </p>
            </div>

            <div className="text-xs text-muted-foreground space-y-1 p-3 rounded-lg bg-primary/5 border border-primary/20">
              <p className="font-medium text-primary">Compatível com CSV extraído das Filas Eletivas e-SUS (delimitador ;)</p>
              <p>• <strong>NU_CPF_PACIENTE / NU_CNS_PACIENTE:</strong> CPF ou CNS do paciente — obrigatório</p>
              <p>• <strong>CO_PROCEDIMENTO:</strong> Código SIGTAP do procedimento</p>
              <p>• <strong>CO_CID:</strong> Código CID-10</p>
              <p>• <strong>CO_CARATER_SOLICITACAO:</strong> 1 = Eletivo, 2 = Urgência</p>
              <p>• <strong>CO_STATUS / NO_STATUS:</strong> 1=Pendente, 2=Agendada, 3=Cancelada, 5=Atendido</p>
              <p>• <strong>CO_CNES_SOLICITANTE / CO_CNES_EXECUTANTE:</strong> CNES (7 dígitos)</p>
              <p>• <strong>DT_SOLICITACAO / DT_AUTORIZACAO / DT_EXECUCAO:</strong> Data (DD/MM/YYYY, DD-MM-YYYY ou YYYY-MM-DD)</p>
              <p className="mt-1 text-muted-foreground">Também aceita o formato antigo (DOCUMENTO_PACIENTE, CODIGO_SIGTAP) e arquivos Excel (.xlsx).</p>
            </div>

            {importData.length > 0 && (() => {
              // Resolve: convert DS_CBO_OCUPACAO to matching procedure name, fallback to raw CBO or SIGTAP
              const CBO_KW_PREVIEW: Record<string, string[]> = {
                'angiolog': ['angiolog','vascular'], 'cardiolog': ['cardiolog'], 'dermatolog': ['dermatolog'],
                'endocrinolog': ['endocrinolog'], 'gastroenterolog': ['gastroenterolog','gastro'],
                'ginecolog': ['ginecolog'], 'neurolog': ['neurolog'], 'oftalmolog': ['oftalmolog'],
                'ortoped': ['ortoped','traumatolog'], 'otorrinolaring': ['otorrinolaring','otorrino'],
                'pneumolog': ['pneumolog'], 'proctolog': ['proctolog','coloproctolog'],
                'psiquiatr': ['psiquiatr'], 'reumatolog': ['reumatolog'], 'urolog': ['urolog'],
                'cirurg': ['cirurg'], 'fisioter': ['fisioter','fisiatri'], 'fonoaudi': ['fonoaudi'],
                'psicolog': ['psicolog'], 'nutrici': ['nutrici','nutricao'], 'nefrol': ['nefrol'],
                'hematolog': ['hematolog'], 'oncolog': ['oncolog'], 'pediatr': ['pediatr'],
                'mastolog': ['mastolog'], 'geriatr': ['geriatr'], 'infectolog': ['infectolog'],
              };
              const convertPreview = (cboName: string): string => {
                if (!cboName || !allProcedimentos?.length) return cboName;
                const norm = cboName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
                let kws: string[] = [];
                for (const [k, v] of Object.entries(CBO_KW_PREVIEW)) {
                  if (norm.includes(k.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))) { kws = v; break; }
                }
                if (!kws.length) kws = norm.replace(/medico|de|e|do|da|em/gi,'').trim().split(/\s+/).filter(w => w.length > 3);
                if (!kws.length) return cboName;
                for (const proc of allProcedimentos) {
                  const d = proc.descricao.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
                  for (const kw of kws) { if (d.includes(kw.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))) return proc.descricao; }
                }
                return cboName;
              };
              const resolveProc = (row: Record<string, string>) => {
                const cbo = String(row['DS_CBO_OCUPACAO'] || '').trim();
                const code = String(row['CO_PROCEDIMENTO'] || row['CODIGO_SIGTAP'] || '').replace(/\D/g, '');
                const found = code && allProcedimentos?.find(p => p.codigo.replace(/\D/g, '') === code);
                if (code === '0301010072' && cbo) return convertPreview(cbo);
                if (found) return found.descricao;
                return code ? `SIGTAP ${code} (não cadastrado)` : (cbo ? convertPreview(cbo) : '—');
              };
              const resolveStatus = (row: Record<string, string>) => {
                const st = String(row['CO_STATUS'] || row['NO_STATUS'] || '1');
                if (st === '1' || st.toLowerCase().includes('pendente')) return 'Pendente';
                if (st === '2' || st.toLowerCase().includes('agendad')) return 'Agendada';
                if (['3','4','7'].includes(st) || st.toLowerCase().includes('cancel')) return 'Cancelada';
                if (st === '5' || st.toLowerCase().includes('realiz')) return 'Realizada';
                if (st === '6') return 'Ausência (registrada como cancelada)';
                return st;
              };
              const resolveCarater = (row: Record<string, string>) => {
                const c = String(row['CO_CARATER_SOLICITACAO'] || row['NO_CARATER_SOLICITACAO'] || '');
                if (c === '1' || c.toLowerCase().includes('eletiv')) return 'Eletivo';
                if (c === '2' || c.toLowerCase().includes('urgên') || c.toLowerCase().includes('urgente') || c.toLowerCase().includes('priorit')) return 'Prioritário';
                return c || 'Eletivo';
              };

              return (
                <div className="border border-border rounded-lg overflow-hidden">
                  <div className="overflow-x-auto max-h-[300px]">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/40">
                          <TableHead className="text-xs">#</TableHead>
                          <TableHead className="text-xs whitespace-nowrap">Paciente</TableHead>
                          <TableHead className="text-xs whitespace-nowrap">CPF</TableHead>
                          <TableHead className="text-xs whitespace-nowrap">Especialidade / Exame</TableHead>
                          <TableHead className="text-xs whitespace-nowrap">CID</TableHead>
                          <TableHead className="text-xs whitespace-nowrap">Caráter</TableHead>
                          <TableHead className="text-xs whitespace-nowrap">Data Solic.</TableHead>
                          <TableHead className="text-xs whitespace-nowrap">Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {importData.slice(0, 30).map((row, idx) => (
                          <TableRow key={idx}>
                            <TableCell className="text-xs text-muted-foreground">{idx + 1}</TableCell>
                            <TableCell className="text-xs font-medium max-w-[160px] truncate">{row['NO_PACIENTE'] || row['Nome'] || row['NOME'] || '—'}</TableCell>
                            <TableCell className="text-xs font-mono">{row['NU_CPF_PACIENTE'] || row['CPF'] || '—'}</TableCell>
                            <TableCell className="text-xs max-w-[220px] truncate" title={resolveProc(row)}>
                              {resolveProc(row)}
                            </TableCell>
                            <TableCell className="text-xs font-mono">{row['CO_CID'] || row['CID10'] || '—'}</TableCell>
                            <TableCell className="text-xs">{resolveCarater(row)}</TableCell>
                            <TableCell className="text-xs">{row['DT_SOLICITACAO'] || row['DATA_SOLICITACAO'] || '—'}</TableCell>
                            <TableCell className="text-xs">{resolveStatus(row)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                  {importData.length > 30 && (
                    <p className="text-xs text-muted-foreground p-2 text-center border-t border-border">
                      Mostrando 30 de {importData.length} registros
                    </p>
                  )}
                </div>
              );
            })()}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowImport(false); setImportData([]); setImportFileName(''); }}>
              Cancelar
            </Button>
            <Button
              onClick={handleImportConfirm}
              disabled={importing || importData.length === 0}
              className="gradient-primary text-primary-foreground gap-2"
            >
              {importing ? 'Importando...' : `Importar ${importData.length} Registros`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
