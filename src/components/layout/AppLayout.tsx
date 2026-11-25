import { useState, useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useTheme } from 'next-themes';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard, Users, Stethoscope, ClipboardList, ListOrdered,
  ArrowLeftRight, MapPin, Calendar, Syringe, Pill, Package, AlertTriangle,
  Building2, RefreshCw, FileBarChart, History, Settings, Shield,
  ChevronLeft, Menu, LogOut, User, Bell, Sun, Moon, X, HeartPulse
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { HelpSystem } from '@/components/HelpSystem';

interface NavItem {
  label: string;
  icon: React.ElementType;
  path: string;
  roles?: string[];
  modulo?: string;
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
      { label: 'Pacientes', icon: Users, path: '/pacientes', modulo: 'pacientes' },
      { label: 'Procedimentos', icon: Stethoscope, path: '/procedimentos', modulo: 'procedimentos' },
      { label: 'Solicitações', icon: ClipboardList, path: '/solicitacoes', modulo: 'solicitacoes' },
      { label: 'Fila de Regulação', icon: ListOrdered, path: '/fila-regulacao', modulo: 'fila_regulacao' },
      { label: 'Transferências', icon: ArrowLeftRight, path: '/transferencias', modulo: 'transferencias' },
    ]
  },
  {
    title: 'Logística',
    items: [
      { label: 'Solic. de Viagem', icon: MapPin, path: '/solicitacao-viagem', modulo: 'solicitacao_viagem' },
      { label: 'Prog. de Viagem', icon: Calendar, path: '/programacao-viagem', modulo: 'programacao_viagem' },
    ]
  },
  {
    title: 'Policlínica',
    items: [
      { label: 'Recepção', icon: HeartPulse, path: '/policlinica/recepcao', modulo: 'policlinica' },
      { label: 'Triagem', icon: ClipboardList, path: '/policlinica/triagem', modulo: 'policlinica' },
      { label: 'Consulta Médica', icon: Stethoscope, path: '/policlinica/consulta', modulo: 'policlinica' },
    ]
  },
  {
    title: 'Saúde',
    items: [
      { label: 'Vacinação', icon: Syringe, path: '/vacinacao', modulo: 'vacinacao' },
      { label: 'Farmácia', icon: Pill, path: '/farmacia', modulo: 'farmacia' },
      { label: 'Almoxarifado', icon: Package, path: '/almoxarifado', modulo: 'almoxarifado' },
      { label: 'Vigilância Epid.', icon: AlertTriangle, path: '/vigilancia', modulo: 'vigilancia' },
    ]
  },
  {
    title: 'Gestão',
    items: [
      { label: 'Usuários', icon: Users, path: '/usuarios', roles: ['master_saas', 'admin_municipal'] },
      { label: 'Postos de Saúde', icon: Building2, path: '/postos', roles: ['master_saas', 'admin_municipal'] },
      { label: 'e-SUS', icon: RefreshCw, path: '/esus', modulo: 'esus' },
      { label: 'Relatórios', icon: FileBarChart, path: '/relatorios', modulo: 'relatorios' },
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

interface SidebarContentProps {
  collapsed: boolean;
  onToggle: () => void;
  modulosPermitidos: string[] | null;
  onNavigate?: () => void;
}

function SidebarContent({ collapsed, onToggle, modulosPermitidos, onNavigate }: SidebarContentProps) {
  const { profile, signOut } = useAuth();
  const location = useLocation();
  const isAdmin = profile?.role === 'master_saas' || profile?.role === 'admin_municipal';

  const isAllowed = (item: NavItem): boolean => {
    // Se o usuário é master_saas, ele SÓ pode ver Dashboard, Painel Master e Auditoria
    if (profile?.role === 'master_saas') {
      const pathsPermitidosMaster = ['/dashboard', '/master', '/auditoria'];
      return pathsPermitidosMaster.includes(item.path);
    }
    
    if (item.roles) return item.roles.includes(profile?.role ?? '');
    if (isAdmin) return true;
    if (!item.modulo) return true;
    if (modulosPermitidos === null) return false;
    return modulosPermitidos.includes(item.modulo);
  };

  const initials = profile?.nome
    ? profile.nome.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase()
    : 'US';

  return (
    <>
      {/* Logo */}
      <div className={cn(
        'flex items-center h-16 px-4 border-b border-sidebar-border flex-shrink-0',
        collapsed ? 'justify-center' : 'justify-between'
      )}>
        {!collapsed && (
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-[3px] flex items-center justify-center" style={{ background: 'hsl(var(--sidebar-primary))' }}>
              <HeartPulse className="w-5 h-5 text-sidebar-primary-foreground" aria-hidden="true" />
            </div>
            <div>
              <p className="font-semibold text-sm tracking-tight" style={{ color: 'hsl(var(--sidebar-accent-foreground))' }}>RegulaSaúde</p>
              <p className="text-[10px] font-medium uppercase tracking-wide opacity-75">SISTEMA GESTÃO</p>
            </div>
          </div>
        )}
        {collapsed && (
          <div className="w-8 h-8 rounded-[3px] flex items-center justify-center" style={{ background: 'hsl(var(--sidebar-primary))' }}>
            <Shield className="w-4 h-4 text-sidebar-primary-foreground" aria-hidden="true" />
          </div>
        )}
        {!collapsed && (
          <button
            onClick={onToggle}
            className="p-1 rounded-[3px] opacity-60 hover:opacity-100 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
            aria-label="Recolher menu"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-2 px-2 space-y-1" aria-label="Navegação principal">
        {navGroups.map((group) => {
          const visibleItems = group.items.filter(item => isAllowed(item));
          if (!visibleItems.length) return null;
          return (
            <div key={group.title} className="mb-1">
              {!collapsed && (
                <p className="text-[10px] font-semibold uppercase tracking-wide px-3 py-2 text-sidebar-foreground/70 mt-1">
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
                          onClick={onNavigate}
                          aria-label={item.label}
                          aria-current={active ? 'page' : undefined}
                          className={cn(
                            'flex items-center justify-center w-10 h-10 mx-auto rounded-[3px] transition-colors',
                            active ? 'text-sidebar-primary-foreground' : 'opacity-60 hover:opacity-100 hover:bg-sidebar-accent'
                          )}
                          style={active ? { backgroundColor: 'hsl(var(--sidebar-primary))' } : {}}
                        >
                          <Icon className="w-5 h-5" aria-hidden="true" />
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
                    onClick={onNavigate}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex items-center gap-3 px-3 py-2 rounded-[3px] text-[13px] border-l-2 border-transparent transition-colors group',
                      active
                        ? 'text-sidebar-primary-foreground font-semibold border-l-sidebar-primary-foreground'
                        : 'text-sidebar-foreground/85 hover:text-sidebar-foreground hover:bg-sidebar-accent'
                    )}
                    style={active ? { backgroundColor: 'hsl(var(--sidebar-primary))' } : {}}
                  >
                    <Icon className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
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
            <Avatar className="w-8 h-8 rounded-[3px] flex-shrink-0">
              <AvatarFallback className="rounded-[3px] text-xs font-semibold" style={{ backgroundColor: 'hsl(var(--sidebar-primary))', color: 'white' }}>
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold truncate" style={{ color: 'hsl(var(--sidebar-accent-foreground))' }}>
                {profile?.nome ?? 'Usuário'}
              </p>
              <p className="text-xs opacity-50 truncate capitalize">{profile?.role?.replace('_', ' ')}</p>
            </div>
            <button
              onClick={signOut}
              className="opacity-50 hover:opacity-100 transition-opacity p-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
              aria-label="Sair do sistema"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <Tooltip delayDuration={0}>
            <TooltipTrigger asChild>
              <button
                onClick={signOut}
                className="opacity-50 hover:opacity-100 transition-opacity p-2 rounded-[3px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
                aria-label="Sair do sistema"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">Sair</TooltipContent>
          </Tooltip>
        )}
      </div>
    </>
  );
}

/* ── Theme Toggle ── */
function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <Tooltip delayDuration={0}>
      <TooltipTrigger asChild>
        <button
          onClick={() => setTheme(isDark ? 'light' : 'dark')}
          className="relative p-2 rounded-[3px] hover:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          aria-label={isDark ? 'Ativar modo claro' : 'Ativar modo escuro'}
        >
          <Sun className={cn('w-5 h-5 text-muted-foreground transition-all duration-300', isDark ? 'opacity-0 scale-0 absolute' : 'opacity-100 scale-100')} />
          <Moon className={cn('w-5 h-5 text-muted-foreground transition-all duration-300', isDark ? 'opacity-100 scale-100' : 'opacity-0 scale-0 absolute')} />
        </button>
      </TooltipTrigger>
      <TooltipContent>{isDark ? 'Modo Claro' : 'Modo Escuro'}</TooltipContent>
    </Tooltip>
  );
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [modulosPermitidos, setModulosPermitidos] = useState<string[] | null>(null);
  const { profile, signOut, user } = useAuth();
  const isMobile = useIsMobile();
  const location = useLocation();

  // Close mobile sidebar on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!user || !profile) return;
    if (profile.role === 'master_saas' || profile.role === 'admin_municipal') {
      setModulosPermitidos([]);
      return;
    }
    supabase
      .from('permissoes_usuario')
      .select('modulos')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        setModulosPermitidos(data?.modulos ?? []);
      });
  }, [user, profile]);

  const initials = profile?.nome?.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase() ?? 'US';

  return (
    <div className="flex min-h-screen bg-background">
      <a href="#main-content" className="skip-link">Ir para o conteúdo principal</a>

      {/* Mobile overlay */}
      {isMobile && mobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 transition-opacity"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar — desktop: fixed, mobile: drawer */}
      {!isMobile && (
        <aside
          className="fixed top-0 left-0 h-full z-40 flex flex-col transition-all duration-300 ease-in-out border-r border-sidebar-border"
          style={{
            width: collapsed ? '64px' : '230px',
            backgroundColor: 'hsl(var(--sidebar-background))',
            color: 'hsl(var(--sidebar-foreground))',
          }}
          aria-label="Menu de navegação"
        >
          <SidebarContent collapsed={collapsed} onToggle={() => setCollapsed(c => !c)} modulosPermitidos={modulosPermitidos} />
        </aside>
      )}

      {isMobile && (
        <aside
          className={cn(
            'fixed top-0 left-0 h-full z-50 flex flex-col transition-transform duration-300 ease-in-out border-r border-sidebar-border w-[280px]',
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          )}
          style={{
            backgroundColor: 'hsl(var(--sidebar-background))',
            color: 'hsl(var(--sidebar-foreground))',
          }}
          aria-label="Menu de navegação"
        >
          {/* Mobile close button */}
          <div className="absolute top-3 right-3 z-10">
            <button
              onClick={() => setMobileOpen(false)}
              className="p-1.5 rounded-[3px] opacity-60 hover:opacity-100 transition-opacity"
              aria-label="Fechar menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <SidebarContent collapsed={false} onToggle={() => setMobileOpen(false)} modulosPermitidos={modulosPermitidos} onNavigate={() => setMobileOpen(false)} />
        </aside>
      )}

      <div
        className="flex-1 min-w-0 flex flex-col min-h-screen transition-[margin] duration-200"
        style={{ marginLeft: isMobile ? 0 : (collapsed ? '64px' : '230px') }}
      >
        {/* Header */}
        <header
          className="h-14 border-b border-border bg-card flex items-center px-3 md:px-6 gap-2 md:gap-3 flex-shrink-0 sticky top-0 z-30"
          role="banner"
        >
          {(isMobile || collapsed) && (
            <button
              onClick={() => isMobile ? setMobileOpen(true) : setCollapsed(false)}
              className="p-1.5 rounded-[3px] hover:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-label={isMobile ? 'Abrir menu' : 'Expandir menu'}
            >
              <Menu className="w-5 h-5 text-muted-foreground" />
            </button>
          )}
          <div className="flex-1 min-w-0 truncate text-sm font-semibold text-foreground">{navGroups.flatMap(group => group.items).find(item => item.path === location.pathname)?.label ?? "RegulaSaúde"}</div>

          <ThemeToggle />

          <button
            className="relative p-2 rounded-[3px] hover:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            aria-label="Notificações"
          >
            <Bell className="w-5 h-5 text-muted-foreground" />
          </button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className="flex items-center gap-2 p-1.5 rounded-[3px] hover:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                aria-label="Menu do usuário"
              >
                <Avatar className="w-7 h-7 rounded-[3px]">
                  <AvatarFallback className="rounded-[3px] text-xs font-semibold bg-primary text-primary-foreground">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <div className="text-left hidden sm:block">
                  <p className="text-xs font-semibold leading-none">{profile?.nome ?? 'Usuário'}</p>
                  <p className="text-xs text-muted-foreground capitalize">{profile?.role?.replace('_', ' ')}</p>
                </div>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48 rounded-[3px]">
              <DropdownMenuItem>
                <User className="w-4 h-4 mr-2" aria-hidden="true" /> Meu Perfil
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Settings className="w-4 h-4 mr-2" aria-hidden="true" /> Configurações
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive" onClick={signOut}>
                <LogOut className="w-4 h-4 mr-2" aria-hidden="true" /> Sair
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        {/* Main Content */}
        <main id="main-content" className="flex-1 overflow-auto" tabIndex={-1}>
          {children}
        </main>
      </div>

      <HelpSystem />
    </div>
  );
}
