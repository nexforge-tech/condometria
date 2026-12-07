import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BellRing,
  Calculator,
  CheckCircle2,
  Clock,
  Globe,
  Monitor,
  Receipt,
  RotateCcw,
  Save,
  Send,
  ShieldAlert,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import { ROLE_LABELS, useApp } from '../context/AppContext';
import { AuditLogPanel } from '../components/AuditLogPanel';
import {
  ALERT_GROUP_META,
  shouldDispatchToBrowser,
} from '../services/notificationService';
import { AlertGroupKey, NotificationPreferences } from '../types/domain';

function getGroupIcon(key: AlertGroupKey) {
  switch (key) {
    case 'leituras':
      return <Clock className="w-4 h-4 text-red-700 shrink-0" />;
    case 'vencimentos':
      return <Receipt className="w-4 h-4 text-red-700 shrink-0" />;
    case 'rateios':
      return <Calculator className="w-4 h-4 text-blue-700 shrink-0" />;
    case 'conferencia':
      return <UserCheck className="w-4 h-4 text-amber-700 shrink-0" />;
    case 'sistema':
    default:
      return <Smartphone className="w-4 h-4 text-slate-600 shrink-0" />;
  }
}

export function NotificacoesConfigView() {
  const {
    currentUser,
    allNotifications,
    notificationPrefs,
    updateNotificationPrefs,
    resetNotificationPrefs,
    browserNotificationPermission,
    requestBrowserNotificationPermission,
    sendTestBrowserNotification,
    setActiveNav,
    notify,
  } = useApp();

  const [draft, setDraft] = useState<NotificationPreferences>(notificationPrefs);
  const [testFeedback, setTestFeedback] = useState<string | null>(null);

  useEffect(() => {
    setDraft(notificationPrefs);
  }, [notificationPrefs]);

  const hasUnsavedChanges = useMemo(() => {
    return (
      JSON.stringify({
        canais: draft.canais,
        somenteUrgentesNavegador: draft.somenteUrgentesNavegador,
        grupos: draft.grupos,
      }) !==
      JSON.stringify({
        canais: notificationPrefs.canais,
        somenteUrgentesNavegador: notificationPrefs.somenteUrgentesNavegador,
        grupos: notificationPrefs.grupos,
      })
    );
  }, [draft, notificationPrefs]);

  const countsByGroup = useMemo(() => {
    const map: Record<AlertGroupKey, number> = {
      leituras: 0,
      vencimentos: 0,
      rateios: 0,
      conferencia: 0,
      sistema: 0,
    };
    allNotifications.forEach((n) => {
      map[n.alertGroup] = (map[n.alertGroup] || 0) + 1;
    });
    return map;
  }, [allNotifications]);

  const browserMatchingAlerts = useMemo(
    () => allNotifications.filter((n) => shouldDispatchToBrowser(n, draft)),
    [allNotifications, draft]
  );

  const toggleGlobalChannel = (channel: keyof NotificationPreferences['canais']) => {
    setDraft((prev) => ({
      ...prev,
      canais: {
        ...prev.canais,
        [channel]: !prev.canais[channel],
      },
    }));
  };

  const toggleGroupChannel = (
    group: AlertGroupKey,
    channel: 'sinoHeader' | 'navegador' | 'avisoTela'
  ) => {
    setDraft((prev) => ({
      ...prev,
      grupos: {
        ...prev.grupos,
        [group]: {
          ...prev.grupos[group],
          [channel]: !prev.grupos[group][channel],
        },
      },
    }));
  };

  const handleEnableAllBrowserCore = () => {
    setDraft((prev) => ({
      ...prev,
      canais: { ...prev.canais, navegador: true },
      grupos: {
        ...prev.grupos,
        leituras: { ...prev.grupos.leituras, navegador: true },
        vencimentos: { ...prev.grupos.vencimentos, navegador: true },
        rateios: { ...prev.grupos.rateios, navegador: true },
      },
    }));
  };

  const handleSave = () => {
    const enabledBrowser = ALERT_GROUP_META.filter((m) => draft.grupos[m.key].navegador)
      .map((m) => m.label)
      .join(', ');
    updateNotificationPrefs(
      draft,
      `Canais salvos para ${currentUser.nome}. Navegador: ${draft.canais.navegador ? enabledBrowser || 'Nenhum grupo' : 'Desativado'}.`
    );
    notify('Configurações de notificações salvas com sucesso.');
  };

  const handleTest = async (group?: AlertGroupKey) => {
    if (browserNotificationPermission === 'default') {
      await requestBrowserNotificationPermission();
    }
    const res = sendTestBrowserNotification(group);
    setTestFeedback(res.message);
  };

  const permissionStatusMeta = (() => {
    switch (browserNotificationPermission) {
      case 'granted':
        return {
          label: 'Autorizado pelo navegador',
          tone: 'text-emerald-700',
          desc: 'Alertas habilitados para entrega nativa no navegador mesmo quando estiver em outra aba.',
        };
      case 'denied':
        return {
          label: 'Bloqueado nas configurações do navegador',
          tone: 'text-red-700',
          desc: 'Desbloqueie permissões de notificação na barra de endereços do navegador ou utilize o canal de aviso na tela.',
        };
      case 'unsupported':
        return {
          label: 'API nativa indisponível neste ambiente',
          tone: 'text-amber-700',
          desc: 'O ambiente atual não expõe notificações nativas; o sino do header e os avisos em tela continuam ativos.',
        };
      case 'default':
      default:
        return {
          label: 'Aguardando autorização do usuário',
          tone: 'text-amber-700',
          desc: 'Clique em "Autorizar no Navegador" para permitir que o CondoMetria envie alertas fora da página.',
        };
    }
  })();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Configurações de Notificações
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Personalize quais alertas de leituras, vencimentos e rateios deseja receber via navegador, sino no header ou aviso em tela ({currentUser.nome} · {ROLE_LABELS[currentUser.perfil]}).
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          <button
            type="button"
            onClick={() => handleTest()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5 text-blue-700" />
            Testar Alerta no Navegador
          </button>

          <button
            type="button"
            onClick={() => {
              resetNotificationPrefs();
              setTestFeedback(null);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restaurar Padrão
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={!hasUnsavedChanges}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-45 whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            {hasUnsavedChanges ? 'Salvar Preferências' : 'Preferências Salvas'}
          </button>
        </div>
      </div>

      {/* Browser Permission Card */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center shrink-0">
            <Globe className="w-5 h-5 text-blue-700" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-sm font-semibold text-slate-900">
                Permissão de Notificações do Navegador
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className={`font-semibold ${permissionStatusMeta.tone}`}>
                {permissionStatusMeta.label}
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
              {permissionStatusMeta.desc}
            </p>
            {testFeedback && (
              <p className="text-xs font-medium text-blue-800 pt-1">
                {testFeedback}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {browserNotificationPermission === 'default' && (
            <button
              type="button"
              onClick={requestBrowserNotificationPermission}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap"
            >
              <BellRing className="w-3.5 h-3.5" />
              Autorizar no Navegador
            </button>
          )}
          {browserNotificationPermission === 'granted' && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="w-4 h-4" />
              Pronto para envio via navegador
            </span>
          )}
          {browserNotificationPermission === 'denied' && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
              <ShieldAlert className="w-4 h-4" />
              Bloqueado no navegador
            </span>
          )}
        </div>
      </section>

      {/* Global Channels Control */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div
          className={`bg-white border rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors ${
            draft.canais.sinoHeader ? 'border-blue-200' : 'border-slate-200 opacity-80'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                <Bell className="w-4 h-4 text-slate-800" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Sino no Header</h2>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                  Exibe badge numérico e central de pendências na barra superior do sistema.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={draft.canais.sinoHeader}
              aria-label="Alternar canal Sino no Header"
              onClick={() => toggleGlobalChannel('sinoHeader')}
              className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                draft.canais.sinoHeader ? 'bg-blue-700' : 'bg-slate-300'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                  draft.canais.sinoHeader ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
          <div className="text-xs text-slate-500 pt-2 border-t border-slate-100 flex items-center justify-between">
            <span>Status do canal</span>
            <span className={draft.canais.sinoHeader ? 'font-semibold text-emerald-700' : 'text-slate-500'}>
              {draft.canais.sinoHeader ? 'Ativo' : 'Pausado'}
            </span>
          </div>
        </div>

        <div
          className={`bg-white border rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors ${
            draft.canais.navegador ? 'border-blue-200' : 'border-slate-200 opacity-80'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
                <Globe className="w-4 h-4 text-blue-700" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Alertas via Navegador</h2>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                  Dispara notificações nativas do navegador para os tipos de alerta selecionados abaixo.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={draft.canais.navegador}
              aria-label="Alternar canal Alertas via Navegador"
              onClick={() => toggleGlobalChannel('navegador')}
              className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                draft.canais.navegador ? 'bg-blue-700' : 'bg-slate-300'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                  draft.canais.navegador ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
          <div className="text-xs text-slate-500 pt-2 border-t border-slate-100 flex items-center justify-between">
            <span>Filtro de prioridade</span>
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 font-medium">
              <input
                type="checkbox"
                checked={draft.somenteUrgentesNavegador}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    somenteUrgentesNavegador: e.target.checked,
                  }))
                }
                className="rounded border-slate-300 text-blue-700"
              />
              Somente urgentes
            </label>
          </div>
        </div>

        <div
          className={`bg-white border rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors ${
            draft.canais.avisoTela ? 'border-blue-200' : 'border-slate-200 opacity-80'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                <Monitor className="w-4 h-4 text-slate-800" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Avisos na Tela (Toast)</h2>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                  Exibe banner discreto na tela sempre que surgir uma nova pendência durante o trabalho.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={draft.canais.avisoTela}
              aria-label="Alternar canal Avisos na Tela"
              onClick={() => toggleGlobalChannel('avisoTela')}
              className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                draft.canais.avisoTela ? 'bg-blue-700' : 'bg-slate-300'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                  draft.canais.avisoTela ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
          <div className="text-xs text-slate-500 pt-2 border-t border-slate-100 flex items-center justify-between">
            <span>Status do canal</span>
            <span className={draft.canais.avisoTela ? 'font-semibold text-emerald-700' : 'text-slate-500'}>
              {draft.canais.avisoTela ? 'Ativo' : 'Pausado'}
            </span>
          </div>
        </div>
      </section>

      {/* Alert Categories Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Personalização por Tipo de Alerta e Canal
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Defina individualmente se cada categoria deve aparecer no sino do header, disparar via navegador ou exibir aviso na tela.
            </p>
          </div>
          <button
            type="button"
            onClick={handleEnableAllBrowserCore}
            className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0"
          >
            Ativar Leituras, Vencimentos e Rateios no Navegador
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="text-left px-5 py-3 font-medium">Tipo de Alerta</th>
                <th className="text-center px-4 py-3 font-medium whitespace-nowrap">
                  Ativos Agora
                </th>
                <th className="text-center px-4 py-3 font-medium whitespace-nowrap">
                  Sino no Header
                </th>
                <th className="text-center px-4 py-3 font-medium whitespace-nowrap">
                  Via Navegador
                </th>
                <th className="text-center px-4 py-3 font-medium whitespace-nowrap">
                  Aviso na Tela
                </th>
                <th className="text-right px-5 py-3 font-medium whitespace-nowrap">
                  Testar Canal
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ALERT_GROUP_META.map((meta) => {
                const pref = draft.grupos[meta.key];
                const activeCount = countsByGroup[meta.key] || 0;
                return (
                  <tr key={meta.key} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4 max-w-md">
                      <div className="flex items-start gap-2.5">
                        <div className="mt-0.5">{getGroupIcon(meta.key)}</div>
                        <div>
                          <div className="font-semibold text-slate-900">{meta.label}</div>
                          <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                            {meta.description}
                          </p>
                          <div className="text-[11px] text-slate-400 mt-1">
                            Ex.: {meta.examples}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-4 text-center font-mono tabular-nums">
                      <span
                        className={`text-xs font-semibold ${
                          activeCount > 0 ? 'text-slate-900' : 'text-slate-400'
                        }`}
                      >
                        {activeCount}
                      </span>
                    </td>

                    <td className="px-4 py-4 text-center">
                      <input
                        type="checkbox"
                        disabled={!draft.canais.sinoHeader}
                        checked={draft.canais.sinoHeader && pref.sinoHeader}
                        onChange={() => toggleGroupChannel(meta.key, 'sinoHeader')}
                        aria-label={`${meta.label} no sino do header`}
                        className="w-4 h-4 rounded border-slate-300 text-blue-700 disabled:opacity-40 cursor-pointer"
                      />
                    </td>

                    <td className="px-4 py-4 text-center">
                      <input
                        type="checkbox"
                        disabled={!draft.canais.navegador}
                        checked={draft.canais.navegador && pref.navegador}
                        onChange={() => toggleGroupChannel(meta.key, 'navegador')}
                        aria-label={`${meta.label} via navegador`}
                        className="w-4 h-4 rounded border-slate-300 text-blue-700 disabled:opacity-40 cursor-pointer"
                      />
                    </td>

                    <td className="px-4 py-4 text-center">
                      <input
                        type="checkbox"
                        disabled={!draft.canais.avisoTela}
                        checked={draft.canais.avisoTela && pref.avisoTela}
                        onChange={() => toggleGroupChannel(meta.key, 'avisoTela')}
                        aria-label={`${meta.label} com aviso na tela`}
                        className="w-4 h-4 rounded border-slate-300 text-blue-700 disabled:opacity-40 cursor-pointer"
                      />
                    </td>

                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleTest(meta.key)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                      >
                        <Send className="w-3 h-3 text-blue-700" />
                        Testar
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Active Alerts Preview matching Browser channel */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Prévia de Alertas Habilitados para o Navegador ({browserMatchingAlerts.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ocorrências atuais do seu perfil que atendem às regras definidas acima para envio via navegador.
            </p>
          </div>
        </div>

        {browserMatchingAlerts.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 space-y-1">
            <AlertTriangle className="w-6 h-6 text-slate-400 mx-auto" />
            <div className="font-medium text-slate-700">
              Nenhum alerta ativo corresponde aos filtros do canal de navegador no momento.
            </div>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {browserMatchingAlerts.map((item) => (
              <div
                key={item.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="mt-0.5">{getGroupIcon(item.alertGroup)}</div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`font-semibold uppercase tracking-wide ${
                          item.severity === 'urgente'
                            ? 'text-red-700'
                            : item.severity === 'aviso'
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                        }`}
                      >
                        {item.categoryLabel}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="font-mono text-slate-400">{item.dateLabel}</span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900 mt-0.5">
                      {item.title}
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">{item.description}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveNav(item.targetNav)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-white border border-blue-200 rounded-lg hover:bg-blue-50 whitespace-nowrap shrink-0 self-start sm:self-center"
                >
                  Abrir tela
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <AuditLogPanel
        modulos={['Notificações']}
        title="Log de Auditoria — Preferências de Notificações"
      />
    </div>
  );
}
