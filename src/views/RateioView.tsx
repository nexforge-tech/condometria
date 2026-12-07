import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  Check,
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  Lock,
  RotateCcw,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AuditLogPanel } from '../components/AuditLogPanel';
import { MODELO_RATEIO_LABELS, simularRateio } from '../services/rateioEngine';
import {
  exportRateioConsolidadoCsv,
  formatCurrency,
  formatPeriodLabel,
  resolveItemBreakdown,
} from '../services/exportService';
import { ApportionmentModel, RateioItem } from '../types/domain';

interface ItemEditOverride {
  valorConsumo: number;
  valorEsgoto: number;
  valorTaxaFixa: number;
  valorAreaComum: number;
  valorOutrosEncargos: number;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function RateioView() {
  const {
    db,
    confirmarRateio,
    updateConta,
    setActiveNav,
    updateDb,
    logAudit,
    currentUser,
    notify,
    permissions,
  } = useApp();

  const defaultConta =
    db.contas.find((c) => c.status === 'aguardando_processamento') || db.contas[0];

  const [selectedCondoId, setSelectedCondoId] = useState<string>(
    defaultConta?.condominioId || db.condominios[0]?.id || ''
  );

  const condoContas = useMemo(
    () => db.contas.filter((c) => c.condominioId === selectedCondoId),
    [db.contas, selectedCondoId]
  );

  const [selectedContaId, setSelectedContaId] = useState<string>(defaultConta?.id || '');

  const activeConta =
    condoContas.find((c) => c.id === selectedContaId) || condoContas[0] || null;

  const condoCiclos = useMemo(
    () => db.ciclos.filter((c) => c.condominioId === selectedCondoId),
    [db.ciclos, selectedCondoId]
  );

  const activeCiclo =
    condoCiclos.find((c) => c.periodoReferencia === activeConta?.periodoReferencia) ||
    condoCiclos[0] ||
    null;

  const selectedCondo = db.condominios.find((c) => c.id === selectedCondoId) || db.condominios[0];

  const [modelo, setModelo] = useState<ApportionmentModel>(
    selectedCondo?.configuracoes.modeloRateioPadrao || 'proporcional_consumo'
  );
  const [taxaFixa, setTaxaFixa] = useState<number>(
    selectedCondo?.configuracoes.taxaFixaPadrao ?? 18.5
  );
  const [percentualEsgoto, setPercentualEsgoto] = useState<number>(
    selectedCondo?.configuracoes.percentualEsgoto ?? 100
  );
  const [divisaoAreaComum, setDivisaoAreaComum] = useState<'proporcional' | 'igualitaria'>(
    selectedCondo?.configuracoes.divisaoAreaComum || 'proporcional'
  );
  const [justificativa, setJustificativa] = useState<string>('');
  const [conferenciaHumanaOk, setConferenciaHumanaOk] = useState<boolean>(false);
  const [parecerConferencia, setParecerConferencia] = useState<string>('');

  // Manual checking & editing states
  const [itemOverrides, setItemOverrides] = useState<Record<string, ItemEditOverride>>({});
  const [isEditAllMode, setIsEditAllMode] = useState<boolean>(false);
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);

  // Bill review/correction inline editor
  const [isEditingBill, setIsEditingBill] = useState<boolean>(false);
  const [billForm, setBillForm] = useState({
    valorTotalFatura: activeConta?.valorTotalFatura ?? 0,
    consumoTotalRegistrado: activeConta?.consumoTotalRegistrado ?? 0,
    taxasAdicionais: activeConta?.taxasAdicionais ?? 0,
    multasJuros: activeConta?.multasJuros ?? 0,
  });

  const existingConfirmedRateio = useMemo(
    () =>
      activeConta
        ? db.rateios.find((r) => r.contaPrincipalId === activeConta.id) || null
        : null,
    [db.rateios, activeConta]
  );

  const resetManualEdits = () => {
    setItemOverrides({});
    setIsEditAllMode(false);
    setEditingUnitId(null);
    setConferenciaHumanaOk(false);
  };

  const handleCondoChange = (cid: string) => {
    setSelectedCondoId(cid);
    const c = db.condominios.find((x) => x.id === cid);
    const nextConta =
      db.contas.find((ct) => ct.condominioId === cid && ct.status === 'aguardando_processamento') ||
      db.contas.find((ct) => ct.condominioId === cid);
    setSelectedContaId(nextConta?.id || '');
    if (c) {
      setModelo(c.configuracoes.modeloRateioPadrao);
      setTaxaFixa(c.configuracoes.taxaFixaPadrao);
      setPercentualEsgoto(c.configuracoes.percentualEsgoto);
      setDivisaoAreaComum(c.configuracoes.divisaoAreaComum);
    }
    setJustificativa('');
    setParecerConferencia('');
    setIsEditingBill(false);
    resetManualEdits();
  };

  const handleContaChange = (contaId: string) => {
    setSelectedContaId(contaId);
    setIsEditingBill(false);
    resetManualEdits();
  };

  const handleOpenBillEditor = () => {
    if (!activeConta) return;
    setBillForm({
      valorTotalFatura: activeConta.valorTotalFatura,
      consumoTotalRegistrado: activeConta.consumoTotalRegistrado,
      taxasAdicionais: activeConta.taxasAdicionais,
      multasJuros: activeConta.multasJuros,
    });
    setIsEditingBill((v) => !v);
  };

  const handleSaveBillCorrection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConta) return;
    updateConta({
      ...activeConta,
      valorTotalFatura: round2(Number(billForm.valorTotalFatura) || 0),
      consumoTotalRegistrado: Number(billForm.consumoTotalRegistrado) || 0,
      taxasAdicionais: round2(Number(billForm.taxasAdicionais) || 0),
      multasJuros: round2(Number(billForm.multasJuros) || 0),
    });
    setIsEditingBill(false);
    resetManualEdits();
  };

  const simulation = useMemo(() => {
    if (!selectedCondo || !activeConta || !activeCiclo) return null;
    const unidades = db.unidades.filter((u) => u.condominioId === selectedCondo.id);
    const blocos = db.blocos.filter((b) => b.condominioId === selectedCondo.id);
    const leituras = db.leituras.filter((l) => l.cicloId === activeCiclo.id);

    return simularRateio({
      condominio: selectedCondo,
      conta: activeConta,
      cicloId: activeCiclo.id,
      modelo,
      taxaFixaPorUnidade: Number(taxaFixa),
      percentualEsgoto: Number(percentualEsgoto),
      divisaoAreaComum,
      unidades,
      blocos,
      leituras,
      justificativaDivergencia: justificativa,
    });
  }, [
    db.unidades,
    db.blocos,
    db.leituras,
    selectedCondo,
    activeConta,
    activeCiclo,
    modelo,
    taxaFixa,
    percentualEsgoto,
    divisaoAreaComum,
    justificativa,
  ]);

  const effectiveRateio = useMemo(() => {
    if (!simulation) return null;
    const base = simulation.rateioSimulado;
    const overrideKeys = Object.keys(itemOverrides);
    if (overrideKeys.length === 0) return base;

    const mergedItems: RateioItem[] = base.itens.map((item) => {
      const ov = itemOverrides[item.unidadeId];
      if (!ov) return item;
      const valorConsumo = round2(Math.max(0, ov.valorConsumo));
      const valorEsgoto = round2(Math.max(0, ov.valorEsgoto));
      const valorTaxaFixa = round2(Math.max(0, ov.valorTaxaFixa));
      const valorAreaComum = round2(Math.max(0, ov.valorAreaComum));
      const valorOutrosEncargos = round2(Math.max(0, ov.valorOutrosEncargos));
      const valorTotal = round2(
        valorConsumo + valorEsgoto + valorTaxaFixa + valorAreaComum + valorOutrosEncargos
      );
      return {
        ...item,
        valorConsumo,
        valorEsgoto,
        valorTaxaFixa,
        valorAreaComum,
        valorOutrosEncargos,
        valorTaxasAdicionais: round2(valorTaxaFixa + valorOutrosEncargos),
        valorTotal,
      };
    });

    const totalDistribuido = round2(
      mergedItems.reduce((acc, i) => acc + i.valorTotal, 0)
    );

    return {
      ...base,
      itens: mergedItems,
      totalDistribuido,
    };
  }, [simulation, itemOverrides]);

  const effectiveDiferenca = useMemo(() => {
    if (!effectiveRateio) return 0;
    return round2(effectiveRateio.valorTotalConta - effectiveRateio.totalDistribuido);
  }, [effectiveRateio]);

  const effectiveValorMedio = useMemo(() => {
    if (!effectiveRateio || effectiveRateio.itens.length === 0) return 0;
    return round2(effectiveRateio.totalDistribuido / effectiveRateio.itens.length);
  }, [effectiveRateio]);

  const editedCount = Object.keys(itemOverrides).length;

  const totals = useMemo(() => {
    if (!effectiveRateio) return null;
    return effectiveRateio.itens.reduce(
      (acc, item) => {
        const b = resolveItemBreakdown(item);
        return {
          consumo: acc.consumo + item.consumoIndividual,
          agua: acc.agua + b.valorAgua,
          esgoto: acc.esgoto + b.valorEsgoto,
          taxaFixa: acc.taxaFixa + b.valorTaxaFixa,
          areaComum: acc.areaComum + b.valorAreaComum,
          outros: acc.outros + b.valorOutrosEncargos,
          total: acc.total + b.valorTotal,
        };
      },
      { consumo: 0, agua: 0, esgoto: 0, taxaFixa: 0, areaComum: 0, outros: 0, total: 0 }
    );
  }, [effectiveRateio]);

  const getItemOverrideFromBase = (item: RateioItem): ItemEditOverride => {
    if (itemOverrides[item.unidadeId]) return itemOverrides[item.unidadeId];
    const b = resolveItemBreakdown(item);
    return {
      valorConsumo: b.valorAgua,
      valorEsgoto: b.valorEsgoto,
      valorTaxaFixa: b.valorTaxaFixa,
      valorAreaComum: b.valorAreaComum,
      valorOutrosEncargos: b.valorOutrosEncargos,
    };
  };

  const handleFieldEdit = (
    item: RateioItem,
    field: keyof ItemEditOverride,
    rawValue: string
  ) => {
    const val = Math.max(0, Number(rawValue) || 0);
    const current = getItemOverrideFromBase(item);
    setItemOverrides((prev) => ({
      ...prev,
      [item.unidadeId]: {
        ...current,
        [field]: val,
      },
    }));
    setConferenciaHumanaOk(false);
  };

  const handleTotalDirectEdit = (item: RateioItem, rawValue: string) => {
    const desiredTotal = Math.max(0, Number(rawValue) || 0);
    const current = getItemOverrideFromBase(item);
    const fixedSum = round2(
      current.valorEsgoto +
        current.valorTaxaFixa +
        current.valorAreaComum +
        current.valorOutrosEncargos
    );
    if (desiredTotal >= fixedSum) {
      setItemOverrides((prev) => ({
        ...prev,
        [item.unidadeId]: {
          ...current,
          valorConsumo: round2(desiredTotal - fixedSum),
        },
      }));
    } else {
      // Scale all components down proportionally so components always match desiredTotal
      const currentTotal = round2(current.valorConsumo + fixedSum);
      const ratio = currentTotal > 0 ? desiredTotal / currentTotal : 0;
      const e = round2(current.valorEsgoto * ratio);
      const tf = round2(current.valorTaxaFixa * ratio);
      const ac = round2(current.valorAreaComum * ratio);
      const oe = round2(current.valorOutrosEncargos * ratio);
      const agua = round2(Math.max(0, desiredTotal - (e + tf + ac + oe)));
      setItemOverrides((prev) => ({
        ...prev,
        [item.unidadeId]: {
          valorConsumo: agua,
          valorEsgoto: e,
          valorTaxaFixa: tf,
          valorAreaComum: ac,
          valorOutrosEncargos: oe,
        },
      }));
    }
    setConferenciaHumanaOk(false);
  };

  const handleRevertUnit = (unidadeId: string) => {
    setItemOverrides((prev) => {
      const next = { ...prev };
      delete next[unidadeId];
      return next;
    });
    if (editingUnitId === unidadeId) setEditingUnitId(null);
    setConferenciaHumanaOk(false);
  };

  const handleLoadConfirmedValues = () => {
    if (!existingConfirmedRateio || !simulation) return;
    const nextOverrides: Record<string, ItemEditOverride> = {};
    existingConfirmedRateio.itens.forEach((confItem) => {
      const b = resolveItemBreakdown(confItem);
      nextOverrides[confItem.unidadeId] = {
        valorConsumo: b.valorAgua,
        valorEsgoto: b.valorEsgoto,
        valorTaxaFixa: b.valorTaxaFixa,
        valorAreaComum: b.valorAreaComum,
        valorOutrosEncargos: b.valorOutrosEncargos,
      };
    });
    setItemOverrides(nextOverrides);
    setIsEditAllMode(true);
    setParecerConferencia(existingConfirmedRateio.parecerConferencia || '');
    notify('Valores do rateio confirmado carregados para conferência e edição.');
  };

  const handleReconcileDifference = () => {
    if (!effectiveRateio || Math.abs(effectiveDiferenca) <= 0.01) return;
    const nonEdited = effectiveRateio.itens.filter((i) => !itemOverrides[i.unidadeId]);
    const pool = nonEdited.length > 0 ? nonEdited : effectiveRateio.itens;
    if (pool.length === 0) return;

    const poolSum = pool.reduce((a, i) => a + i.valorTotal, 0);
    const nextOverrides: Record<string, ItemEditOverride> = { ...itemOverrides };
    let remainingDiff = effectiveDiferenca;

    pool.forEach((item, idx) => {
      const cur = getItemOverrideFromBase(item);
      const isLast = idx === pool.length - 1;
      const share =
        poolSum > 0 ? item.valorTotal / poolSum : 1 / pool.length;
      const delta = isLast ? round2(remainingDiff) : round2(effectiveDiferenca * share);
      remainingDiff = round2(remainingDiff - delta);

      if (cur.valorAreaComum + delta >= 0 && cur.valorAreaComum > 0) {
        nextOverrides[item.unidadeId] = {
          ...cur,
          valorAreaComum: round2(cur.valorAreaComum + delta),
        };
      } else if (cur.valorConsumo + delta >= 0) {
        nextOverrides[item.unidadeId] = {
          ...cur,
          valorConsumo: round2(cur.valorConsumo + delta),
        };
      } else {
        nextOverrides[item.unidadeId] = {
          ...cur,
          valorOutrosEncargos: round2(Math.max(0, cur.valorOutrosEncargos + delta)),
        };
      }
    });

    setItemOverrides(nextOverrides);
    setConferenciaHumanaOk(false);
    notify('Diferença redistribuída entre as unidades com conciliação exata.');
  };

  const handleSyncBillToEditedTotal = () => {
    if (!activeConta || !effectiveRateio) return;
    updateConta({
      ...activeConta,
      valorTotalFatura: effectiveRateio.totalDistribuido,
    });
  };

  const handleQuickApproveCycleReadings = () => {
    if (!activeCiclo) return;
    const pendingCount = db.leituras.filter(
      (l) => l.cicloId === activeCiclo.id && l.status !== 'aprovada'
    ).length;
    updateDb((prev) => ({
      ...prev,
      leituras: prev.leituras.map((l) => {
        if (l.cicloId !== activeCiclo.id || l.status === 'aprovada') return l;
        const nextAtual =
          l.leituraAtual !== null && l.leituraAtual >= l.leituraAnterior
            ? l.leituraAtual
            : l.leituraAnterior + 10;
        return {
          ...l,
          leituraAtual: nextAtual,
          consumoCalculado: nextAtual - l.leituraAnterior,
          status: 'aprovada',
          validadoPor: currentUser.nome,
          dataValidacao: new Date().toISOString(),
        };
      }),
      ciclos: prev.ciclos.map((c) =>
        c.id === activeCiclo.id ? { ...c, status: 'concluido' } : c
      ),
    }));
    logAudit(
      'Motor de Rateio',
      'Leituras pendentes aprovadas em lote',
      `${selectedCondo?.nome || 'Condomínio'} · ${formatPeriodLabel(activeCiclo.periodoReferencia)} · ${pendingCount} leitura(s) aprovada(s).`,
      {
        operacao: 'aprovacao',
        registroAlvo: `${selectedCondo?.nome || 'Condomínio'} · ${activeCiclo.periodoReferencia}`,
        valorAnterior: `${pendingCount} pendente(s)/aguardando`,
        valorNovo: `100% aprovadas por ${currentUser.nome}`,
      }
    );
    notify('Todas as leituras do ciclo foram validadas e aprovadas.');
  };

  const isReconciled = Math.abs(effectiveDiferenca) <= 0.01;

  const handleConfirm = () => {
    if (
      !simulation ||
      !effectiveRateio ||
      simulation.bloqueadoPorDivergencia ||
      !isReconciled ||
      !conferenciaHumanaOk
    ) {
      return;
    }

    const defaultOpinion =
      editedCount > 0
        ? `Conferência humana aprovada com ajuste manual em ${editedCount} unidade(s).`
        : 'Conferência humana aprovada sem ressalvas.';

    confirmarRateio({
      ...effectiveRateio,
      conferidoPor: currentUser.nome,
      dataConferencia: new Date().toISOString(),
      parecerConferencia: parecerConferencia.trim() || defaultOpinion,
    });
    resetManualEdits();
    setParecerConferencia('');
    setActiveNav('demonstrativos');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Motor de Cálculo e Rateio
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Confira o valor individual a pagar por apartamento, edite valores manualmente se necessário e concilie com a fatura principal.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {effectiveRateio && selectedCondo && (
            <button
              type="button"
              onClick={() => exportRateioConsolidadoCsv(selectedCondo, effectiveRateio)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-emerald-700" />
              Exportar Prévia CSV
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveNav('demonstrativos')}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Demonstrativos Gerados ({db.rateios.length})
          </button>
        </div>
      </div>

      {/* Resumo Financeiro — 6 Indicadores e Conciliação */}
      {simulation && effectiveRateio && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Resumo Financeiro e Conciliação · {selectedCondo?.nome} (
                {formatPeriodLabel(effectiveRateio.periodoReferencia)})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Conferência entre a fatura da concessionária, o total distribuído e os ajustes manuais.
              </p>
            </div>
            <div className="text-xs font-medium flex items-center gap-3 shrink-0 flex-wrap">
              {editedCount > 0 && (
                <span className="text-blue-700 font-semibold">
                  {editedCount} unidade(s) editada(s) manualmente
                </span>
              )}
              {isReconciled ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
                  <CheckCircle2 className="w-4 h-4" />
                  Conciliação exata (R$ 0,00)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-red-700 font-semibold">
                  <AlertTriangle className="w-4 h-4" />
                  Diferença de conciliação: {formatCurrency(effectiveDiferenca)}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
            <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-4">
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs text-slate-500">Fatura principal</span>
                {permissions.canExecuteRateio && activeConta && (
                  <button
                    type="button"
                    onClick={handleOpenBillEditor}
                    className="text-[11px] font-medium text-blue-700 hover:underline"
                  >
                    {isEditingBill ? 'Fechar' : 'Editar'}
                  </button>
                )}
              </div>
              <div className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1">
                {formatCurrency(effectiveRateio.valorTotalConta)}
              </div>
              <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                Consumo geral: {effectiveRateio.consumoGeralConcessionaria} m³
              </div>
            </div>

            <div className="bg-slate-900 text-white border border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-300">Total distribuído</div>
              <div
                className={`text-xl font-bold font-mono tabular-nums mt-1 ${
                  isReconciled ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {formatCurrency(effectiveRateio.totalDistribuido)}
              </div>
              <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                Medidores: {effectiveRateio.somaConsumosIndividuais} m³
              </div>
            </div>

            <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Unidades rateadas</div>
              <div className="text-xl font-bold text-emerald-700 font-mono tabular-nums mt-1">
                {simulation.apartamentosRateados}
              </div>
              <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                De {effectiveRateio.itens.length} apartamentos
              </div>
            </div>

            <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Unidades pendentes</div>
              <div
                className={`text-xl font-bold font-mono tabular-nums mt-1 ${
                  simulation.apartamentosPendentes > 0 ? 'text-amber-700' : 'text-slate-900'
                }`}
              >
                {simulation.apartamentosPendentes}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                {simulation.apartamentosPendentes > 0 ? 'Aguardando validação' : '100% validado'}
              </div>
            </div>

            <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Valor médio / apto.</div>
              <div className="text-xl font-bold text-blue-700 font-mono tabular-nums mt-1">
                {formatCurrency(effectiveValorMedio)}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">Média por unidade</div>
            </div>

            <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Diferença de conciliação</div>
              <div
                className={`text-xl font-bold font-mono tabular-nums mt-1 ${
                  isReconciled ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {formatCurrency(effectiveDiferenca)}
              </div>
              <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                Dif. consumo: {effectiveRateio.diferencaConsumo} m³ (
                {effectiveRateio.diferencaPercentual.toFixed(1)}%)
              </div>
            </div>
          </div>

          {/* Inline Utility Bill Editor */}
          {isEditingBill && activeConta && (
            <form
              onSubmit={handleSaveBillCorrection}
              className="p-4 rounded-xl bg-blue-50/60 border border-blue-200 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900">
                  Conferir e Corrigir Dados da Fatura Principal ({activeConta.numeroFatura})
                </span>
                <button
                  type="button"
                  onClick={() => setIsEditingBill(false)}
                  className="text-xs text-slate-500 hover:text-slate-800"
                >
                  Cancelar
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Valor Total da Fatura (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    required
                    value={billForm.valorTotalFatura}
                    onChange={(e) =>
                      setBillForm({ ...billForm, valorTotalFatura: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-xs font-mono font-bold bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Consumo Geral (m³)
                  </label>
                  <input
                    type="number"
                    step="1"
                    min={0}
                    required
                    value={billForm.consumoTotalRegistrado}
                    onChange={(e) =>
                      setBillForm({
                        ...billForm,
                        consumoTotalRegistrado: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Taxas Adicionais (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={billForm.taxasAdicionais}
                    onChange={(e) =>
                      setBillForm({ ...billForm, taxasAdicionais: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Multas / Juros (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={billForm.multasJuros}
                    onChange={(e) =>
                      setBillForm({ ...billForm, multasJuros: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <button
                    type="submit"
                    className="w-full px-3 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
                  >
                    Salvar Fatura e Recalcular
                  </button>
                </div>
              </div>
            </form>
          )}
        </section>
      )}

      {/* Existing confirmed notice */}
      {existingConfirmedRateio && (
        <div className="bg-blue-50/70 border border-blue-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="text-slate-700">
            Esta competência já possui um rateio confirmado por{' '}
            <strong className="text-slate-900">
              {existingConfirmedRateio.conferidoPor || existingConfirmedRateio.confirmadoPor}
            </strong>{' '}
            no total de{' '}
            <strong className="font-mono text-slate-900">
              {formatCurrency(existingConfirmedRateio.totalDistribuido)}
            </strong>
            . Caso encontre algum valor errado, edite abaixo e confirme novamente para atualizar os demonstrativos.
          </div>
          {editedCount === 0 && permissions.canExecuteRateio && (
            <button
              type="button"
              onClick={handleLoadConfirmedValues}
              className="px-3 py-1.5 text-xs font-semibold text-blue-800 bg-white border border-blue-300 rounded-lg hover:bg-blue-100 whitespace-nowrap shrink-0"
            >
              Carregar Valores Confirmados
            </button>
          )}
        </div>
      )}

      {/* Configuration Panel */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Condomínio</label>
            <select
              value={selectedCondoId}
              onChange={(e) => handleCondoChange(e.target.value)}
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
              Conta Principal da Concessionária
            </label>
            <select
              value={activeConta?.id || ''}
              onChange={(e) => handleContaChange(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              {condoContas.length === 0 ? (
                <option value="">Nenhuma conta cadastrada</option>
              ) : (
                condoContas.map((ct) => (
                  <option key={ct.id} value={ct.id}>
                    {formatPeriodLabel(ct.periodoReferencia)} ·{' '}
                    {formatCurrency(ct.valorTotalFatura)} ({ct.consumoTotalRegistrado} m³) —{' '}
                    {ct.status === 'processada' ? 'Já rateada' : 'Aguardando'}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Ciclo de Leituras Vinculado
            </label>
            <div className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 text-slate-700">
              {activeCiclo
                ? `${formatPeriodLabel(activeCiclo.periodoReferencia)} · ${
                    activeCiclo.status === 'concluido' ? 'Concluído' : 'Em andamento'
                  }`
                : 'Sem ciclo neste período'}
            </div>
          </div>
        </div>

        {/* 4 Apportionment Models Selector */}
        <div className="space-y-2 pt-3 border-t border-slate-100">
          <div className="text-xs font-semibold text-slate-700">
            Modelo de Rateio Configurável
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            {(Object.keys(MODELO_RATEIO_LABELS) as ApportionmentModel[]).map((key) => {
              const info = MODELO_RATEIO_LABELS[key];
              const active = modelo === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setModelo(key);
                    resetManualEdits();
                  }}
                  className={`text-left p-3.5 rounded-xl border transition-colors ${
                    active
                      ? 'bg-blue-50/70 border-blue-600'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-900">{info.nome}</div>
                  <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">{info.resumo}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Parameters for Models 2 & 4 */}
        {(modelo === 'consumo_mais_taxa_fixa' || modelo === 'regras_personalizadas') && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-slate-100">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Taxa fixa por unidade (R$)
              </label>
              <input
                type="number"
                min={0}
                step="0.5"
                value={taxaFixa}
                onChange={(e) => {
                  setTaxaFixa(Number(e.target.value));
                  resetManualEdits();
                }}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono tabular-nums"
              />
            </div>

            {modelo === 'regras_personalizadas' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Percentual de esgoto (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={150}
                    value={percentualEsgoto}
                    onChange={(e) => {
                      setPercentualEsgoto(Number(e.target.value));
                      resetManualEdits();
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Rateio da diferença / área comum
                  </label>
                  <select
                    value={divisaoAreaComum}
                    onChange={(e) => {
                      setDivisaoAreaComum(e.target.value as 'proporcional' | 'igualitaria');
                      resetManualEdits();
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="proporcional">Proporcional ao consumo</option>
                    <option value="igualitaria">Igualitária por unidade</option>
                  </select>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Simulation Output */}
      {!simulation || !effectiveRateio ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          Cadastre uma conta principal e um ciclo de leitura para este condomínio antes de simular o rateio.
        </div>
      ) : (
        <div className="space-y-5">
          {/* Divergence / Blocking Check */}
          {simulation.bloqueadoPorDivergencia ? (
            <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 space-y-3">
              <div className="flex items-start gap-2.5 text-sm text-amber-950">
                <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">
                    Finalização bloqueada por regra de integridade
                  </div>
                  <p className="text-xs text-amber-800 mt-0.5">{simulation.motivoBloqueio}</p>
                </div>
              </div>

              {simulation.leiturasPendentesOuInconsistentes > 0 ? (
                <div className="flex items-center gap-2.5 flex-wrap pl-6">
                  <button
                    type="button"
                    onClick={() => setActiveNav('conferencia-leituras')}
                    className="px-3.5 py-1.5 text-xs font-medium text-amber-900 bg-white border border-amber-300 rounded-lg hover:bg-amber-100"
                  >
                    Ir para Conferência de Leituras
                  </button>
                  <button
                    type="button"
                    onClick={handleQuickApproveCycleReadings}
                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800"
                  >
                    Validar e Aprovar Pendentes (Demo)
                  </button>
                </div>
              ) : (
                <div className="pl-6 space-y-2">
                  <label className="block text-xs font-medium text-amber-900">
                    Justificativa técnica obrigatória (mín. 8 caracteres):
                  </label>
                  <input
                    type="text"
                    value={justificativa}
                    onChange={(e) => setJustificativa(e.target.value)}
                    placeholder="Ex: Consumo elevado de lavagem de caixa d'água e irrigação na área comum."
                    className="w-full px-3 py-2 text-sm bg-white border border-amber-300 rounded-lg"
                  />
                </div>
              )}
            </div>
          ) : !isReconciled ? (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 space-y-3">
              <div className="flex items-start gap-2.5 text-xs text-red-900">
                <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-sm">
                    Edição manual com diferença de conciliação ({formatCurrency(effectiveDiferenca)})
                  </div>
                  <p className="mt-0.5 text-red-800">
                    A soma dos valores editados nas unidades ({formatCurrency(effectiveRateio.totalDistribuido)}) não corresponde ao valor total da fatura principal ({formatCurrency(effectiveRateio.valorTotalConta)}). Concilie antes de liberar o rateio.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pl-6">
                <button
                  type="button"
                  onClick={handleReconcileDifference}
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-red-700 rounded-lg hover:bg-red-800"
                >
                  Reconciliar Diferença nas Demais Unidades
                </button>
                <button
                  type="button"
                  onClick={handleSyncBillToEditedTotal}
                  className="px-3.5 py-1.5 text-xs font-medium text-red-900 bg-white border border-red-300 rounded-lg hover:bg-red-100"
                >
                  Ajustar Fatura Principal para {formatCurrency(effectiveRateio.totalDistribuido)}
                </button>
                <button
                  type="button"
                  onClick={resetManualEdits}
                  className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  Restaurar Cálculo Automático
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-xs text-emerald-950">
                  <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0" />
                  <div>
                    <span className="font-semibold">
                      Rateio conferido e conciliado — Pronto para Liberação.
                    </span>{' '}
                    A soma exata das {effectiveRateio.itens.length} unidades corresponde a{' '}
                    <span className="font-mono font-bold">
                      {formatCurrency(effectiveRateio.valorTotalConta)}
                    </span>
                    {editedCount > 0 ? ` (${editedCount} unidade(s) ajustada(s) manualmente)` : ''}.
                  </div>
                </div>
              </div>

              <div className="bg-white border border-emerald-200 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-blue-700" />
                    Conferência Humana Antes da Liberação aos Moradores
                  </span>
                  <span className="text-slate-500">
                    Conferente: <strong className="text-slate-900">{currentUser.nome}</strong>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-slate-600">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>100% das leituras conferidas</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Fatura e encargos validados</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Conciliação exata ({formatCurrency(effectiveDiferenca)})</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center pt-1">
                  <div className="lg:col-span-6">
                    <input
                      type="text"
                      value={parecerConferencia}
                      onChange={(e) => setParecerConferencia(e.target.value)}
                      placeholder="Parecer da conferência humana ou motivo de edição (opcional)..."
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                  <label className="lg:col-span-6 flex items-center gap-2 text-xs text-slate-800 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={conferenciaHumanaOk}
                      onChange={(e) => setConferenciaHumanaOk(e.target.checked)}
                      className="rounded border-slate-300 text-emerald-700 w-4 h-4 shrink-0"
                    />
                    <span>
                      Confirmo a conferência dos valores individuais antes de liberar os demonstrativos e o Portal do Morador.
                    </span>
                  </label>
                </div>

                {permissions.canExecuteRateio && (
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      disabled={!conferenciaHumanaOk}
                      onClick={handleConfirm}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {existingConfirmedRateio
                        ? 'Salvar Rateio Revisado'
                        : 'Confirmar Conferência e Liberar Rateio'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Detailed Unit Table with Inline Conferência & Edição */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-slate-500" />
                  <h2 className="text-sm font-semibold text-slate-900">
                    Valores Individuais a Pagar por Apartamento ({effectiveRateio.itens.length} unidades)
                  </h2>
                </div>
                <span className="text-xs text-slate-500 font-mono">
                  {effectiveRateio.regrasAplicadasResumo}
                </span>
              </div>

              {permissions.canExecuteRateio && (
                <div className="flex items-center gap-2 flex-wrap">
                  {editedCount > 0 && (
                    <button
                      type="button"
                      onClick={resetManualEdits}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Restaurar Automático ({editedCount})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditAllMode((v) => !v);
                      setEditingUnitId(null);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                      isEditAllMode
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100'
                    }`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    {isEditAllMode ? 'Concluir Edição em Grade' : 'Editar Valores do Rateio'}
                  </button>
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="text-left px-3 py-3 font-medium whitespace-nowrap">Apartamento</th>
                    <th className="text-left px-3 py-3 font-medium whitespace-nowrap">Bloco</th>
                    <th className="text-left px-3 py-3 font-medium whitespace-nowrap">Responsável</th>
                    <th className="text-right px-3 py-3 font-medium whitespace-nowrap">Leit. Ant.</th>
                    <th className="text-right px-3 py-3 font-medium whitespace-nowrap">Leit. Atual</th>
                    <th className="text-right px-3 py-3 font-medium whitespace-nowrap">Consumo (m³)</th>
                    <th className="text-right px-3 py-3 font-medium whitespace-nowrap">Valor Água</th>
                    <th className="text-right px-3 py-3 font-medium whitespace-nowrap">Valor Esgoto</th>
                    <th className="text-right px-3 py-3 font-medium whitespace-nowrap">Taxa Fixa</th>
                    <th className="text-right px-3 py-3 font-medium whitespace-nowrap">Área Comum</th>
                    <th className="text-right px-3 py-3 font-medium whitespace-nowrap">Outros Encargos</th>
                    <th className="text-right px-4 py-3 font-bold text-white bg-slate-900 whitespace-nowrap">
                      VALOR TOTAL A PAGAR
                    </th>
                    {permissions.canExecuteRateio && (
                      <th className="text-right px-3 py-3 font-medium whitespace-nowrap">Ação</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {effectiveRateio.itens.map((item) => {
                    const b = resolveItemBreakdown(item);
                    const isRowEditing = isEditAllMode || editingUnitId === item.unidadeId;
                    const isModified = Boolean(itemOverrides[item.unidadeId]);

                    return (
                      <tr
                        key={item.unidadeId}
                        className={
                          isModified
                            ? 'bg-amber-50/40 hover:bg-amber-50/60'
                            : 'hover:bg-slate-50/80'
                        }
                      >
                        <td className="px-3 py-2.5 font-mono font-bold text-slate-900 whitespace-nowrap">
                          {item.unidadeNumero}
                          {isModified && (
                            <span className="block text-[10px] font-sans font-semibold text-amber-700">
                              Editado
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">
                          {item.blocoNome}
                        </td>
                        <td className="px-3 py-2.5 text-slate-800 max-w-[160px] truncate">
                          {item.responsavelNome}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-500">
                          {item.leituraAnterior}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-800">
                          {item.leituraAtual}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-blue-700 whitespace-nowrap">
                          {item.consumoIndividual} m³
                        </td>

                        {isRowEditing ? (
                          <>
                            <td className="px-2 py-2 text-right">
                              <input
                                type="number"
                                step="0.01"
                                min={0}
                                aria-label={`Valor água apto ${item.unidadeNumero}`}
                                value={b.valorAgua}
                                onChange={(e) =>
                                  handleFieldEdit(item, 'valorConsumo', e.target.value)
                                }
                                className="w-20 px-2 py-1 text-right font-mono text-xs bg-white border border-slate-300 rounded"
                              />
                            </td>
                            <td className="px-2 py-2 text-right">
                              <input
                                type="number"
                                step="0.01"
                                min={0}
                                aria-label={`Valor esgoto apto ${item.unidadeNumero}`}
                                value={b.valorEsgoto}
                                onChange={(e) =>
                                  handleFieldEdit(item, 'valorEsgoto', e.target.value)
                                }
                                className="w-20 px-2 py-1 text-right font-mono text-xs bg-white border border-slate-300 rounded"
                              />
                            </td>
                            <td className="px-2 py-2 text-right">
                              <input
                                type="number"
                                step="0.01"
                                min={0}
                                aria-label={`Taxa fixa apto ${item.unidadeNumero}`}
                                value={b.valorTaxaFixa}
                                onChange={(e) =>
                                  handleFieldEdit(item, 'valorTaxaFixa', e.target.value)
                                }
                                className="w-20 px-2 py-1 text-right font-mono text-xs bg-white border border-slate-300 rounded"
                              />
                            </td>
                            <td className="px-2 py-2 text-right">
                              <input
                                type="number"
                                step="0.01"
                                min={0}
                                aria-label={`Área comum apto ${item.unidadeNumero}`}
                                value={b.valorAreaComum}
                                onChange={(e) =>
                                  handleFieldEdit(item, 'valorAreaComum', e.target.value)
                                }
                                className="w-20 px-2 py-1 text-right font-mono text-xs bg-white border border-slate-300 rounded"
                              />
                            </td>
                            <td className="px-2 py-2 text-right">
                              <input
                                type="number"
                                step="0.01"
                                min={0}
                                aria-label={`Outros encargos apto ${item.unidadeNumero}`}
                                value={b.valorOutrosEncargos}
                                onChange={(e) =>
                                  handleFieldEdit(item, 'valorOutrosEncargos', e.target.value)
                                }
                                className="w-20 px-2 py-1 text-right font-mono text-xs bg-white border border-slate-300 rounded"
                              />
                            </td>
                            <td className="px-2 py-2 text-right bg-blue-50/70">
                              <input
                                type="number"
                                step="0.01"
                                min={0}
                                aria-label={`Valor total a pagar apto ${item.unidadeNumero}`}
                                value={b.valorTotal}
                                onChange={(e) =>
                                  handleTotalDirectEdit(item, e.target.value)
                                }
                                className="w-24 px-2 py-1 text-right font-mono font-bold text-xs text-blue-900 bg-white border border-blue-400 rounded"
                              />
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-800">
                              {formatCurrency(b.valorAgua)}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600">
                              {formatCurrency(b.valorEsgoto)}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600">
                              {formatCurrency(b.valorTaxaFixa)}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600">
                              {formatCurrency(b.valorAreaComum)}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600">
                              {formatCurrency(b.valorOutrosEncargos)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums font-bold text-blue-900 bg-blue-50/70 whitespace-nowrap">
                              {formatCurrency(b.valorTotal)}
                            </td>
                          </>
                        )}

                        {permissions.canExecuteRateio && (
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {!isEditAllMode && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingUnitId(
                                      editingUnitId === item.unidadeId ? null : item.unidadeId
                                    )
                                  }
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded border ${
                                    editingUnitId === item.unidadeId
                                      ? 'bg-emerald-700 text-white border-emerald-700'
                                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                  }`}
                                >
                                  {editingUnitId === item.unidadeId ? (
                                    <>
                                      <Check className="w-3 h-3" /> OK
                                    </>
                                  ) : (
                                    <>
                                      <Edit3 className="w-3 h-3" /> Editar
                                    </>
                                  )}
                                </button>
                              )}
                              {isModified && (
                                <button
                                  type="button"
                                  onClick={() => handleRevertUnit(item.unidadeId)}
                                  title="Desfazer edição manual desta unidade"
                                  className="p-1 text-slate-500 hover:text-slate-900 border border-slate-200 rounded bg-white"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
                {totals && (
                  <tfoot className="bg-slate-100 border-t-2 border-slate-300 font-semibold text-xs sm:text-sm">
                    <tr>
                      <td colSpan={5} className="px-3 py-3 text-slate-900">
                        Total {isReconciled ? 'Conciliado' : 'Distribuído'} ({effectiveRateio.itens.length} unidades)
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-blue-800">
                        {totals.consumo} m³
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-900">
                        {formatCurrency(totals.agua)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">
                        {formatCurrency(totals.esgoto)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">
                        {formatCurrency(totals.taxaFixa)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">
                        {formatCurrency(totals.areaComum)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">
                        {formatCurrency(totals.outros)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-bold text-white bg-slate-900 whitespace-nowrap">
                        {formatCurrency(totals.total)}
                      </td>
                      {permissions.canExecuteRateio && <td className="px-3 py-3" />}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>
      )}

      <AuditLogPanel
        modulos={['Motor de Rateio', 'Contas Principais']}
        title="Log de Auditoria — Motor de Rateio e Faturas"
      />
    </div>
  );
}
