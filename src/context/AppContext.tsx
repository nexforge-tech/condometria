import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertGroupKey,
  AppDatabase,
  AuditFieldChange,
  AuditoriaRegistro,
  AuditOperation,
  Bloco,
  CicloLeitura,
  Condominio,
  ContaPrincipal,
  Leitura,
  Medidor,
  ModuloSistema,
  NavSection,
  NotificationPreferences,
  Rateio,
  Unidade,
  UserRole,
  Usuario,
} from '../types/domain';
import { OfflinePendingReading, storageService } from '../services/storageService';
import {
  ALERT_GROUP_META,
  DEFAULT_NOTIFICATION_PREFERENCES,
  dispatchBrowserNotification,
  generateSystemNotifications,
  getBrowserNotificationPermission,
  shouldDispatchToBrowser,
  shouldShowInBell,
  shouldShowOnScreenToast,
  SystemNotification,
} from '../services/notificationService';

export interface RolePermissions {
  canViewDashboard: boolean;
  canManageCondos: boolean;
  canManageMeters: boolean;
  canManageBills: boolean;
  canManageReadings: boolean;
  canValidateReadings: boolean;
  canUseTechApp: boolean;
  canExecuteRateio: boolean;
  canViewStatements: boolean;
  canManageUsers: boolean;
  canViewReports: boolean;
  canManageModules: boolean;
  canViewResidentPortal: boolean;
}

export const ROLE_PERMISSIONS: Record<UserRole, RolePermissions> = {
  administrador: {
    canViewDashboard: true,
    canManageCondos: true,
    canManageMeters: true,
    canManageBills: true,
    canManageReadings: true,
    canValidateReadings: true,
    canUseTechApp: true,
    canExecuteRateio: true,
    canViewStatements: true,
    canManageUsers: true,
    canViewReports: true,
    canManageModules: true,
    canViewResidentPortal: true,
  },
  gestor_operacional: {
    canViewDashboard: true,
    canManageCondos: true,
    canManageMeters: true,
    canManageBills: false,
    canManageReadings: true,
    canValidateReadings: true,
    canUseTechApp: true,
    canExecuteRateio: true,
    canViewStatements: true,
    canManageUsers: false,
    canViewReports: true,
    canManageModules: false,
    canViewResidentPortal: true,
  },
  tecnico: {
    canViewDashboard: false,
    canManageCondos: false,
    canManageMeters: false,
    canManageBills: false,
    canManageReadings: true,
    canValidateReadings: false,
    canUseTechApp: true,
    canExecuteRateio: false,
    canViewStatements: false,
    canManageUsers: false,
    canViewReports: false,
    canManageModules: false,
    canViewResidentPortal: false,
  },
  financeiro: {
    canViewDashboard: true,
    canManageCondos: false,
    canManageMeters: false,
    canManageBills: true,
    canManageReadings: false,
    canValidateReadings: false,
    canUseTechApp: false,
    canExecuteRateio: true,
    canViewStatements: true,
    canManageUsers: false,
    canViewReports: true,
    canManageModules: false,
    canViewResidentPortal: true,
  },
  morador: {
    canViewDashboard: false,
    canManageCondos: false,
    canManageMeters: false,
    canManageBills: false,
    canManageReadings: false,
    canValidateReadings: false,
    canUseTechApp: false,
    canExecuteRateio: false,
    canViewStatements: false,
    canManageUsers: false,
    canViewReports: false,
    canManageModules: false,
    canViewResidentPortal: true,
  },
};

export const ROLE_LABELS: Record<UserRole, string> = {
  administrador: 'Administrador',
  gestor_operacional: 'Gestor Operacional',
  tecnico: 'Técnico de Campo',
  financeiro: 'Financeiro',
  morador: 'Morador',
};

interface AppContextValue {
  db: AppDatabase;
  activeNav: NavSection;
  setActiveNav: (nav: NavSection) => void;
  selectedCondoId: string | null;
  setSelectedCondoId: (id: string | null) => void;
  currentUser: Usuario;
  isAuthenticated: boolean;
  loginAsUser: (userId: string) => { ok: boolean; error?: string };
  loginWithCredentials: (email: string, senha: string) => { ok: boolean; error?: string };
  logout: () => void;
  switchUser: (userId: string) => void;
  permissions: RolePermissions;
  offlineQueue: OfflinePendingReading[];
  addOfflineReading: (item: OfflinePendingReading) => void;
  syncOfflineQueue: () => number;
  offlineMode: boolean;
  setOfflineMode: (v: boolean) => void;
  toastMessage: string | null;
  notify: (msg: string) => void;
  allNotifications: SystemNotification[];
  notifications: SystemNotification[];
  readNotificationIds: string[];
  unreadNotificationCount: number;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  notificationPrefs: NotificationPreferences;
  updateNotificationPrefs: (next: NotificationPreferences, summary?: string) => void;
  resetNotificationPrefs: () => void;
  browserNotificationPermission: NotificationPermission | 'unsupported';
  requestBrowserNotificationPermission: () => Promise<NotificationPermission | 'unsupported'>;
  sendTestBrowserNotification: (group?: AlertGroupKey) => {
    deliveredViaBrowser: boolean;
    message: string;
  };
  logAudit: (
    modulo: string,
    acao: string,
    detalhes: string,
    meta?: {
      operacao?: AuditOperation;
      registroAlvo?: string;
      valorAnterior?: string;
      valorNovo?: string;
      alteracoes?: AuditFieldChange[];
    }
  ) => void;
  updateDb: (updater: (prev: AppDatabase) => AppDatabase) => void;
  addCondominio: (cond: Omit<Condominio, 'id'>) => Condominio;
  updateCondominio: (cond: Condominio) => void;
  addBloco: (bloco: Omit<Bloco, 'id'>) => Bloco;
  addUnidade: (unid: Omit<Unidade, 'id'>) => Unidade;
  updateUnidade: (unid: Unidade) => void;
  addMedidor: (med: Omit<Medidor, 'id' | 'historicoSubstituicoes'>) => Medidor;
  substituirMedidor: (params: {
    medidorAtualId: string;
    novoCodigo: string;
    novoNumeroSerie: string;
    leituraFinalAnterior: number;
    leituraInicialNovo: number;
    dataSubstituicao: string;
    motivo: string;
  }) => void;
  addConta: (conta: Omit<ContaPrincipal, 'id' | 'criadaEm'>) => ContaPrincipal;
  updateConta: (conta: ContaPrincipal) => void;
  deleteConta: (contaId: string) => boolean;
  createCicloLeitura: (params: {
    condominioId: string;
    periodoReferencia: string;
    dataPrevista: string;
    tecnicoResponsavelId: string;
  }) => CicloLeitura;
  updateLeitura: (leitura: Leitura) => void;
  approveReadingsBatch: (leituraIds: string[], observacao?: string) => void;
  confirmarRateio: (rateio: Rateio) => void;
  addUsuario: (user: Omit<Usuario, 'id' | 'ultimoAcesso'>) => void;
  toggleUsuarioAtivo: (userId: string) => void;
  toggleModuloHabilitado: (moduloId: string) => void;
  resetDemoData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const AUTH_SESSION_KEY = 'condometria_auth_user_id';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<AppDatabase>(() => storageService.loadDatabase());
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      return Boolean(sessionStorage.getItem(AUTH_SESSION_KEY));
    } catch {
      return false;
    }
  });
  const [currentUserId, setCurrentUserId] = useState<string>(() => {
    try {
      return sessionStorage.getItem(AUTH_SESSION_KEY) || 'usr-admin';
    } catch {
      return 'usr-admin';
    }
  });
  const [activeNav, setActiveNav] = useState<NavSection>(() => {
    try {
      const savedId = sessionStorage.getItem(AUTH_SESSION_KEY);
      const user = db.usuarios.find((u) => u.id === savedId);
      if (user?.perfil === 'tecnico') return 'tecnico-app';
      if (user?.perfil === 'morador') return 'portal-morador';
    } catch {
      // ignore
    }
    return 'dashboard';
  });
  const [selectedCondoId, setSelectedCondoId] = useState<string | null>(null);
  const [offlineQueue, setOfflineQueue] = useState<OfflinePendingReading[]>(() =>
    storageService.loadOfflineQueue()
  );
  const [offlineMode, setOfflineMode] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [readNotifsByUser, setReadNotifsByUser] = useState<Record<string, string[]>>(() => {
    try {
      const raw = localStorage.getItem('condometria_read_notifs_v1');
      return raw ? (JSON.parse(raw) as Record<string, string[]>) : {};
    } catch {
      return {};
    }
  });
  const [notifPrefsByUser, setNotifPrefsByUser] = useState<Record<string, NotificationPreferences>>(
    () => {
      try {
        const raw = localStorage.getItem('condometria_notif_prefs_v1');
        return raw ? (JSON.parse(raw) as Record<string, NotificationPreferences>) : {};
      } catch {
        return {};
      }
    }
  );
  const [browserNotificationPermission, setBrowserNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => getBrowserNotificationPermission());

  useEffect(() => {
    storageService.saveDatabase(db);
  }, [db]);

  useEffect(() => {
    storageService.saveOfflineQueue(offlineQueue);
  }, [offlineQueue]);

  useEffect(() => {
    try {
      localStorage.setItem('condometria_read_notifs_v1', JSON.stringify(readNotifsByUser));
    } catch {
      // ignore
    }
  }, [readNotifsByUser]);

  useEffect(() => {
    try {
      localStorage.setItem('condometria_notif_prefs_v1', JSON.stringify(notifPrefsByUser));
    } catch {
      // ignore
    }
  }, [notifPrefsByUser]);

  const currentUser = useMemo(
    () => db.usuarios.find((u) => u.id === currentUserId) || db.usuarios[0],
    [db.usuarios, currentUserId]
  );

  const permissions = ROLE_PERMISSIONS[currentUser.perfil];

  const notificationPrefs = useMemo<NotificationPreferences>(() => {
    const saved = notifPrefsByUser[currentUser.id];
    if (!saved) return DEFAULT_NOTIFICATION_PREFERENCES;
    return {
      canais: { ...DEFAULT_NOTIFICATION_PREFERENCES.canais, ...saved.canais },
      somenteUrgentesNavegador: Boolean(saved.somenteUrgentesNavegador),
      grupos: {
        leituras: { ...DEFAULT_NOTIFICATION_PREFERENCES.grupos.leituras, ...saved.grupos?.leituras },
        vencimentos: {
          ...DEFAULT_NOTIFICATION_PREFERENCES.grupos.vencimentos,
          ...saved.grupos?.vencimentos,
        },
        rateios: { ...DEFAULT_NOTIFICATION_PREFERENCES.grupos.rateios, ...saved.grupos?.rateios },
        conferencia: {
          ...DEFAULT_NOTIFICATION_PREFERENCES.grupos.conferencia,
          ...saved.grupos?.conferencia,
        },
        sistema: { ...DEFAULT_NOTIFICATION_PREFERENCES.grupos.sistema, ...saved.grupos?.sistema },
      },
      atualizadoEm: saved.atualizadoEm || DEFAULT_NOTIFICATION_PREFERENCES.atualizadoEm,
    };
  }, [notifPrefsByUser, currentUser.id]);

  const allNotifications = useMemo(
    () =>
      generateSystemNotifications({
        db,
        currentUser,
        permissions,
        offlineQueue,
      }),
    [db, currentUser, permissions, offlineQueue]
  );

  const notifications = useMemo(
    () => allNotifications.filter((n) => shouldShowInBell(n, notificationPrefs)),
    [allNotifications, notificationPrefs]
  );

  const readNotificationIds = useMemo(
    () => readNotifsByUser[currentUser.id] || [],
    [readNotifsByUser, currentUser.id]
  );

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !readNotificationIds.includes(n.id)).length,
    [notifications, readNotificationIds]
  );

  const seenNotifSessionRef = useRef<{ userId: string; ids: Set<string> } | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      seenNotifSessionRef.current = null;
      return;
    }

    const prevTracker = seenNotifSessionRef.current;
    if (!prevTracker || prevTracker.userId !== currentUser.id) {
      seenNotifSessionRef.current = {
        userId: currentUser.id,
        ids: new Set(allNotifications.map((n) => n.id)),
      };
      return;
    }

    const newOnes = allNotifications.filter(
      (n) => !prevTracker.ids.has(n.id) && !readNotificationIds.includes(n.id)
    );
    newOnes.forEach((n) => prevTracker.ids.add(n.id));

    if (newOnes.length > 0) {
      newOnes.forEach((item) => {
        if (shouldDispatchToBrowser(item, notificationPrefs)) {
          dispatchBrowserNotification({
            title: `CondoMetria · ${item.categoryLabel}`,
            body: `${item.title} — ${item.description}`,
            tag: item.id,
          });
        }
        if (shouldShowOnScreenToast(item, notificationPrefs)) {
          notify(`Alerta (${item.categoryLabel}): ${item.title}`);
        }
      });
    }
  }, [
    isAuthenticated,
    currentUser.id,
    allNotifications,
    readNotificationIds,
    notificationPrefs,
  ]);

  const markNotificationRead = (id: string) => {
    setReadNotifsByUser((prev) => {
      const currentList = prev[currentUser.id] || [];
      if (currentList.includes(id)) return prev;
      return { ...prev, [currentUser.id]: [...currentList, id] };
    });
  };

  const markAllNotificationsRead = () => {
    setReadNotifsByUser((prev) => {
      const currentList = new Set(prev[currentUser.id] || []);
      notifications.forEach((n) => currentList.add(n.id));
      return { ...prev, [currentUser.id]: Array.from(currentList) };
    });
  };

  const requestBrowserNotificationPermission = async (): Promise<
    NotificationPermission | 'unsupported'
  > => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setBrowserNotificationPermission('unsupported');
      return 'unsupported';
    }
    try {
      const result = await window.Notification.requestPermission();
      setBrowserNotificationPermission(result);
      if (result === 'granted') {
        notify('Notificações do navegador autorizadas com sucesso.');
      } else if (result === 'denied') {
        notify('Permissão bloqueada pelo navegador. Você ainda receberá alertas na tela e no sino.');
      }
      return result;
    } catch {
      const fallback = getBrowserNotificationPermission();
      setBrowserNotificationPermission(fallback);
      return fallback;
    }
  };

  const sendTestBrowserNotification = (
    group?: AlertGroupKey
  ): { deliveredViaBrowser: boolean; message: string } => {
    const groupMeta = group ? ALERT_GROUP_META.find((g) => g.key === group) : undefined;
    const sample =
      (group ? allNotifications.find((n) => n.alertGroup === group) : allNotifications[0]) ||
      null;

    const title = groupMeta
      ? `CondoMetria · Teste (${groupMeta.label})`
      : 'CondoMetria · Teste de Notificação';
    const body = sample
      ? `${sample.title} — ${sample.description}`
      : 'Canal de alertas via navegador ativo e configurado para este perfil.';

    const deliveredViaBrowser = dispatchBrowserNotification({
      title,
      body,
      tag: `condometria-test-${group || 'geral'}-${Date.now()}`,
    });

    if (deliveredViaBrowser) {
      notify('Notificação enviada via navegador!');
      return { deliveredViaBrowser: true, message: 'Notificação nativa disparada no navegador.' };
    }

    notify(`Prévia na tela: ${title} — ${body}`);
    return {
      deliveredViaBrowser: false,
      message:
        browserNotificationPermission === 'denied'
          ? 'Navegador bloqueou notificações nativas; exibida prévia no alerta em tela.'
          : 'Autorize o navegador acima para receber fora da aba; prévia exibida na tela.',
    };
  };

  const updateNotificationPrefs = (next: NotificationPreferences, summary?: string) => {
    const prevPrefs = notificationPrefs;
    const stamped: NotificationPreferences = {
      ...next,
      atualizadoEm: new Date().toISOString(),
    };
    setNotifPrefsByUser((prev) => ({
      ...prev,
      [currentUser.id]: stamped,
    }));

    const changes: AuditFieldChange[] = [];
    if (prevPrefs.canais.navegador !== stamped.canais.navegador) {
      changes.push({
        campo: 'Canal Navegador',
        anterior: prevPrefs.canais.navegador ? 'Ativo' : 'Desativado',
        novo: stamped.canais.navegador ? 'Ativo' : 'Desativado',
      });
    }
    if (prevPrefs.canais.sinoHeader !== stamped.canais.sinoHeader) {
      changes.push({
        campo: 'Canal Sino (Header)',
        anterior: prevPrefs.canais.sinoHeader ? 'Ativo' : 'Desativado',
        novo: stamped.canais.sinoHeader ? 'Ativo' : 'Desativado',
      });
    }
    if (prevPrefs.canais.avisoTela !== stamped.canais.avisoTela) {
      changes.push({
        campo: 'Canal Aviso na Tela',
        anterior: prevPrefs.canais.avisoTela ? 'Ativo' : 'Desativado',
        novo: stamped.canais.avisoTela ? 'Ativo' : 'Desativado',
      });
    }
    ALERT_GROUP_META.forEach((meta) => {
      const oldG = prevPrefs.grupos[meta.key];
      const newG = stamped.grupos[meta.key];
      if (oldG.navegador !== newG.navegador) {
        changes.push({
          campo: `${meta.label} (Navegador)`,
          anterior: oldG.navegador ? 'Sim' : 'Não',
          novo: newG.navegador ? 'Sim' : 'Não',
        });
      }
      if (oldG.sinoHeader !== newG.sinoHeader) {
        changes.push({
          campo: `${meta.label} (Sino)`,
          anterior: oldG.sinoHeader ? 'Sim' : 'Não',
          novo: newG.sinoHeader ? 'Sim' : 'Não',
        });
      }
    });

    if (changes.length > 0 || summary) {
      const browserEnabledPrev = ALERT_GROUP_META.filter(
        (m) => prevPrefs.grupos[m.key].navegador
      ).map((m) => m.label);
      const browserEnabledNew = ALERT_GROUP_META.filter(
        (m) => stamped.grupos[m.key].navegador
      ).map((m) => m.label);

      setDb((prev) => ({
        ...prev,
        auditoria: [
          makeAuditEntry(
            'Notificações',
            'Preferências de canais de notificação atualizadas',
            summary || `${currentUser.nome} personalizou canais e alertas de navegador.`,
            {
              operacao: 'edicao',
              registroAlvo: `Preferências de ${currentUser.nome}`,
              valorAnterior: `Nav.: ${browserEnabledPrev.join(', ') || 'Nenhum'}`,
              valorNovo: `Nav.: ${browserEnabledNew.join(', ') || 'Nenhum'}`,
              alteracoes: changes.slice(0, 8),
            }
          ),
          ...prev.auditoria,
        ].slice(0, 200),
      }));
    }
  };

  const resetNotificationPrefs = () => {
    updateNotificationPrefs(
      DEFAULT_NOTIFICATION_PREFERENCES,
      `${currentUser.nome} restaurou as preferências padrão de notificação.`
    );
    notify('Preferências de notificações restauradas para o padrão.');
  };

  const notify = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3800);
  };

  const makeAuditEntry = (
    modulo: string,
    acao: string,
    detalhes: string,
    meta?: {
      operacao?: AuditOperation;
      registroAlvo?: string;
      valorAnterior?: string;
      valorNovo?: string;
      alteracoes?: AuditFieldChange[];
      user?: Usuario;
    }
  ): AuditoriaRegistro => {
    const actor = meta?.user || currentUser;
    return {
      id: `aud-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      dataHora: new Date().toISOString(),
      usuarioNome: actor.nome,
      usuarioPerfil: actor.perfil,
      modulo,
      operacao: meta?.operacao,
      registroAlvo: meta?.registroAlvo,
      acao,
      detalhes,
      valorAnterior: meta?.valorAnterior,
      valorNovo: meta?.valorNovo,
      alteracoes: meta?.alteracoes,
    };
  };

  const updateDb = (updater: (prev: AppDatabase) => AppDatabase) => {
    setDb((prev) => updater(prev));
  };

  const logAudit = (
    modulo: string,
    acao: string,
    detalhes: string,
    meta?: {
      operacao?: AuditOperation;
      registroAlvo?: string;
      valorAnterior?: string;
      valorNovo?: string;
      alteracoes?: AuditFieldChange[];
    }
  ) => {
    setDb((prev) => ({
      ...prev,
      auditoria: [makeAuditEntry(modulo, acao, detalhes, meta), ...prev.auditoria].slice(0, 200),
    }));
  };

  const routeUserToDefaultHome = (target: Usuario) => {
    if (target.perfil === 'tecnico') {
      setActiveNav('tecnico-app');
    } else if (target.perfil === 'morador') {
      setActiveNav('portal-morador');
    } else {
      setActiveNav('dashboard');
    }
  };

  const loginAsUser = (userId: string): { ok: boolean; error?: string } => {
    const target = db.usuarios.find((u) => u.id === userId);
    if (!target) return { ok: false, error: 'Usuário não encontrado.' };
    if (!target.ativo) {
      return { ok: false, error: 'Este usuário está inativo no sistema.' };
    }
    try {
      sessionStorage.setItem(AUTH_SESSION_KEY, target.id);
    } catch {
      // ignore sessionStorage restriction
    }
    setCurrentUserId(target.id);
    setIsAuthenticated(true);
    setSelectedCondoId(null);
    routeUserToDefaultHome(target);

    const nowIso = new Date().toISOString();
    setDb((prev) => ({
      ...prev,
      usuarios: prev.usuarios.map((u) =>
        u.id === target.id ? { ...u, ultimoAcesso: nowIso } : u
      ),
      auditoria: [
        makeAuditEntry(
          'Acesso ao Sistema',
          'Login realizado',
          `${target.nome} (${ROLE_LABELS[target.perfil]})`,
          {
            user: target,
            operacao: 'acesso',
            registroAlvo: target.email,
            valorAnterior: 'Desconectado',
            valorNovo: 'Sessão iniciada',
          }
        ),
        ...prev.auditoria,
      ].slice(0, 200),
    }));
    notify(`Bem-vindo(a), ${target.nome} (${ROLE_LABELS[target.perfil]})`);
    return { ok: true };
  };

  const loginWithCredentials = (
    email: string,
    senha: string
  ): { ok: boolean; error?: string } => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !senha.trim()) {
      return { ok: false, error: 'Informe e-mail e senha para acessar.' };
    }
    const target = db.usuarios.find(
      (u) => u.email.toLowerCase() === normalizedEmail
    );
    if (!target) {
      return {
        ok: false,
        error: 'E-mail não encontrado entre os usuários cadastrados.',
      };
    }
    if (!target.ativo) {
      return {
        ok: false,
        error: 'Usuário desativado. Contate o administrador.',
      };
    }
    const validDemoPasswords = ['demo123', '123456', 'condometria'];
    if (!validDemoPasswords.includes(senha.trim().toLowerCase())) {
      return {
        ok: false,
        error: 'Senha incorreta. Para usuários da demo utilize: demo123',
      };
    }
    return loginAsUser(target.id);
  };

  const logout = () => {
    try {
      sessionStorage.removeItem(AUTH_SESSION_KEY);
    } catch {
      // ignore
    }
    setIsAuthenticated(false);
    setSelectedCondoId(null);
    notify('Sessão encerrada.');
  };

  const switchUser = (userId: string) => {
    const target = db.usuarios.find((u) => u.id === userId);
    if (!target) return;
    try {
      sessionStorage.setItem(AUTH_SESSION_KEY, userId);
    } catch {
      // ignore
    }
    setCurrentUserId(userId);
    if (target.perfil === 'tecnico') {
      setActiveNav('tecnico-app');
    } else if (target.perfil === 'morador') {
      setActiveNav('portal-morador');
    } else if (activeNav === 'tecnico-app' && target.perfil === 'financeiro') {
      setActiveNav('contas');
    } else if (activeNav === 'portal-morador' && target.perfil !== 'administrador') {
      setActiveNav('dashboard');
    } else if (!ROLE_PERMISSIONS[target.perfil].canManageUsers && activeNav === 'usuarios') {
      setActiveNav('dashboard');
    } else if (!ROLE_PERMISSIONS[target.perfil].canValidateReadings && activeNav === 'conferencia-leituras') {
      setActiveNav('dashboard');
    }
    notify(`Sessão alterada para ${target.nome} (${ROLE_LABELS[target.perfil]})`);
  };

  const addCondominio = (condInput: Omit<Condominio, 'id'>): Condominio => {
    const novo: Condominio = {
      ...condInput,
      id: `cond-${Date.now()}`,
    };
    setDb((prev) => ({
      ...prev,
      condominios: [...prev.condominios, novo],
      auditoria: [
        makeAuditEntry('Condomínios', 'Condomínio cadastrado', `${novo.nome} · ${novo.cidade}/${novo.estado}`, {
          operacao: 'criacao',
          registroAlvo: novo.nome,
          valorAnterior: '—',
          valorNovo: `${novo.statusContrato} · Taxa fixa R$ ${novo.configuracoes.taxaFixaPadrao.toFixed(2)}`,
          alteracoes: [
            { campo: 'Nome', anterior: '—', novo: novo.nome },
            { campo: 'Cidade/UF', anterior: '—', novo: `${novo.cidade}/${novo.estado}` },
            { campo: 'Status do Contrato', anterior: '—', novo: novo.statusContrato },
          ],
        }),
        ...prev.auditoria,
      ].slice(0, 200),
    }));
    notify(`Condomínio "${novo.nome}" cadastrado com sucesso.`);
    return novo;
  };

  const updateCondominio = (cond: Condominio) => {
    setDb((prev) => {
      const anterior = prev.condominios.find((c) => c.id === cond.id);
      const alteracoes: AuditFieldChange[] = [];
      if (anterior) {
        if (anterior.nome !== cond.nome) {
          alteracoes.push({ campo: 'Nome', anterior: anterior.nome, novo: cond.nome });
        }
        if (anterior.statusContrato !== cond.statusContrato) {
          alteracoes.push({ campo: 'Status do Contrato', anterior: anterior.statusContrato, novo: cond.statusContrato });
        }
        if (anterior.sindicoNome !== cond.sindicoNome) {
          alteracoes.push({ campo: 'Síndico', anterior: anterior.sindicoNome, novo: cond.sindicoNome });
        }
        if (anterior.configuracoes.modeloRateioPadrao !== cond.configuracoes.modeloRateioPadrao) {
          alteracoes.push({
            campo: 'Modelo de Rateio',
            anterior: anterior.configuracoes.modeloRateioPadrao,
            novo: cond.configuracoes.modeloRateioPadrao,
          });
        }
        if (anterior.configuracoes.taxaFixaPadrao !== cond.configuracoes.taxaFixaPadrao) {
          alteracoes.push({
            campo: 'Taxa Fixa Padrão',
            anterior: `R$ ${anterior.configuracoes.taxaFixaPadrao.toFixed(2)}`,
            novo: `R$ ${cond.configuracoes.taxaFixaPadrao.toFixed(2)}`,
          });
        }
        if (anterior.configuracoes.percentualEsgoto !== cond.configuracoes.percentualEsgoto) {
          alteracoes.push({
            campo: 'Percentual de Esgoto',
            anterior: `${anterior.configuracoes.percentualEsgoto}%`,
            novo: `${cond.configuracoes.percentualEsgoto}%`,
          });
        }
        if (anterior.configuracoes.toleranciaDivergenciaPct !== cond.configuracoes.toleranciaDivergenciaPct) {
          alteracoes.push({
            campo: 'Tolerância de Divergência',
            anterior: `${anterior.configuracoes.toleranciaDivergenciaPct}%`,
            novo: `${cond.configuracoes.toleranciaDivergenciaPct}%`,
          });
        }
        if (anterior.configuracoes.divisaoAreaComum !== cond.configuracoes.divisaoAreaComum) {
          alteracoes.push({
            campo: 'Área Comum',
            anterior: anterior.configuracoes.divisaoAreaComum,
            novo: cond.configuracoes.divisaoAreaComum,
          });
        }
        if (anterior.configuracoes.exigirFotoLeitura !== cond.configuracoes.exigirFotoLeitura) {
          alteracoes.push({
            campo: 'Exigir Foto na Leitura',
            anterior: anterior.configuracoes.exigirFotoLeitura ? 'Sim' : 'Não',
            novo: cond.configuracoes.exigirFotoLeitura ? 'Sim' : 'Não',
          });
        }
      }

      const valorAnterior = anterior
        ? `${anterior.statusContrato} · Taxa R$ ${anterior.configuracoes.taxaFixaPadrao.toFixed(2)} · Tol. ${anterior.configuracoes.toleranciaDivergenciaPct}%`
        : '—';
      const valorNovo = `${cond.statusContrato} · Taxa R$ ${cond.configuracoes.taxaFixaPadrao.toFixed(2)} · Tol. ${cond.configuracoes.toleranciaDivergenciaPct}%`;

      return {
        ...prev,
        condominios: prev.condominios.map((c) => (c.id === cond.id ? cond : c)),
        auditoria: [
          makeAuditEntry('Condomínios', 'Condomínio atualizado', cond.nome, {
            operacao: 'edicao',
            registroAlvo: cond.nome,
            valorAnterior,
            valorNovo,
            alteracoes: alteracoes.length > 0 ? alteracoes : undefined,
          }),
          ...prev.auditoria,
        ].slice(0, 200),
      };
    });
    notify(`Configurações e dados de "${cond.nome}" salvos.`);
  };

  const addBloco = (blocoInput: Omit<Bloco, 'id'>): Bloco => {
    const novo: Bloco = { ...blocoInput, id: `bloco-${Date.now()}` };
    setDb((prev) => {
      const condo = prev.condominios.find((c) => c.id === novo.condominioId);
      return {
        ...prev,
        blocos: [...prev.blocos, novo],
        condominios: prev.condominios.map((c) =>
          c.id === novo.condominioId
            ? {
                ...c,
                qtdBlocos: prev.blocos.filter((b) => b.condominioId === c.id).length + 1,
              }
            : c
        ),
        auditoria: [
          makeAuditEntry('Blocos e Unidades', 'Bloco cadastrado', `${condo?.nome || ''} · ${novo.nome}`, {
            operacao: 'criacao',
            registroAlvo: `${novo.nome} (${condo?.nome || ''})`,
            valorAnterior: '—',
            valorNovo: `${novo.andarTotal} andares`,
          }),
          ...prev.auditoria,
        ].slice(0, 200),
      };
    });
    notify(`Bloco "${novo.nome}" adicionado.`);
    return novo;
  };

  const addUnidade = (unidInput: Omit<Unidade, 'id'>): Unidade => {
    const novo: Unidade = { ...unidInput, id: `unid-${Date.now()}` };
    setDb((prev) => {
      const condo = prev.condominios.find((c) => c.id === novo.condominioId);
      return {
        ...prev,
        unidades: [...prev.unidades, novo],
        condominios: prev.condominios.map((c) =>
          c.id === novo.condominioId
            ? {
                ...c,
                qtdApartamentos: prev.unidades.filter((u) => u.condominioId === c.id).length + 1,
              }
            : c
        ),
        auditoria: [
          makeAuditEntry('Blocos e Unidades', 'Unidade cadastrada', `Unidade ${novo.numero} · ${novo.responsavelNome}`, {
            operacao: 'criacao',
            registroAlvo: `Unid. ${novo.numero} · ${condo?.nome || ''}`,
            valorAnterior: '—',
            valorNovo: `${novo.responsavelNome} · ${novo.status} (${novo.qtdMoradores} mor.)`,
          }),
          ...prev.auditoria,
        ].slice(0, 200),
      };
    });
    notify(`Unidade ${novo.numero} cadastrada.`);
    return novo;
  };

  const updateUnidade = (unid: Unidade) => {
    setDb((prev) => {
      const anterior = prev.unidades.find((u) => u.id === unid.id);
      const condo = prev.condominios.find((c) => c.id === unid.condominioId);
      const alteracoes: AuditFieldChange[] = [];
      if (anterior) {
        if (anterior.numero !== unid.numero) {
          alteracoes.push({ campo: 'Número', anterior: anterior.numero, novo: unid.numero });
        }
        if (anterior.responsavelNome !== unid.responsavelNome) {
          alteracoes.push({ campo: 'Responsável', anterior: anterior.responsavelNome, novo: unid.responsavelNome });
        }
        if (anterior.responsavelEmail !== unid.responsavelEmail) {
          alteracoes.push({ campo: 'E-mail', anterior: anterior.responsavelEmail, novo: unid.responsavelEmail });
        }
        if (anterior.responsavelTelefone !== unid.responsavelTelefone) {
          alteracoes.push({ campo: 'Telefone', anterior: anterior.responsavelTelefone, novo: unid.responsavelTelefone });
        }
        if (anterior.qtdMoradores !== unid.qtdMoradores) {
          alteracoes.push({ campo: 'Moradores', anterior: String(anterior.qtdMoradores), novo: String(unid.qtdMoradores) });
        }
        if (anterior.status !== unid.status) {
          alteracoes.push({ campo: 'Status', anterior: anterior.status, novo: unid.status });
        }
      }
      return {
        ...prev,
        unidades: prev.unidades.map((u) => (u.id === unid.id ? unid : u)),
        auditoria: [
          makeAuditEntry('Blocos e Unidades', 'Unidade atualizada', `Unidade ${unid.numero} · ${condo?.nome || ''}`, {
            operacao: 'edicao',
            registroAlvo: `Unid. ${unid.numero} · ${condo?.nome || ''}`,
            valorAnterior: anterior
              ? `${anterior.responsavelNome} · ${anterior.status} (${anterior.qtdMoradores} mor.)`
              : '—',
            valorNovo: `${unid.responsavelNome} · ${unid.status} (${unid.qtdMoradores} mor.)`,
            alteracoes: alteracoes.length > 0 ? alteracoes : undefined,
          }),
          ...prev.auditoria,
        ].slice(0, 200),
      };
    });
    notify(`Dados da unidade ${unid.numero} atualizados.`);
  };

  const addMedidor = (medInput: Omit<Medidor, 'id' | 'historicoSubstituicoes'>): Medidor => {
    const novo: Medidor = {
      ...medInput,
      id: `med-${Date.now()}`,
      historicoSubstituicoes: [],
    };
    setDb((prev) => {
      const unit = prev.unidades.find((u) => u.id === novo.unidadeId);
      return {
        ...prev,
        medidores: [...prev.medidores, novo],
        auditoria: [
          makeAuditEntry('Medidores', 'Medidor instalado', `${novo.codigoIdentificacao} · Série ${novo.numeroSerie}`, {
            operacao: 'criacao',
            registroAlvo: `${novo.codigoIdentificacao}${unit ? ` (Unid. ${unit.numero})` : ''}`,
            valorAnterior: '—',
            valorNovo: `Série ${novo.numeroSerie} · Leit. inicial ${novo.leituraInicial} m³`,
          }),
          ...prev.auditoria,
        ].slice(0, 200),
      };
    });
    notify(`Medidor ${novo.codigoIdentificacao} cadastrado.`);
    return novo;
  };

  const substituirMedidor = (params: {
    medidorAtualId: string;
    novoCodigo: string;
    novoNumeroSerie: string;
    leituraFinalAnterior: number;
    leituraInicialNovo: number;
    dataSubstituicao: string;
    motivo: string;
  }) => {
    setDb((prev) => {
      const atual = prev.medidores.find((m) => m.id === params.medidorAtualId);
      if (!atual) return prev;
      const unit = prev.unidades.find((u) => u.id === atual.unidadeId);

      const histEntry = {
        id: `sub-${Date.now()}`,
        dataSubstituicao: params.dataSubstituicao,
        medidorAnteriorId: atual.id,
        codigoAnterior: atual.codigoIdentificacao,
        numeroSerieAnterior: atual.numeroSerie,
        leituraFinalAnterior: params.leituraFinalAnterior,
        motivo: params.motivo,
      };

      const novoMedidor: Medidor = {
        ...atual,
        id: `med-${Date.now()}`,
        codigoIdentificacao: params.novoCodigo,
        numeroSerie: params.novoNumeroSerie,
        dataInstalacao: params.dataSubstituicao,
        leituraInicial: params.leituraInicialNovo,
        ultimaLeitura: params.leituraInicialNovo,
        status: 'ativo',
        historicoSubstituicoes: [histEntry, ...atual.historicoSubstituicoes],
      };

      return {
        ...prev,
        medidores: [
          ...prev.medidores.map((m) =>
            m.id === atual.id
              ? { ...m, status: 'substituido' as const, ultimaLeitura: params.leituraFinalAnterior }
              : m
          ),
          novoMedidor,
        ],
        auditoria: [
          makeAuditEntry(
            'Medidores',
            'Substituição de medidor registrada',
            `${atual.codigoIdentificacao} (${params.leituraFinalAnterior}) -> ${novoMedidor.codigoIdentificacao} (${params.leituraInicialNovo}). Motivo: ${params.motivo}`,
            {
              operacao: 'edicao',
              registroAlvo: `${unit ? `Unid. ${unit.numero} · ` : ''}${atual.codigoIdentificacao}`,
              valorAnterior: `${atual.codigoIdentificacao} (Série ${atual.numeroSerie} · ${params.leituraFinalAnterior} m³)`,
              valorNovo: `${novoMedidor.codigoIdentificacao} (Série ${novoMedidor.numeroSerie} · ${params.leituraInicialNovo} m³)`,
              alteracoes: [
                { campo: 'Código do Medidor', anterior: atual.codigoIdentificacao, novo: novoMedidor.codigoIdentificacao },
                { campo: 'Número de Série', anterior: atual.numeroSerie, novo: novoMedidor.numeroSerie },
                { campo: 'Leitura Referência', anterior: `${params.leituraFinalAnterior} m³`, novo: `${params.leituraInicialNovo} m³` },
              ],
            }
          ),
          ...prev.auditoria,
        ].slice(0, 200),
      };
    });
    notify('Substituição registrada com preservação do histórico anterior.');
  };

  const addConta = (contaInput: Omit<ContaPrincipal, 'id' | 'criadaEm'>): ContaPrincipal => {
    const nova: ContaPrincipal = {
      ...contaInput,
      id: `conta-${Date.now()}`,
      criadaEm: new Date().toISOString(),
    };
    setDb((prev) => {
      const condo = prev.condominios.find((c) => c.id === nova.condominioId);
      return {
        ...prev,
        contas: [nova, ...prev.contas],
        auditoria: [
          makeAuditEntry(
            'Contas Principais',
            nova.importadaPorIA ? 'Conta importada via IA' : 'Conta principal cadastrada',
            `${nova.concessionaria} · Ref. ${nova.periodoReferencia} · R$ ${nova.valorTotalFatura.toFixed(2)}`,
            {
              operacao: 'criacao',
              registroAlvo: `${nova.numeroFatura} · ${condo?.nome || ''}`,
              valorAnterior: '—',
              valorNovo: `R$ ${nova.valorTotalFatura.toFixed(2)} · ${nova.consumoTotalRegistrado} m³`,
            }
          ),
          ...prev.auditoria,
        ].slice(0, 200),
      };
    });
    notify('Conta principal registrada e pronta para conferência/rateio.');
    return nova;
  };

  const updateConta = (conta: ContaPrincipal) => {
    setDb((prev) => {
      const anterior = prev.contas.find((c) => c.id === conta.id);
      const condo = prev.condominios.find((c) => c.id === conta.condominioId);
      const alteracoes: AuditFieldChange[] = [];
      if (anterior) {
        if (anterior.valorTotalFatura !== conta.valorTotalFatura) {
          alteracoes.push({
            campo: 'Valor Total Fatura',
            anterior: `R$ ${anterior.valorTotalFatura.toFixed(2)}`,
            novo: `R$ ${conta.valorTotalFatura.toFixed(2)}`,
          });
        }
        if (anterior.consumoTotalRegistrado !== conta.consumoTotalRegistrado) {
          alteracoes.push({
            campo: 'Consumo Geral',
            anterior: `${anterior.consumoTotalRegistrado} m³`,
            novo: `${conta.consumoTotalRegistrado} m³`,
          });
        }
        if (anterior.taxasAdicionais !== conta.taxasAdicionais) {
          alteracoes.push({
            campo: 'Taxas Adicionais',
            anterior: `R$ ${anterior.taxasAdicionais.toFixed(2)}`,
            novo: `R$ ${conta.taxasAdicionais.toFixed(2)}`,
          });
        }
        if (anterior.multasJuros !== conta.multasJuros) {
          alteracoes.push({
            campo: 'Multas e Juros',
            anterior: `R$ ${anterior.multasJuros.toFixed(2)}`,
            novo: `R$ ${conta.multasJuros.toFixed(2)}`,
          });
        }
        if (anterior.dataVencimento !== conta.dataVencimento) {
          alteracoes.push({
            campo: 'Vencimento',
            anterior: anterior.dataVencimento,
            novo: conta.dataVencimento,
          });
        }
        if (anterior.numeroFatura !== conta.numeroFatura) {
          alteracoes.push({
            campo: 'Nº Fatura',
            anterior: anterior.numeroFatura,
            novo: conta.numeroFatura,
          });
        }
      }

      return {
        ...prev,
        contas: prev.contas.map((c) => (c.id === conta.id ? conta : c)),
        auditoria: [
          makeAuditEntry(
            'Contas Principais',
            'Fatura principal editada',
            `${conta.concessionaria} · ${conta.periodoReferencia} · Total R$ ${conta.valorTotalFatura.toFixed(2)}`,
            {
              operacao: 'edicao',
              registroAlvo: `${conta.numeroFatura} · ${condo?.nome || ''}`,
              valorAnterior: anterior
                ? `R$ ${anterior.valorTotalFatura.toFixed(2)} · ${anterior.consumoTotalRegistrado} m³`
                : '—',
              valorNovo: `R$ ${conta.valorTotalFatura.toFixed(2)} · ${conta.consumoTotalRegistrado} m³`,
              alteracoes: alteracoes.length > 0 ? alteracoes : undefined,
            }
          ),
          ...prev.auditoria,
        ].slice(0, 200),
      };
    });
    notify('Valores da fatura principal atualizados e rateio recalculado.');
  };

  const deleteConta = (contaId: string): boolean => {
    const target = db.contas.find((c) => c.id === contaId);
    if (!target) return false;
    if (target.status === 'processada') {
      notify('Contas já processadas em rateio não podem ser excluídas.');
      return false;
    }
    setDb((prev) => {
      const condo = prev.condominios.find((c) => c.id === target.condominioId);
      return {
        ...prev,
        contas: prev.contas.filter((c) => c.id !== contaId),
        auditoria: [
          makeAuditEntry(
            'Contas Principais',
            'Conta principal excluída',
            `${target.concessionaria} · Fat. ${target.numeroFatura} · Ref. ${target.periodoReferencia}`,
            {
              operacao: 'exclusao',
              registroAlvo: `${target.numeroFatura} · ${condo?.nome || ''}`,
              valorAnterior: `R$ ${target.valorTotalFatura.toFixed(2)} · ${target.consumoTotalRegistrado} m³ (${target.status})`,
              valorNovo: 'Registro excluído',
              alteracoes: [
                { campo: 'Fatura', anterior: target.numeroFatura, novo: 'Excluída' },
                { campo: 'Valor Total', anterior: `R$ ${target.valorTotalFatura.toFixed(2)}`, novo: '—' },
              ],
            }
          ),
          ...prev.auditoria,
        ].slice(0, 200),
      };
    });
    notify(`Fatura ${target.numeroFatura} excluída e registrada no log de auditoria.`);
    return true;
  };

  const createCicloLeitura = (params: {
    condominioId: string;
    periodoReferencia: string;
    dataPrevista: string;
    tecnicoResponsavelId: string;
  }): CicloLeitura => {
    const novoCiclo: CicloLeitura = {
      id: `ciclo-${Date.now()}`,
      condominioId: params.condominioId,
      periodoReferencia: params.periodoReferencia,
      dataPrevista: params.dataPrevista,
      tecnicoResponsavelId: params.tecnicoResponsavelId,
      status: 'em_andamento',
      criadoEm: new Date().toISOString(),
    };

    setDb((prev) => {
      const units = prev.unidades.filter((u) => u.condominioId === params.condominioId);
      const novasLeituras: Leitura[] = units.map((u) => {
        const meter =
          prev.medidores.find(
            (m) => m.unidadeId === u.id && m.status === 'ativo' && m.tipo === 'hidrometro'
          ) || prev.medidores.find((m) => m.unidadeId === u.id && m.status === 'ativo');

        return {
          id: `leit-${Date.now()}-${u.id}`,
          cicloId: novoCiclo.id,
          condominioId: params.condominioId,
          blocoId: u.blocoId,
          unidadeId: u.id,
          medidorId: meter?.id || '',
          periodoReferencia: params.periodoReferencia,
          tecnicoId: params.tecnicoResponsavelId,
          leituraAnterior: meter?.ultimaLeitura ?? 0,
          leituraAtual: null,
          consumoCalculado: null,
          status: 'pendente',
        };
      });

      const condo = prev.condominios.find((c) => c.id === params.condominioId);

      return {
        ...prev,
        ciclos: [novoCiclo, ...prev.ciclos],
        leituras: [...novasLeituras, ...prev.leituras],
        auditoria: [
          makeAuditEntry(
            'Leituras',
            'Ciclo de leitura iniciado',
            `${condo?.nome || 'Condomínio'} · ${params.periodoReferencia} · ${novasLeituras.length} unidades`,
            {
              operacao: 'criacao',
              registroAlvo: `${condo?.nome || 'Condomínio'} · ${params.periodoReferencia}`,
              valorAnterior: '—',
              valorNovo: `${novasLeituras.length} unidades (prev. ${params.dataPrevista})`,
            }
          ),
          ...prev.auditoria,
        ].slice(0, 200),
      };
    });

    notify('Novo ciclo de leitura criado e liberado para o técnico.');
    return novoCiclo;
  };

  const updateLeitura = (leituraAtualizada: Leitura) => {
    setDb((prev) => {
      const anterior = prev.leituras.find((l) => l.id === leituraAtualizada.id);
      const unit = prev.unidades.find((u) => u.id === leituraAtualizada.unidadeId);
      const condo = prev.condominios.find((c) => c.id === leituraAtualizada.condominioId);

      const nextLeituras = prev.leituras.map((l) =>
        l.id === leituraAtualizada.id ? leituraAtualizada : l
      );

      // Update meter's last reading when approved
      const nextMedidores =
        leituraAtualizada.status === 'aprovada' && leituraAtualizada.leituraAtual !== null
          ? prev.medidores.map((m) =>
              m.id === leituraAtualizada.medidorId
                ? { ...m, ultimaLeitura: leituraAtualizada.leituraAtual as number }
                : m
            )
          : prev.medidores;

      // Update cycle completion status
      const cycleReadings = nextLeituras.filter((l) => l.cicloId === leituraAtualizada.cicloId);
      const allApproved =
        cycleReadings.length > 0 && cycleReadings.every((l) => l.status === 'aprovada');

      const nextCiclos = prev.ciclos.map((c) =>
        c.id === leituraAtualizada.cicloId
          ? { ...c, status: allApproved ? ('concluido' as const) : ('em_andamento' as const) }
          : c
      );

      const alteracoes: AuditFieldChange[] = [];
      if (anterior) {
        if (anterior.leituraAtual !== leituraAtualizada.leituraAtual) {
          alteracoes.push({
            campo: 'Leitura Atual',
            anterior: anterior.leituraAtual !== null ? `${anterior.leituraAtual} m³` : 'Pendente',
            novo: leituraAtualizada.leituraAtual !== null ? `${leituraAtualizada.leituraAtual} m³` : 'Pendente',
          });
        }
        if (anterior.consumoCalculado !== leituraAtualizada.consumoCalculado) {
          alteracoes.push({
            campo: 'Consumo',
            anterior: anterior.consumoCalculado !== null ? `${anterior.consumoCalculado} m³` : '—',
            novo: leituraAtualizada.consumoCalculado !== null ? `${leituraAtualizada.consumoCalculado} m³` : '—',
          });
        }
        if (anterior.status !== leituraAtualizada.status) {
          alteracoes.push({
            campo: 'Status',
            anterior: anterior.status,
            novo: leituraAtualizada.status,
          });
        }
        if (
          leituraAtualizada.observacaoConferencia &&
          anterior.observacaoConferencia !== leituraAtualizada.observacaoConferencia
        ) {
          alteracoes.push({
            campo: 'Parecer da Conferência',
            anterior: anterior.observacaoConferencia || '—',
            novo: leituraAtualizada.observacaoConferencia,
          });
        }
      }

      const isApproval =
        leituraAtualizada.status === 'aprovada' && anterior?.status !== 'aprovada';
      const isFromConferencia =
        anterior?.status === 'aguardando_validacao' ||
        anterior?.status === 'inconsistencia' ||
        Boolean(leituraAtualizada.observacaoConferencia);

      const valorAnterior = anterior
        ? `${anterior.leituraAtual !== null ? `${anterior.leituraAtual} m³` : 'Pendente'} (${anterior.status})`
        : '—';
      const valorNovo = `${leituraAtualizada.leituraAtual !== null ? `${leituraAtualizada.leituraAtual} m³` : 'Pendente'} (${leituraAtualizada.status})`;

      return {
        ...prev,
        leituras: nextLeituras,
        medidores: nextMedidores,
        ciclos: nextCiclos,
        auditoria: [
          makeAuditEntry(
            isFromConferencia ? 'Conferência de Leituras' : 'Leituras',
            isApproval
              ? 'Leitura conferida e aprovada'
              : leituraAtualizada.status === 'inconsistencia'
                ? 'Leitura sinalizada com inconsistência'
                : leituraAtualizada.status === 'pendente' && anterior?.status !== 'pendente'
                  ? 'Recaptura fotográfica solicitada'
                  : 'Leitura editada/registrada',
            `Unid. ${unit?.numero || leituraAtualizada.unidadeId} · ${condo?.nome || ''} · Leitura ${leituraAtualizada.leituraAtual ?? '-'} m³ (Consumo: ${leituraAtualizada.consumoCalculado ?? 0} m³)`,
            {
              operacao: isApproval ? 'aprovacao' : 'edicao',
              registroAlvo: `Unid. ${unit?.numero || leituraAtualizada.unidadeId} (${leituraAtualizada.periodoReferencia})`,
              valorAnterior,
              valorNovo,
              alteracoes: alteracoes.length > 0 ? alteracoes : undefined,
            }
          ),
          ...prev.auditoria,
        ].slice(0, 200),
      };
    });
  };

  const approveReadingsBatch = (leituraIds: string[], observacao?: string) => {
    if (leituraIds.length === 0) return;
    const idSet = new Set(leituraIds);
    const nowIso = new Date().toISOString();

    setDb((prev) => {
      const targetUnits = prev.leituras
        .filter((l) => idSet.has(l.id))
        .map((l) => prev.unidades.find((u) => u.id === l.unidadeId)?.numero || l.unidadeId)
        .slice(0, 5);

      const nextLeituras = prev.leituras.map((l) => {
        if (!idSet.has(l.id)) return l;
        const val = l.leituraAtual ?? l.analiseIA?.numeracaoIdentificada ?? l.leituraAnterior;
        const consumo = val >= l.leituraAnterior ? val - l.leituraAnterior : 0;
        return {
          ...l,
          leituraAtual: val,
          consumoCalculado: consumo,
          status: 'aprovada' as const,
          validadoPor: currentUser.nome,
          dataValidacao: nowIso,
          observacaoConferencia:
            observacao || 'Leitura de alta confiança confirmada na Conferência de Leituras.',
        };
      });

      const updatedMeterValues = new Map<string, number>();
      nextLeituras.forEach((l) => {
        if (idSet.has(l.id) && l.leituraAtual !== null) {
          updatedMeterValues.set(l.medidorId, l.leituraAtual);
        }
      });

      const nextMedidores = prev.medidores.map((m) =>
        updatedMeterValues.has(m.id)
          ? { ...m, ultimaLeitura: updatedMeterValues.get(m.id)! }
          : m
      );

      const affectedCycleIds = new Set(
        nextLeituras.filter((l) => idSet.has(l.id)).map((l) => l.cicloId)
      );
      const nextCiclos = prev.ciclos.map((c) => {
        if (!affectedCycleIds.has(c.id)) return c;
        const cycleReadings = nextLeituras.filter((l) => l.cicloId === c.id);
        const allApproved =
          cycleReadings.length > 0 && cycleReadings.every((l) => l.status === 'aprovada');
        return { ...c, status: allApproved ? ('concluido' as const) : ('em_andamento' as const) };
      });

      return {
        ...prev,
        leituras: nextLeituras,
        medidores: nextMedidores,
        ciclos: nextCiclos,
        auditoria: [
          makeAuditEntry(
            'Conferência de Leituras',
            'Aprovação em lote realizada',
            `${leituraIds.length} leitura(s) capturada(s) por IA aprovada(s) por ${currentUser.nome}.`,
            {
              operacao: 'aprovacao',
              registroAlvo: `Lote (${leituraIds.length} unid.: ${targetUnits.join(', ')}${leituraIds.length > 5 ? '...' : ''})`,
              valorAnterior: `${leituraIds.length} aguardando validação`,
              valorNovo: `${leituraIds.length} aprovadas`,
              alteracoes: [
                { campo: 'Quantidade', anterior: 'Aguardando validação', novo: `${leituraIds.length} aprovada(s)` },
                { campo: 'Conferente', anterior: 'IA OCR', novo: currentUser.nome },
              ],
            }
          ),
          ...prev.auditoria,
        ].slice(0, 200),
      };
    });

    notify(`${leituraIds.length} leitura(s) aprovada(s) e confirmada(s) no sistema.`);
  };

  const addOfflineReading = (item: OfflinePendingReading) => {
    setOfflineQueue((prev) => [item, ...prev.filter((p) => p.leituraId !== item.leituraId)]);
  };

  const syncOfflineQueue = (): number => {
    if (offlineQueue.length === 0) return 0;
    const count = offlineQueue.length;

    setDb((prev) => {
      const queueMap = new Map<string, OfflinePendingReading>(
        offlineQueue.map((q) => [q.leituraId, q])
      );
      const nextLeituras = prev.leituras.map((l) => {
        const queued = queueMap.get(l.id);
        if (!queued) return l;
        const consumo = Math.max(0, queued.leituraAtual - l.leituraAnterior);
        const hasIssue =
          queued.leituraAtual < l.leituraAnterior ||
          (queued.analiseIA && queued.analiseIA.confiancaPercentual < 85);

        return {
          ...l,
          leituraAtual: queued.leituraAtual,
          consumoCalculado: queued.leituraAtual < l.leituraAnterior ? 0 : consumo,
          fotoUrl: queued.fotoUrl || l.fotoUrl,
          fotoNome: queued.fotoNome || l.fotoNome,
          observacaoTecnico: queued.observacaoTecnico,
          analiseIA: queued.analiseIA,
          dataLeitura: queued.registradaEm,
          sincronizadoOffline: true,
          status: hasIssue ? ('inconsistencia' as const) : ('aguardando_validacao' as const),
        };
      });

      return {
        ...prev,
        leituras: nextLeituras,
        auditoria: [
          makeAuditEntry(
            'Leituras',
            'Sincronização offline em lote concluída',
            `${count} leitura(s) armazenada(s) offline enviada(s) para validação.`,
            {
              operacao: 'edicao',
              registroAlvo: `Fila offline (${count} leituras)`,
              valorAnterior: `${count} pendentes offline`,
              valorNovo: `${count} enviadas para conferência`,
            }
          ),
          ...prev.auditoria,
        ].slice(0, 200),
      };
    });

    setOfflineQueue([]);
    notify(`${count} leitura(s) offline sincronizada(s) com sucesso!`);
    return count;
  };

  const confirmarRateio = (rateioSimulado: Rateio) => {
    setDb((prev) => {
      const existing = prev.rateios.find(
        (r) => r.contaPrincipalId === rateioSimulado.contaPrincipalId
      );
      const condo = prev.condominios.find((c) => c.id === rateioSimulado.condominioId);
      const rateioFinal: Rateio = {
        ...rateioSimulado,
        id: existing ? existing.id : `rat-${Date.now()}`,
        status: 'confirmado',
        confirmadoPor: currentUser.nome,
        criadoEm: new Date().toISOString(),
      };
      const otherRateios = prev.rateios.filter(
        (r) => r.contaPrincipalId !== rateioSimulado.contaPrincipalId
      );

      const alteracoes: AuditFieldChange[] = [];
      if (existing) {
        if (Math.abs(existing.totalDistribuido - rateioFinal.totalDistribuido) > 0.009) {
          alteracoes.push({
            campo: 'Total Distribuído',
            anterior: `R$ ${existing.totalDistribuido.toFixed(2)}`,
            novo: `R$ ${rateioFinal.totalDistribuido.toFixed(2)}`,
          });
        }
        if (existing.modeloAplicado !== rateioFinal.modeloAplicado) {
          alteracoes.push({
            campo: 'Modelo de Rateio',
            anterior: existing.modeloAplicado,
            novo: rateioFinal.modeloAplicado,
          });
        }
        rateioFinal.itens.forEach((item) => {
          const oldItem = existing.itens.find((i) => i.unidadeId === item.unidadeId);
          if (oldItem && Math.abs(oldItem.valorTotal - item.valorTotal) > 0.009 && alteracoes.length < 8) {
            alteracoes.push({
              campo: `Unid. ${item.unidadeNumero}`,
              anterior: `R$ ${oldItem.valorTotal.toFixed(2)}`,
              novo: `R$ ${item.valorTotal.toFixed(2)}`,
            });
          }
        });
      }

      return {
        ...prev,
        rateios: [rateioFinal, ...otherRateios],
        contas: prev.contas.map((c) =>
          c.id === rateioFinal.contaPrincipalId ? { ...c, status: 'processada' } : c
        ),
        auditoria: [
          makeAuditEntry(
            'Motor de Rateio',
            existing
              ? 'Rateio revisado e atualizado após conferência'
              : 'Rateio confirmado e demonstrativos gerados',
            `Ref. ${rateioFinal.periodoReferencia} · ${rateioFinal.itens.length} unidades · Total R$ ${rateioFinal.totalDistribuido.toFixed(2)}`,
            {
              operacao: existing ? 'edicao' : 'aprovacao',
              registroAlvo: `${condo?.nome || 'Condomínio'} · ${rateioFinal.periodoReferencia}`,
              valorAnterior: existing
                ? `Confirmado · R$ ${existing.totalDistribuido.toFixed(2)}`
                : `Simulação · Fatura R$ ${rateioFinal.valorTotalConta.toFixed(2)}`,
              valorNovo: `Confirmado · R$ ${rateioFinal.totalDistribuido.toFixed(2)}`,
              alteracoes: alteracoes.length > 0 ? alteracoes : undefined,
            }
          ),
          ...prev.auditoria,
        ].slice(0, 200),
      };
    });
    notify('Rateio conferido e salvo! Demonstrativos individuais atualizados.');
  };

  const addUsuario = (userInput: Omit<Usuario, 'id' | 'ultimoAcesso'>) => {
    const novo: Usuario = {
      ...userInput,
      id: `usr-${Date.now()}`,
      ultimoAcesso: new Date().toISOString(),
    };
    setDb((prev) => ({
      ...prev,
      usuarios: [...prev.usuarios, novo],
      auditoria: [
        makeAuditEntry('Usuários', 'Novo usuário cadastrado', `${novo.nome} (${ROLE_LABELS[novo.perfil]})`, {
          operacao: 'criacao',
          registroAlvo: `${novo.nome} (${novo.email})`,
          valorAnterior: '—',
          valorNovo: `${ROLE_LABELS[novo.perfil]} · Ativo`,
        }),
        ...prev.auditoria,
      ].slice(0, 200),
    }));
    notify(`Usuário ${novo.nome} adicionado.`);
  };

  const toggleUsuarioAtivo = (userId: string) => {
    setDb((prev) => {
      const target = prev.usuarios.find((u) => u.id === userId);
      if (!target) return prev;
      const nextAtivo = !target.ativo;
      return {
        ...prev,
        usuarios: prev.usuarios.map((u) => (u.id === userId ? { ...u, ativo: nextAtivo } : u)),
        auditoria: [
          makeAuditEntry(
            'Usuários',
            nextAtivo ? 'Usuário reativado' : 'Usuário desativado',
            `${target.nome} (${ROLE_LABELS[target.perfil]})`,
            {
              operacao: 'edicao',
              registroAlvo: target.nome,
              valorAnterior: target.ativo ? 'Ativo' : 'Inativo',
              valorNovo: nextAtivo ? 'Ativo' : 'Inativo',
              alteracoes: [
                {
                  campo: 'Status de Acesso',
                  anterior: target.ativo ? 'Ativo' : 'Inativo',
                  novo: nextAtivo ? 'Ativo' : 'Inativo',
                },
              ],
            }
          ),
          ...prev.auditoria,
        ].slice(0, 200),
      };
    });
  };

  const toggleModuloHabilitado = (moduloId: string) => {
    setDb((prev) => {
      const prevMod = prev.modulos.find((m) => m.id === moduloId);
      const nextMods: ModuloSistema[] = prev.modulos.map((m) =>
        m.id === moduloId ? { ...m, habilitado: !m.habilitado } : m
      );
      const target = nextMods.find((m) => m.id === moduloId);
      return {
        ...prev,
        modulos: nextMods,
        auditoria: [
          makeAuditEntry(
            'Módulos e Serviços',
            target?.habilitado ? 'Pré-ativação solicitada' : 'Módulo desmarcado',
            target?.nome || moduloId,
            {
              operacao: 'edicao',
              registroAlvo: target?.nome || moduloId,
              valorAnterior: prevMod?.habilitado ? 'Pré-ativado' : 'Inativo',
              valorNovo: target?.habilitado ? 'Pré-ativado' : 'Inativo',
            }
          ),
          ...prev.auditoria,
        ].slice(0, 200),
      };
    });
  };

  const resetDemoData = () => {
    const fresh = storageService.resetDatabase();
    setDb(fresh);
    setOfflineQueue([]);
    setOfflineMode(false);
    setReadNotifsByUser({});
    setNotifPrefsByUser({});
    localStorage.removeItem('condometria_read_notifs_v1');
    localStorage.removeItem('condometria_notif_prefs_v1');
    setCurrentUserId('usr-admin');
    setSelectedCondoId(null);
    setActiveNav('dashboard');
    notify('Base de demonstração comercial restaurada com sucesso.');
  };

  return (
    <AppContext.Provider
      value={{
        db,
        activeNav,
        setActiveNav,
        selectedCondoId,
        setSelectedCondoId,
        currentUser,
        isAuthenticated,
        loginAsUser,
        loginWithCredentials,
        logout,
        switchUser,
        permissions,
        offlineQueue,
        addOfflineReading,
        syncOfflineQueue,
        offlineMode,
        setOfflineMode,
        toastMessage,
        notify,
        allNotifications,
        notifications,
        readNotificationIds,
        unreadNotificationCount,
        markNotificationRead,
        markAllNotificationsRead,
        notificationPrefs,
        updateNotificationPrefs,
        resetNotificationPrefs,
        browserNotificationPermission,
        requestBrowserNotificationPermission,
        sendTestBrowserNotification,
        logAudit,
        updateDb,
        addCondominio,
        updateCondominio,
        addBloco,
        addUnidade,
        updateUnidade,
        addMedidor,
        substituirMedidor,
        addConta,
        updateConta,
        deleteConta,
        createCicloLeitura,
        updateLeitura,
        approveReadingsBatch,
        confirmarRateio,
        addUsuario,
        toggleUsuarioAtivo,
        toggleModuloHabilitado,
        resetDemoData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
