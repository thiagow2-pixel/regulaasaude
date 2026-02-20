import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { MapPin, Plus, RefreshCw, Calendar, CheckCircle2, XCircle, Play } from 'lucide-react';
import { ProtocoloImpressao } from '@/components/ProtocoloImpressao';

interface Viagem {
  id: string; destino: string; data_saida: string | null; data_retorno: string | null;
  motorista_nome: string | null; status: string | null; observacoes: string | null;
  veiculo?: { placa: string; modelo: string | null };
}
interface Veiculo { id: string; placa: string; modelo: string | null; }

const STATUS_CFG: Record<string, { label: string; color: string }> = {
  programada: { label: 'Programada', color: 'bg-blue-100 text-blue-700' },
  em_andamento: { label: 'Em Andamento', color: 'bg-yellow-100 text-yellow-700' },
  concluida: { label: 'Concluída', color: 'bg-green-100 text-green-700' },
  cancelada: { label: 'Cancelada', color: 'bg-red-100 text-red-700' },
};

export default function Viagens() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [items, setItems] = useState<Viagem[]>([]);
  const [veiculos, setVeiculos] = useState<Veiculo[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ destino: '', data_saida: '', data_retorno: '', motorista_nome: '', veiculo_id: '', observacoes: '' });

  const fetchAll = async () => {
    setLoading(true);
    const [v, ve] = await Promise.all([
      supabase.from('viagens').select('*, veiculo:veiculos(placa, modelo)').order('data_saida', { ascending: false }),
      supabase.from('veiculos').select('id, placa, modelo').eq('ativo', true),
    ]);
    if (v.data) setItems(v.data as Viagem[]);
    if (ve.data) setVeiculos(ve.data);
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const salvar = async () => {
    if (!form.destino) { toast({ title: 'Destino é obrigatório', variant: 'destructive' }); return; }
    setSaving(true);
    const { error } = await supabase.from('viagens').insert({
      destino: form.destino, municipio_id: profile!.municipio_id!,
      data_saida: form.data_saida || null, data_retorno: form.data_retorno || null,
      motorista_nome: form.motorista_nome || null, veiculo_id: form.veiculo_id || null,
      observacoes: form.observacoes || null,
    });
    if (error) toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    else { toast({ title: 'Viagem programada!' }); setDialog(false); fetchAll(); }
    setSaving(false);
  };

  const updateStatus = async (id: string, status: string) => {
    await supabase.from('viagens').update({ status } as { status: 'programada' | 'em_andamento' | 'concluida' | 'cancelada' }).eq('id', id);
    toast({ title: 'Status atualizado' }); fetchAll();
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2"><MapPin className="w-6 h-6 text-primary" />Programação de Viagens</h1>
          <p className="text-muted-foreground mt-1">Controle de viagens e transporte de pacientes</p>
        </div>
        <Button onClick={() => { setForm({ destino: '', data_saida: '', data_retorno: '', motorista_nome: '', veiculo_id: '', observacoes: '' }); setDialog(true); }} className="gap-2"><Plus className="w-4 h-4" />Nova Viagem</Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Object.entries(STATUS_CFG).map(([k, c]) => (
          <Card key={k} className="shadow-card border-border"><CardContent className="p-4">
            <p className="text-xs text-muted-foreground">{c.label}</p>
            <p className="text-2xl font-bold text-foreground">{items.filter(i => i.status === k).length}</p>
          </CardContent></Card>
        ))}
      </div>

      <Card className="shadow-card border-border">
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <span className="font-semibold flex items-center gap-2 text-sm"><Calendar className="w-4 h-4 text-primary" />Viagens Cadastradas ({items.length})</span>
          <Button variant="outline" size="sm" onClick={fetchAll} className="gap-1.5"><RefreshCw className="w-3.5 h-3.5" />Atualizar</Button>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow className="bg-muted/40"><TableHead>Destino</TableHead><TableHead>Veículo</TableHead><TableHead>Motorista</TableHead><TableHead>Saída</TableHead><TableHead>Retorno</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Ação</TableHead></TableRow></TableHeader>
            <TableBody>
              {loading ? <TableRow><TableCell colSpan={6} className="text-center py-10 text-muted-foreground">Carregando...</TableCell></TableRow>
                : items.length === 0 ? <TableRow><TableCell colSpan={6} className="text-center py-10 text-muted-foreground">Nenhuma viagem programada.</TableCell></TableRow>
                : items.map(item => {
                  const cfg = STATUS_CFG[item.status ?? 'programada'];
                  return (
                    <TableRow key={item.id} className="hover:bg-muted/30">
                      <TableCell className="font-medium">{item.destino}</TableCell>
                      <TableCell className="text-sm">{item.veiculo ? `${item.veiculo.placa}${item.veiculo.modelo ? ` — ${item.veiculo.modelo}` : ''}` : '—'}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{item.motorista_nome ?? '—'}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{item.data_saida ? new Date(item.data_saida).toLocaleDateString('pt-BR') : '—'}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{item.data_retorno ? new Date(item.data_retorno).toLocaleDateString('pt-BR') : '—'}</TableCell>
                       <TableCell>
                        <Select value={item.status ?? 'programada'} onValueChange={v => updateStatus(item.id, v)}>
                          <SelectTrigger className="h-7 text-xs w-36"><SelectValue /></SelectTrigger>
                          <SelectContent>{Object.entries(STATUS_CFG).map(([k, c]) => <SelectItem key={k} value={k}>{c.label}</SelectItem>)}</SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-right">
                        <ProtocoloImpressao
                          protocolo={`VIAG-${item.id.slice(0,8).toUpperCase()}`}
                          pacienteNome="Passageiros confirmados"
                          prioridade="eletivo"
                          dataSolicitacao={item.data_saida ?? new Date().toISOString()}
                          tipo="passagem"
                          destino={item.destino}
                          dataSaida={item.data_saida ?? undefined}
                          motorista={item.motorista_nome ?? undefined}
                          veiculo={item.veiculo ? `${item.veiculo.placa}${item.veiculo.modelo ? ` — ${item.veiculo.modelo}` : ''}` : undefined}
                        />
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
          <DialogHeader><DialogTitle>Nova Viagem</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5"><Label>Destino *</Label><Input placeholder="Ex: Hospital Regional de São Paulo" value={form.destino} onChange={e => setForm(f => ({ ...f, destino: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>Veículo</Label>
              <Select value={form.veiculo_id} onValueChange={v => setForm(f => ({ ...f, veiculo_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Selecionar veículo" /></SelectTrigger>
                <SelectContent>{veiculos.map(v => <SelectItem key={v.id} value={v.id}>{v.placa}{v.modelo ? ` — ${v.modelo}` : ''}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>Motorista</Label><Input placeholder="Nome do motorista" value={form.motorista_nome} onChange={e => setForm(f => ({ ...f, motorista_nome: e.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Data de Saída</Label><Input type="datetime-local" value={form.data_saida} onChange={e => setForm(f => ({ ...f, data_saida: e.target.value }))} /></div>
              <div className="space-y-1.5"><Label>Data de Retorno</Label><Input type="datetime-local" value={form.data_retorno} onChange={e => setForm(f => ({ ...f, data_retorno: e.target.value }))} /></div>
            </div>
            <div className="space-y-1.5"><Label>Observações</Label><Textarea placeholder="Pacientes, instruções especiais..." value={form.observacoes} onChange={e => setForm(f => ({ ...f, observacoes: e.target.value }))} rows={2} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(false)}>Cancelar</Button>
            <Button onClick={salvar} disabled={saving}>{saving ? 'Salvando...' : 'Programar Viagem'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
