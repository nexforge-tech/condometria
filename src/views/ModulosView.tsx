import React from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Droplets,
  Flame,
  MessageSquareText,
  Sparkles,
  Users,
  Wrench,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AuditLogPanel } from '../components/AuditLogPanel';

const ICON_MAP: Record<string, React.ReactNode> = {
  'mod-agua': <Droplets className="w-5 h-5 text-blue-700" />,
  'mod-energia': <Zap className="w-5 h-5 text-slate-500" />,
  'mod-gas': <Flame className="w-5 h-5 text-slate-500" />,
  'mod-vistorias': <ClipboardCheck className="w-5 h-5 text-slate-500" />,
  'mod-manutencao': <Wrench className="w-5 h-5 text-slate-500" />,
  'mod-limpeza': <Sparkles className="w-5 h-5 text-slate-500" />,
  'mod-equipes': <Users className="w-5 h-5 text-slate-500" />,
  'mod-chamados': <MessageSquareText className="w-5 h-5 text-slate-500" />,
};

export function ModulosView() {
  const { db, toggleModuloHabilitado, permissions, setActiveNav } = useApp();

  const coreModules = db.modulos.filter((m) => m.categoria === 'core');
  const expansionModules = db.modulos.filter((m) => m.categoria === 'expansao');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Módulos e Serviços
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Arquitetura modular preparada para ativação independente de novos verticais operacionais sem alterar o núcleo da plataforma.
        </p>
      </div>

      {/* Active Core Module */}
      <div className="space-y-3">
        <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
          Módulo Ativo em Produção
        </h2>
        {coreModules.map((mod) => (
          <div
            key={mod.id}
            className="bg-white border border-blue-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
          >
            <div className="space-y-2 max-w-2xl">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center shrink-0">
                  {ICON_MAP[mod.id]}
                </div>
                <div>
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-base font-bold text-slate-900">{mod.nome}</h3>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Ativo
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">{mod.descricao}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-2 pl-13 text-xs text-slate-700">
                {mod.recursos.map((rec) => (
                  <div key={rec} className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>{rec}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setActiveNav('leituras')}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap"
              >
                Acessar Operação
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Expansion Modules ("Em breve") */}
      <div className="space-y-3">
        <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
          Módulos Preparados para Expansão (Em Breve)
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {expansionModules.map((mod) => (
            <div
              key={mod.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                    {ICON_MAP[mod.id]}
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 whitespace-nowrap">
                    <Clock className="w-3.5 h-3.5" />
                    Em breve
                  </span>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-slate-900">{mod.nome}</h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{mod.descricao}</p>
                </div>

                <ul className="space-y-1 text-[11px] text-slate-500 pt-1">
                  {mod.recursos.map((r) => (
                    <li key={r}>· {r}</li>
                  ))}
                </ul>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                <span className="text-[11px] text-slate-400">
                  {mod.habilitado ? 'Pré-ativação solicitada' : 'Disponível para contratação'}
                </span>
                {permissions.canManageModules && (
                  <button
                    type="button"
                    onClick={() => toggleModuloHabilitado(mod.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                      mod.habilitado
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {mod.habilitado ? 'Habilitado p/ Beta' : 'Solicitar Ativação'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <AuditLogPanel
        modulos={['Módulos e Serviços']}
        title="Log de Auditoria — Módulos e Serviços"
      />
    </div>
  );
}
