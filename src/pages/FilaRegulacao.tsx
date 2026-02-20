import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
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
import { ListOrdered, AlertCircle, Clock, Activity, CheckCircle2, CalendarDays } from 'lucide-react';

type Prioridade = 'urgente' | 'prioritario' | 'eletivo';
type StatusSol = 'pendente' | 'cancelada' | 'agendada' | 'realizada';

interface FilaItem {
  id: string;
  posicao: number | null;
  prioridade: Prioridade;
  entrada_fila: string | null;
  saida_fila: string | null;
  observacoes: string | null;
  solicitacao_id: string;
  municipio_id: string;
}

interface Solicitacao {
  id: string;
  protocolo: string | null;
  prioridade: Prioridade;
  status: StatusSol;
  data_agendamento: string | null;
  paciente_id: string;
  procedimento_id: string | null;
  observacoes: string | null;
  municipio_id: string;
}

interface Paciente { id: string; nome: string; }
interface Procedimento { id: string; codigo: string; descricao: string; }

const prioridadeConfig = {
  urgente:     { label: 'Urgente',     className: 'bg-destructive/10 text-destructive border border-destructive/20', order: 1 },
  prioritario: { label: 'Prioritário', className: 'bg-accent text-accent-foreground border border-border', order: 2 },
  eletivo:     { label: 'Eletivo',     className: 'bg-primary/10 text-primary border border-primary/20', order: 3 },
};

// Data de hoje em Brasília como string YYYY-MM-DD
function todayBrasilia(): string {
  return new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
    .split('/').reverse().join('-');
}

export default function FilaRegulacao() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [filterPrioridade, setFilterPrioridade] = useState<string>('todos');
  const [filterView, setFilterView] = useState<'fila' | 'agendadas'>('fila');

  // Confirmar realizada
  const [confirmRealizadaId, setConfirmRealizadaId] = useState<string | null>(null);

  // ── Queries ──
  const { data: fila, isLoading: loadingFila } = useQuery({
    queryKey: ['fila-regulacao', filterPrioridade],
    queryFn: async () => {
      let q = supabase
        .from('fila_regulacao')
        .select('*')
        .is('saida_fila', null);
      if (filterPrioridade !== 'todos') q = q.eq('prioridade', filterPrioridade as Prioridade);
      q = q.order('entrada_fila', { ascending: true });
      const { data, error } = await q;
      if (error) throw error;
      return data as FilaItem[];
    },
  });

  // Solicitações agendadas — exibidas na aba "Agendadas"
  const { data: solsAgendadas, isLoading: loadingSols } = useQuery({
    queryKey: ['solicitacoes-agendadas'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('solicitacoes')
        .select('*')
        .eq('status', 'agendada')
        .order('data_agendamento', { ascending: true });
      if (error) throw error;
      return data as Solicitacao[];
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
  const urgentes = fila?.filter(f => f.prioridade === 'urgente').length ?? 0;
  const prioritarios = fila?.filter(f => f.prioridade === 'prioritario').length ?? 0;
  const eletivos = fila?.filter(f => f.prioridade === 'eletivo').length ?? 0;

  const tempoEspera = (entrada: string | null) => {
    if (!entrada) return '—';
    const diff = Date.now() - new Date(entrada).getTime();
    const dias = Math.floor(diff / (1000 * 60 * 60 * 24));
    if (dias === 0) return 'Hoje';
    return `${dias} dia${dias > 1 ? 's' : ''}`;
  };

  const getPacienteName = (id: string) => pacientes?.find(p => p.id === id)?.nome ?? '...';
  const getProcLabel = (id: string | null) => {
    if (!id) return '—';
    const p = procedimentos?.find(p => p.id === id);
    return p ? `${p.codigo} — ${p.descricao}` : '—';
  };

  // Pode marcar realizada se data_agendamento <= hoje
  const podeRealizar = (sol: Solicitacao): boolean => {
    if (!sol.data_agendamento) return false;
    const agStr = sol.data_agendamento.split('T')[0];
    return todayBrasilia() >= agStr;
  };

  const isLoading = loadingFila || loadingSols;

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <ListOrdered className="w-6 h-6 text-primary" /> Fila de Regulação
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {filterView === 'fila'
              ? `${fila?.length ?? 0} pacientes na fila`
              : `${solsAgendadas?.length ?? 0} solicitações agendadas`}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* Alternância de visão */}
          <div className="flex rounded-lg border border-border overflow-hidden text-sm">
            <button
              onClick={() => setFilterView('fila')}
              className={`px-3 py-1.5 transition-colors ${filterView === 'fila' ? 'bg-primary text-primary-foreground' : 'bg-background text-muted-foreground hover:bg-muted'}`}
            >
              <ListOrdered className="w-4 h-4 inline mr-1.5" />Fila
            </button>
            <button
              onClick={() => setFilterView('agendadas')}
              className={`px-3 py-1.5 transition-colors ${filterView === 'agendadas' ? 'bg-primary text-primary-foreground' : 'bg-background text-muted-foreground hover:bg-muted'}`}
            >
              <CalendarDays className="w-4 h-4 inline mr-1.5" />Agendadas
            </button>
          </div>

          {filterView === 'fila' && (
            <Select value={filterPrioridade} onValueChange={setFilterPrioridade}>
              <SelectTrigger className="w-44">
                <SelectValue placeholder="Filtrar prioridade" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todas prioridades</SelectItem>
                <SelectItem value="urgente">🔴 Urgentes</SelectItem>
                <SelectItem value="prioritario">🟡 Prioritários</SelectItem>
                <SelectItem value="eletivo">🔵 Eletivos</SelectItem>
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4">
        <Card className="shadow-card border-destructive/20" style={{ backgroundColor: 'hsl(var(--destructive) / 0.05)' }}>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-destructive">Urgentes na Fila</p>
              <p className="text-3xl font-bold text-destructive">{urgentes}</p>
            </div>
            <AlertCircle className="w-8 h-8 text-destructive opacity-50" />
          </CardContent>
        </Card>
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
              <p className="text-sm font-medium text-primary">Agendadas (aguardando)</p>
              <p className="text-3xl font-bold text-primary">{solsAgendadas?.length ?? 0}</p>
            </div>
            <CalendarDays className="w-8 h-8 text-primary opacity-50" />
          </CardContent>
        </Card>
      </div>

      {/* ── Fila View ── */}
      {filterView === 'fila' && (
        <Card className="shadow-card border-border">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead className="font-semibold w-16">Pos.</TableHead>
                  <TableHead className="font-semibold">Prioridade</TableHead>
                  <TableHead className="font-semibold">Solicitação</TableHead>
                  <TableHead className="font-semibold">Entrada na Fila</TableHead>
                  <TableHead className="font-semibold">Tempo de Espera</TableHead>
                  <TableHead className="font-semibold">Observações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      {Array.from({ length: 6 }).map((_, j) => (
                        <TableCell key={j}><div className="h-4 bg-muted rounded animate-pulse" /></TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : fila?.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-16 text-muted-foreground">
                      <ListOrdered className="w-12 h-12 mx-auto mb-3 opacity-25" />
                      <p className="font-medium">Fila vazia</p>
                      <p className="text-sm">Nenhum paciente aguardando regulação.</p>
                    </TableCell>
                  </TableRow>
                ) : (
                  fila?.map((item, idx) => {
                    const pConf = prioridadeConfig[item.prioridade];
                    return (
                      <TableRow
                        key={item.id}
                        className={`hover:bg-muted/30 transition-colors ${item.prioridade === 'urgente' ? 'bg-destructive/5' : ''}`}
                      >
                        <TableCell>
                          <span className="text-lg font-bold text-muted-foreground">#{idx + 1}</span>
                        </TableCell>
                        <TableCell>
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${pConf.className}`}>
                            {pConf.label}
                          </span>
                        </TableCell>
                        <TableCell className="font-mono text-xs text-primary">{item.solicitacao_id.slice(0, 8).toUpperCase()}</TableCell>
                        <TableCell className="text-sm">
                          {fmtDate(item.entrada_fila)}
                        </TableCell>
                        <TableCell>
                          <span className={`text-sm font-medium ${item.prioridade === 'urgente' ? 'text-destructive' : 'text-muted-foreground'}`}>
                            {tempoEspera(item.entrada_fila)}
                          </span>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">{item.observacoes ?? '-'}</TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* ── Agendadas View ── */}
      {filterView === 'agendadas' && (
        <Card className="shadow-card border-border">
          <CardContent className="p-0">
            <Table>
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
                {loadingSols ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      {Array.from({ length: 6 }).map((_, j) => (
                        <TableCell key={j}><div className="h-4 bg-muted rounded animate-pulse" /></TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : solsAgendadas?.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-16 text-muted-foreground">
                      <CalendarDays className="w-12 h-12 mx-auto mb-3 opacity-25" />
                      <p className="font-medium">Nenhuma solicitação agendada</p>
                      <p className="text-sm">Agende solicitações na tela de Solicitações.</p>
                    </TableCell>
                  </TableRow>
                ) : (
                  solsAgendadas?.map(sol => {
                    const pConf = prioridadeConfig[sol.prioridade];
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
                        <TableCell className="font-medium">{getPacienteName(sol.paciente_id)}</TableCell>
                        <TableCell className="text-xs max-w-[200px]">
                          <span className="truncate block" title={getProcLabel(sol.procedimento_id)}>
                            {getProcLabel(sol.procedimento_id)}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${pConf.className}`}>
                            {pConf.label}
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
                          {pode ? (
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
