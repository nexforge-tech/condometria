import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  History,
  KeyRound,
  Lock,
  Pencil,
  PlusCircle,
  Search,
  Trash2,
} from 'lucide-react';
import { ROLE_LABELS, useApp } from '../context/AppContext';
import { AuditoriaRegistro, AuditOperation } from '../types/domain';

interface AuditLogPanelProps {
  modulos?: string[];
  title?: string;
  subtitle?: string;
  showModuleFilter?: boolean;
  defaultExpanded?: boolean;
}

const OP_META: Record<
  AuditOperation,
  { label: string; textClass: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  edicao: { label: 'Editado', textClass: 'text-amber-700', Icon: Pencil },
  aprovacao: { label: 'Aprovado', textClass: 'text-emerald-700', Icon: CheckCircle2 },
  exclusao: { label: 'Excluído', textClass: 'text-rose-700', Icon: Trash2 },
  criacao: { label: 'Criado', textClass: 'text-sky-700', Icon: PlusCircle },
  acesso: { label: 'Acesso', textClass: 'text-slate-600', Icon: KeyRound },
};

function inferOperation(entry: AuditoriaRegistro): AuditOperation {
  if (entry.operacao) return entry.operacao;
  const text = `${entry.acao} ${entry.detalhes}`.toLowerCase();
  if (text.includes('exclu') || text.includes('delet') || text.includes('remov')) {
    return 'exclusao';
  }
  if (text.includes('aprov') || text.includes('confirm')) {
    return 'aprovacao';
  }
  if (text.includes('login') || text.includes('acesso')) {
    return 'acesso';
  }
  if (
    text.includes('cadastr') ||
    text.includes('import') ||
    text.includes('inici') ||
    text.includes('instal') ||
    text.includes('novo ')
  ) {
    return 'criacao';
  }
  return 'edicao';
}

export function AuditLogPanel({
  modulos,
  title = 'Log de Auditoria do Módulo',
  subtitle = 'Rastreabilidade administrativa: quem editou, excluiu ou aprovou registros, com comparativo anterior vs. novo.',
  showModuleFilter = false,
  defaultExpanded = false,
}: AuditLogPanelProps) {
  const { db, permissions, currentUser } = useApp();
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [opFilter, setOpFilter] = useState<'todas' | AuditOperation>('todas');
  const [moduleFilter, setModuleFilter] = useState<string>('todos');
  const [searchTerm, setSearchTerm] = useState('');

  const isAdmin = currentUser.perfil === 'administrador' && permissions.canManageUsers;

  const moduleEntries = useMemo(() => {
    if (!modulos || modulos.length === 0) return db.auditoria;
    const set = new Set(modulos.map((m) => m.toLowerCase()));
    return db.auditoria.filter((a) => set.has(a.modulo.toLowerCase()));
  }, [db.auditoria, modulos]);

  const availableModules = useMemo(() => {
    const names = Array.from(new Set(moduleEntries.map((a) => a.modulo)));
    return names.sort();
  }, [moduleEntries]);

  const filteredEntries = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return moduleEntries.filter((entry) => {
      const op = inferOperation(entry);
      if (opFilter !== 'todas' && op !== opFilter) return false;
      if (showModuleFilter && moduleFilter !== 'todos' && entry.modulo !== moduleFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        entry.usuarioNome,
        ROLE_LABELS[entry.usuarioPerfil],
        entry.modulo,
        entry.registroAlvo || '',
        entry.acao,
        entry.detalhes,
        entry.valorAnterior || '',
        entry.valorNovo || '',
        ...(entry.alteracoes?.map((c) => `${c.campo} ${c.anterior} ${c.novo}`) || []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [moduleEntries, opFilter, moduleFilter, showModuleFilter, searchTerm]);

  if (!isAdmin) return null;

  return (
    <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 hover:bg-slate-50 transition-colors text-left"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
            <History className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 bg-slate-200/70 px-2 py-0.5 rounded">
                <Lock className="w-3 h-3" />
                Somente Administradores
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 truncate">{subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs font-mono tabular-nums font-medium text-slate-600 bg-white border border-slate-200 px-2.5 py-1 rounded-md">
            {moduleEntries.length} {moduleEntries.length === 1 ? 'registro' : 'registros'}
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-700">
            {expanded ? 'Ocultar' : 'Visualizar histórico'}
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </div>
      </button>

      {expanded && (
        <div className="border-t border-slate-200">
          <div className="px-5 py-3 bg-white border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'todas', label: 'Todas' },
                  { id: 'edicao', label: 'Edições' },
                  { id: 'aprovacao', label: 'Aprovações' },
                  { id: 'exclusao', label: 'Exclusões' },
                  { id: 'criacao', label: 'Criações' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setOpFilter(opt.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                    opFilter === opt.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {showModuleFilter && availableModules.length > 1 && (
                <select
                  value={moduleFilter}
                  onChange={(e) => setModuleFilter(e.target.value)}
                  className="text-xs border border-slate-200 rounded-md px-2.5 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                >
                  <option value="todos">Todos os módulos</option>
                  {availableModules.map((mod) => (
                    <option key={mod} value={mod}>
                      {mod}
                    </option>
                  ))}
                </select>
              )}

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filtrar por usuário, registro ou valor..."
                  className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-md w-64 bg-white text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                />
              </div>
            </div>
          </div>

          {filteredEntries.length === 0 ? (
            <div className="px-5 py-10 text-center text-xs text-slate-500">
              Nenhum evento de auditoria encontrado para os filtros selecionados.
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 z-10">
                  <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-4 whitespace-nowrap">Data / Hora</th>
                    <th className="py-2.5 px-4">Responsável</th>
                    <th className="py-2.5 px-4">Operação & Registro</th>
                    <th className="py-2.5 px-4">Comparativo (Anterior → Novo)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredEntries.map((entry) => {
                    const op = inferOperation(entry);
                    const meta = OP_META[op];
                    const OpIcon = meta.Icon;
                    const dt = new Date(entry.dataHora);
                    const dateStr = dt.toLocaleDateString('pt-BR');
                    const timeStr = dt.toLocaleTimeString('pt-BR', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    });

                    return (
                      <tr key={entry.id} className="hover:bg-slate-50/70 align-top">
                        <td className="py-3 px-4 whitespace-nowrap font-mono tabular-nums text-slate-600">
                          <div className="font-medium text-slate-800">{dateStr}</div>
                          <div className="text-[11px] text-slate-500">{timeStr}</div>
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-semibold text-slate-900">{entry.usuarioNome}</div>
                          <div className="text-[11px] text-slate-500">
                            {ROLE_LABELS[entry.usuarioPerfil]}
                            {showModuleFilter ? ` · ${entry.modulo}` : ''}
                          </div>
                        </td>

                        <td className="py-3 px-4 min-w-[220px]">
                          <div className="flex items-center gap-1.5 mb-0.5">
                            <OpIcon className={`w-3.5 h-3.5 shrink-0 ${meta.textClass}`} />
                            <span className={`font-semibold ${meta.textClass}`}>
                              {meta.label}
                            </span>
                            {entry.registroAlvo && (
                              <span className="text-slate-400">·</span>
                            )}
                            {entry.registroAlvo && (
                              <span className="font-medium text-slate-800 truncate max-w-[240px]">
                                {entry.registroAlvo}
                              </span>
                            )}
                          </div>
                          <div className="text-slate-700 font-medium">{entry.acao}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                            {entry.detalhes}
                          </div>
                        </td>

                        <td className="py-3 px-4 min-w-[280px]">
                          {entry.valorAnterior || entry.valorNovo ? (
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 line-through decoration-slate-400">
                                  {entry.valorAnterior || '—'}
                                </span>
                                <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                <span
                                  className={`px-2 py-0.5 rounded border font-medium ${
                                    op === 'exclusao'
                                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  }`}
                                >
                                  {entry.valorNovo || '—'}
                                </span>
                              </div>

                              {entry.alteracoes && entry.alteracoes.length > 0 && (
                                <div className="space-y-1 pt-1 border-t border-slate-100">
                                  {entry.alteracoes.map((chg, idx) => (
                                    <div
                                      key={`${entry.id}-chg-${idx}`}
                                      className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600"
                                    >
                                      <span className="font-semibold text-slate-700">
                                        {chg.campo}:
                                      </span>
                                      <span className="font-mono text-slate-500">
                                        {chg.anterior}
                                      </span>
                                      <ArrowRight className="w-3 h-3 text-slate-400" />
                                      <span className="font-mono font-medium text-slate-900">
                                        {chg.novo}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400 italic">
                              Registro histórico sem diff detalhado
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
