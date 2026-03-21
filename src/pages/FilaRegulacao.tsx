import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow
} from '@/components/ui/table';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { fmtDate } from '@/lib/dateUtils';
import {
  ListOrdered, AlertCircle, Clock, Activity, CheckCircle2, CalendarDays, Hash, Search, Stethoscope, ArrowUp, ArrowDown
} from 'lucide-react';
import { Input } from '@/components/ui/input';

type Prioridade = 'prioritario' | 'eletivo';
type StatusSol = 'pendente' | 'cancelada' | 'agendada' | 'realizada';

interface Solicitacao {
  id: string;
  protocolo: string | null;
  prioridade: Prioridade;
  status: StatusSol;
  data_agendamento: string | null;
  data_solicitacao: string | null;
  paciente_id: string;
  procedimento_id: string | null;
  observacoes: string | null;
  municipio_id: string;
}

interface Paciente { id: string; nome: string; }
interface Procedimento { id: string; codigo: string; descricao: string; }

const prioridadeConfig = {
  prioritario: { label: 'Prioritário', className: 'bg-accent text-accent-foreground border border-border', emoji: '🟡', order: 1 },
  eletivo:     { label: 'Eletivo',     className: 'bg-primary/10 text-primary border border-primary/20', emoji: '🔵', order: 2 },
};

function todayBrasilia(): string {
  return new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
    .split('/').reverse().join('-');
}

export default function FilaRegulacao() {
  const { isEnfermeiro } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [filterPrioridade, setFilterPrioridade] = useState<string>('todos');
  const [filterEspecialidade, setFilterEspecialidade] = useState<string>('todos');
  const [searchText, setSearchText] = useState('');
  const [filterView, setFilterView] = useState<'fila' | 'agendadas'>('fila');
  const [confirmRealizadaId, setConfirmRealizadaId] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // ── Solicitações pendentes (Fila) ──
  const { data: solsPendentes, isLoading: loadingPendentes } = useQuery({
    queryKey: ['fila-pendentes', filterPrioridade],
    queryFn: async () => {
      let q = supabase
        .from('solicitacoes')
        .select('*, pacientes(nome), procedimentos(codigo, descricao)')
        .eq('status', 'pendente');
      if (filterPrioridade !== 'todos') q = q.eq('prioridade', filterPrioridade as Prioridade);
      q = q.order('data_solicitacao', { ascending: true });
      const { data, error } = await q;
      if (error) throw error;
      return data as any[];
    },
  });

  // ── Solicitações agendadas ──
  const { data: solsAgendadas, isLoading: loadingAgendadas } = useQuery({
    queryKey: ['solicitacoes-agendadas'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('solicitacoes')
        .select('*, pacientes(nome), procedimentos(codigo, descricao)')
        .eq('status', 'agendada')
        .order('data_agendamento', { ascending: true });
      if (error) throw error;
      return data as any[];
    },
  });

  const { data: pacientes } = useQuery({
    queryKey: ['pacientes-select'],
    queryFn: async () => {
      const { data } = await supabase.from('pacientes').select('id, nome').eq('ativo', true).order('nome').limit(500);
      return (data ?? []) as Paciente[];
    },
  });

  const { data: procedimentos } = useQuery({
    queryKey: ['procedimentos-all'],
    queryFn: async () => {
      const { data } = await supabase.from('procedimentos').select('id, codigo, descricao').eq('ativo', true);
      return (data ?? []) as Procedimento[];
    },
  });

  // ── Mutation: marcar como realizada ──
  const realizadaMutation = useMutation({
    mutationFn: async (solId: string) => {
      const { error } = await supabase
        .from('solicitacoes')
        .update({ status: 'realizada' })
        .eq('id', solId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['solicitacoes-agendadas'] });
      queryClient.invalidateQueries({ queryKey: ['solicitacoes'] });
      toast({ title: 'Solicitação marcada como realizada!' });
      setConfirmRealizadaId(null);
    },
    onError: (e: Error) => toast({ title: 'Erro', description: e.message, variant: 'destructive' }),
  });

  // ── Helpers ──
  const pacienteIds = new Set(pacientes?.map(p => p.id) ?? []);

  // Build unique specialty list from pending solicitations
  const especialidades = (() => {
    const map = new Map<string, string>();
    solsPendentes?.forEach(s => {
      if (s.procedimentos) {
        map.set(s.procedimento_id, `${s.procedimentos.codigo} — ${s.procedimentos.descricao}`);
      }
    });
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  })();

  // Apply filters: enfermeiro, prioridade, especialidade (but NOT search — we need global positions)
  const baseFiltered = (() => {
    let list = solsPendentes ?? [];
    if (isEnfermeiro) list = list.filter(s => pacienteIds.has(s.paciente_id));
    if (filterEspecialidade !== 'todos') list = list.filter(s => s.procedimento_id === filterEspecialidade);
    list = [...list].sort((a, b) => {
      const prioA = (prioridadeConfig[a.prioridade] ?? prioridadeConfig.prioritario).order;
      const prioB = (prioridadeConfig[b.prioridade] ?? prioridadeConfig.prioritario).order;
      if (prioA !== prioB) return prioA - prioB;
      const dateA = a.data_solicitacao ? new Date(a.data_solicitacao).getTime() : 0;
      const dateB = b.data_solicitacao ? new Date(b.data_solicitacao).getTime() : 0;
      return sortOrder === 'asc' ? dateA - dateB : dateB - dateA;
    });
    return list;
  })();

  // Pre-compute global queue position per specialty
  const globalPositions = (() => {
    const posMap = new Map<string, number>();
    const counter = new Map<string, number>();
    baseFiltered.forEach(sol => {
      const procKey = sol.procedimento_id ?? '__sem_proc__';
      const pos = (counter.get(procKey) ?? 0) + 1;
      counter.set(procKey, pos);
      posMap.set(sol.id, pos);
    });
    return posMap;
  })();

  // Now apply search filter
  const filteredPendentes = (() => {
    if (!searchText.trim()) return baseFiltered;
    const q = searchText.toLowerCase();
    return baseFiltered.filter(s => {
      const nome = (s.pacientes?.nome ?? '').toLowerCase();
      const proto = (s.protocolo ?? '').toLowerCase();
      const proc = s.procedimentos ? `${s.procedimentos.codigo} ${s.procedimentos.descricao}`.toLowerCase() : '';
      return nome.includes(q) || proto.includes(q) || proc.includes(q);
    });
  })();

  const filteredAgendadas = isEnfermeiro
    ? solsAgendadas?.filter(s => pacienteIds.has(s.paciente_id))
    : solsAgendadas;

  const prioritarios = filteredPendentes?.filter(s => s.prioridade === 'prioritario' || s.prioridade === 'urgente').length ?? 0;
  const eletivos = filteredPendentes?.filter(s => s.prioridade === 'eletivo').length ?? 0;

  const tempoEspera = (data: string | null) => {
    if (!data) return '—';
    const diff = Date.now() - new Date(data).getTime();
    const dias = Math.floor(diff / (1000 * 60 * 60 * 24));
    if (dias === 0) return 'Hoje';
    return `${dias} dia${dias > 1 ? 's' : ''}`;
  };

  const getPacienteName = (sol: any) => sol?.pacientes?.nome ?? pacientes?.find(p => p.id === sol?.paciente_id)?.nome ?? '...';
  const getProcLabel = (sol: any) => {
    const obs = sol?.observacoes ?? '';
    // 1) ESP: (novo formato)
    const espMatch = obs.match(/ESP:\s*([^|]+)/);
    if (espMatch) return espMatch[1].trim();
    // 2) CBO: (formato antigo)
    const cboMatch = obs.match(/CBO:\s*([^|]+)/);
    if (cboMatch) return cboMatch[1].trim();
    // 3) Procedimento SIGTAP vinculado
    if (sol?.procedimentos) return `${sol.procedimentos.codigo} — ${sol.procedimentos.descricao}`;
    if (sol?.hipotese_diagnostica) return sol.hipotese_diagnostica;
    if (sol?.cid10) return `CID: ${sol.cid10}`;
    return '—';
  };

  const podeRealizar = (sol: Solicitacao): boolean => {
    if (!sol.data_agendamento) return false;
    const agStr = sol.data_agendamento.split('T')[0];
    return todayBrasilia() >= agStr;
  };

  return (
    <div className="p-3 md:p-6 space-y-4 md:space-y-5">
      <div className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-foreground flex items-center gap-2">
              <ListOrdered className="w-5 h-5 md:w-6 md:h-6 text-primary" /> Fila de Regulação
            </h1>
            <p className="text-muted-foreground text-sm mt-0.5">
              {filterView === 'fila'
                ? `${filteredPendentes?.length ?? 0} solicitações aguardando regulação`
                : `${filteredAgendadas?.length ?? 0} solicitações agendadas`}
            </p>
          </div>
          <div className="flex rounded-lg border border-border overflow-hidden text-sm">
            <button
              onClick={() => setFilterView('fila')}
              className={`px-3 py-1.5 transition-colors flex items-center gap-1.5 ${filterView === 'fila' ? 'bg-primary text-primary-foreground' : 'bg-background text-muted-foreground hover:bg-muted'}`}
            >
              <ListOrdered className="w-4 h-4" /> <span className="hidden sm:inline">Fila</span> Pendente
            </button>
            <button
              onClick={() => setFilterView('agendadas')}
              className={`px-3 py-1.5 transition-colors flex items-center gap-1.5 ${filterView === 'agendadas' ? 'bg-primary text-primary-foreground' : 'bg-background text-muted-foreground hover:bg-muted'}`}
            >
              <CalendarDays className="w-4 h-4" /> Agendadas
              {(filteredAgendadas?.length ?? 0) > 0 && (
                <span className={`text-xs px-1.5 py-0.5 rounded-full font-bold ${filterView === 'agendadas' ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-primary/10 text-primary'}`}>
                  {filteredAgendadas?.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {filterView === 'fila' && (
          <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 flex-wrap">
            <div className="relative flex-1 min-w-0 sm:max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Buscar paciente, protocolo..."
                className="pl-9"
                value={searchText}
                onChange={e => setSearchText(e.target.value)}
              />
            </div>
            <Select value={filterEspecialidade} onValueChange={setFilterEspecialidade}>
              <SelectTrigger className="w-full sm:w-52">
                <Stethoscope className="w-4 h-4 mr-1.5 text-muted-foreground" />
                <SelectValue placeholder="Especialidade" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todas especialidades</SelectItem>
                {especialidades.map(([id, label]) => (
                  <SelectItem key={id} value={id} className="text-xs">{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterPrioridade} onValueChange={setFilterPrioridade}>
              <SelectTrigger className="w-full sm:w-40">
                <SelectValue placeholder="Prioridade" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todas prioridades</SelectItem>
                <SelectItem value="prioritario">🟡 Prioritários</SelectItem>
                <SelectItem value="eletivo">🔵 Eletivos</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 h-10"
              onClick={() => setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')}
            >
              {sortOrder === 'asc' ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />}
              <span className="hidden sm:inline">{sortOrder === 'asc' ? 'Mais antiga' : 'Mais recente'}</span>
            </Button>
          </div>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card className="shadow-card border-border bg-accent">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-accent-foreground">Prioritários na Fila</p>
              <p className="text-3xl font-bold text-foreground">{prioritarios}</p>
            </div>
            <Activity className="w-8 h-8 text-muted-foreground" />
          </CardContent>
        </Card>
        <Card className="shadow-card border-primary/20" style={{ backgroundColor: 'hsl(var(--primary) / 0.05)' }}>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-primary">Agendadas</p>
              <p className="text-3xl font-bold text-primary">{filteredAgendadas?.length ?? 0}</p>
            </div>
            <CalendarDays className="w-8 h-8 text-primary opacity-50" />
          </CardContent>
        </Card>
      </div>

      {/* ── Fila Pendente View ── */}
      {filterView === 'fila' && (
        <Card className="shadow-card border-border overflow-hidden">
          <CardContent className="p-0 overflow-x-auto">
            <Table className="min-w-[800px]">
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead className="font-semibold w-16">Pos.</TableHead>
                  <TableHead className="font-semibold">Protocolo</TableHead>
                  <TableHead className="font-semibold">Paciente</TableHead>
                  <TableHead className="font-semibold">Procedimento</TableHead>
                  <TableHead className="font-semibold">Prioridade</TableHead>
                  <TableHead className="font-semibold">Data Solicitação</TableHead>
                  <TableHead className="font-semibold">Tempo de Espera</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadingPendentes ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      {Array.from({ length: 7 }).map((_, j) => (
                        <TableCell key={j}><div className="h-4 bg-muted rounded animate-pulse" /></TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : filteredPendentes?.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-16 text-muted-foreground">
                      <ListOrdered className="w-12 h-12 mx-auto mb-3 opacity-25" />
                      <p className="font-medium">Fila vazia</p>
                      <p className="text-sm">Nenhuma solicitação aguardando regulação.</p>
                    </TableCell>
                  </TableRow>
                ) : (
                  (() => {
                    return filteredPendentes?.map((sol) => {
                      const pos = globalPositions.get(sol.id) ?? 0;
                      const pConf = prioridadeConfig[sol.prioridade] ?? prioridadeConfig.prioritario;
                      return (
                        <TableRow
                          key={sol.id}
                          className="hover:bg-muted/30 transition-colors"
                        >
                          <TableCell>
                            <span className="text-lg font-bold text-muted-foreground">#{pos}</span>
                          </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1 font-mono text-xs font-semibold text-primary">
                            <Hash className="w-3 h-3" />{sol.protocolo ?? '—'}
                          </div>
                        </TableCell>
                        <TableCell className="font-medium">{getPacienteName(sol)}</TableCell>
                        <TableCell className="text-xs max-w-[180px]">
                          <span className="truncate block">{getProcLabel(sol)}</span>
                        </TableCell>
                        <TableCell>
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${pConf.className}`}>
                            {pConf.emoji} {pConf.label}
                          </span>
                        </TableCell>
                        <TableCell className="text-sm">{fmtDate(sol.data_solicitacao)}</TableCell>
                        <TableCell>
                          <span className="text-sm font-medium text-muted-foreground">
                            {tempoEspera(sol.data_solicitacao)}
                          </span>
                        </TableCell>
                      </TableRow>
                    );
                    });
                  })()
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* ── Agendadas View ── */}
      {filterView === 'agendadas' && (
        <Card className="shadow-card border-border overflow-hidden">
          <CardContent className="p-0 overflow-x-auto">
            <Table className="min-w-[750px]">
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead className="font-semibold">Protocolo</TableHead>
                  <TableHead className="font-semibold">Paciente</TableHead>
                  <TableHead className="font-semibold">Procedimento</TableHead>
                  <TableHead className="font-semibold">Prioridade</TableHead>
                  <TableHead className="font-semibold">Data Agendamento</TableHead>
                  <TableHead className="font-semibold text-center">Realizado?</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadingAgendadas ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      {Array.from({ length: 6 }).map((_, j) => (
                        <TableCell key={j}><div className="h-4 bg-muted rounded animate-pulse" /></TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : filteredAgendadas?.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-16 text-muted-foreground">
                      <CalendarDays className="w-12 h-12 mx-auto mb-3 opacity-25" />
                      <p className="font-medium">Nenhuma solicitação agendada</p>
                      <p className="text-sm">Agende solicitações usando o seletor de status na tela de Solicitações.</p>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredAgendadas?.map(sol => {
                    const pConf = prioridadeConfig[sol.prioridade] ?? prioridadeConfig.prioritario;
                    const pode = podeRealizar(sol);
                    const agStr = sol.data_agendamento ? sol.data_agendamento.split('T')[0] : null;
                    const isHoje = agStr === todayBrasilia();
                    const isVencida = agStr ? agStr < todayBrasilia() : false;

                    return (
                      <TableRow
                        key={sol.id}
                        className={`hover:bg-muted/30 transition-colors ${isVencida ? 'bg-destructive/5' : isHoje ? 'bg-primary/5' : ''}`}
                      >
                        <TableCell className="font-mono text-xs text-primary font-semibold">
                          {sol.protocolo ?? '—'}
                        </TableCell>
                        <TableCell className="font-medium">{getPacienteName(sol)}</TableCell>
                        <TableCell className="text-xs max-w-[200px]">
                          <span className="truncate block">{getProcLabel(sol)}</span>
                        </TableCell>
                        <TableCell>
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border ${pConf.className}`}>
                            {pConf.emoji} {pConf.label}
                          </span>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <span className={`text-sm font-medium ${isVencida ? 'text-destructive' : isHoje ? 'text-primary' : 'text-foreground'}`}>
                              {fmtDate(sol.data_agendamento)}
                            </span>
                            {isHoje && (
                              <span className="text-xs bg-primary/10 text-primary px-1.5 py-0.5 rounded-full font-medium">Hoje</span>
                            )}
                            {isVencida && (
                              <span className="text-xs bg-destructive/10 text-destructive px-1.5 py-0.5 rounded-full font-medium">Vencida</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          {isEnfermeiro ? (
                            <span className="text-xs text-muted-foreground">Somente visualização</span>
                          ) : pode ? (
                            <Button
                              size="sm"
                              variant="default"
                              className="h-7 gap-1.5"
                              onClick={() => setConfirmRealizadaId(sol.id)}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Marcar Realizada
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground flex items-center justify-center gap-1">
                              <Clock className="w-3 h-3" />
                              Aguarda {fmtDate(sol.data_agendamento)}
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* ── Confirm Realizada Dialog ── */}
      <Dialog open={!!confirmRealizadaId} onOpenChange={open => { if (!open) setConfirmRealizadaId(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-primary" />
              Confirmar Realização
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground py-2">
            Confirma que este procedimento foi <strong>realizado</strong>? Esta ação não pode ser desfeita.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmRealizadaId(null)}>Cancelar</Button>
            <Button
              className="gradient-primary text-primary-foreground"
              disabled={realizadaMutation.isPending}
              onClick={() => confirmRealizadaId && realizadaMutation.mutate(confirmRealizadaId)}
            >
              {realizadaMutation.isPending ? 'Salvando...' : 'Confirmar Realização'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
