import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { Building2, Plus, Search, MoreVertical, Edit, Power, PowerOff, CheckCircle2, XCircle, RefreshCw } from 'lucide-react';

interface Posto { id: string; nome: string; cnes: string | null; endereco: string | null; telefone: string | null; email: string | null; responsavel: string | null; ativo: boolean | null; }

export default function PostosSaude() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [items, setItems] = useState<Posto[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editando, setEditando] = useState<Posto | null>(null);
  const [form, setForm] = useState({ nome: '', cnes: '', endereco: '', telefone: '', email: '', responsavel: '' });

  const fetchAll = async () => {
    setLoading(true);
    const { data } = await supabase.from('postos_saude').select('*').order('nome');
    if (data) setItems(data);
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const filtered = items.filter(i => i.nome.toLowerCase().includes(search.toLowerCase()) || (i.cnes ?? '').includes(search) || (i.responsavel ?? '').toLowerCase().includes(search.toLowerCase()));

  const abrir = (item?: Posto) => {
    setEditando(item ?? null);
    setForm(item ? { nome: item.nome, cnes: item.cnes ?? '', endereco: item.endereco ?? '', telefone: item.telefone ?? '', email: item.email ?? '', responsavel: item.responsavel ?? '' } : { nome: '', cnes: '', endereco: '', telefone: '', email: '', responsavel: '' });
    setDialog(true);
  };

  const salvar = async () => {
    if (!form.nome) { toast({ title: 'Nome é obrigatório', variant: 'destructive' }); return; }
    setSaving(true);
    const payload = { nome: form.nome, cnes: form.cnes || null, endereco: form.endereco || null, telefone: form.telefone || null, email: form.email || null, responsavel: form.responsavel || null, municipio_id: profile!.municipio_id! };
    const { error } = editando ? await supabase.from('postos_saude').update(payload).eq('id', editando.id) : await supabase.from('postos_saude').insert(payload);
    if (error) toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    else { toast({ title: editando ? 'Posto atualizado!' : 'Posto cadastrado!' }); setDialog(false); fetchAll(); }
    setSaving(false);
  };

  const toggleAtivo = async (p: Posto) => {
    await supabase.from('postos_saude').update({ ativo: !p.ativo }).eq('id', p.id);
    toast({ title: `Posto ${!p.ativo ? 'ativado' : 'desativado'}` }); fetchAll();
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2"><Building2 className="w-6 h-6 text-primary" />Postos de Saúde</h1>
          <p className="text-muted-foreground mt-1">Cadastro e gestão das unidades de saúde</p>
        </div>
        <Button onClick={() => abrir()} className="gap-2"><Plus className="w-4 h-4" />Novo Posto</Button>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total', value: items.length, color: 'text-primary' },
          { label: 'Ativos', value: items.filter(i => i.ativo !== false).length, color: 'text-secondary' },
          { label: 'Inativos', value: items.filter(i => i.ativo === false).length, color: 'text-destructive' },
        ].map(c => (
          <Card key={c.label} className="shadow-card border-border"><CardContent className="p-4"><p className="text-xs text-muted-foreground">{c.label}</p><p className={`text-2xl font-bold ${c.color}`}>{c.value}</p></CardContent></Card>
        ))}
      </div>

      <Card className="shadow-card border-border">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-sm"><Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><Input placeholder="Buscar por nome, CNES ou responsável..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" /></div>
            <Button variant="outline" size="sm" onClick={fetchAll} className="gap-1.5"><RefreshCw className="w-3.5 h-3.5" />Atualizar</Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow className="bg-muted/40"><TableHead>Nome</TableHead><TableHead>CNES</TableHead><TableHead>Responsável</TableHead><TableHead>Telefone</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Ações</TableHead></TableRow></TableHeader>
            <TableBody>
              {loading ? <TableRow><TableCell colSpan={6} className="text-center py-10 text-muted-foreground">Carregando...</TableCell></TableRow>
                : filtered.length === 0 ? <TableRow><TableCell colSpan={6} className="text-center py-10 text-muted-foreground">Nenhum posto cadastrado.</TableCell></TableRow>
                : filtered.map(item => (
                  <TableRow key={item.id} className="hover:bg-muted/30">
                    <TableCell className="font-medium">{item.nome}</TableCell>
                    <TableCell className="font-mono text-sm">{item.cnes ?? '—'}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{item.responsavel ?? '—'}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{item.telefone ?? '—'}</TableCell>
                    <TableCell>{item.ativo !== false ? <Badge className="bg-secondary/15 text-secondary border-secondary/30"><CheckCircle2 className="w-3 h-3 mr-1" />Ativo</Badge> : <Badge variant="outline" className="text-muted-foreground"><XCircle className="w-3 h-3 mr-1" />Inativo</Badge>}</TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild><Button variant="ghost" size="sm" className="h-8 w-8 p-0"><MoreVertical className="w-4 h-4" /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => abrir(item)}><Edit className="w-4 h-4 mr-2" />Editar</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => toggleAtivo(item)}>{item.ativo !== false ? <PowerOff className="w-4 h-4 mr-2" /> : <Power className="w-4 h-4 mr-2" />}{item.ativo !== false ? 'Desativar' : 'Ativar'}</DropdownMenuItem>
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
          <DialogHeader><DialogTitle>{editando ? 'Editar Posto de Saúde' : 'Novo Posto de Saúde'}</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5"><Label>Nome *</Label><Input placeholder="Ex: UBS Centro" value={form.nome} onChange={e => setForm(f => ({ ...f, nome: e.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>CNES</Label><Input placeholder="Código CNES" value={form.cnes} onChange={e => setForm(f => ({ ...f, cnes: e.target.value }))} /></div>
              <div className="space-y-1.5"><Label>Telefone</Label><Input placeholder="(00) 00000-0000" value={form.telefone} onChange={e => setForm(f => ({ ...f, telefone: e.target.value }))} /></div>
            </div>
            <div className="space-y-1.5"><Label>Endereço</Label><Input placeholder="Rua, número, bairro" value={form.endereco} onChange={e => setForm(f => ({ ...f, endereco: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>E-mail</Label><Input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>Responsável</Label><Input placeholder="Nome do responsável" value={form.responsavel} onChange={e => setForm(f => ({ ...f, responsavel: e.target.value }))} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(false)}>Cancelar</Button>
            <Button onClick={salvar} disabled={saving}>{saving ? 'Salvando...' : editando ? 'Salvar' : 'Cadastrar'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
