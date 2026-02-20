import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { Stethoscope, Plus, Search, MoreVertical, Edit, Trash2, RefreshCw } from 'lucide-react';

interface Procedimento {
  id: string; codigo: string; descricao: string;
  grupo: string | null; subgrupo: string | null; complexidade: string | null; ativo: boolean | null;
}

const COMPLEXIDADES = ['Atenção Básica', 'Média Complexidade', 'Alta Complexidade'];

export default function Procedimentos() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [items, setItems] = useState<Procedimento[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editando, setEditando] = useState<Procedimento | null>(null);
  const [form, setForm] = useState({ codigo: '', descricao: '', grupo: '', subgrupo: '', complexidade: '' });

  const fetch = async () => {
    setLoading(true);
    const { data } = await supabase.from('procedimentos').select('*').order('codigo');
    if (data) setItems(data);
    setLoading(false);
  };

  useEffect(() => { fetch(); }, []);

  const filtered = items.filter(i =>
    i.codigo.includes(search) || i.descricao.toLowerCase().includes(search.toLowerCase()) || (i.grupo ?? '').toLowerCase().includes(search.toLowerCase())
  );

  const abrir = (item?: Procedimento) => {
    setEditando(item ?? null);
    setForm(item ? { codigo: item.codigo, descricao: item.descricao, grupo: item.grupo ?? '', subgrupo: item.subgrupo ?? '', complexidade: item.complexidade ?? '' } : { codigo: '', descricao: '', grupo: '', subgrupo: '', complexidade: '' });
    setDialog(true);
  };

  const salvar = async () => {
    if (!form.codigo || !form.descricao) { toast({ title: 'Código e descrição são obrigatórios', variant: 'destructive' }); return; }
    setSaving(true);
    const payload = { codigo: form.codigo, descricao: form.descricao, grupo: form.grupo || null, subgrupo: form.subgrupo || null, complexidade: form.complexidade || null, municipio_id: profile?.municipio_id };
    const { error } = editando
      ? await supabase.from('procedimentos').update(payload).eq('id', editando.id)
      : await supabase.from('procedimentos').insert(payload);
    if (error) { toast({ title: 'Erro ao salvar', description: error.message, variant: 'destructive' }); }
    else { toast({ title: editando ? 'Procedimento atualizado!' : 'Procedimento criado!' }); setDialog(false); fetch(); }
    setSaving(false);
  };

  const excluir = async (id: string) => {
    const { error } = await supabase.from('procedimentos').delete().eq('id', id);
    if (error) toast({ title: 'Erro ao excluir', variant: 'destructive' });
    else { toast({ title: 'Procedimento removido' }); fetch(); }
  };

  const complexBadge = (c: string | null) => {
    if (c?.includes('Alta')) return 'bg-red-100 text-red-700';
    if (c?.includes('Média')) return 'bg-yellow-100 text-yellow-700';
    return 'bg-green-100 text-green-700';
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2"><Stethoscope className="w-6 h-6 text-primary" />Procedimentos</h1>
          <p className="text-muted-foreground mt-1">Tabela de procedimentos (SIGTAP)</p>
        </div>
        <Button onClick={() => abrir()} className="gap-2"><Plus className="w-4 h-4" />Novo Procedimento</Button>
      </div>

      <Card className="shadow-card border-border">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Buscar por código ou descrição..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
            </div>
            <Button variant="outline" size="sm" onClick={fetch} className="gap-1.5"><RefreshCw className="w-3.5 h-3.5" />Atualizar</Button>
            <Badge variant="outline">{filtered.length} procedimentos</Badge>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow className="bg-muted/40">
              <TableHead>Código</TableHead><TableHead>Descrição</TableHead><TableHead>Grupo</TableHead><TableHead>Complexidade</TableHead><TableHead className="text-right">Ações</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={5} className="text-center py-10 text-muted-foreground">Carregando...</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={5} className="text-center py-10 text-muted-foreground">Nenhum procedimento encontrado.</TableCell></TableRow>
              ) : filtered.map(item => (
                <TableRow key={item.id} className="hover:bg-muted/30">
                  <TableCell className="font-mono text-sm font-medium">{item.codigo}</TableCell>
                  <TableCell className="text-sm">{item.descricao}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{item.grupo ?? '—'}</TableCell>
                  <TableCell>{item.complexidade ? <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${complexBadge(item.complexidade)}`}>{item.complexidade}</span> : '—'}</TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button variant="ghost" size="sm" className="h-8 w-8 p-0"><MoreVertical className="w-4 h-4" /></Button></DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => abrir(item)}><Edit className="w-4 h-4 mr-2" />Editar</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => excluir(item.id)} className="text-destructive"><Trash2 className="w-4 h-4 mr-2" />Excluir</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editando ? 'Editar Procedimento' : 'Novo Procedimento'}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Código SIGTAP *</Label><Input placeholder="Ex: 0301010064" value={form.codigo} onChange={e => setForm(f => ({ ...f, codigo: e.target.value }))} /></div>
              <div className="space-y-1.5"><Label>Complexidade</Label>
                <Select value={form.complexidade} onValueChange={v => setForm(f => ({ ...f, complexidade: v }))}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>{COMPLEXIDADES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5"><Label>Descrição *</Label><Input placeholder="Nome do procedimento" value={form.descricao} onChange={e => setForm(f => ({ ...f, descricao: e.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Grupo</Label><Input placeholder="Ex: Consultas" value={form.grupo} onChange={e => setForm(f => ({ ...f, grupo: e.target.value }))} /></div>
              <div className="space-y-1.5"><Label>Subgrupo</Label><Input placeholder="Ex: Clínica Médica" value={form.subgrupo} onChange={e => setForm(f => ({ ...f, subgrupo: e.target.value }))} /></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(false)}>Cancelar</Button>
            <Button onClick={salvar} disabled={saving}>{saving ? 'Salvando...' : editando ? 'Salvar' : 'Criar'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
