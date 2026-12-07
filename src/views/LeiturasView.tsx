import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  Eye,
  Loader2,
  Plus,
  RotateCcw,
  ScanLine,
  Smartphone,
  Upload,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Modal } from '../components/Modal';
import { AuditLogPanel } from '../components/AuditLogPanel';
import { ReadingStatusText } from '../components/StatusIndicator';
import {
  SAMPLE_METER_PRESETS,
  simulateMeterPhotoOCR,
} from '../services/aiSimulationService';
import { formatPeriodLabel } from '../services/exportService';
import { AnaliseIALeitura, Leitura, ReadingStatus } from '../types/domain';

export function LeiturasView() {
  const {
    db,
    createCicloLeitura,
    updateLeitura,
    setActiveNav,
    currentUser,
    notify,
    permissions,
  } = useApp();

  const [selectedCycleId, setSelectedCycleId] = useState<string>(
    db.ciclos.find((c) => c.status !== 'concluido')?.id || db.ciclos[0]?.id || ''
  );
  const [statusFilter, setStatusFilter] = useState<'todos' | ReadingStatus>('todos');
  const [isNewCycleOpen, setIsNewCycleOpen] = useState(false);

  const [cycleForm, setCycleForm] = useState({
    condominioId: db.condominios[0]?.id || '',
    periodoReferencia: '2026-12',
    dataPrevista: '2026-12-26',
    tecnicoResponsavelId: db.usuarios.find((u) => u.perfil === 'tecnico')?.id || '',
  });

  // Conferência Humana & IA modal state
  const [inspectTarget, setInspectTarget] = useState<Leitura | null>(null);
  const [manualValue, setManualValue] = useState<number>(0);
  const [reviewNote, setReviewNote] = useState<string>('');
  const [aiAnalyzing, setAiAnalyzing] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<string>('');
  const [previewAnalysis, setPreviewAnalysis] = useState<AnaliseIALeitura | undefined>(undefined);

  const condoMap = new Map(db.condominios.map((c) => [c.id, c]));
  const unitMap = new Map(db.unidades.map((u) => [u.id, u]));
  const blocoMap = new Map(db.blocos.map((b) => [b.id, b.nome]));
  const meterMap = new Map(db.medidores.map((m) => [m.id, m]));
  const userMap = new Map(db.usuarios.map((u) => [u.id, u]));

  const currentCycle = db.ciclos.find((c) => c.id === selectedCycleId) || db.ciclos[0];

  const allCycleReadings = useMemo(() => {
    if (!currentCycle) return [];
    return db.leituras.filter((l) => l.cicloId === currentCycle.id);
  }, [db.leituras, currentCycle]);

  const humanReviewQueue = useMemo(() => {
    return allCycleReadings.filter(
      (l) =>
        l.status === 'aguardando_validacao' ||
        l.status === 'inconsistencia' ||
        l.status === 'realizada'
    );
  }, [allCycleReadings]);

  const cycleReadings = useMemo(() => {
    return allCycleReadings.filter(
      (l) => statusFilter === 'todos' || l.status === statusFilter
    );
  }, [allCycleReadings, statusFilter]);

  const cycleStats = useMemo(() => {
    return {
      total: allCycleReadings.length,
      aprovadas: allCycleReadings.filter((l) => l.status === 'aprovada').length,
      pendentes: allCycleReadings.filter((l) => l.status === 'pendente').length,
      validar: allCycleReadings.filter(
        (l) => l.status === 'aguardando_validacao' || l.status === 'realizada'
      ).length,
      inconsistentes: allCycleReadings.filter((l) => l.status === 'inconsistencia').length,
    };
  }, [allCycleReadings]);

  const handleOpenInspect = (l: Leitura) => {
    setInspectTarget(l);
    setManualValue(l.leituraAtual ?? l.leituraAnterior);
    setReviewNote(l.observacaoConferencia || '');
    setPreviewPhoto(l.fotoUrl || '');
    setPreviewAnalysis(l.analiseIA);
  };

  const handleStartHumanReviewQueue = () => {
    if (humanReviewQueue.length === 0) {
      notify('Não há leituras aguardando conferência humana neste ciclo.');
      return;
    }
    handleOpenInspect(humanReviewQueue[0]);
  };

  const handleAnalyzeWithAI = async (
    presetId?: string,
    customPhotoUrl?: string,
    fileName?: string
  ) => {
    if (!inspectTarget) return;
    setAiAnalyzing(true);
    const meter = meterMap.get(inspectTarget.medidorId);
    const preset = SAMPLE_METER_PRESETS.find((p) => p.id === presetId);
    const fotoUrlToUse = customPhotoUrl || preset?.fotoUrl || previewPhoto;

    if (fotoUrlToUse) {
      setPreviewPhoto(fotoUrlToUse);
    }

    const result = await simulateMeterPhotoOCR({
      leituraAnterior: inspectTarget.leituraAnterior,
      tipoMedidor: meter?.tipo || 'hidrometro',
      presetId,
      fileName,
    });

    setPreviewAnalysis(result);
    setManualValue(result.numeracaoIdentificada);
    setAiAnalyzing(false);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      setPreviewPhoto(dataUrl);
      handleAnalyzeWithAI(undefined, dataUrl, file.name);
    };
    reader.readAsDataURL(file);
  };

  const advanceOrCloseModal = (handledId: string) => {
    const nextInQueue = humanReviewQueue.find((l) => l.id !== handledId);
    if (nextInQueue) {
      handleOpenInspect(nextInQueue);
    } else {
      setInspectTarget(null);
    }
  };

  const handleApproveReading = (goToNext: boolean) => {
    if (!inspectTarget) return;
    const val = Number(manualValue);
    const isLower = val < inspectTarget.leituraAnterior;
    const consumo = isLower ? 0 : val - inspectTarget.leituraAnterior;

    updateLeitura({
      ...inspectTarget,
      leituraAtual: val,
      consumoCalculado: consumo,
      fotoUrl: previewPhoto || inspectTarget.fotoUrl,
      analiseIA: previewAnalysis,
      dataLeitura: inspectTarget.dataLeitura || new Date().toISOString(),
      status: 'aprovada',
      observacaoConferencia:
        reviewNote.trim() ||
        (previewAnalysis && val !== previewAnalysis.numeracaoIdentificada
          ? `Valor ajustado manualmente na conferência humana (IA: ${previewAnalysis.numeracaoIdentificada} → Conferido: ${val}).`
          : 'Conferido visualmente e aprovado sem divergências.'),
      validadoPor: currentUser.nome,
      dataValidacao: new Date().toISOString(),
    });
    notify(`Leitura da unidade ${unitMap.get(inspectTarget.unidadeId)?.numero} aprovada por ${currentUser.nome}.`);

    if (goToNext) {
      advanceOrCloseModal(inspectTarget.id);
    } else {
      setInspectTarget(null);
    }
  };

  const handleRequestRetake = () => {
    if (!inspectTarget) return;
    updateLeitura({
      ...inspectTarget,
      leituraAtual: null,
      consumoCalculado: null,
      status: 'pendente',
      observacaoConferencia:
        reviewNote.trim() ||
        'Nova fotografia solicitada na conferência humana devido à baixa nitidez/enquadramento.',
      validadoPor: currentUser.nome,
      dataValidacao: new Date().toISOString(),
    });
    notify(`Unidade ${unitMap.get(inspectTarget.unidadeId)?.numero} devolvida ao técnico para nova coleta.`);
    advanceOrCloseModal(inspectTarget.id);
  };

  const handleFlagInconsistency = () => {
    if (!inspectTarget) return;
    const val = Number(manualValue);
    updateLeitura({
      ...inspectTarget,
      leituraAtual: val,
      consumoCalculado:
        val >= inspectTarget.leituraAnterior ? val - inspectTarget.leituraAnterior : 0,
      fotoUrl: previewPhoto || inspectTarget.fotoUrl,
      analiseIA: previewAnalysis,
      status: 'inconsistencia',
      observacaoConferencia:
        reviewNote.trim() || 'Inconsistência mantida após conferência humana.',
      validadoPor: currentUser.nome,
      dataValidacao: new Date().toISOString(),
    });
    notify('Unidade sinalizada com inconsistência na conferência humana.');
    advanceOrCloseModal(inspectTarget.id);
  };

  const handleCreateCycle = (e: React.FormEvent) => {
    e.preventDefault();
    const created = createCicloLeitura(cycleForm);
    setSelectedCycleId(created.id);
    setIsNewCycleOpen(false);
  };

  const tecnicos = db.usuarios.filter((u) => u.perfil === 'tecnico');
  const nextPendingInQueueCount = inspectTarget
    ? humanReviewQueue.filter((l) => l.id !== inspectTarget.id).length
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Módulo de Leituras e Conferência Humana
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Acompanhe as coletas de campo, revise a interpretação da IA e aprove manualmente antes de liberar para o rateio.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {humanReviewQueue.length > 0 && permissions.canValidateReadings && (
            <button
              type="button"
              onClick={() => setActiveNav('conferencia-leituras')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-amber-600 rounded-lg hover:bg-amber-700 whitespace-nowrap shrink-0"
            >
              <UserCheck className="w-4 h-4" />
              Conferência de Leituras ({humanReviewQueue.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveNav('tecnico-app')}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Smartphone className="w-3.5 h-3.5 text-blue-700" />
            Abrir App do Técnico
          </button>
          {permissions.canManageReadings && (
            <button
              type="button"
              onClick={() => setIsNewCycleOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Novo Ciclo de Leitura
            </button>
          )}
        </div>
      </div>

      {/* Human Review Queue Callout */}
      {humanReviewQueue.length > 0 && (
        <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <UserCheck className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold text-slate-900">
                Fila de Conferência Humana: {humanReviewQueue.length} unidade(s) aguardando revisão
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                Leituras com baixa confiança de OCR (&lt; 85%), suspeita de troca de medidor ou aguardando validação exigem conferência humana antes do fechamento do rateio.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              type="button"
              onClick={handleStartHumanReviewQueue}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-amber-950 bg-white border border-amber-300 rounded-lg hover:bg-amber-100 whitespace-nowrap"
            >
              Revisar Aqui
            </button>
            {permissions.canValidateReadings && (
              <button
                type="button"
                onClick={() => setActiveNav('conferencia-leituras')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-amber-700 rounded-lg hover:bg-amber-800 whitespace-nowrap"
              >
                Abrir Conferência de Leituras
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Cycle selector + KPIs */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <label className="text-xs font-medium text-slate-600 whitespace-nowrap">
              Ciclo selecionado:
            </label>
            <select
              value={selectedCycleId}
              onChange={(e) => setSelectedCycleId(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white font-medium"
            >
              {db.ciclos.map((ciclo) => {
                const c = condoMap.get(ciclo.condominioId);
                return (
                  <option key={ciclo.id} value={ciclo.id}>
                    {c?.nome} · {formatPeriodLabel(ciclo.periodoReferencia)} (
                    {ciclo.status === 'concluido' ? 'Concluído' : 'Em andamento'})
                  </option>
                );
              })}
            </select>
            {currentCycle && (
              <span className="text-xs text-slate-500">
                Técnico: {userMap.get(currentCycle.tecnicoResponsavelId)?.nome} · Previsto:{' '}
                {new Date(currentCycle.dataPrevista).toLocaleDateString('pt-BR')}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {(
              [
                ['todos', 'Todas'],
                ['pendente', 'Pendentes'],
                ['aguardando_validacao', 'Conferência humana'],
                ['inconsistencia', 'Inconsistências'],
                ['aprovada', 'Aprovadas'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === val
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-slate-100 text-xs">
          <div>
            <span className="text-slate-500">Total unidades</span>
            <div className="text-lg font-bold text-slate-900 tabular-nums">{cycleStats.total}</div>
          </div>
          <div>
            <span className="text-emerald-700">Aprovadas (conferidas)</span>
            <div className="text-lg font-bold text-emerald-700 tabular-nums">
              {cycleStats.aprovadas}
            </div>
          </div>
          <div>
            <span className="text-amber-700">Aguardando conferência</span>
            <div className="text-lg font-bold text-amber-700 tabular-nums">
              {cycleStats.validar}
            </div>
          </div>
          <div>
            <span className="text-red-700">Inconsistências</span>
            <div className="text-lg font-bold text-red-700 tabular-nums">
              {cycleStats.inconsistentes}
            </div>
          </div>
          <div>
            <span className="text-slate-500">Pendentes de visita</span>
            <div className="text-lg font-bold text-slate-700 tabular-nums">
              {cycleStats.pendentes}
            </div>
          </div>
        </div>
      </div>

      {/* Readings Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="text-left px-5 py-3 font-medium">Bloco / Unidade</th>
                <th className="text-left px-5 py-3 font-medium">Medidor</th>
                <th className="text-right px-5 py-3 font-medium">Leitura Ant.</th>
                <th className="text-right px-5 py-3 font-medium">Leitura Atual</th>
                <th className="text-right px-5 py-3 font-medium">Consumo</th>
                <th className="text-left px-5 py-3 font-medium">Confiança IA</th>
                <th className="text-left px-5 py-3 font-medium">Situação / Conferido por</th>
                <th className="text-right px-5 py-3 font-medium">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cycleReadings.map((l) => {
                const unit = unitMap.get(l.unidadeId);
                const meter = meterMap.get(l.medidorId);
                return (
                  <tr key={l.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <div className="font-mono font-semibold text-slate-900">
                        Unid. {unit?.numero}
                      </div>
                      <div className="text-xs text-slate-500">
                        {blocoMap.get(l.blocoId)} · {unit?.responsavelNome}
                      </div>
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-600">
                      {meter?.codigoIdentificacao || '-'}
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-600">
                      {l.leituraAnterior}
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {l.leituraAtual ?? '—'}
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums font-semibold text-blue-700">
                      {l.consumoCalculado !== null ? `${l.consumoCalculado} m³` : '—'}
                    </td>
                    <td className="px-5 py-3 text-xs font-mono tabular-nums">
                      {l.analiseIA ? (
                        <span
                          className={
                            l.analiseIA.confiancaPercentual >= 85
                              ? 'text-emerald-700 font-medium'
                              : 'text-amber-700 font-semibold'
                          }
                        >
                          {l.analiseIA.confiancaPercentual}% ({l.analiseIA.qualidadeImagem})
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <ReadingStatusText status={l.status} />
                      {l.validadoPor && (
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Conferido por {l.validadoPor}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleOpenInspect(l)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 border border-blue-200 rounded-lg hover:bg-blue-50 whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        {l.status === 'pendente' ? 'Registrar / IA' : 'Conferência Humana'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Leitura Inteligente por IA & Conferência Humana */}
      <Modal
        open={Boolean(inspectTarget)}
        onClose={() => setInspectTarget(null)}
        title={
          inspectTarget
            ? `Conferência Humana · Unidade ${unitMap.get(inspectTarget.unidadeId)?.numero}`
            : 'Conferência Humana'
        }
        subtitle={`Responsável pela conferência: ${currentUser.nome} · Compare a fotografia do medidor com a leitura da IA antes da aprovação.`}
        maxWidth="4xl"
      >
        {inspectTarget && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left: Photo & AI Upload / Test Presets */}
            <div className="space-y-4">
              <div className="aspect-[4/3] bg-slate-900 rounded-xl overflow-hidden border border-slate-200 flex items-center justify-center relative">
                {previewPhoto ? (
                  <img
                    src={previewPhoto}
                    alt="Foto do medidor"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center text-slate-400 p-6">
                    <Camera className="w-10 h-10 mx-auto mb-2 opacity-60" />
                    <p className="text-xs">Nenhuma fotografia registrada ainda.</p>
                  </div>
                )}

                {aiAnalyzing && (
                  <div className="absolute inset-0 bg-slate-950/75 flex flex-col items-center justify-center text-white gap-2">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-400" />
                    <span className="text-xs font-medium">
                      Executando Leitura Inteligente por IA...
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    Testar / Enviar Fotografia para IA
                  </span>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg cursor-pointer hover:bg-blue-100">
                    <Upload className="w-3.5 h-3.5" />
                    Enviar foto
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  {SAMPLE_METER_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleAnalyzeWithAI(preset.id)}
                      className="text-left p-2.5 rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 transition-colors flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-xs font-semibold text-slate-800">{preset.label}</div>
                        <div className="text-[11px] text-slate-500">{preset.description}</div>
                      </div>
                      <ScanLine className="w-4 h-4 text-blue-700 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: AI Analysis & Human Conference Controls */}
            <div className="space-y-4 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div>
                    <div className="text-[11px] text-slate-500">Leitura anterior</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-slate-800">
                      {inspectTarget.leituraAnterior}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Leitura conferida</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-blue-700">
                      {manualValue}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Consumo apurado</div>
                    <div
                      className={`text-lg font-bold font-mono tabular-nums ${
                        manualValue < inspectTarget.leituraAnterior
                          ? 'text-red-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {manualValue - inspectTarget.leituraAnterior} m³
                    </div>
                  </div>
                </div>

                {previewAnalysis && (
                  <div className="p-4 rounded-xl border border-slate-200 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">
                        Diagnóstico · Leitura Inteligente por IA
                      </span>
                      <span
                        className={`font-mono font-semibold ${
                          previewAnalysis.confiancaPercentual >= 85
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }`}
                      >
                        Confiança {previewAnalysis.confiancaPercentual}%
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-slate-600">
                      <div>Tipo: {previewAnalysis.tipoMedidorDetectado}</div>
                      <div>Qualidade: {previewAnalysis.qualidadeImagem.toUpperCase()}</div>
                      <div>Numeração OCR: {previewAnalysis.numeracaoIdentificada}</div>
                      <div>Casas decimais: {previewAnalysis.casasDecimais}</div>
                    </div>
                    <p className="text-slate-600 pt-1 border-t border-slate-100">
                      {previewAnalysis.observacaoIA}
                    </p>
                  </div>
                )}

                {(manualValue < inspectTarget.leituraAnterior ||
                  previewAnalysis?.alertaInconsistencia) && (
                  <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-800">
                    <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">
                        Conferência Humana Obrigatória — Alerta Detectado
                      </div>
                      <p className="mt-0.5">
                        {manualValue < inspectTarget.leituraAnterior
                          ? `A leitura informada (${manualValue}) é inferior à anterior (${inspectTarget.leituraAnterior}). Verifique possível troca de medidor, virada (rollover) ou erro de digitação.`
                          : previewAnalysis?.alertaInconsistencia}
                      </p>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Valor confirmado / correção manual (m³)
                  </label>
                  <input
                    type="number"
                    value={manualValue}
                    onChange={(e) => setManualValue(Number(e.target.value))}
                    className="w-full px-3 py-2.5 text-base font-mono font-bold border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Parecer / Observação da Conferência Humana
                  </label>
                  <input
                    type="text"
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    placeholder="Ex: Dígitos conferidos na foto; ou solicitar nova foto sem condensação"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="space-y-2.5 pt-4 border-t border-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleRequestRetake}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Solicitar Nova Foto
                  </button>
                  <button
                    type="button"
                    onClick={handleFlagInconsistency}
                    className="px-3 py-2 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 whitespace-nowrap"
                  >
                    Manter Inconsistência
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => handleApproveReading(false)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Aprovar Leitura
                  </button>

                  {nextPendingInQueueCount > 0 && (
                    <button
                      type="button"
                      onClick={() => handleApproveReading(true)}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 whitespace-nowrap"
                    >
                      Aprovar e Próxima ({nextPendingInQueueCount})
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal: Novo Ciclo de Leitura */}
      <Modal
        open={isNewCycleOpen}
        onClose={() => setIsNewCycleOpen(false)}
        title="Criar Novo Ciclo de Leitura"
        subtitle="Todas as unidades ativas do condomínio serão geradas como pendentes para o técnico selecionado."
        maxWidth="md"
      >
        <form onSubmit={handleCreateCycle} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Condomínio *</label>
            <select
              value={cycleForm.condominioId}
              onChange={(e) => setCycleForm({ ...cycleForm, condominioId: e.target.value })}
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
            <label className="block text-xs font-medium text-slate-700 mb-1">Período *</label>
            <input
              required
              type="month"
              value={cycleForm.periodoReferencia}
              onChange={(e) => setCycleForm({ ...cycleForm, periodoReferencia: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Data prevista da leitura *
            </label>
            <input
              required
              type="date"
              value={cycleForm.dataPrevista}
              onChange={(e) => setCycleForm({ ...cycleForm, dataPrevista: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Técnico responsável *
            </label>
            <select
              value={cycleForm.tecnicoResponsavelId}
              onChange={(e) =>
                setCycleForm({ ...cycleForm, tecnicoResponsavelId: e.target.value })
              }
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              {tecnicos.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nome}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setIsNewCycleOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
            >
              Iniciar Ciclo
            </button>
          </div>
        </form>
      </Modal>

      <AuditLogPanel
        modulos={['Leituras', 'Conferência de Leituras', 'Módulo de Leituras', 'App do Técnico (Offline)']}
        title="Log de Auditoria — Leituras e Conferência"
      />
    </div>
  );
}
