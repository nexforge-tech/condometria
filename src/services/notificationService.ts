import {
  AlertGroupKey,
  AppDatabase,
  NavSection,
  NotificationPreferences,
  Usuario,
} from '../types/domain';
import { RolePermissions } from '../context/AppContext';
import { OfflinePendingReading } from './storageService';
import { formatCurrency, formatPeriodLabel } from './exportService';

export type NotificationCategory =
  | 'leituras_atrasadas'
  | 'contas_vencidas'
  | 'contas_a_vencer'
  | 'rateios_revisao'
  | 'conferencia_ia'
  | 'offline'
  | 'morador';

export type NotificationSeverity = 'urgente' | 'aviso' | 'info';

export interface SystemNotification {
  id: string;
  category: NotificationCategory;
  alertGroup: AlertGroupKey;
  categoryLabel: string;
  severity: NotificationSeverity;
  title: string;
  description: string;
  dateLabel: string;
  targetNav: NavSection;
}

export const ALERT_GROUP_META: {
  key: AlertGroupKey;
  label: string;
  description: string;
  examples: string;
}[] = [
  {
    key: 'leituras',
    label: 'Leituras',
    description: 'Ciclos de leitura com data prevista ultrapassada e unidades ainda pendentes em campo.',
    examples: 'Leituras atrasadas, pendências de coleta técnica',
  },
  {
    key: 'vencimentos',
    label: 'Vencimentos',
    description: 'Faturas das concessionárias vencidas ou com vencimento próximo aguardando processamento.',
    examples: 'Contas vencidas, faturas a vencer em até 15 dias',
  },
  {
    key: 'rateios',
    label: 'Rateios',
    description: 'Competências com 100% das leituras aprovadas prontas para conferência e liberação.',
    examples: 'Rateios prontos para revisão e fechamento',
  },
  {
    key: 'conferencia',
    label: 'Conferência de Leituras & IA',
    description: 'Capturas fotográficas aguardando validação humana ou sinalizadas com inconsistência.',
    examples: 'OCR com baixa confiança, divergência de consumo',
  },
  {
    key: 'sistema',
    label: 'Sincronização & Portal',
    description: 'Registros offline pendentes de envio no App do Técnico e demonstrativos liberados.',
    examples: 'Fila offline local, faturas disponíveis no portal',
  },
];

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  canais: {
    sinoHeader: true,
    navegador: true,
    avisoTela: true,
  },
  somenteUrgentesNavegador: false,
  grupos: {
    leituras: { sinoHeader: true, navegador: true, avisoTela: true },
    vencimentos: { sinoHeader: true, navegador: true, avisoTela: true },
    rateios: { sinoHeader: true, navegador: true, avisoTela: true },
    conferencia: { sinoHeader: true, navegador: true, avisoTela: false },
    sistema: { sinoHeader: true, navegador: false, avisoTela: false },
  },
  atualizadoEm: '2026-11-26T00:00:00.000Z',
};

export function categoryToAlertGroup(category: NotificationCategory): AlertGroupKey {
  switch (category) {
    case 'leituras_atrasadas':
      return 'leituras';
    case 'contas_vencidas':
    case 'contas_a_vencer':
      return 'vencimentos';
    case 'rateios_revisao':
      return 'rateios';
    case 'conferencia_ia':
      return 'conferencia';
    case 'offline':
    case 'morador':
    default:
      return 'sistema';
  }
}

export function shouldShowInBell(
  item: SystemNotification,
  prefs: NotificationPreferences
): boolean {
  if (!prefs.canais.sinoHeader) return false;
  return prefs.grupos[item.alertGroup]?.sinoHeader ?? true;
}

export function shouldDispatchToBrowser(
  item: SystemNotification,
  prefs: NotificationPreferences
): boolean {
  if (!prefs.canais.navegador) return false;
  if (prefs.somenteUrgentesNavegador && item.severity !== 'urgente') return false;
  return prefs.grupos[item.alertGroup]?.navegador ?? false;
}

export function shouldShowOnScreenToast(
  item: SystemNotification,
  prefs: NotificationPreferences
): boolean {
  if (!prefs.canais.avisoTela) return false;
  return prefs.grupos[item.alertGroup]?.avisoTela ?? false;
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    return window.Notification.permission;
  } catch {
    return 'unsupported';
  }
}

export function dispatchBrowserNotification(params: {
  title: string;
  body: string;
  tag?: string;
}): boolean {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  try {
    if (window.Notification.permission !== 'granted') {
      return false;
    }
    const notif = new window.Notification(params.title, {
      body: params.body,
      tag: params.tag,
    });
    setTimeout(() => {
      try {
        notif.close();
      } catch {
        // ignore
      }
    }, 8000);
    return true;
  } catch {
    return false;
  }
}

function getReferenceToday(): string {
  const iso = new Date().toISOString().slice(0, 10);
  return iso >= '2026-11-26' ? iso : '2026-11-26';
}

function daysBetween(startIso: string, endIso: string): number {
  const start = new Date(`${startIso}T00:00:00Z`).getTime();
  const end = new Date(`${endIso}T00:00:00Z`).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return 999;
  return Math.round((end - start) / (1000 * 60 * 60 * 24));
}

function formatBrDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function generateSystemNotifications(params: {
  db: AppDatabase;
  currentUser: Usuario;
  permissions: RolePermissions;
  offlineQueue: OfflinePendingReading[];
}): SystemNotification[] {
  const { db, currentUser, permissions, offlineQueue } = params;
  const today = getReferenceToday();
  const condoMap = new Map(db.condominios.map((c) => [c.id, c]));
  const items: SystemNotification[] = [];

  // 1. Leituras atrasadas (ciclos com dataPrevista vencida e unidades ainda pendentes)
  if (permissions.canManageReadings || permissions.canUseTechApp) {
    db.ciclos.forEach((ciclo) => {
      if (ciclo.status === 'concluido') return;
      if (
        currentUser.perfil === 'tecnico' &&
        ciclo.tecnicoResponsavelId !== currentUser.id
      ) {
        return;
      }
      const cycleReadings = db.leituras.filter((l) => l.cicloId === ciclo.id);
      const pendingCount = cycleReadings.filter((l) => l.status === 'pendente').length;
      if (pendingCount > 0 && ciclo.dataPrevista < today) {
        const condo = condoMap.get(ciclo.condominioId);
        items.push({
          id: `notif-leitura-atrasada-${ciclo.id}-${pendingCount}`,
          category: 'leituras_atrasadas',
          alertGroup: 'leituras',
          categoryLabel: 'Leituras atrasadas',
          severity: 'urgente',
          title: `${condo?.nome || 'Condomínio'} · ${pendingCount} unidade(s) pendente(s)`,
          description: `Ciclo ${formatPeriodLabel(ciclo.periodoReferencia)} estava previsto para ${formatBrDate(ciclo.dataPrevista)} e ainda possui coletas em aberto.`,
          dateLabel: `Previsto ${formatBrDate(ciclo.dataPrevista)}`,
          targetNav: currentUser.perfil === 'tecnico' ? 'tecnico-app' : 'leituras',
        });
      }
    });
  }

  // 2. Vencimentos: Contas vencidas ou com vencimento próximo (<= 15 dias)
  if (permissions.canManageBills || permissions.canExecuteRateio) {
    db.contas.forEach((conta) => {
      if (conta.status !== 'aguardando_processamento') return;
      const condo = condoMap.get(conta.condominioId);
      const diffDays = daysBetween(today, conta.dataVencimento);

      if (conta.dataVencimento < today) {
        items.push({
          id: `notif-conta-vencida-${conta.id}`,
          category: 'contas_vencidas',
          alertGroup: 'vencimentos',
          categoryLabel: 'Contas vencidas',
          severity: 'urgente',
          title: `${condo?.nome || 'Condomínio'} · Fatura ${conta.numeroFatura}`,
          description: `Conta de ${formatCurrency(conta.valorTotalFatura)} venceu em ${formatBrDate(conta.dataVencimento)} e aguarda fechamento de rateio.`,
          dateLabel: `Venceu ${formatBrDate(conta.dataVencimento)}`,
          targetNav: permissions.canExecuteRateio ? 'rateio' : 'contas',
        });
      } else if (diffDays >= 0 && diffDays <= 15) {
        items.push({
          id: `notif-conta-vencer-${conta.id}`,
          category: 'contas_a_vencer',
          alertGroup: 'vencimentos',
          categoryLabel: 'Vencimento próximo',
          severity: 'aviso',
          title: `${condo?.nome || 'Condomínio'} · Fatura ${conta.numeroFatura}`,
          description: `Conta de ${formatCurrency(conta.valorTotalFatura)} vence em ${diffDays === 0 ? 'hoje' : `${diffDays} dia(s)`} (${formatBrDate(conta.dataVencimento)}).`,
          dateLabel: `Vence ${formatBrDate(conta.dataVencimento)}`,
          targetNav: permissions.canExecuteRateio ? 'rateio' : 'contas',
        });
      }
    });
  }

  // 3. Rateios prontos para revisão (contas aguardando processamento cujo ciclo já está 100% aprovado)
  if (permissions.canExecuteRateio || permissions.canManageBills) {
    db.contas.forEach((conta) => {
      if (conta.status !== 'aguardando_processamento') return;
      const matchingCiclo = db.ciclos.find(
        (c) =>
          c.condominioId === conta.condominioId &&
          c.periodoReferencia === conta.periodoReferencia
      );
      if (!matchingCiclo) return;
      const cycleReadings = db.leituras.filter((l) => l.cicloId === matchingCiclo.id);
      const allApproved =
        cycleReadings.length > 0 && cycleReadings.every((l) => l.status === 'aprovada');
      if (allApproved) {
        const condo = condoMap.get(conta.condominioId);
        items.push({
          id: `notif-rateio-pronto-${conta.id}`,
          category: 'rateios_revisao',
          alertGroup: 'rateios',
          categoryLabel: 'Rateios prontos para revisão',
          severity: 'aviso',
          title: `${condo?.nome || 'Condomínio'} · ${formatPeriodLabel(conta.periodoReferencia)}`,
          description: `100% das ${cycleReadings.length} leituras validadas. Fatura de ${formatCurrency(conta.valorTotalFatura)} pronta para conferência e liberação.`,
          dateLabel: `Venc. ${formatBrDate(conta.dataVencimento)}`,
          targetNav: 'rateio',
        });
      }
    });
  }

  // 4. Conferência Humana de Leituras por IA
  if (permissions.canValidateReadings) {
    db.condominios.forEach((condo) => {
      const pendingReview = db.leituras.filter(
        (l) =>
          l.condominioId === condo.id &&
          (l.status === 'aguardando_validacao' ||
            l.status === 'realizada' ||
            l.status === 'inconsistencia')
      );
      if (pendingReview.length > 0) {
        const inconsistCount = pendingReview.filter(
          (l) => l.status === 'inconsistencia'
        ).length;
        items.push({
          id: `notif-conferencia-${condo.id}-${pendingReview.length}-${inconsistCount}`,
          category: 'conferencia_ia',
          alertGroup: 'conferencia',
          categoryLabel: 'Conferência de Leituras',
          severity: inconsistCount > 0 ? 'urgente' : 'aviso',
          title: `${condo.nome} · ${pendingReview.length} captura(s) da IA`,
          description:
            inconsistCount > 0
              ? `Inclui ${inconsistCount} inconsistência(s) aguardando revisão com foto original.`
              : `Leituras capturadas por IA aguardando conferência humana.`,
          dateLabel: 'Fila de IA',
          targetNav: 'conferencia-leituras',
        });
      }
    });
  }

  // 5. Fila Offline pendente (Técnico)
  if (permissions.canUseTechApp && offlineQueue.length > 0) {
    items.push({
      id: `notif-offline-${offlineQueue.length}`,
      category: 'offline',
      alertGroup: 'sistema',
      categoryLabel: 'Sincronização offline',
      severity: 'aviso',
      title: `${offlineQueue.length} leitura(s) salva(s) offline`,
      description: 'Sincronize os registros locais para enviá-los à Conferência de Leituras.',
      dateLabel: 'Dispositivo local',
      targetNav: 'tecnico-app',
    });
  }

  // 6. Morador: último demonstrativo liberado
  if (currentUser.perfil === 'morador' && currentUser.unidadeId) {
    const latestRateio = db.rateios
      .filter(
        (r) =>
          r.status === 'confirmado' &&
          r.itens.some((i) => i.unidadeId === currentUser.unidadeId)
      )
      .sort((a, b) => b.periodoReferencia.localeCompare(a.periodoReferencia))[0];

    if (latestRateio) {
      const unitItem = latestRateio.itens.find(
        (i) => i.unidadeId === currentUser.unidadeId
      );
      if (unitItem) {
        items.push({
          id: `notif-morador-${latestRateio.id}-${unitItem.unidadeId}`,
          category: 'morador',
          alertGroup: 'sistema',
          categoryLabel: 'Demonstrativo disponível',
          severity: 'info',
          title: `Fatura de ${formatPeriodLabel(latestRateio.periodoReferencia)} liberada`,
          description: `Unid. ${unitItem.unidadeNumero} · Consumo ${unitItem.consumoIndividual} m³ · Total a pagar: ${formatCurrency(unitItem.valorTotal)}.`,
          dateLabel: latestRateio.dataVencimento
            ? `Venc. ${formatBrDate(latestRateio.dataVencimento)}`
            : 'Portal do Morador',
          targetNav: 'portal-morador',
        });
      }
    }
  }

  // Sort urgent first, then aviso, then info
  const rank: Record<NotificationSeverity, number> = { urgente: 0, aviso: 1, info: 2 };
  return items.sort((a, b) => rank[a.severity] - rank[b.severity]);
}
