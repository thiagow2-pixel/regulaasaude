import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard, Users, Stethoscope, ClipboardList, ListOrdered,
  ArrowLeftRight, Car, MapPin, Syringe, Pill, Package, AlertTriangle,
  Building2, RefreshCw, FileBarChart, History, Settings, Shield,
  ChevronLeft, ChevronRight, Menu, LogOut, User, Bell, Globe
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

interface NavItem {
  label: string;
  icon: React.ElementType;
  path: string;
  roles?: string[];
  badge?: number;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const navGroups: NavGroup[] = [
  {
    title: 'Principal',
    items: [
      { label: 'Dashboard', icon: LayoutDashboard, path: '/dashboard' },
    ]
  },
  {
    title: 'Clínico',
    items: [
      { label: 'Pacientes', icon: Users, path: '/pacientes' },
      { label: 'Procedimentos', icon: Stethoscope, path: '/procedimentos' },
      { label: 'Solicitações', icon: ClipboardList, path: '/solicitacoes' },
      { label: 'Fila de Regulação', icon: ListOrdered, path: '/fila-regulacao' },
      { label: 'Transferências', icon: ArrowLeftRight, path: '/transferencias' },
    ]
  },
  {
    title: 'Logística',
    items: [
      { label: 'Transporte', icon: Car, path: '/transporte' },
      { label: 'Prog. de Viagem', icon: MapPin, path: '/viagens' },
    ]
  },
  {
    title: 'Saúde',
    items: [
      { label: 'Vacinação', icon: Syringe, path: '/vacinacao' },
      { label: 'Farmácia', icon: Pill, path: '/farmacia' },
      { label: 'Almoxarifado', icon: Package, path: '/almoxarifado' },
      { label: 'Vigilância Epid.', icon: AlertTriangle, path: '/vigilancia' },
    ]
  },
  {
    title: 'Gestão',
    items: [
      { label: 'Postos de Saúde', icon: Building2, path: '/postos', roles: ['master_saas', 'admin_municipal'] },
      { label: 'e-SUS', icon: RefreshCw, path: '/esus' },
      { label: 'Relatórios', icon: FileBarChart, path: '/relatorios' },
      { label: 'Portal Transparência', icon: Globe, path: '/transparencia' },
      { label: 'Logs de Auditoria', icon: History, path: '/auditoria', roles: ['master_saas', 'admin_municipal'] },
      { label: 'Configurações', icon: Settings, path: '/configuracoes' },
    ]
  },
  {
    title: 'Master',
    items: [
      { label: 'Painel Master', icon: Shield, path: '/master', roles: ['master_saas'] },
    ]
  }
];

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const { profile, signOut } = useAuth();
  const location = useLocation();

  const isAllowed = (roles?: string[]) => {
    if (!roles) return true;
    return roles.includes(profile?.role ?? '');
  };

  const initials = profile?.nome
    ? profile.nome.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase()
    : 'US';

  return (
    <aside
      className={cn(
        'fixed top-0 left-0 h-full z-40 flex flex-col transition-all duration-300 ease-in-out',
        'border-r border-sidebar-border'
      )}
      style={{
        width: collapsed ? '64px' : '260px',
        backgroundColor: 'hsl(var(--sidebar-background))',
        color: 'hsl(var(--sidebar-foreground))',
      }}
    >
      {/* Logo */}
      <div className={cn(
        'flex items-center h-16 px-4 border-b border-sidebar-border flex-shrink-0',
        collapsed ? 'justify-center' : 'justify-between'
      )}>
        {!collapsed && (
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'hsl(var(--sidebar-primary))' }}>
              <Shield className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="font-bold text-sm leading-none" style={{ color: 'hsl(var(--sidebar-accent-foreground))' }}>RegulaSaúde</p>
              <p className="text-xs leading-none mt-0.5 opacity-60">Gestão Municipal</p>
            </div>
          </div>
        )}
        {collapsed && (
          <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'hsl(var(--sidebar-primary))' }}>
            <Shield className="w-4 h-4 text-white" />
          </div>
        )}
        {!collapsed && (
          <button onClick={onToggle} className="p-1 rounded-md opacity-60 hover:opacity-100 transition-opacity">
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-1 scrollbar-thin">
        {navGroups.map((group) => {
          const visibleItems = group.items.filter(item => isAllowed(item.roles));
          if (!visibleItems.length) return null;
          return (
            <div key={group.title} className="mb-1">
              {!collapsed && (
                <p className="text-xs font-semibold uppercase tracking-widest px-3 py-2 opacity-40">
                  {group.title}
                </p>
              )}
              {collapsed && <div className="my-1 border-t border-sidebar-border opacity-20" />}
              {visibleItems.map(item => {
                const active = location.pathname === item.path ||
                  (item.path !== '/dashboard' && location.pathname.startsWith(item.path));
                const Icon = item.icon;

                if (collapsed) {
                  return (
                    <Tooltip key={item.path} delayDuration={0}>
                      <TooltipTrigger asChild>
                        <NavLink
                          to={item.path}
                          className={cn(
                            'flex items-center justify-center w-10 h-10 mx-auto rounded-lg transition-colors',
                            active
                              ? 'text-white'
                              : 'opacity-60 hover:opacity-100 hover:bg-sidebar-accent'
                          )}
                          style={active ? { backgroundColor: 'hsl(var(--sidebar-primary))' } : {}}
                        >
                          <Icon className="w-5 h-5" />
                        </NavLink>
                      </TooltipTrigger>
                      <TooltipContent side="right">{item.label}</TooltipContent>
                    </Tooltip>
                  );
                }

                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    className={cn(
                      'flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors',
                      active
                        ? 'text-white font-medium'
                        : 'opacity-70 hover:opacity-100 hover:bg-sidebar-accent'
                    )}
                    style={active ? { backgroundColor: 'hsl(var(--sidebar-primary))' } : {}}
                  >
                    <Icon className="w-4 h-4 flex-shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* User Footer */}
      <div className={cn(
        'flex-shrink-0 border-t border-sidebar-border p-3',
        collapsed ? 'flex justify-center' : ''
      )}>
        {!collapsed ? (
          <div className="flex items-center gap-3">
            <Avatar className="w-8 h-8 flex-shrink-0">
              <AvatarFallback className="text-xs font-semibold" style={{ backgroundColor: 'hsl(var(--sidebar-primary))', color: 'white' }}>
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold truncate" style={{ color: 'hsl(var(--sidebar-accent-foreground))' }}>
                {profile?.nome ?? 'Usuário'}
              </p>
              <p className="text-xs opacity-50 truncate capitalize">{profile?.role?.replace('_', ' ')}</p>
            </div>
            <button onClick={signOut} className="opacity-50 hover:opacity-100 transition-opacity p-1">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <Tooltip delayDuration={0}>
            <TooltipTrigger asChild>
              <button onClick={signOut} className="opacity-50 hover:opacity-100 transition-opacity p-2 rounded-lg">
                <LogOut className="w-4 h-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">Sair</TooltipContent>
          </Tooltip>
        )}
      </div>
    </aside>
  );
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const { profile } = useAuth();

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(c => !c)} />

      <div
        className="flex-1 flex flex-col min-h-screen transition-all duration-300"
        style={{ marginLeft: collapsed ? '64px' : '260px' }}
      >
        {/* Header */}
        <header className="h-16 border-b border-border bg-card flex items-center px-6 gap-4 flex-shrink-0 sticky top-0 z-30 shadow-card">
          {collapsed && (
            <button
              onClick={() => setCollapsed(false)}
              className="p-1.5 rounded-md hover:bg-muted transition-colors"
            >
              <Menu className="w-5 h-5 text-muted-foreground" />
            </button>
          )}
          <div className="flex-1" />
          <button className="relative p-2 rounded-md hover:bg-muted transition-colors">
            <Bell className="w-5 h-5 text-muted-foreground" />
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-muted transition-colors">
                <Avatar className="w-7 h-7">
                  <AvatarFallback className="text-xs font-semibold bg-primary text-primary-foreground">
                    {profile?.nome?.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase() ?? 'US'}
                  </AvatarFallback>
                </Avatar>
                <div className="text-left hidden sm:block">
                  <p className="text-xs font-semibold leading-none">{profile?.nome ?? 'Usuário'}</p>
                  <p className="text-xs text-muted-foreground capitalize">{profile?.role?.replace('_', ' ')}</p>
                </div>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem>
                <User className="w-4 h-4 mr-2" /> Meu Perfil
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Settings className="w-4 h-4 mr-2" /> Configurações
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive" onClick={() => {}}>
                <LogOut className="w-4 h-4 mr-2" /> Sair
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        {/* Main Content */}
        <main className="flex-1 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
