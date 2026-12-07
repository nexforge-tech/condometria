import React, { useMemo, useState } from 'react';
import { Droplets, Flame, Gauge, History, Plus, RefreshCw, Search, Zap } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Modal } from '../components/Modal';
import { AuditLogPanel } from '../components/AuditLogPanel';
import { MeterStatusText } from '../components/StatusIndicator';
import { Medidor, MeterStatus, MeterType } from '../types/domain';

const METER_TYPE_LABEL: Record<MeterType, string> = {
  hidrometro: 'Hidrômetro (Água)',
  energia: 'Medidor de Energia (kWh)',
  gas: 'Medidor de Gás (m³)',
  outro: 'Outro Dispositivo',
};

export function MedidoresView() {
  const { db, addMedidor, substituirMedidor, permissions } = useApp();

  const [condoFilter, setCondoFilter] = useState('todos');
  const [typeFilter, setTypeFilter] = useState<'todos' | MeterType>('todos');
  const [search, setSearch] = useState('');

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [replaceTarget, setReplaceTarget] = useState<Medidor | null>(null);
  const [historyTarget, setHistoryTarget] = useState<Medidor | null>(null);

  const [form, setForm] = useState({
    codigoIdentificacao: '',
    numeroSerie: '',
    tipo: 'hidrometro' as MeterType,
    tipoCustomizado: '',
    condominioId: db.condominios[0]?.id || '',
    blocoId: db.blocos[0]?.id || '',
    unidadeId: db.unidades[0]?.id || '',
    dataInstalacao: '2026-11-26',
    leituraInicial: 0,
    ultimaLeitura: 0,
    status: 'ativo' as MeterStatus,
  });

  const [replaceForm, setReplaceForm] = useState({
    novoCodigo: '',
    novoNumeroSerie: '',
    leituraFinalAnterior: 0,
    leituraInicialNovo: 0,
    dataSubstituicao: '2026-11-26',
    motivo: 'Substituição preventiva / visor danificado',
  });

  const condoMap = new Map(db.condominios.map((c) => [c.id, c.nome]));
  const blocoMap = new Map(db.blocos.map((b) => [b.id, b.nome]));
  const unitMap = new Map(db.unidades.map((u) => [u.id, u.numero]));

  const filteredMeters = useMemo(() => {
    return db.medidores.filter((m) => {
      const matchCondo = condoFilter === 'todos' || m.condominioId === condoFilter;
      const matchType = typeFilter === 'todos' || m.tipo === typeFilter;
      const unitNum = unitMap.get(m.unidadeId) || '';
      const matchSearch =
        m.codigoIdentificacao.toLowerCase().includes(search.toLowerCase()) ||
        m.numeroSerie.toLowerCase().includes(search.toLowerCase()) ||
        unitNum.toLowerCase().includes(search.toLowerCase());
      return matchCondo && matchType && matchSearch;
    });
  }, [db.medidores, condoFilter, typeFilter, search]);

  const handleCreateMeter = (e: React.FormEvent) => {
    e.preventDefault();
    addMedidor({
      ...form,
      leituraInicial: Number(form.leituraInicial),
      ultimaLeitura: Number(form.leituraInicial),
    });
    setIsAddOpen(false);
    setForm({ ...form, codigoIdentificacao: '', numeroSerie: '' });
  };

  const handleOpenReplace = (m: Medidor) => {
    setReplaceTarget(m);
    setReplaceForm({
      novoCodigo: `${m.codigoIdentificacao}-N`,
      novoNumeroSerie: `${Math.floor(10000000 + Math.random() * 89999999)}`,
      leituraFinalAnterior: m.ultimaLeitura,
      leituraInicialNovo: 0,
      dataSubstituicao: '2026-11-26',
      motivo: 'Troca por desgaste ou calibração metrológica',
    });
  };

  const handleSubmitReplace = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replaceTarget) return;
    substituirMedidor({
      medidorAtualId: replaceTarget.id,
      novoCodigo: replaceForm.novoCodigo,
      novoNumeroSerie: replaceForm.novoNumeroSerie,
      leituraFinalAnterior: Number(replaceForm.leituraFinalAnterior),
      leituraInicialNovo: Number(replaceForm.leituraInicialNovo),
      dataSubstituicao: replaceForm.dataSubstituicao,
      motivo: replaceForm.motivo,
    });
    setReplaceTarget(null);
  };

  const renderTypeIcon = (tipo: MeterType) => {
    if (tipo === 'hidrometro') return <Droplets className="w-4 h-4 text-blue-600 shrink-0" />;
    if (tipo === 'energia') return <Zap className="w-4 h-4 text-amber-600 shrink-0" />;
    if (tipo === 'gas') return <Flame className="w-4 h-4 text-orange-600 shrink-0" />;
    return <Gauge className="w-4 h-4 text-slate-600 shrink-0" />;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Cadastro de Medidores
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Controle hidrômetros, medidores de energia, gás e registre substituições preservando o histórico.
          </p>
        </div>

        {permissions.canManageMeters && (
          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Novo Medidor
          </button>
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
            placeholder="Buscar código, série ou unidade..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>
        <select
          value={condoFilter}
          onChange={(e) => setCondoFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
        >
          <option value="todos">Todos os condomínios</option>
          {db.condominios.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'todos' | MeterType)}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
        >
          <option value="todos">Todos os tipos de medidor</option>
          <option value="hidrometro">Hidrômetro</option>
          <option value="energia">Energia elétrica</option>
          <option value="gas">Gás</option>
          <option value="outro">Outros configuráveis</option>
        </select>
      </div>

      {/* Meters Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="text-left px-5 py-3 font-medium">Código</th>
                <th className="text-left px-5 py-3 font-medium">Tipo</th>
                <th className="text-left px-5 py-3 font-medium">Condomínio / Unidade</th>
                <th className="text-left px-5 py-3 font-medium">Instalação</th>
                <th className="text-right px-5 py-3 font-medium">Leitura Inicial</th>
                <th className="text-right px-5 py-3 font-medium">Última Leitura</th>
                <th className="text-left px-5 py-3 font-medium">Status</th>
                <th className="text-right px-5 py-3 font-medium">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredMeters.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3">
                    <div className="font-mono font-semibold text-slate-900">
                      {m.codigoIdentificacao}
                    </div>
                    <div className="font-mono text-[11px] text-slate-400">
                      Série {m.numeroSerie}
                    </div>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2 text-slate-700">
                      {renderTypeIcon(m.tipo)}
                      <span>
                        {m.tipo === 'outro' && m.tipoCustomizado
                          ? m.tipoCustomizado
                          : METER_TYPE_LABEL[m.tipo]}
                      </span>
                    </div>
                  </td>
                  <td className="px-5 py-3">
                    <div className="text-slate-800">{condoMap.get(m.condominioId)}</div>
                    <div className="text-xs text-slate-500">
                      {blocoMap.get(m.blocoId)} · Unid. {unitMap.get(m.unidadeId)}
                    </div>
                  </td>
                  <td className="px-5 py-3 text-xs font-mono text-slate-500">
                    {new Date(m.dataInstalacao).toLocaleDateString('pt-BR')}
                  </td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-500">
                    {m.leituraInicial}
                  </td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {m.ultimaLeitura}
                  </td>
                  <td className="px-5 py-3">
                    <MeterStatusText status={m.status} />
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      {m.historicoSubstituicoes.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setHistoryTarget(m)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                        >
                          <History className="w-3.5 h-3.5" />
                          Trocas ({m.historicoSubstituicoes.length})
                        </button>
                      )}
                      {permissions.canManageMeters && m.status === 'ativo' && (
                        <button
                          type="button"
                          onClick={() => handleOpenReplace(m)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 border border-blue-200 rounded-lg hover:bg-blue-50 whitespace-nowrap"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Substituir
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Novo Medidor */}
      <Modal
        open={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title="Cadastrar Novo Medidor"
        subtitle="Vincule hidrômetros, medidores de energia, gás ou dispositivos customizáveis."
      >
        <form onSubmit={handleCreateMeter} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Código de identificação *
              </label>
              <input
                required
                type="text"
                value={form.codigoIdentificacao}
                onChange={(e) => setForm({ ...form, codigoIdentificacao: e.target.value })}
                placeholder="Ex: HID-PA-109"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Número de série *
              </label>
              <input
                required
                type="text"
                value={form.numeroSerie}
                onChange={(e) => setForm({ ...form, numeroSerie: e.target.value })}
                placeholder="Ex: 21909988"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tipo de medidor *
              </label>
              <select
                value={form.tipo}
                onChange={(e) => setForm({ ...form, tipo: e.target.value as MeterType })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="hidrometro">Hidrômetro</option>
                <option value="energia">Medidor de energia elétrica</option>
                <option value="gas">Medidor de gás</option>
                <option value="outro">Outro (configurável)</option>
              </select>
            </div>
            {form.tipo === 'outro' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nome do tipo configurável *
                </label>
                <input
                  required
                  type="text"
                  value={form.tipoCustomizado}
                  onChange={(e) => setForm({ ...form, tipoCustomizado: e.target.value })}
                  placeholder="Ex: Água Quente Solar"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Condomínio *</label>
              <select
                value={form.condominioId}
                onChange={(e) => {
                  const cid = e.target.value;
                  const b = db.blocos.find((x) => x.condominioId === cid);
                  const u = db.unidades.find((x) => x.condominioId === cid);
                  setForm({
                    ...form,
                    condominioId: cid,
                    blocoId: b?.id || '',
                    unidadeId: u?.id || '',
                  });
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
              <label className="block text-xs font-medium text-slate-700 mb-1">Unidade *</label>
              <select
                required
                value={form.unidadeId}
                onChange={(e) => {
                  const u = db.unidades.find((x) => x.id === e.target.value);
                  setForm({
                    ...form,
                    unidadeId: e.target.value,
                    blocoId: u?.blocoId || form.blocoId,
                  });
                }}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {db.unidades
                  .filter((u) => u.condominioId === form.condominioId)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      Unid. {u.numero} ({u.responsavelNome})
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Data de instalação
              </label>
              <input
                type="date"
                value={form.dataInstalacao}
                onChange={(e) => setForm({ ...form, dataInstalacao: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Leitura inicial
              </label>
              <input
                type="number"
                min={0}
                value={form.leituraInicial}
                onChange={(e) => setForm({ ...form, leituraInicial: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setIsAddOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
            >
              Salvar Medidor
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Substituir Medidor */}
      <Modal
        open={Boolean(replaceTarget)}
        onClose={() => setReplaceTarget(null)}
        title="Substituir Medidor"
        subtitle="O medidor anterior será encerrado com sua leitura final e todo o histórico será preservado."
      >
        {replaceTarget && (
          <form onSubmit={handleSubmitReplace} className="space-y-4">
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
              <div className="font-semibold text-slate-900">
                Equipamento Atual: {replaceTarget.codigoIdentificacao} (Série {replaceTarget.numeroSerie})
              </div>
              <div className="text-slate-600">
                Unidade {unitMap.get(replaceTarget.unidadeId)} · Última leitura registrada:{' '}
                <span className="font-mono font-semibold">{replaceTarget.ultimaLeitura}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Leitura final do medidor antigo *
                </label>
                <input
                  required
                  type="number"
                  value={replaceForm.leituraFinalAnterior}
                  onChange={(e) =>
                    setReplaceForm({
                      ...replaceForm,
                      leituraFinalAnterior: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Data da substituição *
                </label>
                <input
                  required
                  type="date"
                  value={replaceForm.dataSubstituicao}
                  onChange={(e) =>
                    setReplaceForm({ ...replaceForm, dataSubstituicao: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Código do novo medidor *
                </label>
                <input
                  required
                  type="text"
                  value={replaceForm.novoCodigo}
                  onChange={(e) => setReplaceForm({ ...replaceForm, novoCodigo: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Número de série novo *
                </label>
                <input
                  required
                  type="text"
                  value={replaceForm.novoNumeroSerie}
                  onChange={(e) =>
                    setReplaceForm({ ...replaceForm, novoNumeroSerie: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Leitura inicial do novo medidor *
                </label>
                <input
                  required
                  type="number"
                  min={0}
                  value={replaceForm.leituraInicialNovo}
                  onChange={(e) =>
                    setReplaceForm({
                      ...replaceForm,
                      leituraInicialNovo: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Motivo da troca *
                </label>
                <input
                  required
                  type="text"
                  value={replaceForm.motivo}
                  onChange={(e) => setReplaceForm({ ...replaceForm, motivo: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setReplaceTarget(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
              >
                Confirmar Substituição
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal: Histórico de Substituições */}
      <Modal
        open={Boolean(historyTarget)}
        onClose={() => setHistoryTarget(null)}
        title="Histórico de Substituições do Medidor"
        subtitle={historyTarget?.codigoIdentificacao}
      >
        {historyTarget && (
          <div className="space-y-3">
            {historyTarget.historicoSubstituicoes.map((h) => (
              <div key={h.id} className="p-4 rounded-lg border border-slate-200 bg-slate-50 text-xs">
                <div className="flex items-center justify-between font-semibold text-slate-900">
                  <span>Medidor anterior: {h.codigoAnterior} (Série {h.numeroSerieAnterior})</span>
                  <span className="font-mono text-slate-500">
                    {new Date(h.dataSubstituicao).toLocaleDateString('pt-BR')}
                  </span>
                </div>
                <div className="text-slate-600 mt-1">
                  Leitura final registrada: <span className="font-mono font-semibold">{h.leituraFinalAnterior}</span>
                </div>
                <div className="text-slate-500 mt-1">Motivo: {h.motivo}</div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <AuditLogPanel
        modulos={['Medidores']}
        title="Log de Auditoria — Medidores"
      />
    </div>
  );
}
