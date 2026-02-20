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
import { useToast } from '@/hooks/use-toast';
import {
  Building2, Plus, MoreVertical, Edit, UserPlus, Power, PowerOff,
  Shield, Users, MapPin, CheckCircle2, XCircle, Search, RefreshCw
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

  const fetchMunicipios = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('municipios')
      .select('*')
      .order('nome');
    if (!error && data) setMunicipios(data);
    setLoading(false);
  };

  useEffect(() => { fetchMunicipios(); }, []);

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
          <p className="text-muted-foreground mt-1">Gerencie municípios e seus administradores</p>
        </div>
        <Button onClick={abrirCriarMunicipio} className="gap-2">
          <Plus className="w-4 h-4" />
          Novo Município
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
              <Input
                placeholder="Ex: Ribeirão Preto"
                value={formMun.nome}
                onChange={e => setFormMun(f => ({ ...f, nome: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Estado *</Label>
                <Select value={formMun.estado} onValueChange={v => setFormMun(f => ({ ...f, estado: v }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="UF" />
                  </SelectTrigger>
                  <SelectContent>
                    {ESTADOS.map(uf => (
                      <SelectItem key={uf} value={uf}>{uf}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Código IBGE *</Label>
                <Input
                  placeholder="Ex: 3543402"
                  value={formMun.codigo_ibge}
                  onChange={e => setFormMun(f => ({ ...f, codigo_ibge: e.target.value }))}
                  maxLength={7}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Plano</Label>
              <Select value={formMun.plano} onValueChange={v => setFormMun(f => ({ ...f, plano: v }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PLANOS.map(p => (
                    <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogMunicipio(false)}>Cancelar</Button>
            <Button onClick={salvarMunicipio} disabled={saving}>
              {saving ? 'Salvando...' : editando ? 'Salvar Alterações' : 'Criar Município'}
            </Button>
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
              <span>
                Município: <strong className="text-foreground">
                  {municipios.find(m => m.id === formAdmin.municipio_id)?.nome ?? '—'}
                </strong>
              </span>
            </div>
            <div className="space-y-1.5">
              <Label>Nome Completo *</Label>
              <Input
                placeholder="Ex: João Silva"
                value={formAdmin.nome}
                onChange={e => setFormAdmin(f => ({ ...f, nome: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>E-mail *</Label>
              <Input
                type="email"
                placeholder="admin@municipio.gov.br"
                value={formAdmin.email}
                onChange={e => setFormAdmin(f => ({ ...f, email: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Senha Inicial *</Label>
              <Input
                type="password"
                placeholder="Mínimo 8 caracteres"
                value={formAdmin.password}
                onChange={e => setFormAdmin(f => ({ ...f, password: e.target.value }))}
                minLength={8}
              />
              <p className="text-xs text-muted-foreground">O administrador poderá alterar a senha no primeiro acesso.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogAdmin(false)}>Cancelar</Button>
            <Button onClick={criarAdmin} disabled={saving}>
              {saving ? 'Criando...' : 'Criar Administrador'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
