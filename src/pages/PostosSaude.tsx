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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import {
  Building2, Plus, Search, MoreVertical, Edit, Power, PowerOff,
  CheckCircle2, XCircle, RefreshCw, Users, Shield, Loader2,
  Stethoscope, Link, Unlink
} from 'lucide-react';

interface Posto { id: string; nome: string; cnes: string | null; endereco: string | null; telefone: string | null; email: string | null; responsavel: string | null; ativo: boolean | null; }
interface UsuarioPosto { id: string; nome: string; email: string; ativo: boolean | null; modulos: string[]; }
interface Enfermeiro { id: string; nome: string; email: string; ativo: boolean | null; posto_id: string | null; }

const MODULOS_DISPONIVEIS = [
  { key: 'pacientes', label: 'Pacientes' },
  { key: 'solicitacoes', label: 'Solicitações' },
  { key: 'fila-regulacao', label: 'Fila de Regulação' },
  { key: 'transferencias', label: 'Transferências' },
  { key: 'transporte', label: 'Transporte' },
  { key: 'viagens', label: 'Viagens' },
  { key: 'vacinacao', label: 'Vacinação' },
  { key: 'farmacia', label: 'Farmácia' },
  { key: 'almoxarifado', label: 'Almoxarifado' },
  { key: 'vigilancia', label: 'Vigilância Epidemiológica' },
  { key: 'relatorios', label: 'Relatórios' },
];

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

  // Gestão de usuários por posto
  const [selectedPosto, setSelectedPosto] = useState<Posto | null>(null);
  const [usuarios, setUsuarios] = useState<UsuarioPosto[]>([]);
  const [loadingUsuarios, setLoadingUsuarios] = useState(false);
  const [savingPermissoes, setSavingPermissoes] = useState<string | null>(null);

  // Enfermeiros
  const [enfermeiros, setEnfermeiros] = useState<Enfermeiro[]>([]);
  const [loadingEnfermeiros, setLoadingEnfermeiros] = useState(false);
  const [savingEnfermeiro, setSavingEnfermeiro] = useState<string | null>(null);

  // Novo usuário
  const [novoUsuario, setNovoUsuario] = useState({ nome: '', email: '', senha: '', tipo: 'posto_saude' as 'posto_saude' | 'enfermeiro' });
  const [criandoUsuario, setCriandoUsuario] = useState(false);
  const [dialogUsuario, setDialogUsuario] = useState(false);

  const fetchAll = async () => {
    setLoading(true);
    const { data } = await supabase.from('postos_saude').select('*').order('nome');
    if (data) setItems(data);
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const fetchUsuariosPosto = async (posto: Posto) => {
    setSelectedPosto(posto);
    setLoadingUsuarios(true);
    setLoadingEnfermeiros(true);

    // Busca perfis posto_saude
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, nome, email, ativo')
      .eq('municipio_id', profile!.municipio_id!)
      .eq('role', 'posto_saude');

    if (profiles) {
      const { data: permissoes } = await supabase
        .from('permissoes_usuario')
        .select('user_id, modulos')
        .in('user_id', profiles.map(p => p.id));

      setUsuarios(profiles.map(p => ({
        ...p,
        ativo: p.ativo,
        modulos: permissoes?.find(pm => pm.user_id === p.id)?.modulos ?? [],
      })));
    }
    setLoadingUsuarios(false);

    // Busca enfermeiros do município
    const { data: enfs } = await supabase
      .from('profiles')
      .select('id, nome, email, ativo, posto_id')
      .eq('municipio_id', profile!.municipio_id!)
      .eq('role', 'enfermeiro');

    if (enfs) setEnfermeiros(enfs);
    setLoadingEnfermeiros(false);
  };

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

  const salvarPermissoes = async (userId: string, modulos: string[]) => {
    setSavingPermissoes(userId);
    const { error } = await supabase
      .from('permissoes_usuario')
      .upsert({ user_id: userId, municipio_id: profile!.municipio_id!, modulos }, { onConflict: 'user_id' });
    if (error) toast({ title: 'Erro ao salvar permissões', variant: 'destructive' });
    else {
      toast({ title: 'Permissões atualizadas!' });
      setUsuarios(prev => prev.map(u => u.id === userId ? { ...u, modulos } : u));
    }
    setSavingPermissoes(null);
  };

  const toggleModulo = (userId: string, moduloKey: string, checked: boolean) => {
    const usuario = usuarios.find(u => u.id === userId);
    if (!usuario) return;
    const novosModulos = checked
      ? [...usuario.modulos, moduloKey]
      : usuario.modulos.filter(m => m !== moduloKey);
    salvarPermissoes(userId, novosModulos);
  };

  // Vincular/desvincular enfermeiro ao posto
  const toggleEnfermeiroPosto = async (enfId: string, vincular: boolean) => {
    if (!selectedPosto) return;
    setSavingEnfermeiro(enfId);
    const newPostoId = vincular ? selectedPosto.id : null;

    // Atualiza profiles.posto_id
    const { error: e1 } = await supabase
      .from('profiles')
      .update({ posto_id: newPostoId })
      .eq('id', enfId);

    // Atualiza user_roles.posto_id
    const { error: e2 } = await supabase
      .from('user_roles')
      .update({ posto_id: newPostoId })
      .eq('user_id', enfId)
      .eq('role', 'enfermeiro');

    if (e1 || e2) {
      toast({ title: 'Erro ao atualizar vínculo', description: (e1 || e2)?.message, variant: 'destructive' });
    } else {
      toast({ title: vincular ? 'Enfermeiro vinculado!' : 'Enfermeiro desvinculado!' });
      setEnfermeiros(prev => prev.map(e => e.id === enfId ? { ...e, posto_id: newPostoId } : e));
    }
    setSavingEnfermeiro(null);
  };

  const criarUsuarioPosto = async () => {
    if (!novoUsuario.nome || !novoUsuario.email || !novoUsuario.senha) {
      toast({ title: 'Preencha todos os campos', variant: 'destructive' });
      return;
    }
    setCriandoUsuario(true);
    try {
      const res = await supabase.functions.invoke('criar-usuario', {
        body: {
          nome: novoUsuario.nome,
          email: novoUsuario.email,
          senha: novoUsuario.senha,
          role: novoUsuario.tipo,
          municipio_id: profile!.municipio_id!,
          posto_id: novoUsuario.tipo === 'enfermeiro' && selectedPosto ? selectedPosto.id : null,
        }
      });
      if (res.error) throw res.error;
      toast({ title: 'Usuário criado!', description: `${novoUsuario.nome} pode fazer login agora.` });
      setDialogUsuario(false);
      setNovoUsuario({ nome: '', email: '', senha: '', tipo: 'posto_saude' });
      if (selectedPosto) fetchUsuariosPosto(selectedPosto);
    } catch (e: unknown) {
      toast({ title: 'Erro ao criar usuário', description: (e as Error).message, variant: 'destructive' });
    }
    setCriandoUsuario(false);
  };

  const enfermeirosVinculados = enfermeiros.filter(e => e.posto_id === selectedPosto?.id);
  const enfermeirosDisponiveis = enfermeiros.filter(e => !e.posto_id || e.posto_id === selectedPosto?.id);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2"><Building2 className="w-6 h-6 text-primary" />Postos de Saúde</h1>
          <p className="text-muted-foreground mt-1">Cadastro, gestão e controle de acesso por usuário</p>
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

      <Tabs defaultValue="postos">
        <TabsList>
          <TabsTrigger value="postos">Postos Cadastrados</TabsTrigger>
          {selectedPosto && (
            <>
              <TabsTrigger value="usuarios" className="flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />Usuários — {selectedPosto.nome}
              </TabsTrigger>
              <TabsTrigger value="enfermeiros" className="flex items-center gap-1.5">
                <Stethoscope className="w-3.5 h-3.5" />Enfermeiros — {selectedPosto.nome}
              </TabsTrigger>
            </>
          )}
        </TabsList>

        <TabsContent value="postos" className="mt-4">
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
                              <DropdownMenuItem onClick={() => fetchUsuariosPosto(item)}><Users className="w-4 h-4 mr-2" />Gerenciar Usuários</DropdownMenuItem>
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
        </TabsContent>

        {selectedPosto && (
          <TabsContent value="usuarios" className="mt-4">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-semibold flex items-center gap-2"><Users className="w-4 h-4 text-primary" />Usuários do Posto</h2>
                <p className="text-sm text-muted-foreground">Gerencie quais módulos cada usuário pode acessar</p>
              </div>
              <Button onClick={() => { setNovoUsuario(u => ({ ...u, tipo: 'posto_saude' })); setDialogUsuario(true); }} className="gap-2" size="sm"><Plus className="w-4 h-4" />Novo Usuário</Button>
            </div>

            {loadingUsuarios ? (
              <div className="flex items-center justify-center py-12 text-muted-foreground"><Loader2 className="w-5 h-5 animate-spin mr-2" />Carregando usuários...</div>
            ) : usuarios.length === 0 ? (
              <Card className="shadow-card border-border">
                <CardContent className="py-12 text-center text-muted-foreground">
                  <Users className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p>Nenhum usuário do tipo "Posto de Saúde" encontrado neste município.</p>
                  <p className="text-xs mt-1">Clique em "Novo Usuário" para criar o primeiro.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {usuarios.map(u => (
                  <Card key={u.id} className="shadow-card border-border">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-semibold">{u.nome}</p>
                          <p className="text-sm text-muted-foreground">{u.email}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          {savingPermissoes === u.id && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
                          <Badge variant={u.ativo !== false ? 'default' : 'secondary'} className="text-xs">
                            {u.ativo !== false ? 'Ativo' : 'Inativo'}
                          </Badge>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <div className="flex items-center gap-1.5 mb-3">
                        <Shield className="w-3.5 h-3.5 text-primary" />
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Módulos Permitidos</p>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                        {MODULOS_DISPONIVEIS.map(mod => (
                          <label key={mod.key} className="flex items-center gap-2 cursor-pointer p-2 rounded-md hover:bg-muted/50 transition-colors">
                            <Checkbox
                              checked={u.modulos.includes(mod.key)}
                              onCheckedChange={(checked) => toggleModulo(u.id, mod.key, !!checked)}
                              disabled={savingPermissoes === u.id}
                            />
                            <span className="text-sm">{mod.label}</span>
                          </label>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        )}

        {/* Aba Enfermeiros */}
        {selectedPosto && (
          <TabsContent value="enfermeiros" className="mt-4">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-semibold flex items-center gap-2"><Stethoscope className="w-4 h-4 text-primary" />Enfermeiros — {selectedPosto.nome}</h2>
                <p className="text-sm text-muted-foreground">Vincule enfermeiros a este posto de saúde. Enfermeiros vinculados só veem pacientes e dados do posto.</p>
              </div>
              <Button onClick={() => { setNovoUsuario(u => ({ ...u, tipo: 'enfermeiro' })); setDialogUsuario(true); }} className="gap-2" size="sm"><Plus className="w-4 h-4" />Novo Enfermeiro</Button>
            </div>

            {loadingEnfermeiros ? (
              <div className="flex items-center justify-center py-12 text-muted-foreground"><Loader2 className="w-5 h-5 animate-spin mr-2" />Carregando enfermeiros...</div>
            ) : enfermeiros.length === 0 ? (
              <Card className="shadow-card border-border">
                <CardContent className="py-12 text-center text-muted-foreground">
                  <Stethoscope className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p>Nenhum enfermeiro encontrado neste município.</p>
                  <p className="text-xs mt-1">Clique em "Novo Enfermeiro" para criar o primeiro.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {/* Vinculados */}
                {enfermeirosVinculados.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
                      <Link className="w-3.5 h-3.5" />Vinculados a este posto ({enfermeirosVinculados.length})
                    </p>
                    <div className="space-y-2">
                      {enfermeirosVinculados.map(e => (
                        <Card key={e.id} className="shadow-card border-border border-l-4 border-l-primary">
                          <CardContent className="p-4 flex items-center justify-between">
                            <div>
                              <p className="font-semibold">{e.nome}</p>
                              <p className="text-sm text-muted-foreground">{e.email}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              {savingEnfermeiro === e.id && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
                              <Badge className="bg-primary/15 text-primary border-primary/30 text-xs"><Stethoscope className="w-3 h-3 mr-1" />Vinculado</Badge>
                              <Button variant="outline" size="sm" onClick={() => toggleEnfermeiroPosto(e.id, false)} disabled={savingEnfermeiro === e.id} className="gap-1.5 text-destructive hover:text-destructive">
                                <Unlink className="w-3.5 h-3.5" />Desvincular
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                )}

                {/* Disponíveis (sem vínculo) */}
                {enfermeiros.filter(e => !e.posto_id).length > 0 && (
                  <div className="mt-4">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
                      <Unlink className="w-3.5 h-3.5" />Sem vínculo ({enfermeiros.filter(e => !e.posto_id).length})
                    </p>
                    <div className="space-y-2">
                      {enfermeiros.filter(e => !e.posto_id).map(e => (
                        <Card key={e.id} className="shadow-card border-border">
                          <CardContent className="p-4 flex items-center justify-between">
                            <div>
                              <p className="font-semibold">{e.nome}</p>
                              <p className="text-sm text-muted-foreground">{e.email}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              {savingEnfermeiro === e.id && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
                              <Badge variant="outline" className="text-muted-foreground text-xs">Disponível</Badge>
                              <Button variant="default" size="sm" onClick={() => toggleEnfermeiroPosto(e.id, true)} disabled={savingEnfermeiro === e.id} className="gap-1.5">
                                <Link className="w-3.5 h-3.5" />Vincular
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                )}

                {/* Em outros postos */}
                {enfermeiros.filter(e => e.posto_id && e.posto_id !== selectedPosto?.id).length > 0 && (
                  <div className="mt-4">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                      Vinculados a outros postos ({enfermeiros.filter(e => e.posto_id && e.posto_id !== selectedPosto?.id).length})
                    </p>
                    <div className="space-y-2">
                      {enfermeiros.filter(e => e.posto_id && e.posto_id !== selectedPosto?.id).map(e => {
                        const postoNome = items.find(p => p.id === e.posto_id)?.nome ?? 'Outro posto';
                        return (
                          <Card key={e.id} className="shadow-card border-border opacity-60">
                            <CardContent className="p-4 flex items-center justify-between">
                              <div>
                                <p className="font-semibold">{e.nome}</p>
                                <p className="text-sm text-muted-foreground">{e.email}</p>
                              </div>
                              <Badge variant="secondary" className="text-xs">Vinculado: {postoNome}</Badge>
                            </CardContent>
                          </Card>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </TabsContent>
        )}
      </Tabs>

      {/* Dialog Posto */}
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

      {/* Dialog Novo Usuário / Enfermeiro */}
      <Dialog open={dialogUsuario} onOpenChange={setDialogUsuario}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{novoUsuario.tipo === 'enfermeiro' ? 'Novo Enfermeiro' : 'Novo Usuário — Posto de Saúde'}</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-sm text-muted-foreground">
              {novoUsuario.tipo === 'enfermeiro'
                ? <>Este usuário terá acesso de tipo <strong>enfermeiro</strong> e será vinculado automaticamente ao posto <strong>{selectedPosto?.nome}</strong>.</>
                : <>Este usuário terá acesso de tipo <strong>posto_saude</strong> e você poderá definir quais módulos ele pode acessar após criar.</>
              }
            </p>
            <div className="space-y-1.5"><Label>Nome Completo *</Label><Input value={novoUsuario.nome} onChange={e => setNovoUsuario(f => ({ ...f, nome: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>E-mail *</Label><Input type="email" value={novoUsuario.email} onChange={e => setNovoUsuario(f => ({ ...f, email: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>Senha Inicial *</Label><Input type="password" value={novoUsuario.senha} onChange={e => setNovoUsuario(f => ({ ...f, senha: e.target.value }))} placeholder="Mínimo 6 caracteres" /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogUsuario(false)}>Cancelar</Button>
            <Button onClick={criarUsuarioPosto} disabled={criandoUsuario}>
              {criandoUsuario ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Criando...</> : 'Criar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
