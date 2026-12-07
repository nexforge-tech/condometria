import { createSeedDatabase } from '../data/seedData';
import { AppDatabase } from '../types/domain';

const STORAGE_KEY = 'condometria_saas_db_v1';
const OFFLINE_QUEUE_KEY = 'condometria_offline_readings_v1';

export interface OfflinePendingReading {
  localId: string;
  leituraId: string;
  condominioNome: string;
  unidadeNumero: string;
  leituraAtual: number;
  fotoUrl?: string;
  fotoNome?: string;
  observacaoTecnico?: string;
  analiseIA?: any;
  registradaEm: string;
}

/**
 * Persistence adapter prepared for seamless future replacement with a
 * PostgreSQL / Supabase REST or SDK repository layer.
 */
export const storageService = {
  loadDatabase(): AppDatabase {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AppDatabase;
        if (parsed && Array.isArray(parsed.condominios) && parsed.condominios.length > 0) {
          const hasMorador = parsed.usuarios?.some((u) => u.perfil === 'morador');
          const hasAjNovCycle = parsed.ciclos?.some((c) => c.id === 'ciclo-aj-11');
          if (!hasMorador || !hasAjNovCycle) {
            const seed = createSeedDatabase();
            if (!hasMorador) {
              const moradorUsers = seed.usuarios.filter((u) => u.perfil === 'morador');
              parsed.usuarios = [...(parsed.usuarios || []), ...moradorUsers];
            }
            if (!hasAjNovCycle) {
              const ajBill = seed.contas.find((c) => c.id === 'conta-aj-11');
              const ajCycle = seed.ciclos.find((c) => c.id === 'ciclo-aj-11');
              const ajReadings = seed.leituras.filter((l) => l.cicloId === 'ciclo-aj-11');
              if (ajBill && !parsed.contas.some((c) => c.id === ajBill.id)) {
                parsed.contas = [...parsed.contas, ajBill];
              }
              if (ajCycle) {
                parsed.ciclos = [...parsed.ciclos, ajCycle];
              }
              parsed.leituras = [...parsed.leituras, ...ajReadings];
              parsed.contas = parsed.contas.map((c) =>
                c.id === 'conta-ch-11' ? { ...c, dataVencimento: '2026-11-24' } : c
              );
              parsed.ciclos = parsed.ciclos.map((c) =>
                c.id === 'ciclo-pa-11' ? { ...c, dataPrevista: '2026-11-24' } : c
              );
            }
          }
          return parsed;
        }
      }
    } catch {
      // Fallback to fresh seed if storage corrupted
    }
    const seed = createSeedDatabase();
    this.saveDatabase(seed);
    return seed;
  },

  saveDatabase(db: AppDatabase): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Ignore quota exceeded on large base64 images if user uploads huge photos
    }
  },

  resetDatabase(): AppDatabase {
    const seed = createSeedDatabase();
    this.saveDatabase(seed);
    localStorage.removeItem(OFFLINE_QUEUE_KEY);
    return seed;
  },

  loadOfflineQueue(): OfflinePendingReading[] {
    try {
      const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
      return raw ? (JSON.parse(raw) as OfflinePendingReading[]) : [];
    } catch {
      return [];
    }
  },

  saveOfflineQueue(queue: OfflinePendingReading[]): void {
    try {
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
    } catch {
      // ignore
    }
  },
};
