import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Users, UserPlus, MoreVertical, Edit, Power, PowerOff, Key, Shield, Search, RefreshCw, CheckCircle2, XCircle, Stethoscope } from 'lucide-react';

interface UsuarioMunicipio {
  id: string;
  nome: string;
  email: string;
  role: string;
  ativo: boolean | null;
  primeiro_acesso: boolean | null;
  created_at: string | null;
  modulos?: string[];
  crm?: string | null;
  especialidade?: string | null;
}

const ESPECIALIDADES_MEDICAS = [
  { codigo: 'clinico_geral', nome: 'Clínico Geral' },
  { codigo: 'ginecologista', nome: 'Ginecologista' },
  { codigo: 'pediatra', nome: 'Pediatra' },
  { codigo: 'ortopedista', nome: 'Ortopedista' },
  { codigo: 'cardiologista', nome: 'Cardiologista' },
  { codigo: 'dermatologista', nome: 'Dermatologista' },
  { codigo: 'psicologo', nome: 'Psicólogo' },
  { codigo: 'nutricionista', nome: 'Nutricionista' },
  { codigo: 'fisioterapeuta', nome: 'Fisioterapeuta' },
  { codigo: 'fonoaudiologo', nome: 'Fonoaudiólogo' },
];

const MODULOS_DISPONIVEIS = [
  { id: 'pacientes',            label: '👤 Pacientes' },
  { id: 'procedimentos',        label: '🔬 Procedimentos' },
  { id: 'solicitacoes',         label: '📋 Solicitações' },
  { id: 'fila_regulacao',       label: '📊 Fila de Regulação' },
  { id: 'transferencias',       label: '🔄 Transferências' },
  { id: 'solicitacao_viagem',   label: '🚌 Solicitação de Viagem' },
  { id: 'programacao_viagem',   label: '🗓️ Programação de Viagem' },
  { id: 'vacinacao',            label: '💉 Vacinação' },
  { id: 'farmacia',             label: '💊 Farmácia' },
  { id: 'almoxarifado',         label: '📦 Almoxarifado' },
  { id: 'vigilancia',           label: '🦠 Vigilância Epidemiológica' },
  { id: 'esus',                 label: '🔗 e-SUS' },
  { id: 'policlinica',           label: '🏥 Policlínica' },
];

const ROLE_LABEL: Record<string, string> = {
  admin_municipal: 'Admin Municipal',
  operacional: 'Operacional',
  enfermeiro: 'Enfermeiro(a)',
  posto_saude: 'Posto de Saúde',
  unidade: 'Médico(a)',
};

const ROLES_CRIAVEIS = [
  { id: 'operacional', label: 'Operacional', desc: 'Acesso completo aos módulos permitidos' },
  { id: 'enfermeiro', label: 'Enfermeiro(a)', desc: 'Visualiza pacientes do seu posto, sem agendar na fila' },
  { id: 'unidade', label: 'Médico(a)', desc: 'Atende consultas na policlínica com CRM e especialidade' },
];

export default function Usuarios() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [usuarios, setUsuarios] = useState<UsuarioMunicipio[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);

  // Dialogs
  const [dialogCriar, setDialogCriar] = useState(false);
  const [dialogPermissoes, setDialogPermissoes] = useState(false);
  const [usuarioSelecionado, setUsuarioSelecionado] = useState<UsuarioMunicipio | null>(null);

  // Form criar
  const [form, setForm] = useState({ nome: '', email: '', role: 'operacional', posto_id: '', crm: '', especialidade: '' });
  const [modulosSelecionados, setModulosSelecionados] = useState<string[]>([]);
  const [postos, setPostos] = useState<{ id: string; nome: string }[]>([]);

  const fetchUsuarios = async () => {
    if (!profile?.municipio_id) return;
    setLoading(true);

    const { data: perfis } = await supabase
      .from('profiles')
      .select('id, nome, email, role, ativo, primeiro_acesso, created_at, crm, especialidade')
      .eq('municipio_id', profile.municipio_id)
      .neq('role', 'master_saas')
      .order('nome');

    if (!perfis) { setLoading(false); return; }

    // Buscar permissões de módulos de cada usuário
    const { data: perms } = await supabase
      .from('permissoes_usuario')
      .select('user_id, modulos')
      .eq('municipio_id', profile.municipio_id);

    const permsMap = Object.fromEntries((perms ?? []).map(p => [p.user_id, p.modulos]));

    setUsuarios(perfis.map(u => ({ ...u, modulos: permsMap[u.id] ?? [] })));
    setLoading(false);
  };

  useEffect(() => { fetchUsuarios(); }, [profile?.municipio_id]);

  const filtered = usuarios.filter(u =>
    u.nome.toLowerCase().includes(search.toLowerCase()) ||
    u.email.toLowerCase().includes(search.toLowerCase())
  );

  useEffect(() => {
    if (!profile?.municipio_id) return;
    supabase.from('postos_saude').select('id, nome').eq('municipio_id', profile.municipio_id).eq('ativo', true).order('nome')
      .then(({ data }) => { if (data) setPostos(data); });
  }, [profile?.municipio_id]);

  const criarUsuario = async () => {
    if (!form.nome || !form.email) {
      toast({ title: 'Preencha nome e e-mail', variant: 'destructive' }); return;
    }
    if (modulosSelecionados.length === 0) {
      toast({ title: 'Selecione pelo menos um módulo', variant: 'destructive' }); return;
    }
    if (form.role === 'enfermeiro' && !form.posto_id) {
      toast({ title: 'Selecione o posto de saúde para o enfermeiro', variant: 'destructive' }); return;
    }
    if (form.role === 'unidade' && (!form.crm || !form.especialidade)) {
      toast({ title: 'Preencha CRM e especialidade do médico', variant: 'destructive' }); return;
    }
    setSaving(true);
    try {
      const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
      const ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
      const { data: { session } } = await supabase.auth.getSession();

      // Criar usuário com senha padrão 123456 e primeiro_acesso = true
      const res = await fetch(`${SUPABASE_URL}/functions/v1/criar-usuario`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token ?? ANON_KEY}`,
          'apikey': ANON_KEY,
        },
        body: JSON.stringify({
          email: form.email,
          password: '123456',
          nome: form.nome,
          role: form.role,
          municipio_id: profile?.municipio_id,
          primeiro_acesso: true,
          posto_id: form.role === 'enfermeiro' ? form.posto_id : null,
        }),
      });

      const result = await res.json();
      if (!res.ok || result.error) throw new Error(result.error ?? 'Erro ao criar usuário');

      // Marcar primeiro_acesso e salvar dados médicos
      const profileUpdate: any = { primeiro_acesso: true };
      if (form.role === 'unidade') {
        profileUpdate.crm = form.crm;
        profileUpdate.especialidade = form.especialidade;
      }
      await supabase.from('profiles').update(profileUpdate).eq('id', result.user_id);

      // Salvar permissões de módulos
      const { error: permError } = await supabase.from('permissoes_usuario').upsert({
        user_id: result.user_id,
        municipio_id: profile?.municipio_id,
        modulos: modulosSelecionados,
      }, { onConflict: 'user_id,municipio_id' });
      if (permError) throw new Error('Erro ao salvar permissões: ' + permError.message);

      toast({ title: 'Usuário criado!', description: `${form.email} — senha padrão: 123456` });
      setDialogCriar(false);
      setForm({ nome: '', email: '', role: 'operacional', posto_id: '', crm: '', especialidade: '' });
      setModulosSelecionados([]);
      fetchUsuarios();
    } catch (e) {
      toast({ title: 'Erro', description: e instanceof Error ? e.message : 'Erro desconhecido', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const salvarPermissoes = async () => {
    if (!usuarioSelecionado) return;
    setSaving(true);
    try {
      const { error: permError } = await supabase.from('permissoes_usuario').upsert({
        user_id: usuarioSelecionado.id,
        municipio_id: profile?.municipio_id,
        modulos: modulosSelecionados,
      }, { onConflict: 'user_id,municipio_id' });
      if (permError) throw new Error('Erro ao salvar permissões: ' + permError.message);
      toast({ title: 'Permissões atualizadas!' });
      setDialogPermissoes(false);
      fetchUsuarios();
    } catch {
      toast({ title: 'Erro ao salvar permissões', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const toggleAtivo = async (u: UsuarioMunicipio) => {
    const { error } = await supabase.from('profiles').update({ ativo: !u.ativo }).eq('id', u.id);
    if (error) toast({ title: 'Erro ao alterar status', variant: 'destructive' });
    else { toast({ title: `Usuário ${!u.ativo ? 'ativado' : 'desativado'}` }); fetchUsuarios(); }
  };

  const resetarSenha = async (u: UsuarioMunicipio) => {
    const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
    const ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    const { data: { session } } = await supabase.auth.getSession();
    setSaving(true);
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/criar-usuario`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session?.access_token ?? ANON_KEY}`, 'apikey': ANON_KEY },
        body: JSON.stringify({ email: u.email, password: '123456', nome: u.nome, role: u.role, municipio_id: profile?.municipio_id }),
      });
      const result = await res.json();
      if (!res.ok || result.error) throw new Error(result.error);
      await supabase.from('profiles').update({ primeiro_acesso: true }).eq('id', u.id);
      toast({ title: 'Senha resetada para 123456', description: `${u.email} deverá trocar no próximo acesso.` });
      fetchUsuarios();
    } catch (e) {
      toast({ title: 'Erro', description: e instanceof Error ? e.message : 'Erro', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const abrirPermissoes = (u: UsuarioMunicipio) => {
    setUsuarioSelecionado(u);
    setModulosSelecionados(u.modulos ?? []);
    setDialogPermissoes(true);
  };

  const toggleModulo = (id: string, selected: string[], set: (v: string[]) => void) => {
    set(selected.includes(id) ? selected.filter(m => m !== id) : [...selected, id]);
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Users className="w-6 h-6 text-primary" />Usuários do Município
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">Gerencie os usuários e permissões de acesso ao sistema</p>
        </div>
        <Button onClick={() => { setForm({ nome: '', email: '', role: 'operacional', posto_id: '', crm: '', especialidade: '' }); setModulosSelecionados([]); setDialogCriar(true); }} className="gap-2">
          <UserPlus className="w-4 h-4" />Novo Usuário
        </Button>
      </div>

      {/* Totais */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {[
          { label: 'Total de Usuários', value: usuarios.length, icon: Users, color: 'text-primary', bg: 'bg-primary/10' },
          { label: 'Usuários Ativos', value: usuarios.filter(u => u.ativo).length, icon: CheckCircle2, color: 'text-secondary', bg: 'bg-secondary/10' },
          { label: 'Aguardando 1º Acesso', value: usuarios.filter(u => u.primeiro_acesso).length, icon: Key, color: 'text-amber-600', bg: 'bg-amber-100 dark:bg-amber-900/20' },
        ].map(c => (
          <Card key={c.label} className="shadow-card border-border">
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`p-2.5 rounded-lg ${c.bg}`}><c.icon className={`w-5 h-5 ${c.color}`} /></div>
              <div>
                <p className="text-xs text-muted-foreground">{c.label}</p>
                <p className="text-2xl font-bold text-foreground">{c.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Tabela */}
      <Card className="shadow-card border-border">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Buscar usuário..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
            </div>
            <Button variant="outline" size="sm" onClick={fetchUsuarios} className="gap-1.5">
              <RefreshCw className="w-3.5 h-3.5" />Atualizar
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead>Usuário</TableHead>
                <TableHead>Perfil</TableHead>
                <TableHead>Módulos</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Acesso</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={6} className="text-center py-12 text-muted-foreground"><RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2" />Carregando...</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center py-12 text-muted-foreground">Nenhum usuário encontrado.</TableCell></TableRow>
              ) : filtered.map(u => (
                <TableRow key={u.id} className="hover:bg-muted/30">
                  <TableCell>
                    <div>
                      <p className="font-medium text-sm">{u.nome}</p>
                      <p className="text-xs text-muted-foreground">{u.email}</p>
                      {u.crm && <p className="text-xs text-primary">CRM: {u.crm} • {ESPECIALIDADES_MEDICAS.find(e => e.codigo === u.especialidade)?.nome ?? u.especialidade}</p>}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-xs">
                      <Shield className="w-3 h-3 mr-1" />{ROLE_LABEL[u.role] ?? u.role}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs text-muted-foreground">
                      {(u.modulos?.length ?? 0) === 0
                        ? 'Nenhum módulo'
                        : `${u.modulos!.length} módulo${u.modulos!.length > 1 ? 's' : ''}`}
                    </span>
                  </TableCell>
                  <TableCell>
                    {u.ativo ? (
                      <Badge className="bg-secondary/15 text-secondary border-secondary/30 text-xs">
                        <CheckCircle2 className="w-3 h-3 mr-1" />Ativo
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-xs text-muted-foreground">
                        <XCircle className="w-3 h-3 mr-1" />Inativo
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {u.primeiro_acesso ? (
                      <Badge className="bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 text-xs">
                        <Key className="w-3 h-3 mr-1" />Aguardando
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">Normal</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0"><MoreVertical className="w-4 h-4" /></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => abrirPermissoes(u)}>
                          <Edit className="w-4 h-4 mr-2" />Editar Módulos
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => resetarSenha(u)}>
                          <Key className="w-4 h-4 mr-2" />Resetar Senha (123456)
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => toggleAtivo(u)} className={u.ativo ? 'text-destructive' : 'text-secondary'}>
                          {u.ativo ? <PowerOff className="w-4 h-4 mr-2" /> : <Power className="w-4 h-4 mr-2" />}
                          {u.ativo ? 'Desativar' : 'Ativar'}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Dialog: Criar usuário */}
      <Dialog open={dialogCriar} onOpenChange={setDialogCriar}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-primary" />Novo Usuário
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-5 py-2">
            <div className="grid grid-cols-1 gap-4">
              <div className="space-y-1.5">
                <Label>Nome Completo *</Label>
                <Input placeholder="Nome do usuário" value={form.nome} onChange={e => setForm(f => ({ ...f, nome: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>E-mail *</Label>
                <Input type="email" placeholder="email@prefeitura.gov.br" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
              </div>
            </div>

            {/* Perfil do usuário */}
            <div className="space-y-1.5">
              <Label className="text-sm font-semibold">Perfil do Usuário *</Label>
              <div className="grid grid-cols-2 gap-2">
                {ROLES_CRIAVEIS.map(r => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setForm(f => ({ ...f, role: r.id, posto_id: r.id !== 'enfermeiro' ? '' : f.posto_id }))}
                    className={`p-3 rounded-lg border text-left transition-colors ${form.role === r.id ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted'}`}
                  >
                    <p className="text-sm font-medium flex items-center gap-1.5">
                      {r.id === 'enfermeiro' && <Stethoscope className="w-3.5 h-3.5" />}
                      {r.label}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">{r.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Posto de saúde (enfermeiro) */}
            {form.role === 'enfermeiro' && (
              <div className="space-y-1.5">
                <Label>Posto de Saúde *</Label>
                <Select value={form.posto_id} onValueChange={v => setForm(f => ({ ...f, posto_id: v }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione o posto de saúde" />
                  </SelectTrigger>
                  <SelectContent>
                    {postos.map(p => (
                      <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">O enfermeiro só verá pacientes vinculados a este posto</p>
              </div>
            )}

            {/* Dados médicos */}
            {form.role === 'unidade' && (
              <div className="space-y-3 p-3 rounded-lg border bg-muted/30">
                <p className="text-sm font-semibold flex items-center gap-1.5"><Stethoscope className="w-4 h-4 text-primary" /> Dados do Médico</p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>CRM *</Label>
                    <Input placeholder="CRM/UF 00000" value={form.crm} onChange={e => setForm(f => ({ ...f, crm: e.target.value }))} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Especialidade *</Label>
                    <Select value={form.especialidade} onValueChange={v => setForm(f => ({ ...f, especialidade: v }))}>
                      <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                      <SelectContent>
                        {ESPECIALIDADES_MEDICAS.map(e => <SelectItem key={e.codigo} value={e.codigo}>{e.nome}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            )}

            <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-md px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
              🔑 A senha inicial será <strong>123456</strong>. O usuário deverá alterá-la no primeiro acesso.
            </div>

            <div className="space-y-3">
              <Label className="text-sm font-semibold">Módulos permitidos *</Label>
              <div className="grid grid-cols-1 gap-2 max-h-60 overflow-y-auto pr-1">
                {MODULOS_DISPONIVEIS.map(m => (
                  <label key={m.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted cursor-pointer transition-colors">
                    <Checkbox
                      checked={modulosSelecionados.includes(m.id)}
                      onCheckedChange={() => toggleModulo(m.id, modulosSelecionados, setModulosSelecionados)}
                    />
                    <span className="text-sm">{m.label}</span>
                  </label>
                ))}
              </div>
              <Button variant="outline" size="sm" className="text-xs" onClick={() =>
                setModulosSelecionados(
                  modulosSelecionados.length === MODULOS_DISPONIVEIS.length
                    ? []
                    : MODULOS_DISPONIVEIS.map(m => m.id)
                )
              }>
                {modulosSelecionados.length === MODULOS_DISPONIVEIS.length ? 'Desmarcar todos' : 'Selecionar todos'}
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogCriar(false)}>Cancelar</Button>
            <Button onClick={criarUsuario} disabled={saving}>{saving ? 'Criando...' : 'Criar Usuário'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Editar módulos */}
      <Dialog open={dialogPermissoes} onOpenChange={setDialogPermissoes}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Edit className="w-5 h-5 text-primary" />Módulos de {usuarioSelecionado?.nome}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-xs text-muted-foreground">{usuarioSelecionado?.email}</p>
            <div className="grid grid-cols-1 gap-2 max-h-80 overflow-y-auto pr-1">
              {MODULOS_DISPONIVEIS.map(m => (
                <label key={m.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted cursor-pointer transition-colors">
                  <Checkbox
                    checked={modulosSelecionados.includes(m.id)}
                    onCheckedChange={() => toggleModulo(m.id, modulosSelecionados, setModulosSelecionados)}
                  />
                  <span className="text-sm">{m.label}</span>
                </label>
              ))}
            </div>
            <Button variant="outline" size="sm" className="text-xs" onClick={() =>
              setModulosSelecionados(
                modulosSelecionados.length === MODULOS_DISPONIVEIS.length
                  ? []
                  : MODULOS_DISPONIVEIS.map(m => m.id)
              )
            }>
              {modulosSelecionados.length === MODULOS_DISPONIVEIS.length ? 'Desmarcar todos' : 'Selecionar todos'}
            </Button>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogPermissoes(false)}>Cancelar</Button>
            <Button onClick={salvarPermissoes} disabled={saving}>{saving ? 'Salvando...' : 'Salvar Permissões'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
