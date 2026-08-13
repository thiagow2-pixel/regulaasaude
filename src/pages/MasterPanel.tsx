import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow
} from '@/components/ui/table';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import {
  Building2, Plus, MoreVertical, Edit, UserPlus, Power, PowerOff,
  Shield, Users, MapPin, CheckCircle2, XCircle, Search, RefreshCw,
  History, Eye, User, Calendar, Database, Activity
} from 'lucide-react';

interface Municipio {
  id: string;
  nome: string;
  estado: string;
  codigo_ibge: string;
  plano: string | null;
  ativo: boolean | null;
  created_at: string | null;
}

interface FormMunicipio {
  nome: string;
  estado: string;
  codigo_ibge: string;
  plano: string;
}

interface FormAdmin {
  nome: string;
  email: string;
  password: string;
  municipio_id: string;
}

const ESTADOS = [
  'AC','AL','AM','AP','BA','CE','DF','ES','GO','MA','MG','MS','MT',
  'PA','PB','PE','PI','PR','RJ','RN','RO','RR','RS','SC','SE','SP','TO'
];

const PLANOS = [
  { value: 'basico', label: 'Básico' },
  { value: 'profissional', label: 'Profissional' },
  { value: 'enterprise', label: 'Enterprise' },
];

interface Usuario {
  id: string;
  nome: string;
  email: string;
  role: string;
  ativo: boolean;
  ultimo_acesso?: string;
}

/* ── Audit log types and helpers ── */
interface AuditLog {
  id: string;
  acao: string;
  tabela: string | null;
  registro_id: string | null;
  dados_anteriores: Record<string, unknown> | null;
  dados_novos: Record<string, unknown> | null;
  created_at: string | null;
  ip_address: string | null;
  usuario_id: string | null;
  municipio_id: string | null;
  usuario?: { nome: string; email: string } | null;
  municipio?: { nome: string } | null;
}

const ACAO_BADGE: Record<string, string> = {
  INSERT: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300',
  UPDATE: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
  DELETE: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
};
const ACAO_LABEL: Record<string, string> = { INSERT: 'Criação', UPDATE: 'Alteração', DELETE: 'Exclusão' };

const TABELA_LABEL: Record<string, string> = {
  pacientes: '👤 Pacientes', solicitacoes: '📋 Solicitações', viagens: '🚌 Viagens',
  viagem_passageiros: '🚌 Passageiros', dispensacoes: '💊 Dispensação',
  medicamentos: '💊 Medicamentos', aplicacoes_vacinacao: '💉 Vacinação',
  vacinas: '💉 Vacinas', campanhas_vacinacao: '💉 Campanhas',
  transferencias: '🔄 Transferências', fila_regulacao: '📊 Fila de Regulação',
  postos_saude: '🏥 Postos de Saúde', unidades_saude: '🏥 Unidades de Saúde',
  veiculos: '🚗 Veículos', produtos_almoxarifado: '📦 Almoxarifado – Produtos',
  movimentacoes_almoxarifado: '📦 Almoxarifado – Mov.', notificacoes_epidemiologicas: '🦠 Vigilância',
  profiles: '👥 Perfis', municipios: '🏛️ Municípios', permissoes_usuario: '🔒 Permissões',
};

function DiffView({ anterior, novo }: { anterior: Record<string, unknown> | null; novo: Record<string, unknown> | null }) {
  if (!anterior && !novo) return null;
  const keys = Array.from(new Set([...Object.keys(anterior ?? {}), ...Object.keys(novo ?? {})])).filter(k => !['municipio_id', 'id', 'created_at', 'updated_at'].includes(k));
  const changed = keys.filter(k => JSON.stringify((anterior ?? {})[k]) !== JSON.stringify((novo ?? {})[k]));

  if (!anterior || !novo) {
    return (
      <div className="bg-muted p-3 rounded-md text-xs italic text-muted-foreground">
        Dados do registro protegidos (Nível Master). Consulte a prefeitura para detalhes do conteúdo.
      </div>
    );
  }
  if (changed.length === 0) return <p className="text-xs text-muted-foreground">Nenhuma alteração detectada.</p>;

  return (
    <div className="space-y-2">
      <div className="bg-muted p-4 rounded-md text-xs italic text-muted-foreground border border-dashed border-border flex items-center gap-2">
        <Shield className="w-4 h-4 text-primary" />
        Dados do registro protegidos (Nível Master). Conteúdo visível apenas pela prefeitura.
      </div>
    </div>
  );
}

export default function MasterPanel() {
  const { } = useAuth();
  const { toast } = useToast();
  const [municipios, setMunicipios] = useState<Municipio[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);

  // Dialogs
  const [dialogMunicipio, setDialogMunicipio] = useState(false);
  const [dialogAdmin, setDialogAdmin] = useState(false);
  const [editando, setEditando] = useState<Municipio | null>(null);

  // Forms
  const [formMun, setFormMun] = useState<FormMunicipio>({
    nome: '', estado: '', codigo_ibge: '', plano: 'basico'
  });
  const [formAdmin, setFormAdmin] = useState<FormAdmin>({
    nome: '', email: '', password: '', municipio_id: ''
  });

  // Audit state
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditSearch, setAuditSearch] = useState('');
  const [auditFiltroAcao, setAuditFiltroAcao] = useState('all');
  const [auditFiltroTabela, setAuditFiltroTabela] = useState('all');
  const [auditFiltroMunicipio, setAuditFiltroMunicipio] = useState('all');
  const [auditDetalhe, setAuditDetalhe] = useState<AuditLog | null>(null);
  const [activeTab, setActiveTab] = useState('municipios');
  const [usuariosMunicipio, setUsuariosMunicipio] = useState<Usuario[]>([]);
  const [municipioSelecionado, setMunicipioSelecionado] = useState<Municipio | null>(null);
  const [dialogUsuarios, setDialogUsuarios] = useState(false);
  const [loadingUsuarios, setLoadingUsuarios] = useState(false);

  const fetchMunicipios = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('municipios')
      .select('*')
      .order('nome');
    if (!error && data) setMunicipios(data);
    setLoading(false);
  };

  const fetchAuditLogs = async () => {
    setAuditLoading(true);
    let q = supabase
      .from('audit_logs')
      .select('id, acao, tabela, registro_id, created_at, ip_address, usuario_id, municipio_id, usuario:profiles(nome,email), municipio:municipios(nome)')
      .order('created_at', { ascending: false })
      .limit(1000);
    if (auditFiltroAcao !== 'all') q = q.eq('acao', auditFiltroAcao);
    if (auditFiltroTabela !== 'all') q = q.eq('tabela', auditFiltroTabela);
    if (auditFiltroMunicipio !== 'all') q = q.eq('municipio_id', auditFiltroMunicipio);
    const { data } = await q;
    if (data) setAuditLogs(data as AuditLog[]);
    setAuditLoading(false);
  };

  useEffect(() => { fetchMunicipios(); }, []);
  useEffect(() => { if (activeTab === 'auditoria') fetchAuditLogs(); }, [activeTab, auditFiltroAcao, auditFiltroTabela, auditFiltroMunicipio]);

  const auditFiltered = auditLogs.filter(l => {
    const texto = auditSearch.toLowerCase();
    return (
      (l.tabela ?? '').toLowerCase().includes(texto) ||
      (l.acao ?? '').toLowerCase().includes(texto) ||
      (l.usuario?.nome ?? '').toLowerCase().includes(texto) ||
      (l.usuario?.email ?? '').toLowerCase().includes(texto) ||
      (l.municipio?.nome ?? '').toLowerCase().includes(texto) ||
      (l.registro_id ?? '').toLowerCase().includes(texto)
    );
  });
  const municipiosFiltrados = municipios.filter(m =>
    m.nome.toLowerCase().includes(search.toLowerCase()) ||
    m.estado.toLowerCase().includes(search.toLowerCase()) ||
    m.codigo_ibge.includes(search)
  );

  const abrirCriarMunicipio = () => {
    setEditando(null);
    setFormMun({ nome: '', estado: '', codigo_ibge: '', plano: 'basico' });
    setDialogMunicipio(true);
  };

  const abrirEditarMunicipio = (m: Municipio) => {
    setEditando(m);
    setFormMun({ nome: m.nome, estado: m.estado, codigo_ibge: m.codigo_ibge, plano: m.plano ?? 'basico' });
    setDialogMunicipio(true);
  };

  const salvarMunicipio = async () => {
    if (!formMun.nome || !formMun.estado || !formMun.codigo_ibge) {
      toast({ title: 'Preencha todos os campos obrigatórios', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      if (editando) {
        const { error } = await supabase
          .from('municipios')
          .update({ nome: formMun.nome, estado: formMun.estado, codigo_ibge: formMun.codigo_ibge, plano: formMun.plano })
          .eq('id', editando.id);
        if (error) throw error;
        toast({ title: 'Município atualizado com sucesso!' });
      } else {
        const { error } = await supabase
          .from('municipios')
          .insert({ nome: formMun.nome, estado: formMun.estado, codigo_ibge: formMun.codigo_ibge, plano: formMun.plano });
        if (error) throw error;
        toast({ title: 'Município criado com sucesso!' });
      }
      setDialogMunicipio(false);
      fetchMunicipios();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Erro ao salvar';
      toast({ title: 'Erro', description: msg, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const toggleAtivo = async (m: Municipio) => {
    const { error } = await supabase
      .from('municipios')
      .update({ ativo: !m.ativo })
      .eq('id', m.id);
    if (error) {
      toast({ title: 'Erro ao atualizar status', variant: 'destructive' });
    } else {
      toast({ title: `Município ${!m.ativo ? 'ativado' : 'desativado'}` });
      fetchMunicipios();
    }
  };

  const abrirCriarAdmin = (municipio_id: string) => {
    setFormAdmin({ nome: '', email: '', password: '', municipio_id });
    setDialogAdmin(true);
  };

  const criarAdmin = async () => {
    if (!formAdmin.nome || !formAdmin.email || !formAdmin.password) {
      toast({ title: 'Preencha todos os campos', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
      const ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
      const { data: { session } } = await supabase.auth.getSession();

      const response = await fetch(`${SUPABASE_URL}/functions/v1/criar-usuario`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token ?? ANON_KEY}`,
          'apikey': ANON_KEY,
        },
        body: JSON.stringify({
          email: formAdmin.email,
          password: formAdmin.password,
          nome: formAdmin.nome,
          role: 'admin_municipal',
          municipio_id: formAdmin.municipio_id,
        }),
      });

      const result = await response.json();
      if (!response.ok || result.error) {
        throw new Error(result.error ?? 'Erro ao criar administrador');
      }

      toast({ title: 'Administrador criado com sucesso!', description: `${formAdmin.email} — admin_municipal` });
      setDialogAdmin(false);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Erro desconhecido';
      toast({ title: 'Erro ao criar admin', description: msg, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const planoLabel = (plano: string | null) => PLANOS.find(p => p.value === plano)?.label ?? plano ?? '—';
  const planoBadge = (plano: string | null) => {
    if (plano === 'enterprise') return 'bg-purple-100 text-purple-700 border-purple-200';
    if (plano === 'profissional') return 'bg-blue-100 text-blue-700 border-blue-200';
    return 'bg-muted text-muted-foreground border-border';
  };

  const abrirUsuariosMunicipio = async (m: Municipio) => {
    setMunicipioSelecionado(m);
    setDialogUsuarios(true);
    setLoadingUsuarios(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, nome, email, role, ativo, created_at')
        .eq('municipio_id', m.id)
        .order('nome');
      
      if (error) throw error;
      setUsuariosMunicipio(data as Usuario[]);
    } catch (e) {
      toast({ title: 'Erro ao carregar usuários', variant: 'destructive' });
    } finally {
      setLoadingUsuarios(false);
    }
  };

  const totais = {
    total: municipios.length,
    ativos: municipios.filter(m => m.ativo).length,
    inativos: municipios.filter(m => !m.ativo).length,
    enterprise: municipios.filter(m => m.plano === 'enterprise').length,
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Shield className="w-6 h-6 text-primary" />
            Painel Master SaaS
          </h1>
          <p className="text-muted-foreground mt-1">Gerencie municípios, administradores e acompanhe toda a auditoria</p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="mb-4">
          <TabsTrigger value="municipios" className="gap-1.5">
            <Building2 className="w-4 h-4" /> Municípios
          </TabsTrigger>
          <TabsTrigger value="auditoria" className="gap-1.5">
            <History className="w-4 h-4" /> Auditoria Global
          </TabsTrigger>
        </TabsList>

        <TabsContent value="municipios" className="space-y-6">
          <div className="flex justify-end">
            <Button onClick={abrirCriarMunicipio} className="gap-2">
              <Plus className="w-4 h-4" /> Novo Município
            </Button>
          </div>

      {/* Totalizadores */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total de Municípios', value: totais.total, icon: Building2, color: 'text-primary', bg: 'bg-primary/10' },
          { label: 'Municípios Ativos', value: totais.ativos, icon: CheckCircle2, color: 'text-secondary', bg: 'bg-secondary/10' },
          { label: 'Municípios Inativos', value: totais.inativos, icon: XCircle, color: 'text-destructive', bg: 'bg-destructive/10' },
          { label: 'Plano Enterprise', value: totais.enterprise, icon: Shield, color: 'text-purple-600', bg: 'bg-purple-100' },
        ].map(card => {
          const Icon = card.icon;
          return (
            <Card key={card.label} className="shadow-card border-border">
              <CardContent className="p-4 flex items-center gap-3">
                <div className={`p-2.5 rounded-lg ${card.bg}`}>
                  <Icon className={`w-5 h-5 ${card.color}`} />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{card.label}</p>
                  <p className="text-2xl font-bold text-foreground">{card.value}</p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Lista de Municípios */}
      <Card className="shadow-card border-border">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <MapPin className="w-5 h-5 text-primary" />
              Municípios Cadastrados
            </CardTitle>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Buscar por nome, estado ou IBGE..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="pl-9 w-72 text-sm"
                />
              </div>
              <Button variant="outline" size="sm" onClick={fetchMunicipios} className="gap-1.5">
                <RefreshCw className="w-3.5 h-3.5" /> Atualizar
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead>Município</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Código IBGE</TableHead>
                <TableHead>Plano</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-10 text-muted-foreground">
                    Carregando municípios...
                  </TableCell>
                </TableRow>
              ) : municipiosFiltrados.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-10 text-muted-foreground">
                    {search ? 'Nenhum município encontrado para a busca.' : 'Nenhum município cadastrado ainda.'}
                    {!search && (
                      <div className="mt-2">
                        <Button variant="link" onClick={abrirCriarMunicipio} className="text-primary">
                          Criar o primeiro município
                        </Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ) : (
                municipiosFiltrados.map(m => (
                  <TableRow key={m.id} className="hover:bg-muted/30 transition-colors">
                    <TableCell className="font-medium text-foreground">{m.nome}</TableCell>
                    <TableCell className="text-muted-foreground">{m.estado}</TableCell>
                    <TableCell className="text-muted-foreground font-mono text-sm">{m.codigo_ibge}</TableCell>
                    <TableCell>
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${planoBadge(m.plano)}`}>
                        {planoLabel(m.plano)}
                      </span>
                    </TableCell>
                    <TableCell>
                      {m.ativo ? (
                        <Badge className="bg-secondary/15 text-secondary border-secondary/30 hover:bg-secondary/20">
                          <CheckCircle2 className="w-3 h-3 mr-1" /> Ativo
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-muted-foreground">
                          <XCircle className="w-3 h-3 mr-1" /> Inativo
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                            <MoreVertical className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => abrirEditarMunicipio(m)}>
                            <Edit className="w-4 h-4 mr-2" /> Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => abrirCriarAdmin(m.id)}>
                            <UserPlus className="w-4 h-4 mr-2" /> Criar Admin
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => abrirUsuariosMunicipio(m)}>
                            <Users className="w-4 h-4 mr-2" /> Ver Usuários
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => toggleAtivo(m)} className={m.ativo ? 'text-destructive' : 'text-secondary'}>
                            {m.ativo ? <PowerOff className="w-4 h-4 mr-2" /> : <Power className="w-4 h-4 mr-2" />}
                            {m.ativo ? 'Desativar' : 'Ativar'}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
        </TabsContent>

        {/* ── ABA: AUDITORIA GLOBAL ── */}
        <TabsContent value="auditoria" className="space-y-4">
          <Card className="shadow-card border-border">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-3 flex-wrap">
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input placeholder="Buscar por usuário, módulo, município..." value={auditSearch} onChange={e => setAuditSearch(e.target.value)} className="pl-9" />
                </div>
                <Select value={auditFiltroMunicipio} onValueChange={setAuditFiltroMunicipio}>
                  <SelectTrigger className="w-52"><SelectValue placeholder="Município" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos os municípios</SelectItem>
                    {municipios.map(m => <SelectItem key={m.id} value={m.id}>🏛️ {m.nome}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={auditFiltroAcao} onValueChange={setAuditFiltroAcao}>
                  <SelectTrigger className="w-44"><SelectValue placeholder="Ação" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas as ações</SelectItem>
                    <SelectItem value="INSERT">✅ Criação</SelectItem>
                    <SelectItem value="UPDATE">✏️ Alteração</SelectItem>
                    <SelectItem value="DELETE">🗑️ Exclusão</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={auditFiltroTabela} onValueChange={setAuditFiltroTabela}>
                  <SelectTrigger className="w-56"><SelectValue placeholder="Módulo" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos os módulos</SelectItem>
                    {Object.entries(TABELA_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Button variant="outline" size="sm" onClick={fetchAuditLogs} className="gap-1.5">
                  <RefreshCw className="w-3.5 h-3.5" /> Atualizar
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="text-xs text-muted-foreground px-4 pb-2">{auditFiltered.length} registros encontrados</div>
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead className="w-40"><Calendar className="w-3.5 h-3.5 inline mr-1" />Data/Hora</TableHead>
                    <TableHead><User className="w-3.5 h-3.5 inline mr-1" />Usuário</TableHead>
                    <TableHead><Building2 className="w-3.5 h-3.5 inline mr-1" />Município</TableHead>
                    <TableHead>Ação</TableHead>
                    <TableHead><Database className="w-3.5 h-3.5 inline mr-1" />Módulo</TableHead>
                    <TableHead>Registro</TableHead>
                    <TableHead className="text-right w-16">Ver</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {auditLoading ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-14 text-muted-foreground">
                        <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2" />Carregando logs...
                      </TableCell>
                    </TableRow>
                  ) : auditFiltered.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-14 text-muted-foreground">Nenhum log encontrado.</TableCell>
                    </TableRow>
                  ) : auditFiltered.map(log => (
                    <TableRow key={log.id} className="hover:bg-muted/30 transition-colors">
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                        {log.created_at ? new Date(log.created_at).toLocaleString('pt-BR') : '—'}
                      </TableCell>
                      <TableCell>
                        <p className="text-sm font-medium">{log.usuario?.nome ?? 'Sistema'}</p>
                        <p className="text-xs text-muted-foreground">{log.usuario?.email ?? '—'}</p>
                      </TableCell>
                      <TableCell className="text-sm">
                        <Badge variant="outline" className="text-xs">{log.municipio?.nome ?? '—'}</Badge>
                      </TableCell>
                      <TableCell>
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${ACAO_BADGE[log.acao] ?? 'bg-muted text-muted-foreground'}`}>
                          {ACAO_LABEL[log.acao] ?? log.acao}
                        </span>
                      </TableCell>
                      <TableCell className="text-sm">{TABELA_LABEL[log.tabela ?? ''] ?? log.tabela ?? '—'}</TableCell>
                      <TableCell className="text-xs font-mono text-muted-foreground max-w-[120px] truncate">{log.registro_id?.slice(0, 8) ?? '—'}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => setAuditDetalhe({ ...log, dados_anteriores: null, dados_novos: null })}>
                          <Eye className="w-4 h-4" />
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

      {/* Dialog: Município */}
      <Dialog open={dialogMunicipio} onOpenChange={setDialogMunicipio}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Building2 className="w-5 h-5 text-primary" />
              {editando ? 'Editar Município' : 'Novo Município'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Nome do Município *</Label>
              <Input placeholder="Ex: Ribeirão Preto" value={formMun.nome} onChange={e => setFormMun(f => ({ ...f, nome: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Estado *</Label>
                <Select value={formMun.estado} onValueChange={v => setFormMun(f => ({ ...f, estado: v }))}>
                  <SelectTrigger><SelectValue placeholder="UF" /></SelectTrigger>
                  <SelectContent>{ESTADOS.map(uf => <SelectItem key={uf} value={uf}>{uf}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Código IBGE *</Label>
                <Input placeholder="Ex: 3543402" value={formMun.codigo_ibge} onChange={e => setFormMun(f => ({ ...f, codigo_ibge: e.target.value }))} maxLength={7} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Plano</Label>
              <Select value={formMun.plano} onValueChange={v => setFormMun(f => ({ ...f, plano: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{PLANOS.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogMunicipio(false)}>Cancelar</Button>
            <Button onClick={salvarMunicipio} disabled={saving}>{saving ? 'Salvando...' : editando ? 'Salvar Alterações' : 'Criar Município'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Criar Admin Municipal */}
      <Dialog open={dialogAdmin} onOpenChange={setDialogAdmin}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="w-5 h-5 text-primary" />
              Criar Administrador Municipal
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="p-3 rounded-lg bg-muted/50 text-sm text-muted-foreground flex items-center gap-2">
              <Building2 className="w-4 h-4 flex-shrink-0" />
              <span>Município: <strong className="text-foreground">{municipios.find(m => m.id === formAdmin.municipio_id)?.nome ?? '—'}</strong></span>
            </div>
            <div className="space-y-1.5">
              <Label>Nome Completo *</Label>
              <Input placeholder="Ex: João Silva" value={formAdmin.nome} onChange={e => setFormAdmin(f => ({ ...f, nome: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>E-mail *</Label>
              <Input type="email" placeholder="admin@municipio.gov.br" value={formAdmin.email} onChange={e => setFormAdmin(f => ({ ...f, email: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Senha Inicial *</Label>
              <Input type="password" placeholder="Mínimo 8 caracteres" value={formAdmin.password} onChange={e => setFormAdmin(f => ({ ...f, password: e.target.value }))} minLength={8} />
              <p className="text-xs text-muted-foreground">O administrador poderá alterar a senha no primeiro acesso.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogAdmin(false)}>Cancelar</Button>
            <Button onClick={criarAdmin} disabled={saving}>{saving ? 'Criando...' : 'Criar Administrador'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Detalhe Auditoria */}
      <Dialog open={!!auditDetalhe} onOpenChange={() => setAuditDetalhe(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <History className="w-5 h-5 text-primary" />
              Detalhes do Registro de Auditoria
            </DialogTitle>
          </DialogHeader>
          {auditDetalhe && (
            <div className="space-y-5 text-sm">
              <div className="grid grid-cols-2 gap-4 bg-muted/40 rounded-lg p-4">
                <div>
                  <p className="text-xs text-muted-foreground mb-0.5">Ação</p>
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${ACAO_BADGE[auditDetalhe.acao] ?? 'bg-muted text-muted-foreground'}`}>
                    {ACAO_LABEL[auditDetalhe.acao] ?? auditDetalhe.acao}
                  </span>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-0.5">Módulo</p>
                  <p className="font-medium">{TABELA_LABEL[auditDetalhe.tabela ?? ''] ?? auditDetalhe.tabela ?? '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-0.5">Usuário</p>
                  <p className="font-medium">{auditDetalhe.usuario?.nome ?? 'Sistema'}</p>
                  <p className="text-xs text-muted-foreground">{auditDetalhe.usuario?.email ?? '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-0.5">Município</p>
                  <p className="font-medium">{auditDetalhe.municipio?.nome ?? '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-0.5">Data/Hora</p>
                  <p className="font-medium">{auditDetalhe.created_at ? new Date(auditDetalhe.created_at).toLocaleString('pt-BR', { dateStyle: 'full', timeStyle: 'short' }) : '—'}</p>
                </div>
                {auditDetalhe.ip_address && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-0.5">IP</p>
                    <p className="font-mono text-xs">{auditDetalhe.ip_address}</p>
                  </div>
                )}
                {auditDetalhe.registro_id && (
                  <div className="col-span-2">
                    <p className="text-xs text-muted-foreground mb-0.5">ID do Registro</p>
                    <p className="font-mono text-xs bg-muted px-2 py-1 rounded">{auditDetalhe.registro_id}</p>
                  </div>
                )}
              </div>

              {auditDetalhe.acao === 'UPDATE' ? (
                <div>
                  <div className="flex items-center gap-4 mb-2">
                    <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wide">Campos alterados</p>
                    <div className="flex items-center gap-3 text-xs">
                      <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-red-200 dark:bg-red-900 inline-block" />Antes</span>
                      <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-green-200 dark:bg-green-900 inline-block" />Depois</span>
                    </div>
                  </div>
                  <DiffView anterior={auditDetalhe.dados_anteriores} novo={auditDetalhe.dados_novos} />
                </div>
              ) : (
                <div>
                  <p className="text-xs text-muted-foreground mb-1 font-semibold uppercase tracking-wide">
                    {auditDetalhe.acao === 'INSERT' ? 'Dados criados' : 'Dados excluídos'}
                  </p>
                  <DiffView anterior={auditDetalhe.dados_anteriores} novo={auditDetalhe.dados_novos} />
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog: Lista de Usuários do Município */}
      <Dialog open={dialogUsuarios} onOpenChange={setDialogUsuarios}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="w-5 h-5 text-primary" />
              Usuários de {municipioSelecionado?.nome}
            </DialogTitle>
          </DialogHeader>
          
          <div className="flex-1 overflow-y-auto py-4">
            {loadingUsuarios ? (
              <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                <RefreshCw className="w-8 h-8 animate-spin mb-2" />
                <p>Carregando usuários...</p>
              </div>
            ) : usuariosMunicipio.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Users className="w-12 h-12 mx-auto mb-3 opacity-20" />
                <p>Nenhum usuário cadastrado para este município.</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {usuariosMunicipio.map(u => (
                    <Card key={u.id} className="border-border shadow-sm">
                      <CardContent className="p-4 flex items-start gap-3">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                          <User className="w-5 h-5 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <p className="font-semibold text-sm truncate text-foreground">{u.nome}</p>
                            <Badge variant={u.ativo ? 'secondary' : 'outline'} className="text-[10px] h-4">
                              {u.ativo ? 'Ativo' : 'Inativo'}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground truncate mb-2">{u.email}</p>
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-[10px] capitalize bg-muted/50">
                              <Shield className="w-3 h-3 mr-1 opacity-70" />
                              {u.role.replace('_', ' ')}
                            </Badge>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
                
                <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg border border-blue-100 dark:border-blue-800 flex items-start gap-3">
                  <Activity className="w-5 h-5 text-blue-600 dark:text-blue-400 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-blue-900 dark:text-blue-200">Uso do Sistema</p>
                    <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
                      Este município possui <strong>{usuariosMunicipio.length}</strong> usuários cadastrados. 
                      Para detalhes de atividades específicas, consulte a aba <strong>Auditoria Global</strong> filtrando por este município.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogUsuarios(false)}>Fechar</Button>
            <Button onClick={() => abrirCriarAdmin(municipioSelecionado?.id ?? '')} className="gap-2">
              <UserPlus className="w-4 h-4" /> Novo Admin
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
