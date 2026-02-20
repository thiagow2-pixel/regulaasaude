import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Users, ClipboardList, ListOrdered, ArrowLeftRight,
  Syringe, Pill, Package, AlertTriangle, TrendingUp,
  Clock, CheckCircle2, XCircle, Activity
} from 'lucide-react';

const statCards = [
  {
    title: 'Pacientes Cadastrados',
    value: '0',
    icon: Users,
    color: 'text-primary',
    bgColor: 'bg-primary/10',
    change: '+0 hoje',
  },
  {
    title: 'Solicitações Abertas',
    value: '0',
    icon: ClipboardList,
    color: 'text-orange-500',
    bgColor: 'bg-orange-50',
    change: '0 pendentes',
  },
  {
    title: 'Em Fila de Regulação',
    value: '0',
    icon: ListOrdered,
    color: 'text-blue-500',
    bgColor: 'bg-blue-50',
    change: '0 urgentes',
  },
  {
    title: 'Transferências Hoje',
    value: '0',
    icon: ArrowLeftRight,
    color: 'text-secondary',
    bgColor: 'bg-secondary/10',
    change: '0 em andamento',
  },
];

const quickStats = [
  { label: 'Vacinas Aplicadas (Mês)', value: '0', icon: Syringe, color: 'text-green-600' },
  { label: 'Dispensações (Mês)', value: '0', icon: Pill, color: 'text-purple-600' },
  { label: 'Estoque Crítico', value: '0', icon: Package, color: 'text-red-500' },
  { label: 'Notif. Epidemiológicas', value: '0', icon: AlertTriangle, color: 'text-yellow-600' },
];

const filaItems = [
  { prioridade: 'urgente', label: 'Urgentes', value: '0', color: 'bg-red-100 text-red-700' },
  { prioridade: 'prioritario', label: 'Prioritários', value: '0', color: 'bg-yellow-100 text-yellow-700' },
  { prioridade: 'eletivo', label: 'Eletivos', value: '0', color: 'bg-blue-100 text-blue-700' },
];

export default function Dashboard() {
  const { profile } = useAuth();

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Bom dia';
    if (h < 18) return 'Boa tarde';
    return 'Boa noite';
  };

  return (
    <div className="p-6 space-y-6">
      {/* Welcome */}
      <div className="flex items-start justify-between">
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

      {/* Main Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.title} className="shadow-card border-border hover:shadow-panel transition-shadow">
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">{stat.title}</p>
                    <p className="text-3xl font-bold text-foreground mt-1">{stat.value}</p>
                    <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                      <TrendingUp className="w-3 h-3" /> {stat.change}
                    </p>
                  </div>
                  <div className={`p-3 rounded-xl ${stat.bgColor}`}>
                    <Icon className={`w-6 h-6 ${stat.color}`} />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Fila de Regulação */}
        <Card className="shadow-card border-border lg:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <ListOrdered className="w-5 h-5 text-primary" />
              Fila de Regulação
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {filaItems.map(item => (
              <div key={item.prioridade} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-2.5">
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${item.color}`}>
                    {item.label}
                  </span>
                </div>
                <span className="text-2xl font-bold text-foreground">{item.value}</span>
              </div>
            ))}
            <div className="pt-2 border-t border-border flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Total na Fila</span>
              <span className="font-bold text-foreground">0</span>
            </div>
          </CardContent>
        </Card>

        {/* Quick Stats */}
        <Card className="shadow-card border-border lg:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Activity className="w-5 h-5 text-secondary" />
              Indicadores do Mês
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {quickStats.map(stat => {
              const Icon = stat.icon;
              return (
                <div key={stat.label} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                  <div className="flex items-center gap-2.5">
                    <Icon className={`w-4 h-4 ${stat.color}`} />
                    <span className="text-sm text-muted-foreground">{stat.label}</span>
                  </div>
                  <span className="font-semibold text-foreground">{stat.value}</span>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Status de Solicitações */}
        <Card className="shadow-card border-border lg:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-primary" />
              Status das Solicitações
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              { label: 'Pendentes', value: '0', icon: Clock, color: 'text-orange-500' },
              { label: 'Em Análise', value: '0', icon: Activity, color: 'text-blue-500' },
              { label: 'Aprovadas', value: '0', icon: CheckCircle2, color: 'text-green-500' },
              { label: 'Negadas', value: '0', icon: XCircle, color: 'text-red-500' },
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
      </div>

      {/* Info Banner */}
      <Card className="shadow-card border-primary/20 bg-primary/5">
        <CardContent className="p-4 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <Activity className="w-5 h-5 text-primary" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">Sistema Ativo</p>
            <p className="text-xs text-muted-foreground">
              Conectado ao banco de dados. Comece cadastrando pacientes e procedimentos para utilizar todos os módulos.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
