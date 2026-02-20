import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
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
  XCircle, AlertCircle, Activity, Hash, Stethoscope, X, Trash2
} from 'lucide-react';

interface Solicitacao {
  id: string;
  protocolo: string | null;
  prioridade: 'urgente' | 'prioritario' | 'eletivo';
  status: 'pendente' | 'em_analise' | 'aprovada' | 'negada' | 'cancelada' | 'agendada' | 'realizada';
  cid10: string | null;
  hipotese_diagnostica: string | null;
  observacoes: string | null;
  data_solicitacao: string;
  data_agendamento: string | null;
  paciente_id: string;
  procedimento_id: string | null;
  municipio_id: string;
  created_at: string;
}

interface Paciente { id: string; nome: string; cns: string | null; }
interface Procedimento { id: string; codigo: string; descricao: string; complexidade: string | null; }

const PAGE_SIZE = 15;

const prioridadeConfig = {
  urgente: { label: 'Urgente', className: 'bg-red-100 text-red-700 border-red-200' },
  prioritario: { label: 'Prioritário', className: 'bg-yellow-100 text-yellow-700 border-yellow-200' },
  eletivo: { label: 'Eletivo', className: 'bg-blue-100 text-blue-700 border-blue-200' },
};

const statusConfig = {
  pendente: { label: 'Pendente', icon: Clock, className: 'bg-orange-100 text-orange-700' },
  em_analise: { label: 'Em Análise', icon: Activity, className: 'bg-blue-100 text-blue-700' },
  aprovada: { label: 'Aprovada', icon: CheckCircle2, className: 'bg-green-100 text-green-700' },
  negada: { label: 'Negada', icon: XCircle, className: 'bg-red-100 text-red-700' },
  cancelada: { label: 'Cancelada', icon: XCircle, className: 'bg-gray-100 text-gray-700' },
  agendada: { label: 'Agendada', icon: CheckCircle2, className: 'bg-purple-100 text-purple-700' },
  realizada: { label: 'Realizada', icon: CheckCircle2, className: 'bg-teal-100 text-teal-700' },
};

const emptyForm = {
  paciente_id: '',
  prioridade: 'eletivo' as 'urgente' | 'prioritario' | 'eletivo',
  cid10: '',
  hipotese_diagnostica: '',
  observacoes: '',
};

export default function Solicitacoes() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Solicitacao | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>('todos');
  const [filterPrioridade, setFilterPrioridade] = useState<string>('todos');
  const [form, setForm] = useState(emptyForm);

  // Lista de procedimentos selecionados para a nova solicitação (multi)
  const [procedimentosSelecionados, setProcedimentosSelecionados] = useState<Procedimento[]>([]);

  // Busca de procedimento com autocomplete
  const [procSearch, setProcSearch] = useState('');
  const [showProcSearch, setShowProcSearch] = useState(false);

  // Para edição (single proc)
  const [editingProcedimento, setEditingProcedimento] = useState<Procedimento | null>(null);

  // Busca pacientes para o select
  const { data: pacientes } = useQuery({
    queryKey: ['pacientes-select'],
    queryFn: async () => {
      const { data } = await supabase
        .from('pacientes')
        .select('id, nome, cns')
        .eq('ativo', true)
        .order('nome')
        .limit(200);
      return data as Paciente[];
    },
  });

  // Busca procedimentos SIGTAP com filtro
  const { data: procedimentos } = useQuery({
    queryKey: ['procedimentos-search', procSearch],
    queryFn: async () => {
      if (!procSearch.trim()) return [];
      const { data } = await supabase
        .from('procedimentos')
        .select('id, codigo, descricao, complexidade')
        .or(`codigo.ilike.%${procSearch}%,descricao.ilike.%${procSearch}%`)
        .eq('ativo', true)
        .order('codigo')
        .limit(20);
      return (data ?? []) as Procedimento[];
    },
    enabled: procSearch.length >= 2,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['solicitacoes', search, page, filterStatus, filterPrioridade],
    queryFn: async () => {
      let q = supabase
        .from('solicitacoes')
        .select('*', { count: 'exact' });
      if (filterStatus !== 'todos') q = q.eq('status', filterStatus as Solicitacao['status']);
      if (filterPrioridade !== 'todos') q = q.eq('prioridade', filterPrioridade as Solicitacao['prioridade']);
      if (search.trim()) q = q.ilike('protocolo', `%${search}%`);
      q = q.order('created_at', { ascending: false }).range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
      const { data, error, count } = await q;
      if (error) throw error;
      return { data: data as Solicitacao[], count: count ?? 0 };
    },
  });

  // Busca procedimentos cadastrados para exibir na tabela (por id)
  const { data: allProcedimentos } = useQuery({
    queryKey: ['procedimentos-all'],
    queryFn: async () => {
      const { data } = await supabase.from('procedimentos').select('id, codigo, descricao').eq('ativo', true);
      return (data ?? []) as Procedimento[];
    },
  });

  // Cria múltiplas solicitações em batch (uma por procedimento)
  const createMutation = useMutation({
    mutationFn: async (values: typeof form & { id?: string; procedimento_id?: string }) => {
      const basePayload = {
        paciente_id: values.paciente_id,
        prioridade: values.prioridade,
        cid10: values.cid10 || null,
        hipotese_diagnostica: values.hipotese_diagnostica || null,
        observacoes: values.observacoes || null,
        municipio_id: profile!.municipio_id!,
        solicitante_id: profile!.id,
      };

      if (values.id) {
        // Edição: atualiza apenas a solicitação existente
        const { error } = await supabase
          .from('solicitacoes')
          .update({ ...basePayload, procedimento_id: values.procedimento_id || null })
          .eq('id', values.id);
        if (error) throw error;
      } else {
        // Criação: uma solicitação por procedimento selecionado (ou sem procedimento se lista vazia)
        const procs = procedimentosSelecionados.length > 0
          ? procedimentosSelecionados
          : [null]; // permite criar solicitação sem procedimento

        const rows = procs.map(proc => ({
          ...basePayload,
          procedimento_id: proc?.id ?? null,
        }));

        const { error } = await supabase.from('solicitacoes').insert(rows);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['solicitacoes'] });
      const qtd = procedimentosSelecionados.length;
      toast({ title: editing ? 'Solicitação atualizada!' : `${qtd > 1 ? `${qtd} solicitações criadas!` : 'Solicitação criada!'}` });
      handleClose();
    },
    onError: (e: Error) => toast({ title: 'Erro', description: e.message, variant: 'destructive' }),
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: Solicitacao['status'] }) => {
      const { error } = await supabase.from('solicitacoes').update({ status }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['solicitacoes'] });
      toast({ title: 'Status atualizado!' });
    },
    onError: (e: Error) => toast({ title: 'Erro', description: e.message, variant: 'destructive' }),
  });

  const handleOpen = (sol?: Solicitacao) => {
    if (sol) {
      setEditing(sol);
      setForm({
        paciente_id: sol.paciente_id,
        prioridade: sol.prioridade,
        cid10: sol.cid10 ?? '',
        hipotese_diagnostica: sol.hipotese_diagnostica ?? '',
        observacoes: sol.observacoes ?? '',
      });
      if (sol.procedimento_id && allProcedimentos) {
        const p = allProcedimentos.find(p => p.id === sol.procedimento_id);
        setEditingProcedimento(p ?? null);
      } else {
        setEditingProcedimento(null);
      }
      setProcedimentosSelecionados([]);
    } else {
      setEditing(null);
      setForm(emptyForm);
      setProcedimentosSelecionados([]);
      setEditingProcedimento(null);
    }
    setProcSearch('');
    setShowProcSearch(false);
    setShowForm(true);
  };

  const handleClose = () => {
    setShowForm(false);
    setEditing(null);
    setForm(emptyForm);
    setProcedimentosSelecionados([]);
    setEditingProcedimento(null);
    setProcSearch('');
    setShowProcSearch(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.paciente_id) return;
    if (editing) {
      createMutation.mutate({ ...form, id: editing.id, procedimento_id: editingProcedimento?.id });
    } else {
      createMutation.mutate(form);
    }
  };

  const adicionarProcedimento = (proc: Procedimento) => {
    if (editing) {
      setEditingProcedimento(proc);
    } else {
      if (!procedimentosSelecionados.find(p => p.id === proc.id)) {
        setProcedimentosSelecionados(prev => [...prev, proc]);
      }
    }
    setShowProcSearch(false);
    setProcSearch('');
  };

  const removerProcedimento = (id: string) => {
    setProcedimentosSelecionados(prev => prev.filter(p => p.id !== id));
  };

  const totalPages = Math.ceil((data?.count ?? 0) / PAGE_SIZE);

  const getPacienteName = (id: string) => pacientes?.find(p => p.id === id)?.nome ?? '...';
  const getProcedimentoLabel = (id: string | null) => {
    if (!id) return null;
    const p = allProcedimentos?.find(p => p.id === id);
    return p ? `${p.codigo} — ${p.descricao}` : null;
  };

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <ClipboardList className="w-6 h-6 text-primary" /> Solicitações de Regulação
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">{data?.count ?? 0} solicitações encontradas</p>
        </div>
        <Button onClick={() => handleOpen()} className="gradient-primary text-primary-foreground gap-2">
          <Plus className="w-4 h-4" /> Nova Solicitação
        </Button>
      </div>

      {/* Filters */}
      <Card className="shadow-card border-border">
        <CardContent className="p-4 flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Buscar por protocolo..." className="pl-9" value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} />
          </div>
          <Select value={filterStatus} onValueChange={v => { setFilterStatus(v); setPage(0); }}>
            <SelectTrigger className="w-40"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os status</SelectItem>
              {Object.entries(statusConfig).map(([k, v]) => (
                <SelectItem key={k} value={k}>{v.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filterPrioridade} onValueChange={v => { setFilterPrioridade(v); setPage(0); }}>
            <SelectTrigger className="w-40"><SelectValue placeholder="Prioridade" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todas prioridades</SelectItem>
              {Object.entries(prioridadeConfig).map(([k, v]) => (
                <SelectItem key={k} value={k}>{v.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Table */}
      <Card className="shadow-card border-border">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead className="font-semibold">Protocolo</TableHead>
                <TableHead className="font-semibold">Paciente</TableHead>
                <TableHead className="font-semibold">Procedimento</TableHead>
                <TableHead className="font-semibold">Prioridade</TableHead>
                <TableHead className="font-semibold">Status</TableHead>
                <TableHead className="font-semibold">Data</TableHead>
                <TableHead className="text-right font-semibold">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 7 }).map((_, j) => (
                      <TableCell key={j}><div className="h-4 bg-muted rounded animate-pulse" /></TableCell>
                    ))}
                  </TableRow>
                ))
              ) : data?.data?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                    <ClipboardList className="w-10 h-10 mx-auto mb-3 opacity-30" />
                    <p>Nenhuma solicitação encontrada.</p>
                  </TableCell>
                </TableRow>
              ) : (
                data?.data?.map(sol => {
                  const pConf = prioridadeConfig[sol.prioridade];
                  const sConf = statusConfig[sol.status];
                  const StatusIcon = sConf.icon;
                  const procLabel = getProcedimentoLabel(sol.procedimento_id);
                  return (
                    <TableRow key={sol.id} className="hover:bg-muted/30 transition-colors">
                      <TableCell>
                        <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-primary">
                          <Hash className="w-3 h-3" />
                          {sol.protocolo ?? 'Gerando...'}
                        </div>
                      </TableCell>
                      <TableCell className="font-medium">{getPacienteName(sol.paciente_id)}</TableCell>
                      <TableCell className="text-xs max-w-[180px]">
                        {procLabel ? (
                          <span className="text-foreground truncate block" title={procLabel}>{procLabel}</span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${pConf.className}`}>
                          {pConf.label}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${sConf.className}`}>
                          <StatusIcon className="w-3 h-3" />
                          {sConf.label}
                        </span>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(sol.data_solicitacao).toLocaleDateString('pt-BR')}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Select
                            value={sol.status}
                            onValueChange={v => updateStatusMutation.mutate({ id: sol.id, status: v as Solicitacao['status'] })}
                          >
                            <SelectTrigger className="h-7 w-32 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {Object.entries(statusConfig).map(([k, v]) => (
                                <SelectItem key={k} value={k} className="text-xs">{v.label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {sol.protocolo && (
                            <ProtocoloImpressao
                              protocolo={sol.protocolo}
                              pacienteNome={getPacienteName(sol.paciente_id)}
                              procedimento={procLabel ?? undefined}
                              prioridade={sol.prioridade}
                              dataSolicitacao={sol.data_solicitacao}
                              tipo="solicitacao"
                            />
                          )}
                          <Button size="sm" variant="ghost" onClick={() => handleOpen(sol)} className="h-8 w-8 p-0">
                            <Edit className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border">
            <p className="text-sm text-muted-foreground">Página {page + 1} de {totalPages} · {data?.count} registros</p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}>
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button variant="outline" size="sm" disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)}>
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Form Dialog */}
      <Dialog open={showForm} onOpenChange={open => !open && handleClose()}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Editar Solicitação' : 'Nova Solicitação de Regulação'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">

            {/* Paciente */}
            <div>
              <Label htmlFor="paciente">Paciente *</Label>
              <Select value={form.paciente_id} onValueChange={v => setForm(f => ({ ...f, paciente_id: v }))}>
                <SelectTrigger id="paciente">
                  <SelectValue placeholder="Selecione o paciente..." />
                </SelectTrigger>
                <SelectContent>
                  {pacientes?.map(p => (
                    <SelectItem key={p.id} value={p.id}>{p.nome}{p.cns ? ` · ${p.cns}` : ''}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Procedimentos SIGTAP — multi-seleção (nova) ou single (edição) */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <Label>
                  {editing ? 'Procedimento SIGTAP' : 'Procedimentos SIGTAP'}
                  {!editing && (
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                      — Adicione quantos precisar. Cada um gera uma solicitação separada.
                    </span>
                  )}
                </Label>
              </div>

              {/* Procedimento selecionado (modo edição) — acima da busca */}
              {editing && editingProcedimento && (
                <div className="flex items-center gap-2 mb-2 p-2.5 rounded-lg border border-border bg-muted/30">
                  <Stethoscope className="w-4 h-4 text-primary flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-mono font-semibold text-primary">{editingProcedimento.codigo}</p>
                    <p className="text-sm truncate">{editingProcedimento.descricao}</p>
                  </div>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setEditingProcedimento(null)} className="h-7 w-7 p-0">
                    <X className="w-3.5 h-3.5" />
                  </Button>
                </div>
              )}

              {/* Campo de busca */}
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
                      <div className="p-3 text-sm text-muted-foreground text-center">
                        Nenhum procedimento encontrado. Importe pelo menu Procedimentos.
                      </div>
                    ) : (
                      procedimentos.map(proc => {
                        const jaAdicionado = procedimentosSelecionados.some(p => p.id === proc.id);
                        return (
                          <button
                            key={proc.id}
                            type="button"
                            disabled={jaAdicionado}
                            className="w-full text-left p-3 hover:bg-muted/50 transition-colors border-b border-border last:border-0 disabled:opacity-50 disabled:cursor-not-allowed"
                            onClick={() => adicionarProcedimento(proc)}
                          >
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-semibold text-primary bg-primary/10 px-1.5 py-0.5 rounded">{proc.codigo}</span>
                              <span className="text-sm flex-1">{proc.descricao}</span>
                              {jaAdicionado && <Badge variant="outline" className="text-xs">Adicionado</Badge>}
                            </div>
                            {proc.complexidade && <p className="text-xs text-muted-foreground mt-0.5">{proc.complexidade}</p>}
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              {/* Lista dos procedimentos adicionados (modo criação) — abaixo da busca */}
              {!editing && procedimentosSelecionados.length > 0 && (
                <div className="space-y-2 mt-2">
                  {procedimentosSelecionados.map((proc, idx) => (
                    <div key={proc.id} className="flex items-center gap-2 p-2.5 rounded-lg border border-border bg-muted/30">
                      <span className="text-xs text-muted-foreground w-5 text-center font-semibold">{idx + 1}</span>
                      <Stethoscope className="w-4 h-4 text-primary flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-mono font-semibold text-primary">{proc.codigo}</p>
                        <p className="text-sm truncate">{proc.descricao}</p>
                        {proc.complexidade && <p className="text-xs text-muted-foreground">{proc.complexidade}</p>}
                      </div>
                      <Button type="button" size="sm" variant="ghost" onClick={() => removerProcedimento(proc.id)} className="h-7 w-7 p-0 text-destructive hover:text-destructive">
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              <p className="text-xs text-muted-foreground mt-1">
                {editing
                  ? 'Busque e selecione o procedimento SIGTAP.'
                  : 'Adicione múltiplos procedimentos. Cada um criará uma solicitação com protocolo próprio.'}
              </p>
            </div>

            {/* Prioridade e CID */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="prioridade">Prioridade *</Label>
                <Select value={form.prioridade} onValueChange={v => setForm(f => ({ ...f, prioridade: v as typeof form.prioridade }))}>
                  <SelectTrigger id="prioridade"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="urgente">🔴 Urgente</SelectItem>
                    <SelectItem value="prioritario">🟡 Prioritário</SelectItem>
                    <SelectItem value="eletivo">🔵 Eletivo</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="cid10">CID-10</Label>
                <Input id="cid10" placeholder="Ex: J18.9" value={form.cid10} onChange={e => setForm(f => ({ ...f, cid10: e.target.value }))} />
              </div>
            </div>

            <div>
              <Label htmlFor="hipotese">Hipótese Diagnóstica</Label>
              <Input id="hipotese" placeholder="Descrição do diagnóstico..." value={form.hipotese_diagnostica} onChange={e => setForm(f => ({ ...f, hipotese_diagnostica: e.target.value }))} />
            </div>

            <div>
              <Label htmlFor="obs">Observações</Label>
              <Textarea id="obs" rows={3} placeholder="Informações adicionais..." value={form.observacoes} onChange={e => setForm(f => ({ ...f, observacoes: e.target.value }))} />
            </div>

            {/* Resumo do que será criado */}
            {!editing && procedimentosSelecionados.length > 1 && (
              <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 text-sm text-primary">
                <strong>{procedimentosSelecionados.length} solicitações</strong> serão criadas, uma para cada procedimento selecionado, cada uma com seu próprio protocolo.
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleClose}>Cancelar</Button>
              <Button
                type="submit"
                className="gradient-primary text-primary-foreground"
                disabled={createMutation.isPending || !form.paciente_id}
              >
                {createMutation.isPending
                  ? 'Salvando...'
                  : editing
                    ? 'Atualizar'
                    : procedimentosSelecionados.length > 1
                      ? `Criar ${procedimentosSelecionados.length} Solicitações`
                      : 'Criar Solicitação'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
