import React, { useMemo, useState } from 'react';
import { BarChart3, Building, Plus, Search, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Modal } from '../components/Modal';
import { AuditLogPanel } from '../components/AuditLogPanel';
import { UnitStatusText } from '../components/StatusIndicator';
import { MonthlyConsumptionChart } from '../components/Charts';
import { Unidade, UnitStatus } from '../types/domain';
import { formatPeriodLabel } from '../services/exportService';

export function UnidadesView() {
  const { db, addBloco, addUnidade, updateUnidade, permissions } = useApp();

  const [condoFilter, setCondoFilter] = useState<string>('todos');
  const [blocoFilter, setBlocoFilter] = useState<string>('todos');
  const [search, setSearch] = useState('');

  const [isBlocoModalOpen, setIsBlocoModalOpen] = useState(false);
  const [isUnitModalOpen, setIsUnitModalOpen] = useState(false);
  const [historyUnit, setHistoryUnit] = useState<Unidade | null>(null);

  const [blocoForm, setBlocoForm] = useState({
    condominioId: db.condominios[0]?.id || '',
    nome: '',
    andarTotal: 8,
  });

  const [unitForm, setUnitForm] = useState({
    condominioId: db.condominios[0]?.id || '',
    blocoId: db.blocos[0]?.id || '',
    numero: '',
    responsavelNome: '',
    responsavelEmail: '',
    responsavelTelefone: '',
    qtdMoradores: 2,
    status: 'ocupado' as UnitStatus,
  });

  const availableBlocos = useMemo(() => {
    if (condoFilter === 'todos') return db.blocos;
    return db.blocos.filter((b) => b.condominioId === condoFilter);
  }, [db.blocos, condoFilter]);

  const filteredUnits = useMemo(() => {
    return db.unidades.filter((u) => {
      const matchCondo = condoFilter === 'todos' || u.condominioId === condoFilter;
      const matchBloco = blocoFilter === 'todos' || u.blocoId === blocoFilter;
      const matchSearch =
        u.numero.toLowerCase().includes(search.toLowerCase()) ||
        u.responsavelNome.toLowerCase().includes(search.toLowerCase());
      return matchCondo && matchBloco && matchSearch;
    });
  }, [db.unidades, condoFilter, blocoFilter, search]);

  const condoMap = new Map(db.condominios.map((c) => [c.id, c.nome]));
  const blocoMap = new Map(db.blocos.map((b) => [b.id, b.nome]));

  const handleSaveBloco = (e: React.FormEvent) => {
    e.preventDefault();
    addBloco({
      condominioId: blocoForm.condominioId,
      nome: blocoForm.nome,
      andarTotal: Number(blocoForm.andarTotal),
    });
    setIsBlocoModalOpen(false);
    setBlocoForm({ ...blocoForm, nome: '' });
  };

  const handleSaveUnit = (e: React.FormEvent) => {
    e.preventDefault();
    addUnidade({
      ...unitForm,
      qtdMoradores: Number(unitForm.qtdMoradores),
    });
    setIsUnitModalOpen(false);
    setUnitForm({
      ...unitForm,
      numero: '',
      responsavelNome: '',
      responsavelEmail: '',
      responsavelTelefone: '',
    });
  };

  const unitHistoryReadings = useMemo(() => {
    if (!historyUnit) return [];
    return db.leituras
      .filter((l) => l.unidadeId === historyUnit.id && l.consumoCalculado !== null)
      .sort((a, b) => a.periodoReferencia.localeCompare(b.periodoReferencia));
  }, [db.leituras, historyUnit]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Blocos e Unidades</h1>
          <p className="text-sm text-slate-500 mt-1">
            Gerencie torres, blocos, apartamentos, proprietários, moradores e histórico individual.
          </p>
        </div>

        {permissions.canManageCondos && (
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={() => setIsBlocoModalOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Building className="w-3.5 h-3.5" />
              Novo Bloco
            </button>
            <button
              type="button"
              onClick={() => setIsUnitModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Nova Unidade
            </button>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar apartamento ou responsável..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>
        <select
          value={condoFilter}
          onChange={(e) => {
            setCondoFilter(e.target.value);
            setBlocoFilter('todos');
          }}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
        >
          <option value="todos">Todos os condomínios ({db.condominios.length})</option>
          {db.condominios.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
        <select
          value={blocoFilter}
          onChange={(e) => setBlocoFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
        >
          <option value="todos">Todos os blocos ({availableBlocos.length})</option>
          {availableBlocos.map((b) => (
            <option key={b.id} value={b.id}>
              {b.nome}
            </option>
          ))}
        </select>
      </div>

      {/* Units Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="text-left px-5 py-3 font-medium">Condomínio</th>
                <th className="text-left px-5 py-3 font-medium">Bloco</th>
                <th className="text-left px-5 py-3 font-medium">Unidade</th>
                <th className="text-left px-5 py-3 font-medium">Responsável / Proprietário</th>
                <th className="text-right px-5 py-3 font-medium">Moradores</th>
                <th className="text-left px-5 py-3 font-medium">Medidor Ativo</th>
                <th className="text-left px-5 py-3 font-medium">Status</th>
                <th className="text-right px-5 py-3 font-medium">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUnits.map((u) => {
                const meter = db.medidores.find(
                  (m) => m.unidadeId === u.id && m.status === 'ativo'
                );
                return (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 text-slate-700">{condoMap.get(u.condominioId)}</td>
                    <td className="px-5 py-3 text-slate-500">{blocoMap.get(u.blocoId)}</td>
                    <td className="px-5 py-3 font-mono font-semibold text-slate-900">
                      {u.numero}
                    </td>
                    <td className="px-5 py-3">
                      <div className="text-slate-900 font-medium">{u.responsavelNome}</div>
                      <div className="text-xs text-slate-400">{u.responsavelTelefone}</div>
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        {u.qtdMoradores}
                      </span>
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-600">
                      {meter ? `${meter.codigoIdentificacao} (${meter.ultimaLeitura} m³)` : 'Sem medidor'}
                    </td>
                    <td className="px-5 py-3">
                      {permissions.canManageCondos ? (
                        <select
                          value={u.status}
                          onChange={(e) =>
                            updateUnidade({ ...u, status: e.target.value as UnitStatus })
                          }
                          className="text-xs border border-slate-200 rounded px-2 py-1 bg-white"
                        >
                          <option value="ocupado">Ocupado</option>
                          <option value="vago">Vago</option>
                          <option value="inadimplente">Inadimplente</option>
                          <option value="reforma">Em reforma</option>
                        </select>
                      ) : (
                        <UnitStatusText status={u.status} />
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setHistoryUnit(u)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 border border-blue-200 rounded-lg hover:bg-blue-50 whitespace-nowrap"
                      >
                        <BarChart3 className="w-3.5 h-3.5" />
                        Histórico
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Novo Bloco */}
      <Modal
        open={isBlocoModalOpen}
        onClose={() => setIsBlocoModalOpen(false)}
        title="Cadastrar Novo Bloco"
        maxWidth="md"
      >
        <form onSubmit={handleSaveBloco} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Condomínio *</label>
            <select
              value={blocoForm.condominioId}
              onChange={(e) => setBlocoForm({ ...blocoForm, condominioId: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              {db.condominios.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nome do bloco / torre *
            </label>
            <input
              required
              type="text"
              value={blocoForm.nome}
              onChange={(e) => setBlocoForm({ ...blocoForm, nome: e.target.value })}
              placeholder="Ex: Torre C · Cedro"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Quantidade de andares
            </label>
            <input
              type="number"
              min={1}
              value={blocoForm.andarTotal}
              onChange={(e) => setBlocoForm({ ...blocoForm, andarTotal: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setIsBlocoModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
            >
              Cadastrar Bloco
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Nova Unidade */}
      <Modal
        open={isUnitModalOpen}
        onClose={() => setIsUnitModalOpen(false)}
        title="Cadastrar Nova Unidade"
        maxWidth="lg"
      >
        <form onSubmit={handleSaveUnit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Condomínio *</label>
              <select
                value={unitForm.condominioId}
                onChange={(e) => {
                  const cid = e.target.value;
                  const firstBloco = db.blocos.find((b) => b.condominioId === cid);
                  setUnitForm({ ...unitForm, condominioId: cid, blocoId: firstBloco?.id || '' });
                }}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {db.condominios.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Bloco *</label>
              <select
                required
                value={unitForm.blocoId}
                onChange={(e) => setUnitForm({ ...unitForm, blocoId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {db.blocos
                  .filter((b) => b.condominioId === unitForm.condominioId)
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.nome}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Número da unidade *
              </label>
              <input
                required
                type="text"
                value={unitForm.numero}
                onChange={(e) => setUnitForm({ ...unitForm, numero: e.target.value })}
                placeholder="Ex: 109"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Qtd. de moradores
              </label>
              <input
                type="number"
                min={0}
                value={unitForm.qtdMoradores}
                onChange={(e) =>
                  setUnitForm({ ...unitForm, qtdMoradores: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg tabular-nums"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Responsável / Proprietário *
              </label>
              <input
                required
                type="text"
                value={unitForm.responsavelNome}
                onChange={(e) => setUnitForm({ ...unitForm, responsavelNome: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">E-mail</label>
              <input
                type="email"
                value={unitForm.responsavelEmail}
                onChange={(e) => setUnitForm({ ...unitForm, responsavelEmail: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Telefone</label>
              <input
                type="text"
                value={unitForm.responsavelTelefone}
                onChange={(e) =>
                  setUnitForm({ ...unitForm, responsavelTelefone: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setIsUnitModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
            >
              Salvar Unidade
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Histórico de Consumo da Unidade */}
      <Modal
        open={Boolean(historyUnit)}
        onClose={() => setHistoryUnit(null)}
        title={
          historyUnit
            ? `Histórico de Consumo · Unidade ${historyUnit.numero}`
            : 'Histórico de Consumo'
        }
        subtitle={
          historyUnit
            ? `${condoMap.get(historyUnit.condominioId)} · ${blocoMap.get(historyUnit.blocoId)} · ${historyUnit.responsavelNome}`
            : undefined
        }
      >
        {historyUnit && (
          <div className="space-y-5">
            {unitHistoryReadings.length > 0 ? (
              <>
                <MonthlyConsumptionChart
                  height={180}
                  data={unitHistoryReadings.map((r) => ({
                    label: formatPeriodLabel(r.periodoReferencia),
                    consumoM3: r.consumoCalculado || 0,
                  }))}
                />
                <table className="w-full text-sm border border-slate-200 rounded-lg overflow-hidden">
                  <thead className="bg-slate-50 text-xs text-slate-500">
                    <tr>
                      <th className="text-left px-4 py-2.5">Período</th>
                      <th className="text-right px-4 py-2.5">Leitura Ant.</th>
                      <th className="text-right px-4 py-2.5">Leitura Atual</th>
                      <th className="text-right px-4 py-2.5">Consumo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {unitHistoryReadings.map((r) => (
                      <tr key={r.id}>
                        <td className="px-4 py-2.5">{formatPeriodLabel(r.periodoReferencia)}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                          {r.leituraAnterior}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                          {r.leituraAtual}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-blue-700">
                          {r.consumoCalculado} m³
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            ) : (
              <div className="py-8 text-center text-sm text-slate-500">
                Ainda não há leituras concluídas registradas para esta unidade.
              </div>
            )}
          </div>
        )}
      </Modal>

      <AuditLogPanel
        modulos={['Blocos e Unidades']}
        title="Log de Auditoria — Blocos e Unidades"
      />
    </div>
  );
}
