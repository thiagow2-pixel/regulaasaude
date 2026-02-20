import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { Car, Plus, Search, MoreVertical, Edit, RefreshCw, CheckCircle2, XCircle } from 'lucide-react';

interface Veiculo {
  id: string; placa: string; modelo: string | null; tipo: string | null; capacidade: number | null; ativo: boolean | null; municipio_id: string;
}

const TIPOS = ['Ambulância', 'Van', 'Ônibus', 'Carro', 'Moto'];

export default function Transporte() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [items, setItems] = useState<Veiculo[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editando, setEditando] = useState<Veiculo | null>(null);
  const [form, setForm] = useState({ placa: '', modelo: '', tipo: '', capacidade: '1' });

  const fetchAll = async () => {
    setLoading(true);
    const { data } = await supabase.from('veiculos').select('*').order('placa');
    if (data) setItems(data);
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const filtered = items.filter(i => i.placa.includes(search.toUpperCase()) || (i.modelo ?? '').toLowerCase().includes(search.toLowerCase()) || (i.tipo ?? '').toLowerCase().includes(search.toLowerCase()));

  const abrir = (item?: Veiculo) => {
    setEditando(item ?? null);
    setForm(item ? { placa: item.placa, modelo: item.modelo ?? '', tipo: item.tipo ?? '', capacidade: String(item.capacidade ?? 1) } : { placa: '', modelo: '', tipo: '', capacidade: '1' });
    setDialog(true);
  };

  const salvar = async () => {
    if (!form.placa) { toast({ title: 'Placa é obrigatória', variant: 'destructive' }); return; }
    setSaving(true);
    const payload = { placa: form.placa.toUpperCase(), modelo: form.modelo || null, tipo: form.tipo || null, capacidade: Number(form.capacidade), municipio_id: profile!.municipio_id! };
    const { error } = editando
      ? await supabase.from('veiculos').update(payload).eq('id', editando.id)
      : await supabase.from('veiculos').insert(payload);
    if (error) toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    else { toast({ title: editando ? 'Veículo atualizado!' : 'Veículo cadastrado!' }); setDialog(false); fetchAll(); }
    setSaving(false);
  };

  const toggleAtivo = async (v: Veiculo) => {
    await supabase.from('veiculos').update({ ativo: !v.ativo }).eq('id', v.id);
    toast({ title: `Veículo ${!v.ativo ? 'ativado' : 'desativado'}` });
    fetchAll();
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2"><Car className="w-6 h-6 text-primary" />Transporte</h1>
          <p className="text-muted-foreground mt-1">Frota de veículos do município</p>
        </div>
        <Button onClick={() => abrir()} className="gap-2"><Plus className="w-4 h-4" />Novo Veículo</Button>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total', value: items.length, color: 'text-primary' },
          { label: 'Ativos', value: items.filter(i => i.ativo).length, color: 'text-secondary' },
          { label: 'Inativos', value: items.filter(i => !i.ativo).length, color: 'text-destructive' },
        ].map(c => (
          <Card key={c.label} className="shadow-card border-border">
            <CardContent className="p-4"><p className="text-xs text-muted-foreground">{c.label}</p><p className={`text-2xl font-bold ${c.color}`}>{c.value}</p></CardContent>
          </Card>
        ))}
      </div>

      <Card className="shadow-card border-border">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-sm"><Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><Input placeholder="Buscar por placa, modelo ou tipo..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" /></div>
            <Button variant="outline" size="sm" onClick={fetchAll} className="gap-1.5"><RefreshCw className="w-3.5 h-3.5" />Atualizar</Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow className="bg-muted/40"><TableHead>Placa</TableHead><TableHead>Modelo</TableHead><TableHead>Tipo</TableHead><TableHead>Capacidade</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Ações</TableHead></TableRow></TableHeader>
            <TableBody>
              {loading ? <TableRow><TableCell colSpan={6} className="text-center py-10 text-muted-foreground">Carregando...</TableCell></TableRow>
                : filtered.length === 0 ? <TableRow><TableCell colSpan={6} className="text-center py-10 text-muted-foreground">Nenhum veículo cadastrado.</TableCell></TableRow>
                : filtered.map(item => (
                  <TableRow key={item.id} className="hover:bg-muted/30">
                    <TableCell className="font-mono font-bold">{item.placa}</TableCell>
                    <TableCell>{item.modelo ?? '—'}</TableCell>
                    <TableCell>{item.tipo ?? '—'}</TableCell>
                    <TableCell>{item.capacidade ?? 1} {(item.capacidade ?? 1) === 1 ? 'passageiro' : 'passageiros'}</TableCell>
                    <TableCell>{item.ativo ? <Badge className="bg-secondary/15 text-secondary border-secondary/30"><CheckCircle2 className="w-3 h-3 mr-1" />Ativo</Badge> : <Badge variant="outline" className="text-muted-foreground"><XCircle className="w-3 h-3 mr-1" />Inativo</Badge>}</TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild><Button variant="ghost" size="sm" className="h-8 w-8 p-0"><MoreVertical className="w-4 h-4" /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => abrir(item)}><Edit className="w-4 h-4 mr-2" />Editar</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => toggleAtivo(item)}>{item.ativo ? <XCircle className="w-4 h-4 mr-2" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}{item.ativo ? 'Desativar' : 'Ativar'}</DropdownMenuItem>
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
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>{editando ? 'Editar Veículo' : 'Novo Veículo'}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5"><Label>Placa *</Label><Input placeholder="Ex: ABC-1234" value={form.placa} onChange={e => setForm(f => ({ ...f, placa: e.target.value.toUpperCase() }))} maxLength={8} /></div>
            <div className="space-y-1.5"><Label>Modelo</Label><Input placeholder="Ex: Sprinter 2.2" value={form.modelo} onChange={e => setForm(f => ({ ...f, modelo: e.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Tipo</Label>
                <Select value={form.tipo} onValueChange={v => setForm(f => ({ ...f, tipo: v }))}>
                  <SelectTrigger><SelectValue placeholder="Tipo" /></SelectTrigger>
                  <SelectContent>{TIPOS.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5"><Label>Capacidade</Label><Input type="number" min="1" value={form.capacidade} onChange={e => setForm(f => ({ ...f, capacidade: e.target.value }))} /></div>
            </div>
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
