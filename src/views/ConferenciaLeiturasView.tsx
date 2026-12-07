import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calculator,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Loader2,
  RotateCcw,
  ScanLine,
  Search,
  SunMedium,
  UserCheck,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AuditLogPanel } from '../components/AuditLogPanel';
import { ReadingStatusText } from '../components/StatusIndicator';
import { simulateMeterPhotoOCR } from '../services/aiSimulationService';
import { formatPeriodLabel } from '../services/exportService';
import { Leitura, MeterType } from '../types/domain';

type QueueFilter = 'fila' | 'inconsistencia' | 'aprovada' | 'todas';

function getUnitSuffix(tipo?: MeterType): string {
  if (tipo === 'energia') return 'kWh';
  return 'm³';
}

export function ConferenciaLeiturasView() {
  const {
    db,
    currentUser,
    updateLeitura,
    approveReadingsBatch,
    setActiveNav,
    notify,
  } = useApp();

  const [selectedCondoId, setSelectedCondoId] = useState<string>('todos');
  const [selectedPeriod, setSelectedPeriod] = useState<string>('2026-11');
  const [queueFilter, setQueueFilter] = useState<QueueFilter>('fila');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedReadingId, setSelectedReadingId] = useState<string>('');

  // Side-by-side editor & image inspection state
  const [editedValue, setEditedValue] = useState<string>('');
  const [reviewNote, setReviewNote] = useState<string>('');
  const [zoomed, setZoomed] = useState<boolean>(false);
  const [enhanceContrast, setEnhanceContrast] = useState<boolean>(false);
  const [reanalyzing, setReanalyzing] = useState<boolean>(false);
  const [showBatchConfirm, setShowBatchConfirm] = useState<boolean>(false);

  const condoMap = useMemo(
    () => new Map(db.condominios.map((c) => [c.id, c])),
    [db.condominios]
  );
  const unitMap = useMemo(
    () => new Map(db.unidades.map((u) => [u.id, u])),
    [db.unidades]
  );
  const blocoMap = useMemo(
    () => new Map(db.blocos.map((b) => [b.id, b.nome])),
    [db.blocos]
  );
  const meterMap = useMemo(
    () => new Map(db.medidores.map((m) => [m.id, m])),
    [db.medidores]
  );
  const userMap = useMemo(
    () => new Map(db.usuarios.map((u) => [u.id, u])),
    [db.usuarios]
  );

  const availablePeriods = useMemo(() => {
    const periods = Array.from(new Set(db.leituras.map((l) => l.periodoReferencia)));
    return periods.sort((a, b) => b.localeCompare(a));
  }, [db.leituras]);

  // All readings that have been captured (not pending field visit)
  const capturedReadings = useMemo(() => {
    return db.leituras.filter((l) => {
      if (l.status === 'pendente') return false;
      if (selectedCondoId !== 'todos' && l.condominioId !== selectedCondoId) return false;
      if (selectedPeriod !== 'todos' && l.periodoReferencia !== selectedPeriod) return false;
      return true;
    });
  }, [db.leituras, selectedCondoId, selectedPeriod]);

  const kpis = useMemo(() => {
    const aguardando = capturedReadings.filter(
      (l) => l.status === 'aguardando_validacao' || l.status === 'realizada'
    ).length;
    const inconsistencias = capturedReadings.filter(
      (l) =>
        l.status === 'inconsistencia' ||
        (l.analiseIA && l.analiseIA.confiancaPercentual < 85)
    ).length;
    const aprovadas = capturedReadings.filter((l) => l.status === 'aprovada').length;
    const aprovadasComIA = capturedReadings.filter(
      (l) => l.status === 'aprovada' && l.analiseIA
    );
    const semEdicao = aprovadasComIA.filter(
      (l) => l.leituraAtual === l.analiseIA?.numeracaoIdentificada
    ).length;
    const precisaoPct =
      aprovadasComIA.length > 0 ? Math.round((semEdicao / aprovadasComIA.length) * 100) : 100;

    return { aguardando, inconsistencias, aprovadas, precisaoPct };
  }, [capturedReadings]);

  const highConfidenceQueueIds = useMemo(() => {
    return capturedReadings
      .filter(
        (l) =>
          (l.status === 'aguardando_validacao' || l.status === 'realizada') &&
          l.analiseIA &&
          l.analiseIA.confiancaPercentual >= 95 &&
          !l.analiseIA.alertaInconsistencia &&
          (l.leituraAtual ?? l.analiseIA.numeracaoIdentificada) >= l.leituraAnterior
      )
      .map((l) => l.id);
  }, [capturedReadings]);

  const filteredReadings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = capturedReadings.filter((l) => {
      if (queueFilter === 'fila') {
        if (
          l.status !== 'aguardando_validacao' &&
          l.status !== 'realizada' &&
          l.status !== 'inconsistencia'
        ) {
          return false;
        }
      } else if (queueFilter === 'inconsistencia') {
        if (l.status !== 'inconsistencia') return false;
      } else if (queueFilter === 'aprovada') {
        if (l.status !== 'aprovada') return false;
      }

      if (!q) return true;
      const unit = unitMap.get(l.unidadeId);
      const meter = meterMap.get(l.medidorId);
      const condo = condoMap.get(l.condominioId);
      return (
        (unit?.numero || '').toLowerCase().includes(q) ||
        (unit?.responsavelNome || '').toLowerCase().includes(q) ||
        (meter?.codigoIdentificacao || '').toLowerCase().includes(q) ||
        (condo?.nome || '').toLowerCase().includes(q)
      );
    });

    // Prioritize inconsistencies and low-confidence readings first
    const priorityScore = (l: Leitura) => {
      if (l.status === 'inconsistencia') return 0;
      if (
        (l.status === 'aguardando_validacao' || l.status === 'realizada') &&
        l.analiseIA &&
        l.analiseIA.confiancaPercentual < 85
      ) {
        return 1;
      }
      if (l.status === 'aguardando_validacao' || l.status === 'realizada') return 2;
      return 3;
    };

    return [...list].sort((a, b) => priorityScore(a) - priorityScore(b));
  }, [capturedReadings, queueFilter, searchQuery, unitMap, meterMap, condoMap]);

  // Keep selected item synced with filtered list
  useEffect(() => {
    if (filteredReadings.length === 0) {
      setSelectedReadingId('');
      return;
    }
    const stillExists = filteredReadings.some((r) => r.id === selectedReadingId);
    if (!stillExists) {
      setSelectedReadingId(filteredReadings[0].id);
    }
  }, [filteredReadings, selectedReadingId]);

  const activeReading = useMemo(
    () => filteredReadings.find((r) => r.id === selectedReadingId) || filteredReadings[0] || null,
    [filteredReadings, selectedReadingId]
  );

  // Sync editor inputs whenever selected reading changes
  useEffect(() => {
    if (!activeReading) return;
    const initialVal =
      activeReading.leituraAtual ??
      activeReading.analiseIA?.numeracaoIdentificada ??
      activeReading.leituraAnterior;
    setEditedValue(String(initialVal));
    setReviewNote(activeReading.observacaoConferencia || '');
    setZoomed(false);
    setEnhanceContrast(false);
  }, [activeReading?.id]);

  const activeIndex = activeReading
    ? filteredReadings.findIndex((r) => r.id === activeReading.id)
    : -1;

  const advanceToNext = (handledId: string) => {
    const remaining = filteredReadings.filter((r) => r.id !== handledId);
    if (remaining.length > 0) {
      setSelectedReadingId(remaining[0].id);
    }
  };

  const handleRerunAI = async () => {
    if (!activeReading) return;
    setReanalyzing(true);
    const meter = meterMap.get(activeReading.medidorId);
    const nextAnalysis = await simulateMeterPhotoOCR({
      leituraAnterior: activeReading.leituraAnterior,
      tipoMedidor: meter?.tipo || 'hidrometro',
      fileName: activeReading.fotoNome,
    });
    updateLeitura({
      ...activeReading,
      analiseIA: nextAnalysis,
      leituraAtual: nextAnalysis.numeracaoIdentificada,
      consumoCalculado:
        nextAnalysis.numeracaoIdentificada >= activeReading.leituraAnterior
          ? nextAnalysis.numeracaoIdentificada - activeReading.leituraAnterior
          : 0,
    });
    setEditedValue(String(nextAnalysis.numeracaoIdentificada));
    setReanalyzing(false);
    notify(
      `OCR reprocessado: ${nextAnalysis.numeracaoIdentificada} (${nextAnalysis.confiancaPercentual}% de confiança).`
    );
  };

  const handleApproveReading = () => {
    if (!activeReading) return;
    const parsed = Number(editedValue);
    if (!Number.isFinite(parsed) || parsed < 0) {
      notify('Informe um valor numérico válido para confirmar a leitura.');
      return;
    }

    const aiDetected = activeReading.analiseIA?.numeracaoIdentificada;
    const wasEdited = aiDetected !== undefined && parsed !== aiDetected;
    const consumo = parsed >= activeReading.leituraAnterior ? parsed - activeReading.leituraAnterior : 0;
    const unit = unitMap.get(activeReading.unidadeId);

    updateLeitura({
      ...activeReading,
      leituraAtual: parsed,
      consumoCalculado: consumo,
      status: 'aprovada',
      validadoPor: currentUser.nome,
      dataValidacao: new Date().toISOString(),
      observacaoConferencia:
        reviewNote.trim() ||
        (wasEdited
          ? `Valor ajustado pelo gestor na conferência (IA: ${aiDetected} → Confirmado: ${parsed}).`
          : 'Foto original conferida com o valor detectado pela IA e aprovada.'),
    });

    notify(
      `Unid. ${unit?.numero} ${wasEdited ? 'editada e aprovada' : 'aprovada'} por ${currentUser.nome}.`
    );
    advanceToNext(activeReading.id);
  };

  const handleFlagInconsistency = () => {
    if (!activeReading) return;
    const parsed = Number(editedValue);
    const safeVal = Number.isFinite(parsed) ? parsed : activeReading.leituraAnterior;
    const consumo = safeVal >= activeReading.leituraAnterior ? safeVal - activeReading.leituraAnterior : 0;
    const unit = unitMap.get(activeReading.unidadeId);

    updateLeitura({
      ...activeReading,
      leituraAtual: safeVal,
      consumoCalculado: consumo,
      status: 'inconsistencia',
      validadoPor: currentUser.nome,
      dataValidacao: new Date().toISOString(),
      observacaoConferencia:
        reviewNote.trim() || 'Inconsistência registrada pelo gestor durante a conferência.',
    });

    notify(`Unid. ${unit?.numero} marcada com inconsistência.`);
    advanceToNext(activeReading.id);
  };

  const handleRequestNewPhoto = () => {
    if (!activeReading) return;
    const unit = unitMap.get(activeReading.unidadeId);
    updateLeitura({
      ...activeReading,
      leituraAtual: null,
      consumoCalculado: null,
      status: 'pendente',
      validadoPor: currentUser.nome,
      dataValidacao: new Date().toISOString(),
      observacaoConferencia:
        reviewNote.trim() ||
        'Nova fotografia solicitada pelo gestor: imagem anterior sem nitidez suficiente.',
    });

    notify(`Unid. ${unit?.numero} devolvida ao técnico para nova fotografia.`);
    advanceToNext(activeReading.id);
  };

  const numericEdited = Number(editedValue);
  const isValidNumber = editedValue.trim() !== '' && Number.isFinite(numericEdited);
  const activeUnit = activeReading ? unitMap.get(activeReading.unidadeId) : undefined;
  const activeCondo = activeReading ? condoMap.get(activeReading.condominioId) : undefined;
  const activeMeter = activeReading ? meterMap.get(activeReading.medidorId) : undefined;
  const activeTech = activeReading ? userMap.get(activeReading.tecnicoId) : undefined;
  const unitSuffix = getUnitSuffix(activeMeter?.tipo);

  const aiValue = activeReading?.analiseIA?.numeracaoIdentificada ?? activeReading?.leituraAtual;
  const isEditedVsAI =
    isValidNumber && aiValue !== null && aiValue !== undefined && numericEdited !== aiValue;
  const isLowerThanPrevious =
    isValidNumber && activeReading ? numericEdited < activeReading.leituraAnterior : false;
  const computedConsumption =
    isValidNumber && activeReading ? numericEdited - activeReading.leituraAnterior : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Conferência de Leituras
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Revise a fotografia original do medidor lado a lado com o valor detectado pela IA, edite se necessário e confirme antes de liberar para o rateio.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => setActiveNav('leituras')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Ciclos de Leitura
          </button>
          <button
            type="button"
            onClick={() => setActiveNav('rateio')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <Calculator className="w-3.5 h-3.5" />
            Ir para Motor de Rateio
          </button>
        </div>
      </div>

      {/* Top KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Aguardando Conferência</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">
            {kpis.aguardando}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Leituras capturadas pela IA pendentes de aprovação
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Alertas / Baixa Confiança</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-red-700 mt-1">
            {kpis.inconsistencias}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Inconsistências ou OCR abaixo de 85%
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Confirmadas no Sistema</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            {kpis.aprovadas}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Prontas para composição do rateio
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Acurácia IA Confirmada</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {kpis.precisaoPct}%
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Leituras aprovadas sem ajuste manual
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={selectedCondoId}
              onChange={(e) => setSelectedCondoId(e.target.value)}
              className="px-3 py-2 text-xs font-medium border border-slate-200 rounded-lg bg-white text-slate-800"
            >
              <option value="todos">Todos os condomínios</option>
              {db.condominios.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>

            <select
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value)}
              className="px-3 py-2 text-xs font-medium border border-slate-200 rounded-lg bg-white text-slate-800"
            >
              <option value="todos">Todas as competências</option>
              {availablePeriods.map((p) => (
                <option key={p} value={p}>
                  {formatPeriodLabel(p)}
                </option>
              ))}
            </select>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar unidade, medidor ou morador..."
                className="pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg w-60"
              />
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {(
              [
                ['fila', `Fila de Conferência (${kpis.aguardando + capturedReadings.filter((l) => l.status === 'inconsistencia').length})`],
                ['inconsistencia', 'Inconsistências'],
                ['aprovada', 'Confirmadas'],
                ['todas', 'Todas'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setQueueFilter(val)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  queueFilter === val
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* High-confidence batch helper */}
        {highConfidenceQueueIds.length > 1 && (
          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <span className="text-slate-600">
              Há <strong className="text-slate-900">{highConfidenceQueueIds.length} leitura(s)</strong> com confiança de IA ≥ 95% e sem alertas de inconsistência.
            </span>
            {showBatchConfirm ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowBatchConfirm(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    approveReadingsBatch(highConfidenceQueueIds);
                    setShowBatchConfirm(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Confirmar Aprovação em Lote ({highConfidenceQueueIds.length})
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowBatchConfirm(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Aprovar Leituras ≥ 95% em Lote
              </button>
            )}
          </div>
        )}
      </div>

      {/* Main Split Workspace */}
      {filteredReadings.length === 0 || !activeReading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
          <h2 className="text-base font-semibold text-slate-900">
            {queueFilter === 'fila'
              ? 'Todas as leituras capturadas foram conferidas!'
              : 'Nenhuma leitura encontrada para os filtros selecionados.'}
          </h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {queueFilter === 'fila'
              ? 'Não há leituras da IA aguardando validação humana nesta competência. Você já pode prosseguir para o fechamento no Motor de Rateio.'
              : 'Altere os filtros acima ou selecione a aba "Todas" para consultar o histórico de leituras validadas.'}
          </p>
          <div className="flex items-center justify-center gap-2 pt-2">
            {queueFilter !== 'todas' && (
              <button
                type="button"
                onClick={() => setQueueFilter('todas')}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Ver Todas as Leituras
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveNav('rateio')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
            >
              <Calculator className="w-3.5 h-3.5" />
              Abrir Motor de Rateio
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left Column: Reading Queue */}
          <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <span className="text-xs font-semibold text-slate-800">
                Fila de Validação ({filteredReadings.length})
              </span>
              <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                {activeIndex + 1} de {filteredReadings.length}
              </span>
            </div>

            <div className="divide-y divide-slate-100 max-h-[640px] overflow-y-auto">
              {filteredReadings.map((item) => {
                const u = unitMap.get(item.unidadeId);
                const c = condoMap.get(item.condominioId);
                const m = meterMap.get(item.medidorId);
                const isSelected = item.id === activeReading.id;
                const conf = item.analiseIA?.confiancaPercentual;
                const detected = item.analiseIA?.numeracaoIdentificada ?? item.leituraAtual;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedReadingId(item.id)}
                    className={`w-full text-left px-4 py-3 transition-colors flex items-start justify-between gap-3 ${
                      isSelected
                        ? 'bg-blue-50/90 ring-1 ring-inset ring-blue-300'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold text-slate-900">
                          Unid. {u?.numero}
                        </span>
                        <span className="text-[11px] text-slate-400">·</span>
                        <span className="text-xs text-slate-600 truncate">
                          {blocoMap.get(item.blocoId)}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {c?.nome} · {m?.codigoIdentificacao}
                      </div>
                      <div className="pt-0.5">
                        <ReadingStatusText status={item.status} />
                      </div>
                    </div>

                    <div className="text-right shrink-0 space-y-1">
                      <div className="font-mono text-sm font-bold tabular-nums text-slate-900">
                        {detected ?? '—'} {getUnitSuffix(m?.tipo)}
                      </div>
                      {conf !== undefined && (
                        <div
                          className={`text-[11px] font-mono tabular-nums font-semibold ${
                            conf >= 85 ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          IA {conf}%
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Workspace: Side-by-side Photo & AI Detection Validation */}
          <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
            {/* Workspace Header */}
            <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-base font-bold text-slate-900">
                    Unidade {activeUnit?.numero} · {blocoMap.get(activeReading.blocoId)}
                  </h2>
                  <ReadingStatusText status={activeReading.status} />
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {activeCondo?.nome} · Medidor <span className="font-mono">{activeMeter?.codigoIdentificacao}</span> · Responsável: {activeUnit?.responsavelNome}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={activeIndex <= 0}
                  onClick={() => {
                    if (activeIndex > 0) setSelectedReadingId(filteredReadings[activeIndex - 1].id);
                  }}
                  aria-label="Unidade anterior"
                  className="p-2 text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={activeIndex < 0 || activeIndex >= filteredReadings.length - 1}
                  onClick={() => {
                    if (activeIndex < filteredReadings.length - 1) {
                      setSelectedReadingId(filteredReadings[activeIndex + 1].id);
                    }
                  }}
                  aria-label="Próxima unidade"
                  className="p-2 text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Side-by-side Content */}
            <div className="p-5 grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* LEFT: Original Meter Photo */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800 uppercase tracking-wide">
                    Foto Original do Medidor
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEnhanceContrast((v) => !v)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors ${
                        enhanceContrast
                          ? 'bg-blue-700 text-white border-blue-700'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <SunMedium className="w-3.5 h-3.5" />
                      Realce
                    </button>
                    <button
                      type="button"
                      onClick={() => setZoomed((z) => !z)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors ${
                        zoomed
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {zoomed ? (
                        <>
                          <ZoomOut className="w-3.5 h-3.5" /> 1x
                        </>
                      ) : (
                        <>
                          <ZoomIn className="w-3.5 h-3.5" /> Ampliar
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div
                  onClick={() => setZoomed((z) => !z)}
                  className="aspect-[4/3] bg-slate-950 rounded-xl overflow-hidden border border-slate-200 relative flex items-center justify-center cursor-zoom-in"
                >
                  {activeReading.fotoUrl ? (
                    <img
                      src={activeReading.fotoUrl}
                      alt={`Foto do medidor unidade ${activeUnit?.numero}`}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover transition-transform duration-200 ${
                        zoomed ? 'scale-150 cursor-zoom-out' : 'scale-100'
                      } ${enhanceContrast ? 'contrast-125 brightness-110' : ''}`}
                    />
                  ) : (
                    <div className="text-center text-slate-400 p-6">
                      <Camera className="w-10 h-10 mx-auto mb-2 opacity-60" />
                      <p className="text-xs">Sem imagem anexada a esta leitura.</p>
                    </div>
                  )}

                  {reanalyzing && (
                    <div className="absolute inset-0 bg-slate-950/75 flex flex-col items-center justify-center text-white gap-2">
                      <Loader2 className="w-6 h-6 animate-spin text-blue-400" />
                      <span className="text-xs font-medium">Reprocessando OCR por IA...</span>
                    </div>
                  )}
                </div>

                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs space-y-1.5">
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Arquivo:</span>
                    <span className="font-mono text-slate-800 truncate max-w-[200px]">
                      {activeReading.fotoNome || 'captura-campo.jpg'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Coletado por:</span>
                    <span className="font-medium text-slate-800">{activeTech?.nome || 'Técnico'}</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Data da captura:</span>
                    <span className="font-mono tabular-nums text-slate-800">
                      {activeReading.dataLeitura
                        ? new Date(activeReading.dataLeitura).toLocaleString('pt-BR', {
                            day: '2-digit',
                            month: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '—'}
                    </span>
                  </div>
                  {activeReading.observacaoTecnico && (
                    <div className="pt-1.5 border-t border-slate-200 text-slate-600">
                      <span className="font-medium text-slate-700">Obs. do técnico:</span>{' '}
                      {activeReading.observacaoTecnico}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleRerunAI}
                  disabled={reanalyzing}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-700 bg-blue-50/70 border border-blue-200 rounded-lg hover:bg-blue-100 disabled:opacity-50"
                >
                  <ScanLine className="w-3.5 h-3.5" />
                  Reexecutar Leitura Inteligente por IA
                </button>
              </div>

              {/* RIGHT: AI Detection + Human Editing & Approval */}
              <div className="space-y-4 flex flex-col justify-between">
                <div className="space-y-4">
                  {/* Detected by AI vs Previous */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-800 uppercase tracking-wide">
                        Valor Detectado pela IA
                      </span>
                      {activeReading.analiseIA && (
                        <span
                          className={`text-xs font-mono font-bold tabular-nums ${
                            activeReading.analiseIA.confiancaPercentual >= 85
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                          }`}
                        >
                          Confiança {activeReading.analiseIA.confiancaPercentual}%
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-3 pt-1">
                      <div>
                        <div className="text-[11px] text-slate-500">Leitura Anterior</div>
                        <div className="text-lg font-bold font-mono tabular-nums text-slate-700">
                          {activeReading.leituraAnterior}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Detectado (OCR)</div>
                        <div className="text-lg font-bold font-mono tabular-nums text-blue-700">
                          {aiValue ?? '—'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Consumo Apurado</div>
                        <div
                          className={`text-lg font-bold font-mono tabular-nums ${
                            isLowerThanPrevious ? 'text-red-700' : 'text-emerald-700'
                          }`}
                        >
                          {isValidNumber ? `${computedConsumption} ${unitSuffix}` : '—'}
                        </div>
                      </div>
                    </div>

                    {activeReading.analiseIA && (
                      <div className="pt-2.5 border-t border-slate-200 text-xs text-slate-600 space-y-1">
                        <div className="flex items-center justify-between">
                          <span>{activeReading.analiseIA.tipoMedidorDetectado}</span>
                          <span className="font-mono text-[11px] uppercase text-slate-500">
                            Qualidade {activeReading.analiseIA.qualidadeImagem}
                          </span>
                        </div>
                        <p className="text-slate-700">{activeReading.analiseIA.observacaoIA}</p>
                      </div>
                    )}
                  </div>

                  {/* Alert callout */}
                  {(isLowerThanPrevious ||
                    activeReading.analiseIA?.alertaInconsistencia ||
                    (activeReading.analiseIA && activeReading.analiseIA.confiancaPercentual < 85)) && (
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-950">
                      <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold">Atenção na Conferência Humana</div>
                        <p className="mt-0.5 text-amber-900">
                          {isLowerThanPrevious
                            ? `O valor informado (${numericEdited}) está abaixo da leitura anterior (${activeReading.leituraAnterior}). Confirme se houve troca de medidor ou corrija a numeração.`
                            : activeReading.analiseIA?.alertaInconsistencia ||
                              'Confiança abaixo do ideal. Verifique visualmente os dígitos na fotografia ampliada.'}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Editable Reading Input */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label
                        htmlFor="confirmed-reading-input"
                        className="text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-blue-700" />
                        Revisar / Editar Valor Confirmado ({unitSuffix})
                      </label>
                      {isEditedVsAI && (
                        <button
                          type="button"
                          onClick={() => setEditedValue(String(aiValue))}
                          className="text-[11px] font-medium text-blue-700 hover:underline"
                        >
                          Restaurar valor da IA ({aiValue})
                        </button>
                      )}
                    </div>
                    <input
                      id="confirmed-reading-input"
                      type="number"
                      value={editedValue}
                      onChange={(e) => setEditedValue(e.target.value)}
                      className={`w-full px-3.5 py-2.5 text-xl font-mono font-bold rounded-lg border tabular-nums ${
                        isEditedVsAI
                          ? 'border-blue-500 bg-blue-50/40 text-blue-900'
                          : 'border-slate-300 bg-white text-slate-900'
                      }`}
                    />
                    {isEditedVsAI && (
                      <p className="text-[11px] text-blue-700 font-medium mt-1">
                        Valor ajustado manualmente pelo gestor (IA detectou {aiValue} → Novo valor {numericEdited}).
                      </p>
                    )}
                  </div>

                  {/* Manager observation */}
                  <div>
                    <label
                      htmlFor="manager-review-note"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Parecer do Gestor (registrado na auditoria)
                    </label>
                    <textarea
                      id="manager-review-note"
                      rows={2}
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      placeholder="Ex: Dígitos conferidos na foto ampliada; ou correção manual devido a reflexo no visor."
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg resize-none"
                    />
                  </div>

                  {activeReading.validadoPor && (
                    <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
                      <span>
                        Última conferência por <strong className="text-slate-700">{activeReading.validadoPor}</strong>
                        {activeReading.dataValidacao
                          ? ` em ${new Date(activeReading.dataValidacao).toLocaleString('pt-BR')}`
                          : ''}
                      </span>
                    </div>
                  )}
                </div>

                {/* Decision Buttons */}
                <div className="pt-4 border-t border-slate-200 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleRequestNewPhoto}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Solicitar Nova Foto
                    </button>

                    <button
                      type="button"
                      onClick={handleFlagInconsistency}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 whitespace-nowrap"
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Marcar Inconsistência
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={!isValidNumber}
                    onClick={handleApproveReading}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-45 whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {isEditedVsAI
                      ? 'Salvar Edição e Aprovar Leitura'
                      : 'Aprovar e Confirmar Leitura'}
                    {filteredReadings.length > 1 && <ArrowRight className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <AuditLogPanel
        modulos={['Conferência de Leituras', 'Leituras']}
        title="Log de Auditoria — Conferência de Leituras"
      />
    </div>
  );
}
