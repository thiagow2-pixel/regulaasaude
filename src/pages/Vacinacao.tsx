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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { Syringe, Plus, Search, RefreshCw, AlertTriangle, MoreVertical, Edit } from 'lucide-react';

interface Vacina { id: string; nome: string; fabricante: string | null; lote: string | null; validade: string | null; estoque: number | null; estoque_minimo: number | null; }
interface Campanha { id: string; nome: string; descricao: string | null; data_inicio: string | null; data_fim: string | null; ativo: boolean | null; }
interface Aplicacao { id: string; data_aplicacao: string | null; dose: string | null; observacoes: string | null; paciente?: { nome: string }; vacina?: { nome: string }; }
interface Paciente { id: string; nome: string; }

export default function Vacinacao() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [vacinas, setVacinas] = useState<Vacina[]>([]);
  const [campanhas, setCampanhas] = useState<Campanha[]>([]);
  const [aplicacoes, setAplicacoes] = useState<Aplicacao[]>([]);
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dialogVacina, setDialogVacina] = useState(false);
  const [dialogCampanha, setDialogCampanha] = useState(false);
  const [dialogAplicacao, setDialogAplicacao] = useState(false);
  const [editandoVacina, setEditandoVacina] = useState<Vacina | null>(null);
  const [saving, setSaving] = useState(false);
  const [formVacina, setFormVacina] = useState({ nome: '', fabricante: '', lote: '', validade: '', estoque: '0', estoque_minimo: '10' });
  const [formCampanha, setFormCampanha] = useState({ nome: '', descricao: '', data_inicio: '', data_fim: '' });
  const [formAplic, setFormAplic] = useState({ paciente_id: '', vacina_id: '', dose: '', observacoes: '' });

  const fetchAll = async () => {
    setLoading(true);
    const [v, c, a, p] = await Promise.all([
      supabase.from('vacinas').select('*').order('nome'),
      supabase.from('campanhas_vacinacao').select('*').order('data_inicio', { ascending: false }),
      supabase.from('aplicacoes_vacinacao').select('*, paciente:pacientes(nome), vacina:vacinas(nome)').order('data_aplicacao', { ascending: false }).limit(100),
      supabase.from('pacientes').select('id,nome').eq('ativo', true).order('nome'),
    ]);
    if (v.data) setVacinas(v.data);
    if (c.data) setCampanhas(c.data);
    if (a.data) setAplicacoes(a.data as Aplicacao[]);
    if (p.data) setPacientes(p.data);
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const salvarVacina = async () => {
    if (!formVacina.nome) { toast({ title: 'Nome é obrigatório', variant: 'destructive' }); return; }
    setSaving(true);
    const payload = { nome: formVacina.nome, fabricante: formVacina.fabricante || null, lote: formVacina.lote || null, validade: formVacina.validade || null, estoque: Number(formVacina.estoque), estoque_minimo: Number(formVacina.estoque_minimo), municipio_id: profile!.municipio_id! };
    const { error } = editandoVacina ? await supabase.from('vacinas').update(payload).eq('id', editandoVacina.id) : await supabase.from('vacinas').insert(payload);
    if (error) toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    else { toast({ title: editandoVacina ? 'Vacina atualizada!' : 'Vacina cadastrada!' }); setDialogVacina(false); fetchAll(); }
    setSaving(false);
  };

  const salvarCampanha = async () => {
    if (!formCampanha.nome) { toast({ title: 'Nome é obrigatório', variant: 'destructive' }); return; }
    setSaving(true);
    const { error } = await supabase.from('campanhas_vacinacao').insert({ nome: formCampanha.nome, descricao: formCampanha.descricao || null, data_inicio: formCampanha.data_inicio || null, data_fim: formCampanha.data_fim || null, municipio_id: profile!.municipio_id! });
    if (error) toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    else { toast({ title: 'Campanha criada!' }); setDialogCampanha(false); fetchAll(); }
    setSaving(false);
  };

  const salvarAplicacao = async () => {
    if (!formAplic.paciente_id || !formAplic.vacina_id) { toast({ title: 'Paciente e vacina são obrigatórios', variant: 'destructive' }); return; }
    setSaving(true);
    const { error } = await supabase.from('aplicacoes_vacinacao').insert({ paciente_id: formAplic.paciente_id, vacina_id: formAplic.vacina_id, dose: formAplic.dose || null, observacoes: formAplic.observacoes || null, municipio_id: profile!.municipio_id!, aplicador_id: profile!.id });
    if (error) toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    else { toast({ title: 'Aplicação registrada!' }); setDialogAplicacao(false); fetchAll(); }
    setSaving(false);
  };

  const abrirVacina = (v?: Vacina) => {
    setEditandoVacina(v ?? null);
    setFormVacina(v ? { nome: v.nome, fabricante: v.fabricante ?? '', lote: v.lote ?? '', validade: v.validade ?? '', estoque: String(v.estoque ?? 0), estoque_minimo: String(v.estoque_minimo ?? 10) } : { nome: '', fabricante: '', lote: '', validade: '', estoque: '0', estoque_minimo: '10' });
    setDialogVacina(true);
  };

  const estoqueCritico = vacinas.filter(v => (v.estoque ?? 0) <= (v.estoque_minimo ?? 10));

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2"><Syringe className="w-6 h-6 text-primary" />Vacinação</h1>
          <p className="text-muted-foreground mt-1">Controle de vacinas, campanhas e aplicações</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => { setFormCampanha({ nome: '', descricao: '', data_inicio: '', data_fim: '' }); setDialogCampanha(true); }}>Nova Campanha</Button>
          <Button variant="outline" onClick={() => { setFormAplic({ paciente_id: '', vacina_id: '', dose: '', observacoes: '' }); setDialogAplicacao(true); }}>Registrar Aplicação</Button>
          <Button onClick={() => abrirVacina()} className="gap-2"><Plus className="w-4 h-4" />Nova Vacina</Button>
        </div>
      </div>

      {estoqueCritico.length > 0 && (
        <Card className="border-yellow-300 bg-yellow-50 shadow-card">
          <CardContent className="p-4 flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-yellow-600 flex-shrink-0" />
            <p className="text-sm text-yellow-800"><strong>{estoqueCritico.length} vacina(s)</strong> com estoque crítico: {estoqueCritico.map(v => v.nome).join(', ')}</p>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-3 gap-4">
        <Card className="shadow-card border-border"><CardContent className="p-4"><p className="text-xs text-muted-foreground">Tipos de Vacina</p><p className="text-2xl font-bold text-primary">{vacinas.length}</p></CardContent></Card>
        <Card className="shadow-card border-border"><CardContent className="p-4"><p className="text-xs text-muted-foreground">Campanhas Ativas</p><p className="text-2xl font-bold text-secondary">{campanhas.filter(c => c.ativo).length}</p></CardContent></Card>
        <Card className="shadow-card border-border"><CardContent className="p-4"><p className="text-xs text-muted-foreground">Aplicações Registradas</p><p className="text-2xl font-bold text-foreground">{aplicacoes.length}</p></CardContent></Card>
      </div>

      <Tabs defaultValue="vacinas">
        <TabsList><TabsTrigger value="vacinas">Estoque de Vacinas</TabsTrigger><TabsTrigger value="campanhas">Campanhas</TabsTrigger><TabsTrigger value="aplicacoes">Aplicações</TabsTrigger></TabsList>

        <TabsContent value="vacinas">
          <Card className="shadow-card border-border">
            <CardContent className="p-0 pt-0">
              <Table>
                <TableHeader><TableRow className="bg-muted/40"><TableHead>Nome</TableHead><TableHead>Fabricante</TableHead><TableHead>Lote</TableHead><TableHead>Validade</TableHead><TableHead>Estoque</TableHead><TableHead className="text-right">Ações</TableHead></TableRow></TableHeader>
                <TableBody>
                  {loading ? <TableRow><TableCell colSpan={6} className="text-center py-10 text-muted-foreground">Carregando...</TableCell></TableRow>
                    : vacinas.length === 0 ? <TableRow><TableCell colSpan={6} className="text-center py-10 text-muted-foreground">Nenhuma vacina cadastrada.</TableCell></TableRow>
                    : vacinas.map(v => {
                      const critico = (v.estoque ?? 0) <= (v.estoque_minimo ?? 10);
                      return (
                        <TableRow key={v.id} className="hover:bg-muted/30">
                          <TableCell className="font-medium">{v.nome}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{v.fabricante ?? '—'}</TableCell>
                          <TableCell className="text-sm font-mono">{v.lote ?? '—'}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{v.validade ? new Date(v.validade).toLocaleDateString('pt-BR') : '—'}</TableCell>
                          <TableCell><span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${critico ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>{v.estoque ?? 0} doses {critico && '⚠️'}</span></TableCell>
                          <TableCell className="text-right">
                            <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => abrirVacina(v)}><Edit className="w-4 h-4" /></Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="campanhas">
          <Card className="shadow-card border-border">
            <CardContent className="p-0">
              <Table>
                <TableHeader><TableRow className="bg-muted/40"><TableHead>Nome</TableHead><TableHead>Descrição</TableHead><TableHead>Início</TableHead><TableHead>Fim</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
                <TableBody>
                  {campanhas.length === 0 ? <TableRow><TableCell colSpan={5} className="text-center py-10 text-muted-foreground">Nenhuma campanha criada.</TableCell></TableRow>
                    : campanhas.map(c => (
                      <TableRow key={c.id} className="hover:bg-muted/30">
                        <TableCell className="font-medium">{c.nome}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{c.descricao ?? '—'}</TableCell>
                        <TableCell className="text-sm">{c.data_inicio ? new Date(c.data_inicio).toLocaleDateString('pt-BR') : '—'}</TableCell>
                        <TableCell className="text-sm">{c.data_fim ? new Date(c.data_fim).toLocaleDateString('pt-BR') : '—'}</TableCell>
                        <TableCell>{c.ativo ? <Badge className="bg-secondary/15 text-secondary border-secondary/30">Ativa</Badge> : <Badge variant="outline" className="text-muted-foreground">Encerrada</Badge>}</TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="aplicacoes">
          <Card className="shadow-card border-border">
            <CardContent className="p-0">
              <Table>
                <TableHeader><TableRow className="bg-muted/40"><TableHead>Paciente</TableHead><TableHead>Vacina</TableHead><TableHead>Dose</TableHead><TableHead>Data</TableHead></TableRow></TableHeader>
                <TableBody>
                  {aplicacoes.length === 0 ? <TableRow><TableCell colSpan={4} className="text-center py-10 text-muted-foreground">Nenhuma aplicação registrada.</TableCell></TableRow>
                    : aplicacoes.map(a => (
                      <TableRow key={a.id} className="hover:bg-muted/30">
                        <TableCell className="font-medium">{a.paciente?.nome ?? '—'}</TableCell>
                        <TableCell className="text-sm">{a.vacina?.nome ?? '—'}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{a.dose ?? '1ª dose'}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{a.data_aplicacao ? new Date(a.data_aplicacao).toLocaleDateString('pt-BR') : '—'}</TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Dialog Vacina */}
      <Dialog open={dialogVacina} onOpenChange={setDialogVacina}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editandoVacina ? 'Editar Vacina' : 'Nova Vacina'}</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5"><Label>Nome *</Label><Input placeholder="Ex: BCG" value={formVacina.nome} onChange={e => setFormVacina(f => ({ ...f, nome: e.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Fabricante</Label><Input value={formVacina.fabricante} onChange={e => setFormVacina(f => ({ ...f, fabricante: e.target.value }))} /></div>
              <div className="space-y-1.5"><Label>Lote</Label><Input value={formVacina.lote} onChange={e => setFormVacina(f => ({ ...f, lote: e.target.value }))} /></div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5"><Label>Validade</Label><Input type="date" value={formVacina.validade} onChange={e => setFormVacina(f => ({ ...f, validade: e.target.value }))} /></div>
              <div className="space-y-1.5"><Label>Estoque</Label><Input type="number" min="0" value={formVacina.estoque} onChange={e => setFormVacina(f => ({ ...f, estoque: e.target.value }))} /></div>
              <div className="space-y-1.5"><Label>Mínimo</Label><Input type="number" min="0" value={formVacina.estoque_minimo} onChange={e => setFormVacina(f => ({ ...f, estoque_minimo: e.target.value }))} /></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogVacina(false)}>Cancelar</Button>
            <Button onClick={salvarVacina} disabled={saving}>{saving ? 'Salvando...' : editandoVacina ? 'Salvar' : 'Cadastrar'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Campanha */}
      <Dialog open={dialogCampanha} onOpenChange={setDialogCampanha}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Nova Campanha de Vacinação</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5"><Label>Nome *</Label><Input placeholder="Ex: Campanha Influenza 2026" value={formCampanha.nome} onChange={e => setFormCampanha(f => ({ ...f, nome: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>Descrição</Label><Input value={formCampanha.descricao} onChange={e => setFormCampanha(f => ({ ...f, descricao: e.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Data Início</Label><Input type="date" value={formCampanha.data_inicio} onChange={e => setFormCampanha(f => ({ ...f, data_inicio: e.target.value }))} /></div>
              <div className="space-y-1.5"><Label>Data Fim</Label><Input type="date" value={formCampanha.data_fim} onChange={e => setFormCampanha(f => ({ ...f, data_fim: e.target.value }))} /></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogCampanha(false)}>Cancelar</Button>
            <Button onClick={salvarCampanha} disabled={saving}>{saving ? 'Salvando...' : 'Criar Campanha'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Aplicação */}
      <Dialog open={dialogAplicacao} onOpenChange={setDialogAplicacao}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Registrar Aplicação de Vacina</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5"><Label>Paciente *</Label>
              <Select value={formAplic.paciente_id} onValueChange={v => setFormAplic(f => ({ ...f, paciente_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Selecionar paciente" /></SelectTrigger>
                <SelectContent>{pacientes.map(p => <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>Vacina *</Label>
              <Select value={formAplic.vacina_id} onValueChange={v => setFormAplic(f => ({ ...f, vacina_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Selecionar vacina" /></SelectTrigger>
                <SelectContent>{vacinas.map(v => <SelectItem key={v.id} value={v.id}>{v.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>Dose</Label><Input placeholder="Ex: 1ª dose, 2ª dose, reforço" value={formAplic.dose} onChange={e => setFormAplic(f => ({ ...f, dose: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>Observações</Label><Input value={formAplic.observacoes} onChange={e => setFormAplic(f => ({ ...f, observacoes: e.target.value }))} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogAplicacao(false)}>Cancelar</Button>
            <Button onClick={salvarAplicacao} disabled={saving}>{saving ? 'Salvando...' : 'Registrar'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
