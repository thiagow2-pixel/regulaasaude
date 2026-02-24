import { useAuth } from '@/contexts/AuthContext';
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Link } from 'react-router-dom';
import {
  Users, ClipboardList, ListOrdered, ArrowLeftRight,
  Syringe, Pill, Package, AlertTriangle, TrendingUp,
  Clock, CheckCircle2, XCircle, Activity, MapPin,
  Calendar, RefreshCw, Shield, Building2
} from 'lucide-react';

interface DashboardStats {
  pacientes: number;
  solicitacoes_abertas: number;
  solicitacoes_pendentes: number;
  solicitacoes_analise: number;
  solicitacoes_aprovadas: number;
  solicitacoes_negadas: number;
  fila_urgente: number;
  fila_prioritario: number;
  fila_eletivo: number;
  transferencias_hoje: number;
  transferencias_andamento: number;
  vacinas_mes: number;
  dispensacoes_mes: number;
  estoque_critico_med: number;
  estoque_critico_alm: number;
  notificacoes: number;
  viagens_programadas: number;
  viagens_andamento: number;
}

const emptyStats: DashboardStats = {
  pacientes: 0,
  solicitacoes_abertas: 0,
  solicitacoes_pendentes: 0,
  solicitacoes_analise: 0,
  solicitacoes_aprovadas: 0,
  solicitacoes_negadas: 0,
  fila_urgente: 0,
  fila_prioritario: 0,
  fila_eletivo: 0,
  transferencias_hoje: 0,
  transferencias_andamento: 0,
  vacinas_mes: 0,
  dispensacoes_mes: 0,
  estoque_critico_med: 0,
  estoque_critico_alm: 0,
  notificacoes: 0,
  viagens_programadas: 0,
  viagens_andamento: 0,
};

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Bom dia';
  if (h < 18) return 'Boa tarde';
  return 'Boa noite';
}

export default function Dashboard() {
  const { profile, user, isAdmin, isMaster } = useAuth();
  const [stats, setStats] = useState<DashboardStats>(emptyStats);
  const [loading, setLoading] = useState(true);
  const [modulosPermitidos, setModulosPermitidos] = useState<string[] | null>(null);
  const [municipios, setMunicipios] = useState<{ id: string; nome: string; estado: string; codigo_ibge: string; ativo: boolean; plano: string | null }[]>([]);

  // Carrega permissões
  useEffect(() => {
    if (!user || !profile) return;
    if (isAdmin) {
      setModulosPermitidos([]); // admins veem tudo
      return;
    }
    supabase
      .from('permissoes_usuario')
      .select('modulos')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data }) => setModulosPermitidos(data?.modulos ?? []));
  }, [user, profile, isAdmin]);

  // Carrega municípios para master
  useEffect(() => {
    if (!isMaster) return;
    supabase.from('municipios').select('id, nome, estado, codigo_ibge, ativo, plano').order('nome')
      .then(({ data }) => setMunicipios(data ?? []));
  }, [isMaster]);

  // Carrega estatísticas
  useEffect(() => {
    if (modulosPermitidos === null) return;
    if (isMaster) { setLoading(false); return; } // master não tem municipio_id
    if (!profile?.municipio_id) return;
    const allowed = (modulo: string) => isAdmin || modulosPermitidos.includes(modulo);
    const hoje = new Date().toISOString().split('T')[0];
    const inicioMes = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();

    const queries: Promise<void>[] = [];
    const s = { ...emptyStats };

    const run = (p: PromiseLike<void>) => queries.push(Promise.resolve(p));

    if (allowed('pacientes')) {
      run(supabase.from('pacientes').select('id', { count: 'exact', head: true })
        .eq('municipio_id', profile.municipio_id).eq('ativo', true)
        .then(({ count }) => { s.pacientes = count ?? 0; }));
    }

    if (allowed('solicitacoes')) {
      run(supabase.from('solicitacoes').select('status')
        .eq('municipio_id', profile.municipio_id)
        .in('status', ['pendente', 'em_analise', 'aprovada', 'negada'])
        .then(({ data }) => {
          s.solicitacoes_pendentes = data?.filter(r => r.status === 'pendente').length ?? 0;
          s.solicitacoes_analise = data?.filter(r => r.status === 'em_analise').length ?? 0;
          s.solicitacoes_aprovadas = data?.filter(r => r.status === 'aprovada').length ?? 0;
          s.solicitacoes_negadas = data?.filter(r => r.status === 'negada').length ?? 0;
          s.solicitacoes_abertas = s.solicitacoes_pendentes + s.solicitacoes_analise;
        }));
    }

    if (allowed('fila_regulacao')) {
      run(supabase.from('fila_regulacao').select('prioridade')
        .eq('municipio_id', profile.municipio_id)
        .is('saida_fila', null)
        .then(({ data }) => {
          s.fila_urgente = data?.filter(r => r.prioridade === 'urgente').length ?? 0;
          s.fila_prioritario = data?.filter(r => r.prioridade === 'prioritario').length ?? 0;
          s.fila_eletivo = data?.filter(r => r.prioridade === 'eletivo').length ?? 0;
        }));
    }

    if (allowed('transferencias')) {
      run(supabase.from('transferencias').select('status, created_at')
        .eq('municipio_id', profile.municipio_id)
        .then(({ data }) => {
          s.transferencias_hoje = data?.filter(r => r.created_at?.startsWith(hoje)).length ?? 0;
          s.transferencias_andamento = data?.filter(r => r.status === 'em_transporte').length ?? 0;
        }));
    }

    if (allowed('vacinacao')) {
      run(supabase.from('aplicacoes_vacinacao').select('id', { count: 'exact', head: true })
        .eq('municipio_id', profile.municipio_id)
        .gte('data_aplicacao', inicioMes)
        .then(({ count }) => { s.vacinas_mes = count ?? 0; }));
    }

    if (allowed('farmacia')) {
      run(supabase.from('dispensacoes').select('id', { count: 'exact', head: true })
        .eq('municipio_id', profile.municipio_id)
        .gte('data_dispensacao', inicioMes)
        .then(({ count }) => { s.dispensacoes_mes = count ?? 0; }));
      run(supabase.from('medicamentos').select('estoque, estoque_minimo')
        .eq('municipio_id', profile.municipio_id)
        .then(({ data }) => {
          s.estoque_critico_med = data?.filter(m => (m.estoque ?? 0) <= (m.estoque_minimo ?? 5)).length ?? 0;
        }));
    }

    if (allowed('almoxarifado')) {
      run(supabase.from('produtos_almoxarifado').select('estoque, estoque_minimo')
        .eq('municipio_id', profile.municipio_id)
        .then(({ data }) => {
          s.estoque_critico_alm = data?.filter(p => (p.estoque ?? 0) <= (p.estoque_minimo ?? 5)).length ?? 0;
        }));
    }

    if (allowed('vigilancia')) {
      run(supabase.from('notificacoes_epidemiologicas').select('id', { count: 'exact', head: true })
        .eq('municipio_id', profile.municipio_id)
        .eq('status', 'aberta')
        .then(({ count }) => { s.notificacoes = count ?? 0; }));
    }

    if (allowed('solicitacao_viagem') || allowed('programacao_viagem')) {
      run(supabase.from('viagens').select('status')
        .eq('municipio_id', profile.municipio_id)
        .in('status', ['programada', 'em_andamento'])
        .then(({ data }) => {
          s.viagens_programadas = data?.filter(r => r.status === 'programada').length ?? 0;
          s.viagens_andamento = data?.filter(r => r.status === 'em_andamento').length ?? 0;
        }));
    }

    Promise.all(queries).then(() => {
      setStats({ ...s });
      setLoading(false);
    });
  }, [profile?.municipio_id, modulosPermitidos, isAdmin]);

  const allowed = (modulo: string) => isAdmin || (modulosPermitidos ?? []).includes(modulo);

  if (modulosPermitidos === null || loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[60vh]">
        <div className="text-center space-y-2">
          <RefreshCw className="w-8 h-8 animate-spin text-primary mx-auto" />
          <p className="text-muted-foreground text-sm">Carregando dashboard...</p>
        </div>
      </div>
    );
  }

  const totalFila = stats.fila_urgente + stats.fila_prioritario + stats.fila_eletivo;

  return (
    <div className="p-4 md:p-6 space-y-4 md:space-y-6">
      {/* Welcome */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            {greeting()}, {profile?.nome?.split(' ')[0] ?? 'Usuário'}! 👋
          </h1>
          <p className="text-muted-foreground mt-1">
            {new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        </div>
        <Badge variant="outline" className="capitalize text-sm px-3 py-1.5">
          <Activity className="w-3.5 h-3.5 mr-1.5 text-secondary" />
          {profile?.role?.replace('_', ' ') ?? 'Operacional'}
        </Badge>
      </div>

      {/* Master Dashboard — Municípios */}
      {isMaster && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="shadow-card border-border">
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Total de Municípios</p>
                    <p className="text-3xl font-bold text-foreground mt-1">{municipios.length}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-primary/10">
                    <Building2 className="w-6 h-6 text-primary" />
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card className="shadow-card border-border">
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Municípios Ativos</p>
                    <p className="text-3xl font-bold text-foreground mt-1">{municipios.filter(m => m.ativo).length}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-secondary/10">
                    <CheckCircle2 className="w-6 h-6 text-secondary" />
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card className="shadow-card border-border">
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Municípios Inativos</p>
                    <p className="text-3xl font-bold text-foreground mt-1">{municipios.filter(m => !m.ativo).length}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-destructive/10">
                    <XCircle className="w-6 h-6 text-destructive" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="shadow-card border-border">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-primary" />
                  Municípios Cadastrados
                </CardTitle>
                <Link to="/master">
                  <Badge variant="outline" className="cursor-pointer hover:bg-accent">
                    Gerenciar →
                  </Badge>
                </Link>
              </div>
            </CardHeader>
            <CardContent>
              {municipios.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">Nenhum município cadastrado ainda.</p>
              ) : (
                <div className="space-y-2">
                  {municipios.map(m => (
                    <div key={m.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-primary/10">
                          <MapPin className="w-4 h-4 text-primary" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-foreground">{m.nome}</p>
                          <p className="text-xs text-muted-foreground">{m.estado} · IBGE: {m.codigo_ibge}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs capitalize">{m.plano ?? 'básico'}</Badge>
                        <Badge variant={m.ativo ? 'default' : 'destructive'} className="text-xs">
                          {m.ativo ? 'Ativo' : 'Inativo'}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Main Stats — só exibe os módulos permitidos */}
      {(allowed('pacientes') || allowed('solicitacoes') || allowed('fila_regulacao') || allowed('transferencias')) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {allowed('pacientes') && (
            <Link to="/pacientes">
              <Card className="shadow-card border-border hover:shadow-panel transition-shadow cursor-pointer hover:border-primary/30">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">Pacientes Cadastrados</p>
                      <p className="text-3xl font-bold text-foreground mt-1">{stats.pacientes.toLocaleString()}</p>
                      <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                        <TrendingUp className="w-3 h-3" /> pacientes ativos
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-primary/10">
                      <Users className="w-6 h-6 text-primary" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          )}

          {allowed('solicitacoes') && (
            <Link to="/solicitacoes">
              <Card className="shadow-card border-border hover:shadow-panel transition-shadow cursor-pointer hover:border-orange-300">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">Solicitações Abertas</p>
                      <p className="text-3xl font-bold text-foreground mt-1">{stats.solicitacoes_abertas}</p>
                      <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {stats.solicitacoes_pendentes} pendentes
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-orange-50 dark:bg-orange-900/20">
                      <ClipboardList className="w-6 h-6 text-orange-500" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          )}

          {allowed('fila_regulacao') && (
            <Link to="/fila-regulacao">
              <Card className="shadow-card border-border hover:shadow-panel transition-shadow cursor-pointer hover:border-blue-300">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">Em Fila de Regulação</p>
                      <p className="text-3xl font-bold text-foreground mt-1">{totalFila}</p>
                      <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3 text-red-500" /> {stats.fila_urgente} urgentes
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-900/20">
                      <ListOrdered className="w-6 h-6 text-blue-500" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          )}

          {allowed('transferencias') && (
            <Link to="/transferencias">
              <Card className="shadow-card border-border hover:shadow-panel transition-shadow cursor-pointer hover:border-secondary/30">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">Transferências Hoje</p>
                      <p className="text-3xl font-bold text-foreground mt-1">{stats.transferencias_hoje}</p>
                      <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                        <Activity className="w-3 h-3" /> {stats.transferencias_andamento} em andamento
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-secondary/10">
                      <ArrowLeftRight className="w-6 h-6 text-secondary" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Fila de Regulação - Detalhe */}
        {allowed('fila_regulacao') && (
          <Card className="shadow-card border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <ListOrdered className="w-5 h-5 text-primary" />
                Fila de Regulação
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                { prioridade: 'urgente', label: 'Urgentes', value: stats.fila_urgente, color: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' },
                { prioridade: 'prioritario', label: 'Prioritários', value: stats.fila_prioritario, color: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400' },
                { prioridade: 'eletivo', label: 'Eletivos', value: stats.fila_eletivo, color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' },
              ].map(item => (
                <div key={item.prioridade} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${item.color}`}>
                    {item.label}
                  </span>
                  <span className="text-2xl font-bold text-foreground">{item.value}</span>
                </div>
              ))}
              <div className="pt-2 border-t border-border flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Total na Fila</span>
                <span className="font-bold text-foreground">{totalFila}</span>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Indicadores de Saúde */}
        {(allowed('vacinacao') || allowed('farmacia') || allowed('almoxarifado') || allowed('vigilancia')) && (
          <Card className="shadow-card border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Activity className="w-5 h-5 text-secondary" />
                Indicadores do Mês
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {allowed('vacinacao') && (
                <div className="flex items-center justify-between py-2 border-b border-border">
                  <div className="flex items-center gap-2.5">
                    <Syringe className="w-4 h-4 text-green-600" />
                    <span className="text-sm text-muted-foreground">Vacinas Aplicadas</span>
                  </div>
                  <span className="font-semibold text-foreground">{stats.vacinas_mes}</span>
                </div>
              )}
              {allowed('farmacia') && (
                <div className="flex items-center justify-between py-2 border-b border-border">
                  <div className="flex items-center gap-2.5">
                    <Pill className="w-4 h-4 text-purple-600" />
                    <span className="text-sm text-muted-foreground">Dispensações</span>
                  </div>
                  <span className="font-semibold text-foreground">{stats.dispensacoes_mes}</span>
                </div>
              )}
              {(allowed('farmacia') || allowed('almoxarifado')) && (
                <div className="flex items-center justify-between py-2 border-b border-border">
                  <div className="flex items-center gap-2.5">
                    <Package className={`w-4 h-4 ${stats.estoque_critico_med + stats.estoque_critico_alm > 0 ? 'text-red-500' : 'text-muted-foreground'}`} />
                    <span className="text-sm text-muted-foreground">Estoque Crítico</span>
                  </div>
                  <span className={`font-semibold ${stats.estoque_critico_med + stats.estoque_critico_alm > 0 ? 'text-red-500' : 'text-foreground'}`}>
                    {stats.estoque_critico_med + stats.estoque_critico_alm}
                  </span>
                </div>
              )}
              {allowed('vigilancia') && (
                <div className="flex items-center justify-between py-2">
                  <div className="flex items-center gap-2.5">
                    <AlertTriangle className={`w-4 h-4 ${stats.notificacoes > 0 ? 'text-yellow-600' : 'text-muted-foreground'}`} />
                    <span className="text-sm text-muted-foreground">Notif. Epidem.</span>
                  </div>
                  <span className={`font-semibold ${stats.notificacoes > 0 ? 'text-yellow-600' : 'text-foreground'}`}>
                    {stats.notificacoes}
                  </span>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Status de Solicitações */}
        {allowed('solicitacoes') && (
          <Card className="shadow-card border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <ClipboardList className="w-5 h-5 text-primary" />
                Status das Solicitações
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                { label: 'Pendentes', value: stats.solicitacoes_pendentes, icon: Clock, color: 'text-orange-500' },
                { label: 'Em Análise', value: stats.solicitacoes_analise, icon: Activity, color: 'text-blue-500' },
                { label: 'Aprovadas', value: stats.solicitacoes_aprovadas, icon: CheckCircle2, color: 'text-green-500' },
                { label: 'Negadas', value: stats.solicitacoes_negadas, icon: XCircle, color: 'text-red-500' },
              ].map(item => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                    <div className="flex items-center gap-2.5">
                      <Icon className={`w-4 h-4 ${item.color}`} />
                      <span className="text-sm text-muted-foreground">{item.label}</span>
                    </div>
                    <span className="font-semibold text-foreground">{item.value}</span>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}

        {/* Viagens */}
        {(allowed('solicitacao_viagem') || allowed('programacao_viagem')) && (
          <Card className="shadow-card border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <MapPin className="w-5 h-5 text-primary" />
                Transporte de Pacientes
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between py-2 border-b border-border">
                <div className="flex items-center gap-2.5">
                  <Calendar className="w-4 h-4 text-blue-500" />
                  <span className="text-sm text-muted-foreground">Viagens Programadas</span>
                </div>
                <span className="font-semibold text-foreground">{stats.viagens_programadas}</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <div className="flex items-center gap-2.5">
                  <Activity className="w-4 h-4 text-green-500" />
                  <span className="text-sm text-muted-foreground">Em Andamento</span>
                </div>
                <span className="font-semibold text-foreground">{stats.viagens_andamento}</span>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Banner de acesso limitado para usuários sem permissão em nenhum módulo */}
      {!isAdmin && modulosPermitidos?.length === 0 && (
        <Card className="shadow-card border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/30">
              <Shield className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Sem módulos configurados</p>
              <p className="text-xs text-muted-foreground">
                Seu perfil ainda não possui módulos habilitados. Solicite ao administrador municipal que configure seus acessos.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Banner sistema ativo */}
      {(isAdmin || (modulosPermitidos?.length ?? 0) > 0) && (
        <Card className="shadow-card border-primary/20 bg-primary/5">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Activity className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Sistema Ativo</p>
              <p className="text-xs text-muted-foreground">
                Dados atualizados em tempo real. {isAdmin ? 'Você tem acesso completo ao sistema.' : `Você tem acesso a ${modulosPermitidos?.length} módulo(s).`}
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
