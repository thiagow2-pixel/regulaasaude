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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { Stethoscope, Plus, Search, MoreVertical, Edit, Trash2, RefreshCw, Download, Globe, Loader2 } from 'lucide-react';

interface Procedimento {
  id: string; codigo: string; descricao: string;
  grupo: string | null; subgrupo: string | null; complexidade: string | null; ativo: boolean | null;
}

interface SigtapResult {
  CO_PROCEDIMENTO: string;
  NO_PROCEDIMENTO: string;
  DS_COMPLEXIDADE?: string;
  NO_GRUPO?: string;
}

const COMPLEXIDADES = ['Atenção Básica', 'Média Complexidade', 'Alta Complexidade'];

// Principais procedimentos SIGTAP pré-carregados para importação rápida
const SIGTAP_COMUNS: SigtapResult[] = [
  { CO_PROCEDIMENTO: '0101010010', NO_PROCEDIMENTO: 'CONSULTA MÉDICA EM ATENÇÃO BÁSICA', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Consultas/Atendimentos/Acompanhamentos' },
  { CO_PROCEDIMENTO: '0101010039', NO_PROCEDIMENTO: 'CONSULTA DE PROFISSIONAIS DE NÍVEL SUPERIOR NA ATENÇÃO BÁSICA', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Consultas/Atendimentos/Acompanhamentos' },
  { CO_PROCEDIMENTO: '0201010003', NO_PROCEDIMENTO: 'AFERIÇÃO DE PRESSÃO ARTERIAL', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Diagnóstico em Laboratório Clínico' },
  { CO_PROCEDIMENTO: '0202010317', NO_PROCEDIMENTO: 'DOSAGEM DE GLICOSE', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Diagnóstico em Laboratório Clínico' },
  { CO_PROCEDIMENTO: '0202010325', NO_PROCEDIMENTO: 'DOSAGEM DE COLESTEROL TOTAL', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Diagnóstico em Laboratório Clínico' },
  { CO_PROCEDIMENTO: '0202010333', NO_PROCEDIMENTO: 'DOSAGEM DE TRIGLICERÍDEOS', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Diagnóstico em Laboratório Clínico' },
  { CO_PROCEDIMENTO: '0202010341', NO_PROCEDIMENTO: 'DOSAGEM DE CREATININA', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Diagnóstico em Laboratório Clínico' },
  { CO_PROCEDIMENTO: '0202010376', NO_PROCEDIMENTO: 'HEMOGRAMA COMPLETO', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Diagnóstico em Laboratório Clínico' },
  { CO_PROCEDIMENTO: '0204030030', NO_PROCEDIMENTO: 'ULTRASSONOGRAFIA OBSTÉTRICA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Diagnóstico por Ultrassonografia' },
  { CO_PROCEDIMENTO: '0204030188', NO_PROCEDIMENTO: 'ULTRASSONOGRAFIA DE ABDOME TOTAL', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Diagnóstico por Ultrassonografia' },
  { CO_PROCEDIMENTO: '0204030196', NO_PROCEDIMENTO: 'ULTRASSONOGRAFIA DE MAMA BILATERAL', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Diagnóstico por Ultrassonografia' },
  { CO_PROCEDIMENTO: '0205010016', NO_PROCEDIMENTO: 'TOMOGRAFIA COMPUTADORIZADA DE CRÂNIO', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Diagnóstico por Tomografia' },
  { CO_PROCEDIMENTO: '0205010024', NO_PROCEDIMENTO: 'TOMOGRAFIA COMPUTADORIZADA DE TÓRAX', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Diagnóstico por Tomografia' },
  { CO_PROCEDIMENTO: '0206010079', NO_PROCEDIMENTO: 'RESSONÂNCIA MAGNÉTICA DE CRÂNIO', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Diagnóstico por Ressonância Magnética' },
  { CO_PROCEDIMENTO: '0301010064', NO_PROCEDIMENTO: 'CONSULTA MÉDICA ESPECIALIZADA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Consultas/Atendimentos/Acompanhamentos' },
  { CO_PROCEDIMENTO: '0301010072', NO_PROCEDIMENTO: 'CONSULTA DE PROFISSIONAIS DE NÍVEL SUPERIOR (EXCETO MÉDICO)', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Consultas/Atendimentos/Acompanhamentos' },
  { CO_PROCEDIMENTO: '0401010010', NO_PROCEDIMENTO: 'CIRURGIA DE CATARATA', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Cirurgia do Sistema Nervoso Central e Periférico' },
  { CO_PROCEDIMENTO: '0407010001', NO_PROCEDIMENTO: 'APENDICECTOMIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Cirurgia do Aparelho Digestivo, Órgãos e Estruturas Anexas' },
  { CO_PROCEDIMENTO: '0303060010', NO_PROCEDIMENTO: 'COLONOSCOPIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Endoscopia' },
  { CO_PROCEDIMENTO: '0303010010', NO_PROCEDIMENTO: 'ENDOSCOPIA DIGESTIVA ALTA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Endoscopia' },
  { CO_PROCEDIMENTO: '0203010043', NO_PROCEDIMENTO: 'ELETROCARDIOGRAMA', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Diagnóstico em Cardiologia' },
  { CO_PROCEDIMENTO: '0203020056', NO_PROCEDIMENTO: 'ECOCARDIOGRAMA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Diagnóstico em Cardiologia' },
  { CO_PROCEDIMENTO: '0204010034', NO_PROCEDIMENTO: 'RAIO-X DE TÓRAX', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Diagnóstico por Radiologia' },
  { CO_PROCEDIMENTO: '0211070025', NO_PROCEDIMENTO: 'MAMOGRAFIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Diagnóstico por Raio-X com Contraste' },
];

export default function Procedimentos() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [items, setItems] = useState<Procedimento[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sigtapSearch, setSigtapSearch] = useState('');
  const [sigtapResults, setSigtapResults] = useState<SigtapResult[]>(SIGTAP_COMUNS);
  const [loadingSigtap, setLoadingSigtap] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editando, setEditando] = useState<Procedimento | null>(null);
  const [importing, setImporting] = useState<string | null>(null);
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

  const sigtapFiltered = sigtapResults.filter(r =>
    r.CO_PROCEDIMENTO.includes(sigtapSearch) ||
    r.NO_PROCEDIMENTO.toLowerCase().includes(sigtapSearch.toLowerCase())
  );

  const buscarSigtap = async () => {
    if (!sigtapSearch.trim()) {
      setSigtapResults(SIGTAP_COMUNS);
      return;
    }
    setLoadingSigtap(true);
    try {
      // Busca na API pública do DATASUS/SIGTAP
      const url = `https://apidados.saude.gov.br/sigtap/procedimentos?filter[nomeProcedimento]=${encodeURIComponent(sigtapSearch)}&page[limit]=30`;
      const res = await window.fetch(url, {
        headers: { 'Accept': 'application/json' }
      });
      if (res.ok) {
        const json = await res.json();
        const data = json.data || json.results || json;
        if (Array.isArray(data) && data.length > 0) {
          setSigtapResults(data);
          return;
        }
      }
    } catch {
      // fallback para busca local
    }
    // Fallback: busca nos dados locais
    const localResults = SIGTAP_COMUNS.filter(r =>
      r.CO_PROCEDIMENTO.includes(sigtapSearch) ||
      r.NO_PROCEDIMENTO.toLowerCase().includes(sigtapSearch.toLowerCase())
    );
    setSigtapResults(localResults.length > 0 ? localResults : SIGTAP_COMUNS);
    setLoadingSigtap(false);
  };

  const importarTodos = async () => {
    const naoImportados = sigtapFiltered.filter(p => !items.some(i => i.codigo === p.CO_PROCEDIMENTO));
    if (naoImportados.length === 0) {
      toast({ title: 'Todos já importados', description: 'Todos os procedimentos listados já estão cadastrados.' });
      return;
    }
    setImporting('__all__');
    const payload = naoImportados.map(proc => ({
      codigo: proc.CO_PROCEDIMENTO,
      descricao: proc.NO_PROCEDIMENTO,
      grupo: proc.NO_GRUPO || null,
      subgrupo: null,
      complexidade: proc.DS_COMPLEXIDADE || null,
      municipio_id: profile?.municipio_id,
    }));
    const { error } = await supabase.from('procedimentos').insert(payload);
    if (error) toast({ title: 'Erro ao importar', description: error.message, variant: 'destructive' });
    else { toast({ title: `${naoImportados.length} procedimentos importados!` }); fetch(); }
    setImporting(null);
  };

  const importarSigtap = async (proc: SigtapResult) => {
    setImporting(proc.CO_PROCEDIMENTO);
    const existente = items.find(i => i.codigo === proc.CO_PROCEDIMENTO);
    if (existente) {
      toast({ title: 'Procedimento já cadastrado', description: `Código ${proc.CO_PROCEDIMENTO} já existe.` });
      setImporting(null);
      return;
    }
    const payload = {
      codigo: proc.CO_PROCEDIMENTO,
      descricao: proc.NO_PROCEDIMENTO,
      grupo: proc.NO_GRUPO || null,
      subgrupo: null,
      complexidade: proc.DS_COMPLEXIDADE || null,
      municipio_id: profile?.municipio_id,
    };
    const { error } = await supabase.from('procedimentos').insert(payload);
    if (error) toast({ title: 'Erro ao importar', description: error.message, variant: 'destructive' });
    else { toast({ title: 'Procedimento importado!' }); fetch(); }
    setImporting(null);
  };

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
          <p className="text-muted-foreground mt-1">Tabela de procedimentos (SIGTAP) · {items.length} cadastrados</p>
        </div>
        <Button onClick={() => abrir()} className="gap-2"><Plus className="w-4 h-4" />Novo Manual</Button>
      </div>

      <Tabs defaultValue="cadastrados">
        <TabsList>
          <TabsTrigger value="cadastrados">Procedimentos Cadastrados</TabsTrigger>
          <TabsTrigger value="sigtap" className="flex items-center gap-1.5"><Globe className="w-3.5 h-3.5" />Importar do SIGTAP</TabsTrigger>
        </TabsList>

        <TabsContent value="cadastrados" className="mt-4">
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
                    <TableRow><TableCell colSpan={5} className="text-center py-10 text-muted-foreground">Nenhum procedimento cadastrado. Use a aba "Importar do SIGTAP" para adicionar.</TableCell></TableRow>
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
        </TabsContent>

        <TabsContent value="sigtap" className="mt-4">
          <Card className="shadow-card border-border">
            <CardHeader className="pb-4">
              <CardTitle className="text-base flex items-center gap-2"><Globe className="w-4 h-4 text-primary" />Buscar no SIGTAP (DATASUS)</CardTitle>
              <p className="text-sm text-muted-foreground">Pesquise procedimentos da tabela oficial SIGTAP e importe com um clique.</p>
              <div className="flex gap-2 mt-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Buscar por código ou nome do procedimento..."
                    value={sigtapSearch}
                    onChange={e => setSigtapSearch(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && buscarSigtap()}
                    className="pl-9"
                  />
                </div>
                <Button onClick={buscarSigtap} disabled={loadingSigtap} className="gap-1.5">
                  {loadingSigtap ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                  Buscar
                </Button>
                <Button
                  variant="secondary"
                  onClick={importarTodos}
                  disabled={importing === '__all__'}
                  className="gap-1.5 whitespace-nowrap"
                >
                  {importing === '__all__' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                  Importar Todos
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader><TableRow className="bg-muted/40">
                  <TableHead>Código</TableHead><TableHead>Procedimento</TableHead><TableHead>Grupo</TableHead><TableHead>Complexidade</TableHead><TableHead className="text-right">Ação</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {sigtapFiltered.map(proc => {
                    const jaCadastrado = items.some(i => i.codigo === proc.CO_PROCEDIMENTO);
                    return (
                      <TableRow key={proc.CO_PROCEDIMENTO} className="hover:bg-muted/30">
                        <TableCell className="font-mono text-sm font-medium">{proc.CO_PROCEDIMENTO}</TableCell>
                        <TableCell className="text-sm max-w-xs">{proc.NO_PROCEDIMENTO}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{proc.NO_GRUPO ?? '—'}</TableCell>
                        <TableCell>{proc.DS_COMPLEXIDADE ? <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${complexBadge(proc.DS_COMPLEXIDADE)}`}>{proc.DS_COMPLEXIDADE}</span> : '—'}</TableCell>
                        <TableCell className="text-right">
                          {jaCadastrado ? (
                            <Badge variant="outline" className="text-xs text-muted-foreground">Já importado</Badge>
                          ) : (
                            <Button
                              size="sm" variant="outline"
                              onClick={() => importarSigtap(proc)}
                              disabled={importing === proc.CO_PROCEDIMENTO}
                              className="gap-1.5 text-xs h-7"
                            >
                              {importing === proc.CO_PROCEDIMENTO ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
                              Importar
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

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
