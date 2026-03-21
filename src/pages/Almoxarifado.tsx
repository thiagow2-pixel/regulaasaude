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
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Package, Plus, Search, AlertTriangle, Edit, ArrowUp, ArrowDown, Printer, Building2, User, Landmark } from 'lucide-react';
import { fmtDate } from '@/lib/dateUtils';
import AlmoxarifadoDocumento from '@/components/almoxarifado/AlmoxarifadoDocumento';

interface Produto { id: string; nome: string; categoria: string | null; unidade: string | null; estoque: number | null; estoque_minimo: number | null; }
interface Movimentacao { id: string; tipo: string; quantidade: number; data_movimentacao: string | null; fornecedor: string | null; nota_fiscal: string | null; observacoes: string | null; destinatario_tipo: string | null; destinatario_nome: string | null; destinatario_id: string | null; produto?: { nome: string }; }
interface PostoSaude { id: string; nome: string; }
interface Paciente { id: string; nome: string; cpf: string | null; }

export default function Almoxarifado() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [movimentacoes, setMovimentacoes] = useState<Movimentacao[]>([]);
  const [postos, setPostos] = useState<PostoSaude[]>([]);
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [searchMov, setSearchMov] = useState('');
  const [dialogProd, setDialogProd] = useState(false);
  const [dialogEntrada, setDialogEntrada] = useState(false);
  const [dialogSaida, setDialogSaida] = useState(false);
  const [dialogDoc, setDialogDoc] = useState(false);
  const [movDoc, setMovDoc] = useState<Movimentacao | null>(null);
  const [editandoProd, setEditandoProd] = useState<Produto | null>(null);
  const [saving, setSaving] = useState(false);
  const [formProd, setFormProd] = useState({ nome: '', categoria: '', unidade: 'un', estoque: '0', estoque_minimo: '5' });
  const [formEntrada, setFormEntrada] = useState({ produto_id: '', quantidade: '1', fornecedor: '', nota_fiscal: '', observacoes: '' });
  const [formSaida, setFormSaida] = useState({ produto_id: '', quantidade: '1', destinatario_tipo: 'posto_saude', destinatario_id: '', destinatario_nome: '', observacoes: '' });
  const [searchPaciente, setSearchPaciente] = useState('');

  const fetchAll = async () => {
    setLoading(true);
    const [p, m, ps] = await Promise.all([
      supabase.from('produtos_almoxarifado').select('*').order('nome'),
      supabase.from('movimentacoes_almoxarifado').select('*, produto:produtos_almoxarifado(nome)').order('data_movimentacao', { ascending: false }).limit(200),
      supabase.from('postos_saude').select('id, nome').eq('ativo', true).order('nome'),
    ]);
    if (p.data) setProdutos(p.data);
    if (m.data) setMovimentacoes(m.data as unknown as Movimentacao[]);
    if (ps.data) setPostos(ps.data);
    setLoading(false);
  };

  const buscarPacientes = async (termo: string) => {
    if (termo.length < 3) { setPacientes([]); return; }
    const { data } = await supabase.from('pacientes').select('id, nome, cpf').ilike('nome', `%${termo}%`).limit(10);
    if (data) setPacientes(data);
  };

  useEffect(() => { fetchAll(); }, []);

  const filtrados = produtos.filter(p => p.nome.toLowerCase().includes(search.toLowerCase()) || (p.categoria ?? '').toLowerCase().includes(search.toLowerCase()));
  const movFiltradas = movimentacoes.filter(m => {
    if (!searchMov) return true;
    const s = searchMov.toLowerCase();
    return (m.produto?.nome ?? '').toLowerCase().includes(s) || (m.nota_fiscal ?? '').toLowerCase().includes(s) || (m.fornecedor ?? '').toLowerCase().includes(s) || (m.destinatario_nome ?? '').toLowerCase().includes(s);
  });

  const criticos = produtos.filter(p => (p.estoque ?? 0) <= (p.estoque_minimo ?? 5));

  const salvarProd = async () => {
    if (!formProd.nome) { toast({ title: 'Nome é obrigatório', variant: 'destructive' }); return; }
    setSaving(true);
    const payload = { nome: formProd.nome, categoria: formProd.categoria || null, unidade: formProd.unidade, estoque: Number(formProd.estoque), estoque_minimo: Number(formProd.estoque_minimo), municipio_id: profile!.municipio_id! };
    const { error } = editandoProd
      ? await supabase.from('produtos_almoxarifado').update(payload).eq('id', editandoProd.id)
      : await supabase.from('produtos_almoxarifado').insert(payload);
    if (error) toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    else { toast({ title: editandoProd ? 'Produto atualizado!' : 'Produto cadastrado!' }); setDialogProd(false); fetchAll(); }
    setSaving(false);
  };

  const registrarEntrada = async () => {
    if (!formEntrada.produto_id) { toast({ title: 'Selecione um produto', variant: 'destructive' }); return; }
    if (!formEntrada.nota_fiscal) { toast({ title: 'Nota Fiscal é obrigatória na entrada', variant: 'destructive' }); return; }
    setSaving(true);
    const { error } = await supabase.from('movimentacoes_almoxarifado').insert({
      produto_id: formEntrada.produto_id,
      tipo: 'entrada' as const,
      quantidade: Number(formEntrada.quantidade),
      fornecedor: formEntrada.fornecedor || null,
      nota_fiscal: formEntrada.nota_fiscal || null,
      observacoes: formEntrada.observacoes || null,
      municipio_id: profile!.municipio_id!,
      responsavel_id: profile!.id,
    });
    if (error) toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    else { toast({ title: 'Entrada registrada com sucesso!' }); setDialogEntrada(false); fetchAll(); }
    setSaving(false);
  };

  const registrarSaida = async () => {
    if (!formSaida.produto_id) { toast({ title: 'Selecione um produto', variant: 'destructive' }); return; }
    if (!formSaida.destinatario_nome && formSaida.destinatario_tipo !== 'secretaria') {
      toast({ title: 'Informe o destinatário', variant: 'destructive' }); return;
    }
    const prod = produtos.find(p => p.id === formSaida.produto_id);
    if (prod && (prod.estoque ?? 0) < Number(formSaida.quantidade)) {
      toast({ title: 'Estoque insuficiente', description: `Disponível: ${prod.estoque ?? 0}`, variant: 'destructive' }); return;
    }
    setSaving(true);
    const destNome = formSaida.destinatario_tipo === 'secretaria' ? 'Secretaria de Saúde' : formSaida.destinatario_nome;
    const { error } = await supabase.from('movimentacoes_almoxarifado').insert({
      produto_id: formSaida.produto_id,
      tipo: 'saida' as const,
      quantidade: Number(formSaida.quantidade),
      observacoes: formSaida.observacoes || null,
      municipio_id: profile!.municipio_id!,
      responsavel_id: profile!.id,
      destinatario_tipo: formSaida.destinatario_tipo,
      destinatario_nome: destNome,
      destinatario_id: formSaida.destinatario_id || null,
    });
    if (error) toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    else { toast({ title: 'Saída registrada com sucesso!' }); setDialogSaida(false); fetchAll(); }
    setSaving(false);
  };

  const abrirProd = (p?: Produto) => {
    setEditandoProd(p ?? null);
    setFormProd(p ? { nome: p.nome, categoria: p.categoria ?? '', unidade: p.unidade ?? 'un', estoque: String(p.estoque ?? 0), estoque_minimo: String(p.estoque_minimo ?? 5) } : { nome: '', categoria: '', unidade: 'un', estoque: '0', estoque_minimo: '5' });
    setDialogProd(true);
  };

  const abrirDoc = (m: Movimentacao) => { setMovDoc(m); setDialogDoc(true); };

  const destIcon = (tipo: string | null) => {
    if (tipo === 'posto_saude') return <Building2 className="w-3 h-3" />;
    if (tipo === 'paciente') return <User className="w-3 h-3" />;
    if (tipo === 'secretaria') return <Landmark className="w-3 h-3" />;
    return null;
  };

  const destLabel: Record<string, string> = { posto_saude: 'Posto', paciente: 'Paciente', secretaria: 'Secretaria' };

  const totalEntradas = movimentacoes.filter(m => m.tipo === 'entrada').reduce((s, m) => s + m.quantidade, 0);
  const totalSaidas = movimentacoes.filter(m => m.tipo === 'saida').reduce((s, m) => s + m.quantidade, 0);

  return (
    <div className="p-3 md:p-6 space-y-4 md:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-foreground flex items-center gap-2">
            <Package className="w-5 h-5 md:w-6 md:h-6 text-primary" /> Almoxarifado
          </h1>
          <p className="text-muted-foreground text-sm mt-1">Controle de entrada, saída e distribuição</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button size="sm" variant="outline" onClick={() => { setFormEntrada({ produto_id: '', quantidade: '1', fornecedor: '', nota_fiscal: '', observacoes: '' }); setDialogEntrada(true); }} className="gap-1.5 text-xs md:text-sm">
            <ArrowUp className="w-4 h-4" /> Entrada
          </Button>
          <Button size="sm" variant="outline" onClick={() => { setFormSaida({ produto_id: '', quantidade: '1', destinatario_tipo: 'posto_saude', destinatario_id: '', destinatario_nome: '', observacoes: '' }); setSearchPaciente(''); setPacientes([]); setDialogSaida(true); }} className="gap-1.5 text-xs md:text-sm">
            <ArrowDown className="w-4 h-4" /> Saída
          </Button>
          <Button size="sm" onClick={() => abrirProd()} className="gap-1.5 text-xs md:text-sm"><Plus className="w-4 h-4" /> Novo Produto</Button>
        </div>
      </div>

      {/* Alerta estoque crítico */}
      {criticos.length > 0 && (
        <Card className="border-destructive/30 bg-destructive/5 shadow-card">
          <CardContent className="p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-destructive">{criticos.length} produto(s) com estoque crítico</p>
              <p className="text-xs text-muted-foreground mt-1">{criticos.map(p => `${p.nome} (${p.estoque ?? 0})`).join(' • ')}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Cards resumo */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="shadow-card border-border"><CardContent className="p-4"><p className="text-xs text-muted-foreground">Produtos</p><p className="text-2xl font-bold text-primary">{produtos.length}</p></CardContent></Card>
        <Card className="shadow-card border-border"><CardContent className="p-4"><p className="text-xs text-muted-foreground">Estoque Crítico</p><p className="text-2xl font-bold text-destructive">{criticos.length}</p></CardContent></Card>
        <Card className="shadow-card border-border"><CardContent className="p-4"><p className="text-xs text-muted-foreground">Entradas (itens)</p><p className="text-2xl font-bold text-green-600">{totalEntradas}</p></CardContent></Card>
        <Card className="shadow-card border-border"><CardContent className="p-4"><p className="text-xs text-muted-foreground">Saídas (itens)</p><p className="text-2xl font-bold text-red-600">{totalSaidas}</p></CardContent></Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="estoque">
        <TabsList>
          <TabsTrigger value="estoque">Estoque</TabsTrigger>
          <TabsTrigger value="movimentacoes">Movimentações</TabsTrigger>
        </TabsList>

        <TabsContent value="estoque">
          <Card className="shadow-card border-border">
            <CardHeader className="pb-4">
              <div className="relative max-w-sm">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input placeholder="Buscar produto ou categoria..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
              </div>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <Table className="min-w-[600px]">
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>Nome</TableHead><TableHead>Categoria</TableHead><TableHead>Unidade</TableHead><TableHead>Estoque</TableHead><TableHead>Mínimo</TableHead><TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow><TableCell colSpan={6} className="text-center py-10 text-muted-foreground">Carregando...</TableCell></TableRow>
                  ) : filtrados.length === 0 ? (
                    <TableRow><TableCell colSpan={6} className="text-center py-10 text-muted-foreground">Nenhum produto cadastrado.</TableCell></TableRow>
                  ) : filtrados.map(p => {
                    const critico = (p.estoque ?? 0) <= (p.estoque_minimo ?? 5);
                    return (
                      <TableRow key={p.id} className="hover:bg-muted/30">
                        <TableCell className="font-medium">{p.nome}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{p.categoria ?? '—'}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{p.unidade ?? 'un'}</TableCell>
                        <TableCell>
                          <Badge variant={critico ? 'destructive' : 'default'} className={critico ? '' : 'bg-green-100 text-green-700 hover:bg-green-100'}>
                            {p.estoque ?? 0} {critico && '⚠️'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">{p.estoque_minimo ?? 5}</TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => abrirProd(p)}><Edit className="w-4 h-4" /></Button>
                        </TableCell>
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
            <CardHeader className="pb-4">
              <div className="relative max-w-sm">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input placeholder="Buscar por produto, NF, fornecedor..." value={searchMov} onChange={e => setSearchMov(e.target.value)} className="pl-9" />
              </div>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <Table className="min-w-[700px]">
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>Tipo</TableHead><TableHead>Produto</TableHead><TableHead>Qtd</TableHead><TableHead>Fornecedor / Destinatário</TableHead><TableHead>NF</TableHead><TableHead>Data</TableHead><TableHead className="text-right">Doc</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {movFiltradas.length === 0 ? (
                    <TableRow><TableCell colSpan={7} className="text-center py-10 text-muted-foreground">Nenhuma movimentação registrada.</TableCell></TableRow>
                  ) : movFiltradas.map(m => (
                    <TableRow key={m.id} className="hover:bg-muted/30">
                      <TableCell>
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${m.tipo === 'entrada' ? 'bg-green-100 text-green-700' : m.tipo === 'saida' ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'}`}>
                          {m.tipo === 'entrada' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
                          {m.tipo === 'entrada' ? 'Entrada' : m.tipo === 'saida' ? 'Saída' : 'Ajuste'}
                        </span>
                      </TableCell>
                      <TableCell className="font-medium">{m.produto?.nome ?? '—'}</TableCell>
                      <TableCell className="text-sm">{m.quantidade}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {m.tipo === 'entrada' ? (m.fornecedor ?? '—') : (
                          m.destinatario_nome ? (
                            <span className="inline-flex items-center gap-1">
                              {destIcon(m.destinatario_tipo)}
                              <span className="text-xs text-muted-foreground">{destLabel[m.destinatario_tipo ?? ''] ?? ''}</span>
                              {' — '}{m.destinatario_nome}
                            </span>
                          ) : '—'
                        )}
                      </TableCell>
                      <TableCell className="text-sm font-mono">{m.nota_fiscal ?? '—'}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{fmtDate(m.data_movimentacao)}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => abrirDoc(m)}>
                          <Printer className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Dialog Produto */}
      <Dialog open={dialogProd} onOpenChange={setDialogProd}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editandoProd ? 'Editar Produto' : 'Novo Produto'}</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5"><Label>Nome *</Label><Input value={formProd.nome} onChange={e => setFormProd(f => ({ ...f, nome: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>Categoria</Label>
              <Select value={formProd.categoria || '__none__'} onValueChange={v => setFormProd(f => ({ ...f, categoria: v === '__none__' ? '' : v }))}>
                <SelectTrigger><SelectValue placeholder="Selecionar categoria" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Sem categoria</SelectItem>
                  <SelectItem value="Material de Escritório">Material de Escritório</SelectItem>
                  <SelectItem value="Material de Limpeza">Material de Limpeza</SelectItem>
                  <SelectItem value="Material Hospitalar">Material Hospitalar</SelectItem>
                  <SelectItem value="Material Cirúrgico">Material Cirúrgico</SelectItem>
                  <SelectItem value="Material de Curativo">Material de Curativo</SelectItem>
                  <SelectItem value="Equipamento Médico">Equipamento Médico</SelectItem>
                  <SelectItem value="EPI - Equipamento de Proteção">EPI - Equipamento de Proteção</SelectItem>
                  <SelectItem value="Descartáveis">Descartáveis</SelectItem>
                  <SelectItem value="Higiene e Cuidados">Higiene e Cuidados</SelectItem>
                  <SelectItem value="Insumos Laboratoriais">Insumos Laboratoriais</SelectItem>
                  <SelectItem value="Odontológico">Odontológico</SelectItem>
                  <SelectItem value="Alimentos e Nutrição">Alimentos e Nutrição</SelectItem>
                  <SelectItem value="Informática e TI">Informática e TI</SelectItem>
                  <SelectItem value="Mobiliário">Mobiliário</SelectItem>
                  <SelectItem value="Manutenção Predial">Manutenção Predial</SelectItem>
                  <SelectItem value="Elétrico e Eletrônico">Elétrico e Eletrônico</SelectItem>
                  <SelectItem value="Combustível e Lubrificante">Combustível e Lubrificante</SelectItem>
                  <SelectItem value="Uniformes e Vestuário">Uniformes e Vestuário</SelectItem>
                  <SelectItem value="Impressos e Formulários">Impressos e Formulários</SelectItem>
                  <SelectItem value="Gases Medicinais">Gases Medicinais</SelectItem>
                  <SelectItem value="Outros">Outros</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5"><Label>Unidade</Label>
                <Select value={formProd.unidade} onValueChange={v => setFormProd(f => ({ ...f, unidade: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="un">un</SelectItem><SelectItem value="cx">cx</SelectItem><SelectItem value="pc">pc</SelectItem>
                    <SelectItem value="kg">kg</SelectItem><SelectItem value="lt">lt</SelectItem><SelectItem value="rl">rl</SelectItem>
                    <SelectItem value="pt">pt</SelectItem><SelectItem value="fr">fr</SelectItem>
                  </SelectContent>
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

      {/* Dialog Entrada com NF */}
      <Dialog open={dialogEntrada} onOpenChange={setDialogEntrada}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><ArrowUp className="w-5 h-5 text-green-600" /> Entrada de Mercadoria</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5"><Label>Produto *</Label>
              <Select value={formEntrada.produto_id} onValueChange={v => setFormEntrada(f => ({ ...f, produto_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Selecionar produto" /></SelectTrigger>
                <SelectContent>{produtos.map(p => <SelectItem key={p.id} value={p.id}>{p.nome} ({p.estoque ?? 0} em estoque)</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Quantidade *</Label><Input type="number" min="1" value={formEntrada.quantidade} onChange={e => setFormEntrada(f => ({ ...f, quantidade: e.target.value }))} /></div>
              <div className="space-y-1.5"><Label>Nota Fiscal *</Label><Input value={formEntrada.nota_fiscal} onChange={e => setFormEntrada(f => ({ ...f, nota_fiscal: e.target.value }))} placeholder="Nº da NF" /></div>
            </div>
            <div className="space-y-1.5"><Label>Fornecedor</Label><Input value={formEntrada.fornecedor} onChange={e => setFormEntrada(f => ({ ...f, fornecedor: e.target.value }))} placeholder="Nome do fornecedor" /></div>
            <div className="space-y-1.5"><Label>Observações</Label><Textarea value={formEntrada.observacoes} onChange={e => setFormEntrada(f => ({ ...f, observacoes: e.target.value }))} rows={2} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogEntrada(false)}>Cancelar</Button>
            <Button onClick={registrarEntrada} disabled={saving} className="gap-2">
              {saving ? 'Salvando...' : <><ArrowUp className="w-4 h-4" /> Registrar Entrada</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Saída / Distribuição */}
      <Dialog open={dialogSaida} onOpenChange={setDialogSaida}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><ArrowDown className="w-5 h-5 text-red-600" /> Distribuição / Saída</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5"><Label>Produto *</Label>
              <Select value={formSaida.produto_id} onValueChange={v => setFormSaida(f => ({ ...f, produto_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Selecionar produto" /></SelectTrigger>
                <SelectContent>{produtos.map(p => <SelectItem key={p.id} value={p.id}>{p.nome} ({p.estoque ?? 0} disponíveis)</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>Quantidade *</Label><Input type="number" min="1" value={formSaida.quantidade} onChange={e => setFormSaida(f => ({ ...f, quantidade: e.target.value }))} /></div>

            <div className="space-y-1.5"><Label>Destinatário *</Label>
              <Select value={formSaida.destinatario_tipo} onValueChange={v => setFormSaida(f => ({ ...f, destinatario_tipo: v, destinatario_id: '', destinatario_nome: '' }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="posto_saude"><span className="flex items-center gap-2"><Building2 className="w-3 h-3" /> Posto de Saúde</span></SelectItem>
                  <SelectItem value="paciente"><span className="flex items-center gap-2"><User className="w-3 h-3" /> Paciente</span></SelectItem>
                  <SelectItem value="secretaria"><span className="flex items-center gap-2"><Landmark className="w-3 h-3" /> Secretaria de Saúde</span></SelectItem>
                </SelectContent>
              </Select>
            </div>

            {formSaida.destinatario_tipo === 'posto_saude' && (
              <div className="space-y-1.5"><Label>Posto de Saúde</Label>
                <Select value={formSaida.destinatario_id} onValueChange={v => {
                  const posto = postos.find(p => p.id === v);
                  setFormSaida(f => ({ ...f, destinatario_id: v, destinatario_nome: posto?.nome ?? '' }));
                }}>
                  <SelectTrigger><SelectValue placeholder="Selecionar posto" /></SelectTrigger>
                  <SelectContent>{postos.map(p => <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}

            {formSaida.destinatario_tipo === 'paciente' && (
              <div className="space-y-1.5"><Label>Paciente</Label>
                <Input placeholder="Digite pelo menos 3 letras..." value={searchPaciente} onChange={e => { setSearchPaciente(e.target.value); buscarPacientes(e.target.value); }} />
                {pacientes.length > 0 && (
                  <div className="border border-border rounded-md max-h-32 overflow-y-auto">
                    {pacientes.map(pac => (
                      <button key={pac.id} type="button" className="w-full text-left px-3 py-2 text-sm hover:bg-muted/50 flex justify-between"
                        onClick={() => { setFormSaida(f => ({ ...f, destinatario_id: pac.id, destinatario_nome: pac.nome })); setSearchPaciente(pac.nome); setPacientes([]); }}>
                        <span>{pac.nome}</span>
                        {pac.cpf && <span className="text-xs text-muted-foreground">{pac.cpf}</span>}
                      </button>
                    ))}
                  </div>
                )}
                {formSaida.destinatario_nome && <p className="text-xs text-muted-foreground">Selecionado: {formSaida.destinatario_nome}</p>}
              </div>
            )}

            <div className="space-y-1.5"><Label>Observações</Label><Textarea value={formSaida.observacoes} onChange={e => setFormSaida(f => ({ ...f, observacoes: e.target.value }))} rows={2} placeholder="Motivo da distribuição, solicitação, etc." /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogSaida(false)}>Cancelar</Button>
            <Button onClick={registrarSaida} disabled={saving} className="gap-2">
              {saving ? 'Salvando...' : <><ArrowDown className="w-4 h-4" /> Registrar Saída</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Documento para impressão */}
      <AlmoxarifadoDocumento open={dialogDoc} onOpenChange={setDialogDoc} mov={movDoc} />
    </div>
  );
}
