import React, { useState } from 'react';
import {
  BarChart3,
  Bell,
  Building2,
  Calculator,
  Camera,
  CheckCircle2,
  Droplets,
  FileSpreadsheet,
  Gauge,
  Home,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  Receipt,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  UserCheck,
  X,
} from 'lucide-react';
import { AppProvider, ROLE_LABELS, useApp } from './context/AppContext';
import { NavSection } from './types/domain';
import { DashboardView } from './views/DashboardView';
import { CondominiosView } from './views/CondominiosView';
import { UnidadesView } from './views/UnidadesView';
import { MedidoresView } from './views/MedidoresView';
import { ContasView } from './views/ContasView';
import { LeiturasView } from './views/LeiturasView';
import { TechMobileAppView } from './views/TechMobileAppView';
import { RateioView } from './views/RateioView';
import { DemonstrativosView } from './views/DemonstrativosView';
import { RelatoriosView } from './views/RelatoriosView';
import { UsuariosView } from './views/UsuariosView';
import { ModulosView } from './views/ModulosView';
import { MoradorPortalView } from './views/MoradorPortalView';
import { ConferenciaLeiturasView } from './views/ConferenciaLeiturasView';
import { LoginView } from './views/LoginView';
import { NotificacoesConfigView } from './views/NotificacoesConfigView';
import { NotificationBell } from './components/NotificationBell';

interface NavItem {
  id: NavSection;
  label: string;
  icon: React.ReactNode;
  group: 'operacao' | 'faturamento' | 'sistema';
  visible: (perms: ReturnType<typeof useApp>['permissions']) => boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
    group: 'operacao',
    visible: (p) => p.canViewDashboard,
  },
  {
    id: 'condominios',
    label: 'Condomínios',
    icon: <Building2 className="w-4 h-4 shrink-0" />,
    group: 'operacao',
    visible: (p) => p.canManageCondos || p.canViewDashboard,
  },
  {
    id: 'unidades',
    label: 'Blocos e Unidades',
    icon: <Home className="w-4 h-4 shrink-0" />,
    group: 'operacao',
    visible: (p) => p.canManageCondos || p.canViewDashboard,
  },
  {
    id: 'medidores',
    label: 'Medidores',
    icon: <Gauge className="w-4 h-4 shrink-0" />,
    group: 'operacao',
    visible: (p) => p.canManageMeters || p.canViewDashboard,
  },
  {
    id: 'contas',
    label: 'Contas Principais',
    icon: <Receipt className="w-4 h-4 shrink-0" />,
    group: 'faturamento',
    visible: (p) => p.canManageBills || p.canViewDashboard,
  },
  {
    id: 'leituras',
    label: 'Leituras & IA',
    icon: <Camera className="w-4 h-4 shrink-0" />,
    group: 'faturamento',
    visible: (p) => p.canManageReadings || p.canViewDashboard,
  },
  {
    id: 'conferencia-leituras',
    label: 'Conferência de Leituras',
    icon: <UserCheck className="w-4 h-4 shrink-0" />,
    group: 'faturamento',
    visible: (p) => p.canValidateReadings,
  },
  {
    id: 'tecnico-app',
    label: 'App do Técnico',
    icon: <Smartphone className="w-4 h-4 shrink-0" />,
    group: 'faturamento',
    visible: (p) => p.canUseTechApp,
  },
  {
    id: 'rateio',
    label: 'Motor de Rateio',
    icon: <Calculator className="w-4 h-4 shrink-0" />,
    group: 'faturamento',
    visible: (p) => p.canExecuteRateio || p.canViewStatements,
  },
  {
    id: 'demonstrativos',
    label: 'Demonstrativos',
    icon: <FileSpreadsheet className="w-4 h-4 shrink-0" />,
    group: 'faturamento',
    visible: (p) => p.canViewStatements,
  },
  {
    id: 'portal-morador',
    label: 'Portal do Morador',
    icon: <Home className="w-4 h-4 shrink-0" />,
    group: 'faturamento',
    visible: (p) => p.canViewResidentPortal,
  },
  {
    id: 'relatorios',
    label: 'Relatórios',
    icon: <BarChart3 className="w-4 h-4 shrink-0" />,
    group: 'sistema',
    visible: (p) => p.canViewReports,
  },
  {
    id: 'usuarios',
    label: 'Usuários e Auditoria',
    icon: <ShieldCheck className="w-4 h-4 shrink-0" />,
    group: 'sistema',
    visible: (p) => p.canManageUsers || p.canViewDashboard,
  },
  {
    id: 'modulos',
    label: 'Módulos e Serviços',
    icon: <Layers className="w-4 h-4 shrink-0" />,
    group: 'sistema',
    visible: (p) => p.canManageModules || p.canViewDashboard,
  },
  {
    id: 'notificacoes',
    label: 'Notificações',
    icon: <Bell className="w-4 h-4 shrink-0" />,
    group: 'sistema',
    visible: () => true,
  },
];

function WorkspaceShell() {
  const {
    db,
    activeNav,
    setActiveNav,
    setSelectedCondoId,
    currentUser,
    isAuthenticated,
    logout,
    switchUser,
    permissions,
    toastMessage,
    resetDemoData,
    offlineQueue,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!isAuthenticated) {
    return (
      <>
        <LoginView />
        {toastMessage && (
          <div
            role="status"
            className="no-print fixed bottom-5 right-5 z-50 max-w-sm bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg border border-slate-800 flex items-center gap-2.5 text-xs font-medium"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}
      </>
    );
  }

  const handleSelectNav = (id: NavSection) => {
    if (id !== 'condominios') {
      setSelectedCondoId(null);
    }
    setActiveNav(id);
    setMobileMenuOpen(false);
  };

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === activeNav)?.label || 'Dashboard';

  const renderView = () => {
    switch (activeNav) {
      case 'dashboard':
        return <DashboardView />;
      case 'condominios':
        return <CondominiosView />;
      case 'unidades':
        return <UnidadesView />;
      case 'medidores':
        return <MedidoresView />;
      case 'contas':
        return <ContasView />;
      case 'leituras':
        return <LeiturasView />;
      case 'conferencia-leituras':
        return <ConferenciaLeiturasView />;
      case 'tecnico-app':
        return <TechMobileAppView />;
      case 'rateio':
        return <RateioView />;
      case 'demonstrativos':
        return <DemonstrativosView />;
      case 'relatorios':
        return <RelatoriosView />;
      case 'usuarios':
        return <UsuariosView />;
      case 'modulos':
        return <ModulosView />;
      case 'notificacoes':
        return <NotificacoesConfigView />;
      case 'portal-morador':
        return <MoradorPortalView />;
      default:
        return <DashboardView />;
    }
  };

  const renderNavGroup = (group: NavItem['group'], title: string) => {
    const items = NAV_ITEMS.filter((i) => i.group === group && i.visible(permissions));
    if (items.length === 0) return null;

    return (
      <div className="space-y-1">
        <div className="px-3 text-[11px] font-semibold text-slate-400 tracking-wide">
          {title}
        </div>
        {items.map((item) => {
          const isActive = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectNav(item.id)}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                {item.icon}
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'tecnico-app' && offlineQueue.length > 0 && (
                <span className="text-[11px] font-mono text-amber-300">
                  {offlineQueue.length}
                </span>
              )}
              {item.id === 'conferencia-leituras' &&
                db.leituras.filter(
                  (l) =>
                    l.status === 'aguardando_validacao' ||
                    l.status === 'realizada' ||
                    l.status === 'inconsistencia'
                ).length > 0 && (
                  <span className="text-[11px] font-mono text-amber-300 tabular-nums">
                    {
                      db.leituras.filter(
                        (l) =>
                          l.status === 'aguardando_validacao' ||
                          l.status === 'realizada' ||
                          l.status === 'inconsistencia'
                      ).length
                    }
                  </span>
                )}
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-[260px] lg:flex-col lg:fixed lg:inset-y-0 bg-slate-950 text-white border-r border-slate-900">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-slate-900 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-blue-700 flex items-center justify-center shrink-0">
            <Droplets className="w-4 h-4 text-white" />
          </div>
          <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap">
            CondoMetria
          </span>
        </div>

        <nav className="flex-1 p-3.5 space-y-6 overflow-y-auto">
          {renderNavGroup('operacao', 'Operação')}
          {renderNavGroup('faturamento', 'Leitura e Rateio')}
          {renderNavGroup('sistema', 'Governança')}
        </nav>

        <div className="p-3.5 border-t border-slate-900 space-y-2">
          <div className="px-2 py-1.5 text-xs">
            <div className="font-semibold text-white truncate">{currentUser.nome}</div>
            <div className="text-[11px] text-slate-400 truncate">
              {ROLE_LABELS[currentUser.perfil]}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={resetDemoData}
              className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-300 bg-slate-900 hover:bg-slate-800 hover:text-white rounded-lg border border-slate-800 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Demo
            </button>
            <button
              type="button"
              onClick={logout}
              className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-300 bg-slate-900 hover:bg-slate-800 hover:text-white rounded-lg border border-slate-800 transition-colors whitespace-nowrap"
              title="Voltar para a Tela de Acesso"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sair
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-[270px] max-w-[85vw] bg-slate-950 text-white flex flex-col h-full z-10">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-900">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-blue-700 flex items-center justify-center">
                  <Droplets className="w-4 h-4 text-white" />
                </div>
                <span className="font-display text-base font-bold">CondoMetria</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3.5 space-y-5 overflow-y-auto">
              {renderNavGroup('operacao', 'Operação')}
              {renderNavGroup('faturamento', 'Leitura e Rateio')}
              {renderNavGroup('sistema', 'Governança')}
            </nav>
            <div className="p-3.5 border-t border-slate-900">
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  setMobileMenuOpen(false);
                }}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-300 bg-slate-900 rounded-lg border border-slate-800"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restaurar Dados Demo
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-[260px] flex flex-col min-w-0">
        {/* Top Bar (Contextual Breadcrumb + Role Switcher) */}
        <header className="no-print sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu"
              className="lg:hidden min-h-[40px] min-w-[40px] -ml-2 flex items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-slate-400 hidden sm:inline">CondoMetria</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-900 truncate">{activeNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <NotificationBell />
            <div className="flex items-center gap-2">
              <label
                htmlFor="role-switcher"
                className="text-xs text-slate-500 hidden md:inline whitespace-nowrap"
              >
                Perfil ativo:
              </label>
              <select
                id="role-switcher"
                value={currentUser.id}
                onChange={(e) => switchUser(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-lg max-w-[210px] truncate"
              >
                {db.usuarios
                  .filter((u) => u.ativo)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.nome} ({ROLE_LABELS[u.perfil]})
                    </option>
                  ))}
              </select>
            </div>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap"
              title="Sair para a Tela de Acesso"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {renderView()}
        </main>
      </div>

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="no-print fixed bottom-5 right-5 z-50 max-w-sm bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg border border-slate-800 flex items-center gap-2.5 text-xs font-medium"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <WorkspaceShell />
    </AppProvider>
  );
}
