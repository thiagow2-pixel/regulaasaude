import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { useToast } from '@/hooks/use-toast';
import {
  Plus, Search, Filter, Users, Edit, Trash2, Eye,
  ChevronLeft, ChevronRight, Phone, Calendar, UserCheck,
  AlertTriangle, Copy, ArrowRight, RefreshCw
} from 'lucide-react';
import { fmtDate } from '@/lib/dateUtils';
import { normalizeString } from '@/lib/utils';

// Mask helpers — display only, values are stripped before save
const maskCPF = (v: string) => v.replace(/\D/g, '').slice(0, 11)
  .replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
const maskPhone = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 10) return d.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{4})(\d)/, '$1-$2');
  return d.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{5})(\d)/, '$1-$2');
};
const maskCEP = (v: string) => v.replace(/\D/g, '').slice(0, 8).replace(/(\d{5})(\d)/, '$1-$2');
const maskCNS = (v: string) => v.replace(/\D/g, '').slice(0, 15).replace(/(\d{3})(\d{4})(\d{4})(\d{0,4})/, '$1 $2 $3 $4').trim();
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle
} from '@/components/ui/alert-dialog';

interface Paciente {
  id: string;
  nome: string;
  cns: string | null;
  cpf: string | null;
  data_nascimento: string | null;
  sexo: 'M' | 'F' | 'I' | null;
  telefone: string | null;
  email: string | null;
  nome_mae: string | null;
  endereco: string | null;
  bairro: string | null;
  cep: string | null;
  cidade: string | null;
  estado: string | null;
  municipio_id: string;
  posto_id: string | null;
  ativo: boolean;
  created_at: string;
}

const PAGE_SIZE = 15;

function calcularIdade(dataNascimento: string | null): string {
  if (!dataNascimento) return '-';
  // Usa apenas a parte da data para evitar problema de timezone
  const [y, m, d] = dataNascimento.split('T')[0].split('-').map(Number);
  const hoje = new Date();
  let idade = hoje.getFullYear() - y;
  const mesOk = hoje.getMonth() + 1 - m;
  if (mesOk < 0 || (mesOk === 0 && hoje.getDate() < d)) idade--;
  return `${idade} anos`;
}

function formatCPF(cpf: string | null) {
  if (!cpf) return '-';
  return cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
}

function formatCNS(cns: string | null) {
  if (!cns) return '-';
  return cns.replace(/(\d{3})(\d{4})(\d{4})(\d{4})/, '$1 $2 $3 $4');
}

const emptyForm = {
  nome: '', cns: '', cpf: '', data_nascimento: '', sexo: '' as '' | 'M' | 'F' | 'I',
  telefone: '', email: '', nome_mae: '', endereco: '', bairro: '', cep: '', cidade: '', estado: '',
  posto_id: '' as string,
};

interface PostoSaude { id: string; nome: string; }

export default function Pacientes() {
  const { profile, isEnfermeiro } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearch(search.trim()), 400);
    return () => window.clearTimeout(timeout);
  }, [search]);
  const [page, setPage] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [showDetail, setShowDetail] = useState<Paciente | null>(null);
  const [editing, setEditing] = useState<Paciente | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [filterAtivo, setFilterAtivo] = useState<'todos' | 'ativo' | 'inativo'>('ativo');
  const [showDuplicidades, setShowDuplicidades] = useState(false);
  const [loadingDups, setLoadingDups] = useState(false);
  const [dupsList, setDupsList] = useState<{ nome: string; count: number; ids: string[]; data_nascimento?: string; cpf?: string }[]>([]);
  const [selectedDupsName, setSelectedDupsName] = useState<string | null>(null);
  const [selectedDupsRecords, setSelectedDupsRecords] = useState<Paciente[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [merging, setMerging] = useState(false);

  // Busca detalhes dos registros duplicados selecionados
  const carregarRegistrosDuplicados = async (name: string, ids: string[]) => {
    setSelectedDupsName(name);
    setLoadingRecords(true);
    try {
      const { data } = await supabase.from('pacientes').select('*').in('id', ids);
      if (data) setSelectedDupsRecords(data as Paciente[]);
    } catch (e) {
      toast({ title: 'Erro ao carregar registros', variant: 'destructive' });
    } finally {
      setLoadingRecords(false);
    }
  };

  const buscarDuplicidades = async () => {
    setLoadingDups(true);
    try {
      // Busca todos os nomes para processar em memória
      const { data } = await supabase.from('pacientes').select('id, nome, data_nascimento, cpf').eq('ativo', true);
      if (data) {
        const counts: Record<string, { count: number; ids: string[]; originalName: string; dob?: string; cpf?: string }> = {};
        data.forEach(p => {
          const normName = normalizeString(p.nome);
          const dob = p.data_nascimento || '';
          const cpf = p.cpf || '';
          const key = `${normName}|${dob}|${cpf}`;
          
          if (!counts[key]) {
            counts[key] = { 
              count: 0, 
              ids: [], 
              originalName: p.nome,
              dob: p.data_nascimento || undefined,
              cpf: p.cpf || undefined
            };
          }
          counts[key].count++;
          counts[key].ids.push(p.id);
        });

        const list = Object.entries(counts)
          .filter(([_, info]) => info.count > 1)
          .map(([_, info]) => ({
            nome: info.originalName,
            count: info.count,
            ids: info.ids,
            data_nascimento: info.dob,
            cpf: info.cpf
          }))
          .sort((a, b) => b.count - a.count);
        
        setDupsList(list);
        setShowDuplicidades(true);
      }
    } catch (e) {
      toast({ title: 'Erro ao buscar duplicidades', variant: 'destructive' });
    } finally {
      setLoadingDups(false);
    }
  };

  const unificarAutomatico = async () => {
    // Apenas unifica se tiver Nome, Data Nasc e CPF preenchidos e idênticos
    const perfeitos = dupsList.filter(d => d.nome && d.data_nascimento && d.cpf);
    if (perfeitos.length === 0) {
      toast({ title: 'Nenhuma duplicidade perfeita encontrada', description: 'Duplicidades perfeitas são as que possuem Nome, CPF e Data de Nascimento idênticos.' });
      return;
    }

    if (!confirm(`Deseja unificar automaticamente ${perfeitos.length} grupos de pacientes com dados idênticos?`)) return;

    setMerging(true);
    let totalUnidos = 0;
    try {
      for (const grupo of perfeitos) {
        // Mantém o primeiro ID, une os outros
        await unirPacientes(grupo.ids[0], grupo.ids.slice(1));
        totalUnidos++;
      }
      toast({ title: `${totalUnidos} grupos unificados com sucesso!` });
      buscarDuplicidades();
    } catch (e: any) {
      toast({ title: 'Erro na unificação automática', description: e.message, variant: 'destructive' });
    } finally {
      setMerging(false);
    }
  };

  const unirPacientes = async (targetId: string, sourceIds: string[]) => {
    setMerging(true);
    try {
      const tables = [
        'aplicacoes_vacinacao',
        'dispensacoes',
        'transferencias',
        'viagem_passageiros',
        'notificacoes_epidemiologicas',
        'solicitacoes',
        'atendimentos'
      ];

      for (const sourceId of sourceIds) {
        if (sourceId === targetId) continue;

        // Atualizar referências em todas as tabelas
        // Atualizar referências em todas as tabelas
        for (const table of tables) {
          await (supabase.from(table as any) as any).update({ paciente_id: targetId }).eq('paciente_id', sourceId);
        }

        // Inativar o paciente antigo (ou deletar se preferir, mas inativar é mais seguro)
        await supabase.from('pacientes').update({ ativo: false }).eq('id', sourceId);
      }

      toast({ title: 'Pacientes unidos com sucesso!' });
      queryClient.invalidateQueries({ queryKey: ['pacientes'] });
      setShowDuplicidades(false);
      setSelectedDupsName(null);
    } catch (e: any) {
      toast({ title: 'Erro ao unir pacientes', description: e.message, variant: 'destructive' });
    } finally {
      setMerging(false);
    }
  };

  // Postos de saúde para seleção
  const { data: postos } = useQuery({
    queryKey: ['postos-saude-select'],
    queryFn: async () => {
      const { data } = await supabase.from('postos_saude').select('id, nome').eq('ativo', true).order('nome');
      return (data ?? []) as PostoSaude[];
    },
  });

  const { data, isLoading } = useQuery({
    queryKey: ['pacientes', debouncedSearch, page, filterAtivo],
    staleTime: 45_000,
    placeholderData: (previousData) => previousData,
    queryFn: async () => {
      let q = supabase.from('pacientes').select('*', { count: debouncedSearch ? 'exact' : 'planned' });
      if (debouncedSearch) {
        const term = debouncedSearch.replace(/[,%()]/g, ' ').trim();
        const digits = term.replace(/\D/g, '');
        if (digits.length >= 3 && /^[\d.\-\s]+$/.test(term)) {
          q = q.or(`cpf.ilike.%${digits}%,cns.ilike.%${digits}%`);
        } else {
          q = q.or(`nome.ilike.%${term}%,cpf.ilike.%${term}%,cns.ilike.%${term}%`);
        }
      }
      if (filterAtivo !== 'todos') q = q.eq('ativo', filterAtivo === 'ativo');
      q = q.order('nome').range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
      const { data, error, count } = await q;
      if (error) throw error;
      return { data: data as Paciente[], count: count ?? 0 };
    },
  });

  const upsertMutation = useMutation({
    mutationFn: async (values: typeof form & { id?: string }) => {
      const payload = {
        nome: values.nome,
        cns: values.cns || null,
        cpf: values.cpf?.replace(/\D/g, '') || null,
        data_nascimento: values.data_nascimento || null,
        sexo: (values.sexo || null) as 'M' | 'F' | 'I' | null,
        telefone: values.telefone?.replace(/\D/g, '') || null,
        email: values.email || null,
        nome_mae: values.nome_mae || null,
        endereco: values.endereco || null,
        bairro: values.bairro || null,
        cep: values.cep?.replace(/\D/g, '') || null,
        cidade: values.cidade || null,
        estado: values.estado || null,
        municipio_id: profile!.municipio_id!,
        posto_id: isEnfermeiro ? (profile!.posto_id ?? null) : (values.posto_id || null),
      };
      if (values.id) {
        const { error } = await supabase.from('pacientes').update(payload).eq('id', values.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('pacientes').insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pacientes'] });
      toast({ title: editing ? 'Paciente atualizado!' : 'Paciente cadastrado!' });
      handleClose();
    },
    onError: (e: Error) => toast({ title: 'Erro', description: e.message, variant: 'destructive' }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('pacientes').update({ ativo: false }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pacientes'] });
      toast({ title: 'Paciente inativado.' });
      setDeleteId(null);
    },
    onError: (e: Error) => toast({ title: 'Erro', description: e.message, variant: 'destructive' }),
  });

  const handleOpen = (pac?: Paciente) => {
    if (pac) {
      setEditing(pac);
      setForm({
        nome: pac.nome, cns: pac.cns ?? '', cpf: pac.cpf ?? '',
        data_nascimento: pac.data_nascimento ?? '', sexo: pac.sexo ?? '',
        telefone: pac.telefone ?? '', email: pac.email ?? '',
        nome_mae: pac.nome_mae ?? '', endereco: pac.endereco ?? '',
        bairro: pac.bairro ?? '', cep: pac.cep ?? '',
        cidade: pac.cidade ?? '', estado: pac.estado ?? '',
        posto_id: pac.posto_id ?? '',
      });
    } else {
      setEditing(null);
      setForm(emptyForm);
    }
    setShowForm(true);
  };

  const handleClose = () => { setShowForm(false); setEditing(null); setForm(emptyForm); };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nome.trim()) return;
    upsertMutation.mutate(editing ? { ...form, id: editing.id } : form);
  };

  const totalPages = Math.ceil((data?.count ?? 0) / PAGE_SIZE);

  return (
    <div className="p-3 md:p-6 space-y-4 md:space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-foreground flex items-center gap-2">
            <Users className="w-5 h-5 md:w-6 md:h-6 text-primary" /> Pacientes
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {data?.count ?? 0} paciente{(data?.count ?? 0) !== 1 ? 's' : ''} cadastrado{(data?.count ?? 0) !== 1 ? 's' : ''}
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={buscarDuplicidades} disabled={loadingDups} className="gap-2">
            {loadingDups ? <RefreshCw className="w-4 h-4 animate-spin" /> : <AlertTriangle className="w-4 h-4 text-amber-500" />}
            Duplicidades
          </Button>
          <Button size="sm" onClick={() => handleOpen()} className="gradient-primary text-primary-foreground gap-2">
            <Plus className="w-4 h-4" /> Novo Paciente
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="shadow-card border-border">
        <CardContent className="p-3 md:p-4 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nome, CPF ou CNS..."
              className="pl-9"
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(0); }}
            />
          </div>
          <Select value={filterAtivo} onValueChange={(v) => { setFilterAtivo(v as typeof filterAtivo); setPage(0); }}>
            <SelectTrigger className="w-40">
              <Filter className="w-4 h-4 mr-2 text-muted-foreground" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ativo">Ativos</SelectItem>
              <SelectItem value="inativo">Inativos</SelectItem>
              <SelectItem value="todos">Todos</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Table */}
      <Card className="shadow-card border-border overflow-hidden">
        <CardContent className="p-0 overflow-x-auto">
          <Table className="min-w-[800px]">
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead className="font-semibold">Nome</TableHead>
                <TableHead className="font-semibold">CNS</TableHead>
                <TableHead className="font-semibold">CPF</TableHead>
                <TableHead className="font-semibold">Idade / Sexo</TableHead>
                <TableHead className="font-semibold">Telefone</TableHead>
                <TableHead className="font-semibold">Situação</TableHead>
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
                    <Users className="w-10 h-10 mx-auto mb-3 opacity-30" />
                    <p>Nenhum paciente encontrado.</p>
                  </TableCell>
                </TableRow>
              ) : (
                data?.data?.map(pac => (
                  <TableRow key={pac.id} className="hover:bg-muted/30 transition-colors">
                    <TableCell className="font-medium">{pac.nome}</TableCell>
                    <TableCell className="font-mono text-xs">{formatCNS(pac.cns)}</TableCell>
                    <TableCell className="font-mono text-xs">{formatCPF(pac.cpf)}</TableCell>
                    <TableCell>
                      {calcularIdade(pac.data_nascimento)}
                      {pac.sexo && (
                        <span className="ml-2 text-xs text-muted-foreground">
                          ({pac.sexo === 'M' ? 'Masc' : pac.sexo === 'F' ? 'Fem' : 'Ind'})
                        </span>
                      )}
                    </TableCell>
                    <TableCell>{pac.telefone ?? '-'}</TableCell>
                    <TableCell>
                      <Badge variant={pac.ativo ? 'default' : 'secondary'} className="text-xs">
                        {pac.ativo ? 'Ativo' : 'Inativo'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button size="sm" variant="ghost" onClick={() => setShowDetail(pac)} className="h-8 w-8 p-0">
                          <Eye className="w-4 h-4" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => handleOpen(pac)} className="h-8 w-8 p-0">
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setDeleteId(pac.id)} className="h-8 w-8 p-0 hover:text-destructive">
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 px-3 md:px-4 py-3 border-t border-border">
            <p className="text-xs sm:text-sm text-muted-foreground">
              Página {page + 1} de {totalPages} · {data?.count} registros
            </p>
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
            <DialogTitle>{editing ? 'Editar Paciente' : 'Novo Paciente'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Dados Pessoais */}
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Dados Pessoais</h3>
              <div className="grid grid-cols-1 gap-3">
                <div>
                  <Label htmlFor="nome">Nome Completo *</Label>
                  <Input id="nome" value={form.nome} onChange={e => setForm(f => ({ ...f, nome: e.target.value }))} required />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="nome_mae">Nome da Mãe</Label>
                    <Input id="nome_mae" value={form.nome_mae} onChange={e => setForm(f => ({ ...f, nome_mae: e.target.value }))} />
                  </div>
                  <div>
                    <Label htmlFor="data_nascimento">Data de Nascimento</Label>
                    <Input id="data_nascimento" type="date" value={form.data_nascimento} onChange={e => setForm(f => ({ ...f, data_nascimento: e.target.value }))} />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <Label htmlFor="cns">CNS</Label>
                    <Input id="cns" placeholder="000 0000 0000 0000" value={maskCNS(form.cns)} onChange={e => setForm(f => ({ ...f, cns: e.target.value }))} />
                  </div>
                  <div>
                    <Label htmlFor="cpf">CPF</Label>
                    <Input id="cpf" placeholder="000.000.000-00" value={maskCPF(form.cpf)} onChange={e => setForm(f => ({ ...f, cpf: e.target.value }))} />
                  </div>
                  <div>
                    <Label htmlFor="sexo">Sexo</Label>
                    <Select value={form.sexo} onValueChange={v => setForm(f => ({ ...f, sexo: v as '' | 'M' | 'F' | 'I' }))}>
                      <SelectTrigger id="sexo"><SelectValue placeholder="Selecione" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="M">Masculino</SelectItem>
                        <SelectItem value="F">Feminino</SelectItem>
                        <SelectItem value="I">Indeterminado</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="telefone">Telefone</Label>
                    <Input id="telefone" placeholder="(00) 00000-0000" value={maskPhone(form.telefone)} onChange={e => setForm(f => ({ ...f, telefone: e.target.value }))} />
                  </div>
                  <div>
                    <Label htmlFor="email">E-mail</Label>
                    <Input id="email" type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
                  </div>
                </div>
              </div>
            </div>

            {/* Endereço */}
            <div className="space-y-1 pt-2 border-t border-border">
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Endereço</h3>
              <div className="grid grid-cols-1 gap-3">
                <div>
                  <Label htmlFor="endereco">Endereço</Label>
                  <Input id="endereco" value={form.endereco} onChange={e => setForm(f => ({ ...f, endereco: e.target.value }))} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <Label htmlFor="bairro">Bairro</Label>
                    <Input id="bairro" value={form.bairro} onChange={e => setForm(f => ({ ...f, bairro: e.target.value }))} />
                  </div>
                  <div>
                    <Label htmlFor="cidade">Cidade</Label>
                    <Input id="cidade" value={form.cidade} onChange={e => setForm(f => ({ ...f, cidade: e.target.value }))} />
                  </div>
                  <div>
                    <Label htmlFor="cep">CEP</Label>
                    <Input id="cep" placeholder="00000-000" value={maskCEP(form.cep)} onChange={e => setForm(f => ({ ...f, cep: e.target.value }))} />
                  </div>
                </div>
              </div>
            </div>

            {/* Posto de Saúde */}
            <div className="space-y-1 pt-2 border-t border-border">
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Unidade de Saúde</h3>
              {isEnfermeiro ? (
                <div className="flex items-center gap-2 py-2">
                  <UserCheck className="w-4 h-4 text-primary" />
                  <span className="text-sm font-medium">
                    {postos?.find(p => p.id === profile?.posto_id)?.nome ?? 'Seu posto de saúde'}
                  </span>
                  <span className="text-xs text-muted-foreground">(vinculado automaticamente)</span>
                </div>
              ) : (
                <div>
                  <Label htmlFor="posto_id">Posto de Saúde</Label>
                  <Select value={form.posto_id} onValueChange={v => setForm(f => ({ ...f, posto_id: v }))}>
                    <SelectTrigger id="posto_id"><SelectValue placeholder="Selecione o posto..." /></SelectTrigger>
                    <SelectContent>
                      {postos?.map(p => (
                        <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={handleClose}>Cancelar</Button>
              <Button type="submit" className="gradient-primary text-primary-foreground" disabled={upsertMutation.isPending}>
                {upsertMutation.isPending ? 'Salvando...' : editing ? 'Salvar Alterações' : 'Cadastrar Paciente'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Detail Dialog */}
      <Dialog open={!!showDetail} onOpenChange={open => !open && setShowDetail(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-primary" /> Dados do Paciente
            </DialogTitle>
          </DialogHeader>
          {showDetail && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="col-span-2">
                  <p className="text-xs text-muted-foreground uppercase tracking-wide">Nome</p>
                  <p className="font-semibold text-base">{showDetail.nome}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide">CNS</p>
                  <p className="font-mono">{formatCNS(showDetail.cns)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide">CPF</p>
                  <p className="font-mono">{formatCPF(showDetail.cpf)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide flex items-center gap-1"><Calendar className="w-3 h-3" /> Nascimento</p>
                  <p>{fmtDate(showDetail.data_nascimento)} · {calcularIdade(showDetail.data_nascimento)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide">Sexo</p>
                  <p>{showDetail.sexo === 'M' ? 'Masculino' : showDetail.sexo === 'F' ? 'Feminino' : showDetail.sexo === 'I' ? 'Indeterminado' : '-'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide flex items-center gap-1"><Phone className="w-3 h-3" /> Telefone</p>
                  <p>{showDetail.telefone ?? '-'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide">Nome da Mãe</p>
                  <p>{showDetail.nome_mae ?? '-'}</p>
                </div>
                {showDetail.endereco && (
                  <div className="col-span-2">
                    <p className="text-xs text-muted-foreground uppercase tracking-wide">Endereço</p>
                    <p>{showDetail.endereco}, {showDetail.bairro} - {showDetail.cidade}/{showDetail.estado} {showDetail.cep}</p>
                  </div>
                )}
              </div>
              <div className="flex gap-2 pt-2 border-t border-border">
                <Button variant="outline" className="flex-1" onClick={() => { setShowDetail(null); handleOpen(showDetail); }}>
                  <Edit className="w-4 h-4 mr-2" /> Editar
                </Button>
                <Button variant="outline" className="flex-1" onClick={() => setShowDetail(null)}>
                  Fechar
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <AlertDialog open={!!deleteId} onOpenChange={open => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Inativar Paciente</AlertDialogTitle>
            <AlertDialogDescription>
              O paciente será marcado como inativo. Esta ação pode ser revertida posteriormente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteId && deleteMutation.mutate(deleteId)}
            >
              Inativar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {/* Duplicidades Dialog */}
      <Dialog open={showDuplicidades} onOpenChange={setShowDuplicidades}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" /> Pacientes Duplicados
            </DialogTitle>
            {!selectedDupsName && dupsList.some(d => d.nome && d.data_nascimento && d.cpf) && (
              <Button size="sm" variant="outline" onClick={unificarAutomatico} className="ml-auto text-[10px] h-7 border-primary text-primary hover:bg-primary/5">
                <RefreshCw className={`w-3 h-3 mr-1 ${merging ? 'animate-spin' : ''}`} /> Unificação Automática (Dados Idênticos)
              </Button>
            )}
          </DialogHeader>

          {selectedDupsName ? (
            <div className="space-y-4">
              <Button variant="ghost" size="sm" onClick={() => setSelectedDupsName(null)} className="mb-2">
                <ChevronLeft className="w-4 h-4 mr-1" /> Voltar para a lista
              </Button>
              <div className="bg-muted/50 p-4 rounded-lg border border-border">
                <h3 className="font-semibold text-lg mb-1">Unindo registros para: {selectedDupsName}</h3>
                <p className="text-sm text-muted-foreground">
                  Escolha qual registro deseja **MANTER**. Os demais serão inativados e seus históricos serão transferidos para o registro mantido.
                </p>
              </div>

              <div className="space-y-3">
                {loadingRecords ? (
                  <div className="py-8 text-center"><RefreshCw className="w-6 h-6 animate-spin mx-auto" /></div>
                ) : selectedDupsRecords.map((pac, idx, arr) => {
                  const others = arr.filter((_, i) => i !== idx);
                  const isDiffCpf = others.some(o => o.cpf !== pac.cpf);
                  const isDiffDob = others.some(o => o.data_nascimento !== pac.data_nascimento);
                  const isDiffNome = others.some(o => normalizeString(o.nome) !== normalizeString(pac.nome));

                  return (
                    <Card key={pac.id} className="border-border hover:border-primary/50 transition-colors">
                      <CardContent className="p-4 flex items-center justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <p className={`font-medium truncate ${isDiffNome ? 'bg-yellow-100 px-1 rounded' : ''}`}>{pac.nome}</p>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-xs text-muted-foreground">
                            <span className={`flex items-center gap-1 ${isDiffCpf ? 'bg-yellow-100 px-1 rounded text-foreground' : ''}`}>
                              <Copy className="w-3 h-3" /> CPF: {formatCPF(pac.cpf)}
                            </span>
                            <span className={`flex items-center gap-1 ${isDiffDob ? 'bg-yellow-100 px-1 rounded text-foreground' : ''}`}>
                              <Calendar className="w-3 h-3" /> Nasc: {fmtDate(pac.data_nascimento)}
                            </span>
                            <span className="flex items-center gap-1">
                              <Badge variant={pac.ativo ? 'default' : 'secondary'} className="text-[10px] h-4">
                                {pac.ativo ? 'Ativo' : 'Inativo'}
                              </Badge>
                            </span>
                          </div>
                        </div>
                      <Button 
                        size="sm" 
                        className="gradient-primary"
                        disabled={merging}
                        onClick={() => {
                          const allIds = dupsList.find(d => normalizeString(d.nome) === normalizeString(selectedDupsName))?.ids || [];
                          unirPacientes(pac.id, allIds);
                        }}
                      >
                        {merging ? 'Processando...' : 'Manter este'}
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </Button>
                    </CardContent>
                  </Card>
                )})}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Foram encontrados os seguintes nomes com múltiplos cadastros. Clique em um nome para resolver as duplicidades.
              </p>
              
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Paciente</TableHead>
                    <TableHead>CPF / Data Nasc.</TableHead>
                    <TableHead className="text-center">Registros</TableHead>
                    <TableHead className="text-right">Ação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {dupsList.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center py-8 text-muted-foreground italic">
                        Nenhuma duplicidade encontrada no momento.
                      </TableCell>
                    </TableRow>
                  ) : (
                    dupsList.map(dup => (
                      <TableRow key={`${dup.nome}-${dup.data_nascimento}-${dup.cpf}`}>
                        <TableCell className="font-medium">{dup.nome}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {dup.cpf ? formatCPF(dup.cpf) : 'Sem CPF'} <br/>
                          {dup.data_nascimento ? fmtDate(dup.data_nascimento) : 'Sem Data'}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant="secondary" className="bg-amber-100 text-amber-700 border-amber-200">
                            {dup.count} duplicados
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button size="sm" variant="ghost" onClick={() => carregarRegistrosDuplicados(dup.nome, dup.ids)}>
                            Resolver <ChevronRight className="w-4 h-4 ml-1" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
