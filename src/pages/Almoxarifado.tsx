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
import { Package, Plus, Search, AlertTriangle, Edit, ArrowUp, ArrowDown } from 'lucide-react';

interface Produto { id: string; nome: string; categoria: string | null; unidade: string | null; estoque: number | null; estoque_minimo: number | null; }
interface Movimentacao { id: string; tipo: string; quantidade: number; data_movimentacao: string | null; fornecedor: string | null; nota_fiscal: string | null; observacoes: string | null; produto?: { nome: string }; }

export default function Almoxarifado() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [movimentacoes, setMovimentacoes] = useState<Movimentacao[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dialogProd, setDialogProd] = useState(false);
  const [dialogMov, setDialogMov] = useState(false);
  const [editandoProd, setEditandoProd] = useState<Produto | null>(null);
  const [saving, setSaving] = useState(false);
  const [formProd, setFormProd] = useState({ nome: '', categoria: '', unidade: 'un', estoque: '0', estoque_minimo: '5' });
  const [formMov, setFormMov] = useState({ produto_id: '', tipo: 'entrada', quantidade: '1', fornecedor: '', nota_fiscal: '', observacoes: '' });

  const fetchAll = async () => {
    setLoading(true);
    const [p, m] = await Promise.all([
      supabase.from('produtos_almoxarifado').select('*').order('nome'),
      supabase.from('movimentacoes_almoxarifado').select('*, produto:produtos_almoxarifado(nome)').order('data_movimentacao', { ascending: false }).limit(100),
    ]);
    if (p.data) setProdutos(p.data);
    if (m.data) setMovimentacoes(m.data as Movimentacao[]);
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const filtrados = produtos.filter(p => p.nome.toLowerCase().includes(search.toLowerCase()) || (p.categoria ?? '').toLowerCase().includes(search.toLowerCase()));

  const salvarProd = async () => {
    if (!formProd.nome) { toast({ title: 'Nome é obrigatório', variant: 'destructive' }); return; }
    setSaving(true);
    const payload = { nome: formProd.nome, categoria: formProd.categoria || null, unidade: formProd.unidade, estoque: Number(formProd.estoque), estoque_minimo: Number(formProd.estoque_minimo), municipio_id: profile!.municipio_id! };
    const { error } = editandoProd ? await supabase.from('produtos_almoxarifado').update(payload).eq('id', editandoProd.id) : await supabase.from('produtos_almoxarifado').insert(payload);
    if (error) toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    else { toast({ title: editandoProd ? 'Produto atualizado!' : 'Produto cadastrado!' }); setDialogProd(false); fetchAll(); }
    setSaving(false);
  };

  const salvarMov = async () => {
    if (!formMov.produto_id) { toast({ title: 'Selecione um produto', variant: 'destructive' }); return; }
    setSaving(true);
    const { error } = await supabase.from('movimentacoes_almoxarifado').insert({ produto_id: formMov.produto_id, tipo: formMov.tipo as 'entrada' | 'saida' | 'ajuste', quantidade: Number(formMov.quantidade), fornecedor: formMov.fornecedor || null, nota_fiscal: formMov.nota_fiscal || null, observacoes: formMov.observacoes || null, municipio_id: profile!.municipio_id!, responsavel_id: profile!.id });
    if (error) toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    else { toast({ title: 'Movimentação registrada!' }); setDialogMov(false); fetchAll(); }
    setSaving(false);
  };

  const abrirProd = (p?: Produto) => {
    setEditandoProd(p ?? null);
    setFormProd(p ? { nome: p.nome, categoria: p.categoria ?? '', unidade: p.unidade ?? 'un', estoque: String(p.estoque ?? 0), estoque_minimo: String(p.estoque_minimo ?? 5) } : { nome: '', categoria: '', unidade: 'un', estoque: '0', estoque_minimo: '5' });
    setDialogProd(true);
  };

  const criticos = produtos.filter(p => (p.estoque ?? 0) <= (p.estoque_minimo ?? 5));

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2"><Package className="w-6 h-6 text-primary" />Almoxarifado</h1>
          <p className="text-muted-foreground mt-1">Controle de estoque e movimentações</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => { setFormMov({ produto_id: '', tipo: 'entrada', quantidade: '1', fornecedor: '', nota_fiscal: '', observacoes: '' }); setDialogMov(true); }}>Registrar Movimentação</Button>
          <Button onClick={() => abrirProd()} className="gap-2"><Plus className="w-4 h-4" />Novo Produto</Button>
        </div>
      </div>

      {criticos.length > 0 && (
        <Card className="border-yellow-300 bg-yellow-50 shadow-card">
          <CardContent className="p-4 flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-yellow-600 flex-shrink-0" />
            <p className="text-sm text-yellow-800"><strong>{criticos.length} produto(s)</strong> com estoque crítico: {criticos.map(p => p.nome).join(', ')}</p>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-3 gap-4">
        <Card className="shadow-card border-border"><CardContent className="p-4"><p className="text-xs text-muted-foreground">Produtos</p><p className="text-2xl font-bold text-primary">{produtos.length}</p></CardContent></Card>
        <Card className="shadow-card border-border"><CardContent className="p-4"><p className="text-xs text-muted-foreground">Estoque Crítico</p><p className="text-2xl font-bold text-destructive">{criticos.length}</p></CardContent></Card>
        <Card className="shadow-card border-border"><CardContent className="p-4"><p className="text-xs text-muted-foreground">Movimentações</p><p className="text-2xl font-bold text-foreground">{movimentacoes.length}</p></CardContent></Card>
      </div>

      <Tabs defaultValue="estoque">
        <TabsList><TabsTrigger value="estoque">Estoque</TabsTrigger><TabsTrigger value="movimentacoes">Movimentações</TabsTrigger></TabsList>

        <TabsContent value="estoque">
          <Card className="shadow-card border-border">
            <CardHeader className="pb-4"><div className="relative max-w-sm"><Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><Input placeholder="Buscar produto..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" /></div></CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader><TableRow className="bg-muted/40"><TableHead>Nome</TableHead><TableHead>Categoria</TableHead><TableHead>Unidade</TableHead><TableHead>Estoque</TableHead><TableHead className="text-right">Ações</TableHead></TableRow></TableHeader>
                <TableBody>
                  {loading ? <TableRow><TableCell colSpan={5} className="text-center py-10 text-muted-foreground">Carregando...</TableCell></TableRow>
                    : filtrados.length === 0 ? <TableRow><TableCell colSpan={5} className="text-center py-10 text-muted-foreground">Nenhum produto cadastrado.</TableCell></TableRow>
                    : filtrados.map(p => {
                      const critico = (p.estoque ?? 0) <= (p.estoque_minimo ?? 5);
                      return (
                        <TableRow key={p.id} className="hover:bg-muted/30">
                          <TableCell className="font-medium">{p.nome}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{p.categoria ?? '—'}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{p.unidade ?? 'un'}</TableCell>
                          <TableCell><span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${critico ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>{p.estoque ?? 0} {critico && '⚠️'}</span></TableCell>
                          <TableCell className="text-right"><Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => abrirProd(p)}><Edit className="w-4 h-4" /></Button></TableCell>
                        </TableRow>
                      );
                    })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="movimentacoes">
          <Card className="shadow-card border-border">
            <CardContent className="p-0">
              <Table>
                <TableHeader><TableRow className="bg-muted/40"><TableHead>Tipo</TableHead><TableHead>Produto</TableHead><TableHead>Quantidade</TableHead><TableHead>Fornecedor</TableHead><TableHead>NF</TableHead><TableHead>Data</TableHead></TableRow></TableHeader>
                <TableBody>
                  {movimentacoes.length === 0 ? <TableRow><TableCell colSpan={6} className="text-center py-10 text-muted-foreground">Nenhuma movimentação registrada.</TableCell></TableRow>
                    : movimentacoes.map(m => (
                      <TableRow key={m.id} className="hover:bg-muted/30">
                        <TableCell><span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${m.tipo === 'entrada' ? 'bg-green-100 text-green-700' : m.tipo === 'saida' ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'}`}>{m.tipo === 'entrada' ? <ArrowUp className="w-3 h-3" /> : m.tipo === 'saida' ? <ArrowDown className="w-3 h-3" /> : null}{m.tipo}</span></TableCell>
                        <TableCell className="font-medium">{m.produto?.nome ?? '—'}</TableCell>
                        <TableCell className="text-sm">{m.quantidade}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{m.fornecedor ?? '—'}</TableCell>
                        <TableCell className="text-sm font-mono">{m.nota_fiscal ?? '—'}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{m.data_movimentacao ? new Date(m.data_movimentacao).toLocaleDateString('pt-BR') : '—'}</TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={dialogProd} onOpenChange={setDialogProd}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editandoProd ? 'Editar Produto' : 'Novo Produto'}</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5"><Label>Nome *</Label><Input value={formProd.nome} onChange={e => setFormProd(f => ({ ...f, nome: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>Categoria</Label><Input placeholder="Ex: Material de escritório" value={formProd.categoria} onChange={e => setFormProd(f => ({ ...f, categoria: e.target.value }))} /></div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5"><Label>Unidade</Label>
                <Select value={formProd.unidade} onValueChange={v => setFormProd(f => ({ ...f, unidade: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="un">un</SelectItem><SelectItem value="cx">cx</SelectItem><SelectItem value="pc">pc</SelectItem><SelectItem value="kg">kg</SelectItem><SelectItem value="lt">lt</SelectItem></SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5"><Label>Estoque</Label><Input type="number" min="0" value={formProd.estoque} onChange={e => setFormProd(f => ({ ...f, estoque: e.target.value }))} /></div>
              <div className="space-y-1.5"><Label>Mínimo</Label><Input type="number" min="0" value={formProd.estoque_minimo} onChange={e => setFormProd(f => ({ ...f, estoque_minimo: e.target.value }))} /></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogProd(false)}>Cancelar</Button>
            <Button onClick={salvarProd} disabled={saving}>{saving ? 'Salvando...' : editandoProd ? 'Salvar' : 'Cadastrar'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialogMov} onOpenChange={setDialogMov}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Registrar Movimentação</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5"><Label>Produto *</Label>
              <Select value={formMov.produto_id} onValueChange={v => setFormMov(f => ({ ...f, produto_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Selecionar produto" /></SelectTrigger>
                <SelectContent>{produtos.map(p => <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Tipo *</Label>
                <Select value={formMov.tipo} onValueChange={v => setFormMov(f => ({ ...f, tipo: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="entrada">Entrada</SelectItem><SelectItem value="saida">Saída</SelectItem><SelectItem value="ajuste">Ajuste</SelectItem></SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5"><Label>Quantidade *</Label><Input type="number" min="1" value={formMov.quantidade} onChange={e => setFormMov(f => ({ ...f, quantidade: e.target.value }))} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Fornecedor</Label><Input value={formMov.fornecedor} onChange={e => setFormMov(f => ({ ...f, fornecedor: e.target.value }))} /></div>
              <div className="space-y-1.5"><Label>Nota Fiscal</Label><Input value={formMov.nota_fiscal} onChange={e => setFormMov(f => ({ ...f, nota_fiscal: e.target.value }))} /></div>
            </div>
            <div className="space-y-1.5"><Label>Observações</Label><Textarea value={formMov.observacoes} onChange={e => setFormMov(f => ({ ...f, observacoes: e.target.value }))} rows={2} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogMov(false)}>Cancelar</Button>
            <Button onClick={salvarMov} disabled={saving}>{saving ? 'Salvando...' : 'Registrar'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
