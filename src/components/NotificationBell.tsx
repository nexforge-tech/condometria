import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Calculator,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  FileText,
  Receipt,
  Settings,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  NotificationCategory,
  SystemNotification,
} from '../services/notificationService';

function getCategoryIcon(category: NotificationCategory) {
  switch (category) {
    case 'leituras_atrasadas':
      return <Clock className="w-4 h-4 text-red-700 shrink-0" />;
    case 'contas_vencidas':
      return <Receipt className="w-4 h-4 text-red-700 shrink-0" />;
    case 'rateios_revisao':
      return <Calculator className="w-4 h-4 text-blue-700 shrink-0" />;
    case 'conferencia_ia':
      return <UserCheck className="w-4 h-4 text-amber-700 shrink-0" />;
    case 'offline':
      return <Smartphone className="w-4 h-4 text-amber-700 shrink-0" />;
    case 'morador':
      return <FileText className="w-4 h-4 text-emerald-700 shrink-0" />;
    default:
      return <AlertTriangle className="w-4 h-4 text-slate-600 shrink-0" />;
  }
}

export function NotificationBell() {
  const {
    notifications,
    readNotificationIds,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
    notificationPrefs,
    setActiveNav,
  } = useApp();

  const [open, setOpen] = useState(false);
  const [filterMode, setFilterMode] = useState<'todos' | 'nao_lidos'>('todos');
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const readSet = new Set(readNotificationIds);
  const visibleNotifications =
    filterMode === 'nao_lidos'
      ? notifications.filter((n) => !readSet.has(n.id))
      : notifications;

  const handleOpenItem = (item: SystemNotification) => {
    markNotificationRead(item.id);
    setActiveNav(item.targetNav);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Notificações (${unreadNotificationCount} não lidas)`}
        aria-expanded={open}
        className={`relative p-2 rounded-lg border transition-colors ${
          open
            ? 'bg-slate-100 border-slate-300 text-slate-900'
            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900'
        }`}
      >
        <Bell className="w-4 h-4" />
        {unreadNotificationCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold font-mono tabular-nums flex items-center justify-center border-2 border-white">
            {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Central de alertas e pendências"
          className="absolute right-0 mt-2 w-[340px] sm:w-[400px] max-w-[calc(100vw-1.5rem)] bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden"
        >
          {/* Dropdown Header */}
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
            <div>
              <div className="text-sm font-bold text-slate-900">
                Alertas e Pendências
              </div>
              <div className="text-[11px] text-slate-500">
                {unreadNotificationCount > 0
                  ? `${unreadNotificationCount} alerta(s) não lido(s)`
                  : 'Todos os alertas foram lidos'}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {unreadNotificationCount > 0 && (
                <button
                  type="button"
                  onClick={markAllNotificationsRead}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-blue-700 bg-white border border-blue-200 rounded-md hover:bg-blue-50 whitespace-nowrap"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Marcar lidas
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setActiveNav('notificacoes');
                }}
                title="Configurar canais de notificação"
                aria-label="Configurar canais de notificação"
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 whitespace-nowrap"
              >
                <Settings className="w-3.5 h-3.5" />
                Canais
              </button>
            </div>
          </div>

          {/* Filter Tabs */}
          <div className="px-4 py-2 border-b border-slate-100 flex items-center gap-1.5 bg-white text-xs">
            <button
              type="button"
              onClick={() => setFilterMode('todos')}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                filterMode === 'todos'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Todos ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('nao_lidos')}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                filterMode === 'nao_lidos'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Não lidos ({unreadNotificationCount})
            </button>
          </div>

          {/* Alerts List */}
          <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100">
            {!notificationPrefs.canais.sinoHeader ? (
              <div className="p-8 text-center space-y-2.5">
                <Bell className="w-8 h-8 text-slate-400 mx-auto" />
                <div className="text-xs font-semibold text-slate-900">
                  Canal do sino pausado nas suas preferências
                </div>
                <p className="text-[11px] text-slate-500">
                  Você desativou a exibição de alertas no sino do header. Reative ou personalize os canais quando quiser.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setActiveNav('notificacoes');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100"
                >
                  <Settings className="w-3.5 h-3.5" />
                  Abrir Configurações de Notificações
                </button>
              </div>
            ) : visibleNotifications.length === 0 ? (
              <div className="p-8 text-center space-y-1.5">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                <div className="text-xs font-semibold text-slate-900">
                  {filterMode === 'nao_lidos'
                    ? 'Nenhum alerta não lido'
                    : 'Nenhuma pendência importante'}
                </div>
                <p className="text-[11px] text-slate-500">
                  Leituras, contas e rateios estão em dia para o seu perfil.
                </p>
              </div>
            ) : (
              visibleNotifications.map((item) => {
                const isRead = readSet.has(item.id);
                return (
                  <div
                    key={item.id}
                    className={`px-4 py-3 transition-colors flex items-start gap-3 ${
                      isRead ? 'bg-white hover:bg-slate-50' : 'bg-blue-50/40 hover:bg-blue-50/70'
                    }`}
                  >
                    <div className="mt-0.5">{getCategoryIcon(item.category)}</div>

                    <button
                      type="button"
                      onClick={() => handleOpenItem(item)}
                      className="flex-1 text-left min-w-0 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[11px] font-semibold uppercase tracking-wide ${
                            item.severity === 'urgente'
                              ? 'text-red-700'
                              : item.severity === 'aviso'
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {item.categoryLabel}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap">
                          {item.dateLabel}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {!isRead && (
                          <span
                            className="w-2 h-2 rounded-full bg-blue-700 shrink-0"
                            title="Não lido"
                          />
                        )}
                        <span
                          className={`text-xs truncate ${
                            isRead ? 'font-medium text-slate-700' : 'font-semibold text-slate-900'
                          }`}
                        >
                          {item.title}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        {item.description}
                      </p>

                      <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 pt-0.5">
                        <span>Abrir tela</span>
                        <ArrowRight className="w-3 h-3" />
                      </div>
                    </button>

                    {!isRead && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          markNotificationRead(item.id);
                        }}
                        title="Marcar alerta como lido"
                        aria-label="Marcar alerta como lido"
                        className="p-1.5 text-slate-400 hover:text-emerald-700 rounded-md hover:bg-white shrink-0"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Dropdown Footer */}
          <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2 text-[11px]">
            <span className="text-slate-500 truncate">
              Navegador: {notificationPrefs.canais.navegador ? 'Ativo' : 'Desativado'}
            </span>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setActiveNav('notificacoes');
              }}
              className="font-semibold text-blue-700 hover:underline whitespace-nowrap"
            >
              Personalizar alertas e canais
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
