import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { AlertTriangle, Plus, Search, RefreshCw } from 'lucide-react';

interface Notificacao { id: string; doenca: string; cid10: string | null; status: string | null; data_notificacao: string | null; data_sintomas: string | null; observacoes: string | null; paciente?: { nome: string }; }
interface Paciente { id: string; nome: string; }

const DOENCAS = ['Dengue', 'Zika', 'Chikungunya', 'Malária', 'Leptospirose', 'Hepatite A', 'Tuberculose', 'COVID-19', 'Influenza', 'Sarampo', 'Febre Amarela', 'Outra'];
const STATUS_CFG: Record<string, string> = { aberta: 'bg-yellow-100 text-yellow-700', investigando: 'bg-blue-100 text-blue-700', encerrada: 'bg-green-100 text-green-700', descartada: 'bg-gray-100 text-gray-700' };

export default function Vigilancia() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [items, setItems] = useState<Notificacao[]>([]);
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ doenca: '', cid10: '', paciente_id: '', data_sintomas: '', observacoes: '' });

  const fetchAll = async () => {
    setLoading(true);
    const [n, p] = await Promise.all([
      supabase.from('notificacoes_epidemiologicas').select('*, paciente:pacientes(nome)').order('data_notificacao', { ascending: false }),
      supabase.from('pacientes').select('id,nome').eq('ativo', true).order('nome'),
    ]);
    if (n.data) setItems(n.data as Notificacao[]);
    if (p.data) setPacientes(p.data);
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const filtered = items.filter(i => i.doenca.toLowerCase().includes(search.toLowerCase()) || (i.paciente?.nome ?? '').toLowerCase().includes(search.toLowerCase()));

  const salvar = async () => {
    if (!form.doenca) { toast({ title: 'Doença é obrigatória', variant: 'destructive' }); return; }
    setSaving(true);
    const { error } = await supabase.from('notificacoes_epidemiologicas').insert({ doenca: form.doenca, cid10: form.cid10 || null, paciente_id: form.paciente_id || null, data_sintomas: form.data_sintomas || null, observacoes: form.observacoes || null, municipio_id: profile!.municipio_id!, notificador_id: profile!.id });
    if (error) toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    else { toast({ title: 'Notificação registrada!' }); setDialog(false); fetchAll(); }
    setSaving(false);
  };

  const updateStatus = async (id: string, status: string) => {
    await supabase.from('notificacoes_epidemiologicas').update({ status }).eq('id', id);
    toast({ title: 'Status atualizado' }); fetchAll();
  };

  const contadores = { aberta: items.filter(i => i.status === 'aberta').length, investigando: items.filter(i => i.status === 'investigando').length, encerrada: items.filter(i => i.status === 'encerrada').length };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2"><AlertTriangle className="w-6 h-6 text-primary" />Vigilância Epidemiológica</h1>
          <p className="text-muted-foreground mt-1">Notificações e monitoramento de doenças</p>
        </div>
        <Button onClick={() => { setForm({ doenca: '', cid10: '', paciente_id: '', data_sintomas: '', observacoes: '' }); setDialog(true); }} className="gap-2"><Plus className="w-4 h-4" />Nova Notificação</Button>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Abertas', value: contadores.aberta, color: 'text-yellow-600' },
          { label: 'Investigando', value: contadores.investigando, color: 'text-blue-600' },
          { label: 'Encerradas', value: contadores.encerrada, color: 'text-green-600' },
        ].map(c => (
          <Card key={c.label} className="shadow-card border-border"><CardContent className="p-4"><p className="text-xs text-muted-foreground">{c.label}</p><p className={`text-2xl font-bold ${c.color}`}>{c.value}</p></CardContent></Card>
        ))}
      </div>

      <Card className="shadow-card border-border">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-sm"><Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><Input placeholder="Buscar por doença ou paciente..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" /></div>
            <Button variant="outline" size="sm" onClick={fetchAll} className="gap-1.5"><RefreshCw className="w-3.5 h-3.5" />Atualizar</Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow className="bg-muted/40"><TableHead>Doença</TableHead><TableHead>CID-10</TableHead><TableHead>Paciente</TableHead><TableHead>Data Sintomas</TableHead><TableHead>Status</TableHead><TableHead>Alterar Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {loading ? <TableRow><TableCell colSpan={6} className="text-center py-10 text-muted-foreground">Carregando...</TableCell></TableRow>
                : filtered.length === 0 ? <TableRow><TableCell colSpan={6} className="text-center py-10 text-muted-foreground">Nenhuma notificação registrada.</TableCell></TableRow>
                : filtered.map(item => (
                  <TableRow key={item.id} className="hover:bg-muted/30">
                    <TableCell className="font-medium">{item.doenca}</TableCell>
                    <TableCell className="font-mono text-sm">{item.cid10 ?? '—'}</TableCell>
                    <TableCell className="text-sm">{item.paciente?.nome ?? '—'}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{item.data_sintomas ? new Date(item.data_sintomas).toLocaleDateString('pt-BR') : '—'}</TableCell>
                    <TableCell><span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_CFG[item.status ?? 'aberta'] ?? ''}`}>{item.status ?? 'aberta'}</span></TableCell>
                    <TableCell>
                      <Select value={item.status ?? 'aberta'} onValueChange={v => updateStatus(item.id, v)}>
                        <SelectTrigger className="h-7 text-xs w-32"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {Object.keys(STATUS_CFG).map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Nova Notificação Epidemiológica</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5"><Label>Doença *</Label>
              <Select value={form.doenca} onValueChange={v => setForm(f => ({ ...f, doenca: v }))}>
                <SelectTrigger><SelectValue placeholder="Selecionar doença" /></SelectTrigger>
                <SelectContent>{DOENCAS.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>CID-10</Label><Input placeholder="Ex: A90" value={form.cid10} onChange={e => setForm(f => ({ ...f, cid10: e.target.value }))} /></div>
              <div className="space-y-1.5"><Label>Data dos Sintomas</Label><Input type="date" value={form.data_sintomas} onChange={e => setForm(f => ({ ...f, data_sintomas: e.target.value }))} /></div>
            </div>
            <div className="space-y-1.5"><Label>Paciente (opcional)</Label>
              <Select value={form.paciente_id} onValueChange={v => setForm(f => ({ ...f, paciente_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Selecionar paciente" /></SelectTrigger>
                <SelectContent>{pacientes.map(p => <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>Observações</Label><Textarea value={form.observacoes} onChange={e => setForm(f => ({ ...f, observacoes: e.target.value }))} rows={2} /></div>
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
