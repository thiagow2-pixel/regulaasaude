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
  ListOrdered, AlertCircle, Clock, Activity, CheckCircle2, CalendarDays, Hash, Search, Stethoscope, ArrowUp, ArrowDown, ChevronLeft, ChevronRight
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useDebounce } from '@/hooks/use-debounce';

type Prioridade = 'prioritario' | 'eletivo';
type StatusSol = 'pendente' | 'cancelada' | 'agendada' | 'realizada';

interface Paciente { id: string; nome: string; }
interface Procedimento { id: string; codigo: string; descricao: string; }

const PAGE_SIZE = 50;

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
  const debouncedSearch = useDebounce(searchText, 400);
  const [filterView, setFilterView] = useState<'fila' | 'agendadas'>('fila');
  const [confirmRealizadaId, setConfirmRealizadaId] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(0);
  const [pageAgendadas, setPageAgendadas] = useState(0);

  // Reset page on filter change
  const handleFilterChange = (setter: (v: string) => void) => (v: string) => { setter(v); setPage(0); };

  // ── Solicitações pendentes with server-side pagination ──
  const { data: pendentesResult, isLoading: loadingPendentes } = useQuery({
    queryKey: ['fila-pendentes', filterPrioridade, filterEspecialidade, debouncedSearch, sortOrder, page],
    queryFn: async () => {
      let q = supabase
        .from('solicitacoes')
        .select('*, pacientes(nome), procedimentos(codigo, descricao)', { count: 'exact' })
        .eq('status', 'pendente');

      if (filterPrioridade !== 'todos') q = q.eq('prioridade', filterPrioridade as any);
      if (filterEspecialidade !== 'todos') q = q.eq('procedimento_id', filterEspecialidade);

      // Server-side search
      if (debouncedSearch.trim()) {
        const term = debouncedSearch.trim();
        // Search in protocolo and observacoes
        const filters = [`protocolo.ilike.%${term}%`, `observacoes.ilike.%${term}%`];
        
        // Also search patients by name
        const { data: matchedPac } = await supabase
          .from('pacientes')
          .select('id')
          .ilike('nome', `%${term}%`)
          .limit(100);
        if (matchedPac?.length) {
          filters.push(`paciente_id.in.(${matchedPac.map(p => p.id).join(',')})`);
        }
        q = q.or(filters.join(','));
      }

      q = q.order('data_solicitacao', { ascending: sortOrder === 'asc' })
           .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

      const { data, error, count } = await q;
      if (error) throw error;
      return { data: data as any[], count: count ?? 0 };
    },
  });

  const solsPendentes = pendentesResult?.data ?? [];
  const totalPendentes = pendentesResult?.count ?? 0;
  const totalPages = Math.ceil(totalPendentes / PAGE_SIZE);

  // ── Solicitações agendadas with pagination ──
  const { data: agendadasResult, isLoading: loadingAgendadas } = useQuery({
    queryKey: ['solicitacoes-agendadas', pageAgendadas],
    queryFn: async () => {
      const { data, error, count } = await supabase
        .from('solicitacoes')
        .select('*, pacientes(nome), procedimentos(codigo, descricao)', { count: 'exact' })
        .eq('status', 'agendada')
        .order('data_agendamento', { ascending: true })
        .range(pageAgendadas * PAGE_SIZE, (pageAgendadas + 1) * PAGE_SIZE - 1);
      if (error) throw error;
      return { data: data as any[], count: count ?? 0 };
    },
  });

  const solsAgendadas = agendadasResult?.data ?? [];
  const totalAgendadas = agendadasResult?.count ?? 0;
  const totalPagesAgendadas = Math.ceil(totalAgendadas / PAGE_SIZE);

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
      queryClient.invalidateQueries({ queryKey: ['fila-pendentes'] });
      queryClient.invalidateQueries({ queryKey: ['solicitacoes'] });
      toast({ title: 'Solicitação marcada como realizada!' });
      setConfirmRealizadaId(null);
    },
    onError: (e: Error) => toast({ title: 'Erro', description: e.message, variant: 'destructive' }),
  });

  // Build unique specialty list from procedimentos table
  const especialidades = (() => {
    const map = new Map<string, string>();
    procedimentos?.forEach(p => {
      map.set(p.id, `${p.codigo} — ${p.descricao}`);
    });
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  })();

  const pacienteIds = new Set(pacientes?.map(p => p.id) ?? []);

  // Filter for enfermeiro (client-side, since it's a special case)
  const filteredPendentes = isEnfermeiro
    ? solsPendentes.filter(s => pacienteIds.has(s.paciente_id))
    : solsPendentes;

  const filteredAgendadas = isEnfermeiro
    ? solsAgendadas.filter(s => pacienteIds.has(s.paciente_id))
    : solsAgendadas;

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
    const espMatch = obs.match(/ESP:\s*([^|]+)/);
    if (espMatch) return espMatch[1].trim();
    const cboMatch = obs.match(/CBO:\s*([^|]+)/);
    if (cboMatch) return cboMatch[1].trim();
    if (sol?.procedimentos) return `${sol.procedimentos.codigo} — ${sol.procedimentos.descricao}`;
    if (sol?.hipotese_diagnostica) return sol.hipotese_diagnostica;
    if (sol?.cid10) return `CID: ${sol.cid10}`;
    return '—';
  };

  const podeRealizar = (sol: any): boolean => {
    if (!sol.data_agendamento) return false;
    const agStr = sol.data_agendamento.split('T')[0];
    return todayBrasilia() >= agStr;
  };

  const PaginationControls = ({ currentPage, totalPgs, onPageChange }: { currentPage: number; totalPgs: number; onPageChange: (p: number) => void }) => {
    if (totalPgs <= 1) return null;
    return (
      <div className="flex items-center justify-between px-4 py-3 border-t border-border">
        <span className="text-sm text-muted-foreground">
          Página {currentPage + 1} de {totalPgs}
        </span>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={currentPage === 0} onClick={() => onPageChange(currentPage - 1)}>
            <ChevronLeft className="w-4 h-4" /> Anterior
          </Button>
          <Button variant="outline" size="sm" disabled={currentPage >= totalPgs - 1} onClick={() => onPageChange(currentPage + 1)}>
            Próximo <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </div>
    );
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
                ? `${totalPendentes} solicitações aguardando regulação`
                : `${totalAgendadas} solicitações agendadas`}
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
              {totalAgendadas > 0 && (
                <span className={`text-xs px-1.5 py-0.5 rounded-full font-bold ${filterView === 'agendadas' ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-primary/10 text-primary'}`}>
                  {totalAgendadas}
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
                onChange={e => { setSearchText(e.target.value); setPage(0); }}
              />
            </div>
            <Select value={filterEspecialidade} onValueChange={handleFilterChange(setFilterEspecialidade)}>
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
            <Select value={filterPrioridade} onValueChange={handleFilterChange(setFilterPrioridade)}>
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
              onClick={() => { setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc'); setPage(0); }}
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
              <p className="text-sm font-medium text-accent-foreground">Na Fila</p>
              <p className="text-3xl font-bold text-foreground">{totalPendentes}</p>
            </div>
            <Activity className="w-8 h-8 text-muted-foreground" />
          </CardContent>
        </Card>
        <Card className="shadow-card border-primary/20" style={{ backgroundColor: 'hsl(var(--primary) / 0.05)' }}>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-primary">Agendadas</p>
              <p className="text-3xl font-bold text-primary">{totalAgendadas}</p>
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
                ) : filteredPendentes.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-16 text-muted-foreground">
                      <ListOrdered className="w-12 h-12 mx-auto mb-3 opacity-25" />
                      <p className="font-medium">Fila vazia</p>
                      <p className="text-sm">Nenhuma solicitação aguardando regulação.</p>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredPendentes.map((sol, idx) => {
                    const pos = page * PAGE_SIZE + idx + 1;
                    const pConf = prioridadeConfig[sol.prioridade as keyof typeof prioridadeConfig] ?? prioridadeConfig.prioritario;
                    return (
                      <TableRow key={sol.id} className="hover:bg-muted/30 transition-colors">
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
                  })
                )}
              </TableBody>
            </Table>
            <PaginationControls currentPage={page} totalPgs={totalPages} onPageChange={setPage} />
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
                ) : filteredAgendadas.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-16 text-muted-foreground">
                      <CalendarDays className="w-12 h-12 mx-auto mb-3 opacity-25" />
                      <p className="font-medium">Nenhuma solicitação agendada</p>
                      <p className="text-sm">Agende solicitações usando o seletor de status na tela de Solicitações.</p>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredAgendadas.map(sol => {
                    const pConf = prioridadeConfig[sol.prioridade as keyof typeof prioridadeConfig] ?? prioridadeConfig.prioritario;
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
            <PaginationControls currentPage={pageAgendadas} totalPgs={totalPagesAgendadas} onPageChange={setPageAgendadas} />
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
