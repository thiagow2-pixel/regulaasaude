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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Pill, Plus, Search, RefreshCw, AlertTriangle, Edit } from 'lucide-react';

interface Medicamento { id: string; nome: string; principio_ativo: string | null; apresentacao: string | null; codigo_ggrem: string | null; estoque: number | null; estoque_minimo: number | null; unidade: string | null; }
interface Dispensacao { id: string; quantidade: number; data_dispensacao: string | null; observacoes: string | null; paciente?: { nome: string }; medicamento?: { nome: string }; }
interface Paciente { id: string; nome: string; }

export default function Farmacia() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [medicamentos, setMedicamentos] = useState<Medicamento[]>([]);
  const [dispensacoes, setDispensacoes] = useState<Dispensacao[]>([]);
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dialogMed, setDialogMed] = useState(false);
  const [dialogDisp, setDialogDisp] = useState(false);
  const [editandoMed, setEditandoMed] = useState<Medicamento | null>(null);
  const [saving, setSaving] = useState(false);
  const [formMed, setFormMed] = useState({ nome: '', principio_ativo: '', apresentacao: '', codigo_ggrem: '', estoque: '0', estoque_minimo: '5', unidade: 'cp' });
  const [formDisp, setFormDisp] = useState({ paciente_id: '', medicamento_id: '', quantidade: '1', observacoes: '' });

  const fetchAll = async () => {
    setLoading(true);
    const [m, d, p] = await Promise.all([
      supabase.from('medicamentos').select('*').order('nome'),
      supabase.from('dispensacoes').select('*, paciente:pacientes(nome), medicamento:medicamentos(nome)').order('data_dispensacao', { ascending: false }).limit(100),
      supabase.from('pacientes').select('id,nome').eq('ativo', true).order('nome'),
    ]);
    if (m.data) setMedicamentos(m.data);
    if (d.data) setDispensacoes(d.data as Dispensacao[]);
    if (p.data) setPacientes(p.data);
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const filtrados = medicamentos.filter(m => m.nome.toLowerCase().includes(search.toLowerCase()) || (m.principio_ativo ?? '').toLowerCase().includes(search.toLowerCase()));

  const salvarMed = async () => {
    if (!formMed.nome) { toast({ title: 'Nome é obrigatório', variant: 'destructive' }); return; }
    setSaving(true);
    const payload = { nome: formMed.nome, principio_ativo: formMed.principio_ativo || null, apresentacao: formMed.apresentacao || null, codigo_ggrem: formMed.codigo_ggrem || null, estoque: Number(formMed.estoque), estoque_minimo: Number(formMed.estoque_minimo), unidade: formMed.unidade, municipio_id: profile!.municipio_id! };
    const { error } = editandoMed ? await supabase.from('medicamentos').update(payload).eq('id', editandoMed.id) : await supabase.from('medicamentos').insert(payload);
    if (error) toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    else { toast({ title: editandoMed ? 'Medicamento atualizado!' : 'Medicamento cadastrado!' }); setDialogMed(false); fetchAll(); }
    setSaving(false);
  };

  const salvarDisp = async () => {
    if (!formDisp.paciente_id || !formDisp.medicamento_id) { toast({ title: 'Paciente e medicamento são obrigatórios', variant: 'destructive' }); return; }
    setSaving(true);
    const { error } = await supabase.from('dispensacoes').insert({ paciente_id: formDisp.paciente_id, medicamento_id: formDisp.medicamento_id, quantidade: Number(formDisp.quantidade), observacoes: formDisp.observacoes || null, municipio_id: profile!.municipio_id!, dispensado_por: profile!.id });
    if (error) toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    else { toast({ title: 'Dispensação registrada!' }); setDialogDisp(false); fetchAll(); }
    setSaving(false);
  };

  const abrirMed = (m?: Medicamento) => {
    setEditandoMed(m ?? null);
    setFormMed(m ? { nome: m.nome, principio_ativo: m.principio_ativo ?? '', apresentacao: m.apresentacao ?? '', codigo_ggrem: m.codigo_ggrem ?? '', estoque: String(m.estoque ?? 0), estoque_minimo: String(m.estoque_minimo ?? 5), unidade: m.unidade ?? 'cp' } : { nome: '', principio_ativo: '', apresentacao: '', codigo_ggrem: '', estoque: '0', estoque_minimo: '5', unidade: 'cp' });
    setDialogMed(true);
  };

  const criticos = medicamentos.filter(m => (m.estoque ?? 0) <= (m.estoque_minimo ?? 5));

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2"><Pill className="w-6 h-6 text-primary" />Farmácia</h1>
          <p className="text-muted-foreground mt-1">Controle de medicamentos e dispensações</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => { setFormDisp({ paciente_id: '', medicamento_id: '', quantidade: '1', observacoes: '' }); setDialogDisp(true); }}>Registrar Dispensação</Button>
          <Button onClick={() => abrirMed()} className="gap-2"><Plus className="w-4 h-4" />Novo Medicamento</Button>
        </div>
      </div>

      {criticos.length > 0 && (
        <Card className="border-yellow-300 bg-yellow-50 shadow-card">
          <CardContent className="p-4 flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-yellow-600 flex-shrink-0" />
            <p className="text-sm text-yellow-800"><strong>{criticos.length} medicamento(s)</strong> com estoque crítico: {criticos.map(m => m.nome).join(', ')}</p>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-3 gap-4">
        <Card className="shadow-card border-border"><CardContent className="p-4"><p className="text-xs text-muted-foreground">Medicamentos</p><p className="text-2xl font-bold text-primary">{medicamentos.length}</p></CardContent></Card>
        <Card className="shadow-card border-border"><CardContent className="p-4"><p className="text-xs text-muted-foreground">Estoque Crítico</p><p className="text-2xl font-bold text-destructive">{criticos.length}</p></CardContent></Card>
        <Card className="shadow-card border-border"><CardContent className="p-4"><p className="text-xs text-muted-foreground">Dispensações</p><p className="text-2xl font-bold text-foreground">{dispensacoes.length}</p></CardContent></Card>
      </div>

      <Tabs defaultValue="estoque">
        <TabsList><TabsTrigger value="estoque">Estoque</TabsTrigger><TabsTrigger value="dispensacoes">Dispensações</TabsTrigger></TabsList>

        <TabsContent value="estoque">
          <Card className="shadow-card border-border">
            <CardHeader className="pb-4">
              <div className="relative max-w-sm"><Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><Input placeholder="Buscar medicamento..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" /></div>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader><TableRow className="bg-muted/40"><TableHead>Nome</TableHead><TableHead>Princípio Ativo</TableHead><TableHead>Apresentação</TableHead><TableHead>Cód. GGREM</TableHead><TableHead>Estoque</TableHead><TableHead className="text-right">Ações</TableHead></TableRow></TableHeader>
                <TableBody>
                  {loading ? <TableRow><TableCell colSpan={6} className="text-center py-10 text-muted-foreground">Carregando...</TableCell></TableRow>
                    : filtrados.length === 0 ? <TableRow><TableCell colSpan={6} className="text-center py-10 text-muted-foreground">Nenhum medicamento encontrado.</TableCell></TableRow>
                    : filtrados.map(m => {
                      const critico = (m.estoque ?? 0) <= (m.estoque_minimo ?? 5);
                      return (
                        <TableRow key={m.id} className="hover:bg-muted/30">
                          <TableCell className="font-medium">{m.nome}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{m.principio_ativo ?? '—'}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{m.apresentacao ?? '—'}</TableCell>
                          <TableCell className="text-sm font-mono">{m.codigo_ggrem ?? '—'}</TableCell>
                          <TableCell><span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${critico ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>{m.estoque ?? 0} {m.unidade} {critico && '⚠️'}</span></TableCell>
                          <TableCell className="text-right"><Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => abrirMed(m)}><Edit className="w-4 h-4" /></Button></TableCell>
                        </TableRow>
                      );
                    })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="dispensacoes">
          <Card className="shadow-card border-border">
            <CardContent className="p-0">
              <Table>
                <TableHeader><TableRow className="bg-muted/40"><TableHead>Paciente</TableHead><TableHead>Medicamento</TableHead><TableHead>Quantidade</TableHead><TableHead>Data</TableHead><TableHead>Observações</TableHead></TableRow></TableHeader>
                <TableBody>
                  {dispensacoes.length === 0 ? <TableRow><TableCell colSpan={5} className="text-center py-10 text-muted-foreground">Nenhuma dispensação registrada.</TableCell></TableRow>
                    : dispensacoes.map(d => (
                      <TableRow key={d.id} className="hover:bg-muted/30">
                        <TableCell className="font-medium">{d.paciente?.nome ?? '—'}</TableCell>
                        <TableCell className="text-sm">{d.medicamento?.nome ?? '—'}</TableCell>
                        <TableCell className="text-sm">{d.quantidade}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{d.data_dispensacao ? new Date(d.data_dispensacao).toLocaleDateString('pt-BR') : '—'}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{d.observacoes ?? '—'}</TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={dialogMed} onOpenChange={setDialogMed}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editandoMed ? 'Editar Medicamento' : 'Novo Medicamento'}</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5"><Label>Nome *</Label><Input value={formMed.nome} onChange={e => setFormMed(f => ({ ...f, nome: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>Princípio Ativo</Label><Input value={formMed.principio_ativo} onChange={e => setFormMed(f => ({ ...f, principio_ativo: e.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Apresentação</Label><Input placeholder="Ex: 500mg" value={formMed.apresentacao} onChange={e => setFormMed(f => ({ ...f, apresentacao: e.target.value }))} /></div>
              <div className="space-y-1.5"><Label>Código GGREM</Label><Input value={formMed.codigo_ggrem} onChange={e => setFormMed(f => ({ ...f, codigo_ggrem: e.target.value }))} /></div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5"><Label>Estoque</Label><Input type="number" min="0" value={formMed.estoque} onChange={e => setFormMed(f => ({ ...f, estoque: e.target.value }))} /></div>
              <div className="space-y-1.5"><Label>Mínimo</Label><Input type="number" min="0" value={formMed.estoque_minimo} onChange={e => setFormMed(f => ({ ...f, estoque_minimo: e.target.value }))} /></div>
              <div className="space-y-1.5"><Label>Unidade</Label>
                <Select value={formMed.unidade} onValueChange={v => setFormMed(f => ({ ...f, unidade: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="cp">cp</SelectItem><SelectItem value="ml">ml</SelectItem><SelectItem value="un">un</SelectItem><SelectItem value="fr">fr</SelectItem><SelectItem value="amp">amp</SelectItem></SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogMed(false)}>Cancelar</Button>
            <Button onClick={salvarMed} disabled={saving}>{saving ? 'Salvando...' : editandoMed ? 'Salvar' : 'Cadastrar'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialogDisp} onOpenChange={setDialogDisp}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Registrar Dispensação</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5"><Label>Paciente *</Label>
              <Select value={formDisp.paciente_id} onValueChange={v => setFormDisp(f => ({ ...f, paciente_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Selecionar paciente" /></SelectTrigger>
                <SelectContent>{pacientes.map(p => <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>Medicamento *</Label>
              <Select value={formDisp.medicamento_id} onValueChange={v => setFormDisp(f => ({ ...f, medicamento_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Selecionar medicamento" /></SelectTrigger>
                <SelectContent>{medicamentos.map(m => <SelectItem key={m.id} value={m.id}>{m.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>Quantidade</Label><Input type="number" min="1" value={formDisp.quantidade} onChange={e => setFormDisp(f => ({ ...f, quantidade: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>Observações</Label><Textarea value={formDisp.observacoes} onChange={e => setFormDisp(f => ({ ...f, observacoes: e.target.value }))} rows={2} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogDisp(false)}>Cancelar</Button>
            <Button onClick={salvarDisp} disabled={saving}>{saving ? 'Salvando...' : 'Registrar'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
