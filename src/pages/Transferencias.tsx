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
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { ArrowLeftRight, Plus, Search, RefreshCw, Clock, CheckCircle2, Truck, XCircle } from 'lucide-react';
import { fmtDate, dateInputToISO } from '@/lib/dateUtils';

interface Transferencia {
  id: string; paciente_id: string; municipio_id: string;
  posto_origem_id: string | null; posto_destino_id: string | null;
  status: string | null; motivo: string | null; data_transferencia: string | null;
  observacoes: string | null; created_at: string | null;
  paciente?: { nome: string }; posto_origem?: { nome: string }; posto_destino?: { nome: string };
}
interface Paciente { id: string; nome: string; }
interface Posto { id: string; nome: string; }

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  pendente: { label: 'Pendente', color: 'bg-yellow-100 text-yellow-700', icon: Clock },
  aprovada: { label: 'Aprovada', color: 'bg-blue-100 text-blue-700', icon: CheckCircle2 },
  em_transporte: { label: 'Em Transporte', color: 'bg-purple-100 text-purple-700', icon: Truck },
  concluida: { label: 'Concluída', color: 'bg-green-100 text-green-700', icon: CheckCircle2 },
  cancelada: { label: 'Cancelada', color: 'bg-red-100 text-red-700', icon: XCircle },
};

export default function Transferencias() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [items, setItems] = useState<Transferencia[]>([]);
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [postos, setPostos] = useState<Posto[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ paciente_id: '', posto_origem_id: '', posto_destino_id: '', motivo: '', observacoes: '', data_transferencia: '' });

  const fetchAll = async () => {
    setLoading(true);
    const [t, p, po] = await Promise.all([
      supabase.from('transferencias').select('*, paciente:pacientes(nome), posto_origem:postos_saude!posto_origem_id(nome), posto_destino:postos_saude!posto_destino_id(nome)').order('created_at', { ascending: false }),
      supabase.from('pacientes').select('id,nome').eq('ativo', true).order('nome'),
      supabase.from('postos_saude').select('id,nome').eq('ativo', true).order('nome'),
    ]);
    if (t.data) setItems(t.data as Transferencia[]);
    if (p.data) setPacientes(p.data);
    if (po.data) setPostos(po.data);
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const filtered = items.filter(i => (i.paciente?.nome ?? '').toLowerCase().includes(search.toLowerCase()));

  const salvar = async () => {
    if (!form.paciente_id) { toast({ title: 'Selecione um paciente', variant: 'destructive' }); return; }
    setSaving(true);
    const { error } = await supabase.from('transferencias').insert({
      paciente_id: form.paciente_id, municipio_id: profile!.municipio_id!,
      posto_origem_id: form.posto_origem_id || null, posto_destino_id: form.posto_destino_id || null,
      motivo: form.motivo || null, observacoes: form.observacoes || null,
      data_transferencia: form.data_transferencia ? dateInputToISO(form.data_transferencia) : null, solicitante_id: profile!.id,
    });
    if (error) toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    else { toast({ title: 'Transferência registrada!' }); setDialog(false); fetchAll(); }
    setSaving(false);
  };

  const updateStatus = async (id: string, status: string) => {
    const { error } = await supabase.from('transferencias').update({ status } as { status: 'pendente' | 'aprovada' | 'em_transporte' | 'concluida' | 'cancelada' }).eq('id', id);
    if (error) toast({ title: 'Erro', variant: 'destructive' });
    else { toast({ title: 'Status atualizado' }); fetchAll(); }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2"><ArrowLeftRight className="w-6 h-6 text-primary" />Transferências</h1>
          <p className="text-muted-foreground mt-1">Gerenciamento de transferências entre postos</p>
        </div>
        <Button onClick={() => { setForm({ paciente_id: '', posto_origem_id: '', posto_destino_id: '', motivo: '', observacoes: '', data_transferencia: '' }); setDialog(true); }} className="gap-2"><Plus className="w-4 h-4" />Nova Transferência</Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {Object.entries(STATUS_CONFIG).map(([key, cfg]) => {
          const count = items.filter(i => i.status === key).length;
          const Icon = cfg.icon;
          return (
            <Card key={key} className="shadow-card border-border">
              <CardContent className="p-3 flex items-center gap-2">
                <Icon className="w-4 h-4 text-muted-foreground" />
                <div><p className="text-xs text-muted-foreground">{cfg.label}</p><p className="text-xl font-bold">{count}</p></div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card className="shadow-card border-border">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-sm"><Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><Input placeholder="Buscar por paciente..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" /></div>
            <Button variant="outline" size="sm" onClick={fetchAll} className="gap-1.5"><RefreshCw className="w-3.5 h-3.5" />Atualizar</Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow className="bg-muted/40"><TableHead>Paciente</TableHead><TableHead>Origem</TableHead><TableHead>Destino</TableHead><TableHead>Data</TableHead><TableHead>Status</TableHead><TableHead>Ações</TableHead></TableRow></TableHeader>
            <TableBody>
              {loading ? <TableRow><TableCell colSpan={6} className="text-center py-10 text-muted-foreground">Carregando...</TableCell></TableRow>
                : filtered.length === 0 ? <TableRow><TableCell colSpan={6} className="text-center py-10 text-muted-foreground">Nenhuma transferência encontrada.</TableCell></TableRow>
                : filtered.map(item => {
                  const cfg = STATUS_CONFIG[item.status ?? 'pendente'];
                  const Icon = cfg?.icon ?? Clock;
                  return (
                    <TableRow key={item.id} className="hover:bg-muted/30">
                      <TableCell className="font-medium">{item.paciente?.nome ?? '—'}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{item.posto_origem?.nome ?? '—'}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{item.posto_destino?.nome ?? '—'}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{fmtDate(item.data_transferencia)}</TableCell>
                      <TableCell><span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${cfg?.color ?? ''}`}><Icon className="w-3 h-3" />{cfg?.label}</span></TableCell>
                      <TableCell>
                        <Select value={item.status ?? 'pendente'} onValueChange={v => updateStatus(item.id, v)}>
                          <SelectTrigger className="h-7 text-xs w-36"><SelectValue /></SelectTrigger>
                          <SelectContent>{Object.entries(STATUS_CONFIG).map(([k, c]) => <SelectItem key={k} value={k}>{c.label}</SelectItem>)}</SelectContent>
                        </Select>
                      </TableCell>
                    </TableRow>
                  );
                })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Nova Transferência</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5"><Label>Paciente *</Label>
              <Select value={form.paciente_id} onValueChange={v => setForm(f => ({ ...f, paciente_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Selecionar paciente" /></SelectTrigger>
                <SelectContent>{pacientes.map(p => <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Posto Origem</Label>
                <Select value={form.posto_origem_id} onValueChange={v => setForm(f => ({ ...f, posto_origem_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Selecionar" /></SelectTrigger>
                  <SelectContent>{postos.map(p => <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5"><Label>Posto Destino</Label>
                <Select value={form.posto_destino_id} onValueChange={v => setForm(f => ({ ...f, posto_destino_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Selecionar" /></SelectTrigger>
                  <SelectContent>{postos.map(p => <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5"><Label>Data da Transferência</Label><Input type="date" value={form.data_transferencia} onChange={e => setForm(f => ({ ...f, data_transferencia: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>Motivo</Label><Input placeholder="Motivo da transferência" value={form.motivo} onChange={e => setForm(f => ({ ...f, motivo: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>Observações</Label><Textarea placeholder="Observações adicionais..." value={form.observacoes} onChange={e => setForm(f => ({ ...f, observacoes: e.target.value }))} rows={2} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(false)}>Cancelar</Button>
            <Button onClick={salvar} disabled={saving}>{saving ? 'Salvando...' : 'Registrar'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
