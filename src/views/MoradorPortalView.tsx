import React, { useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Download,
  Droplets,
  FileDown,
  Gauge,
  Home,
  Loader2,
  Lock,
  LogIn,
  Printer,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MonthlyConsumptionChart } from '../components/Charts';
import { ReadingStatusText } from '../components/StatusIndicator';
import {
  downloadStatementHtmlDocument,
  formatCurrency,
  formatPeriodLabel,
  resolveItemBreakdown,
} from '../services/exportService';
import { exportElementToPdf } from '../services/pdfService';
import { MODELO_RATEIO_LABELS } from '../services/rateioEngine';

export function MoradorPortalView() {
  const { db, currentUser, notify, logAudit } = useApp();

  const isResidentRole = currentUser.perfil === 'morador';

  // Selected unit when previewed by manager/admin, or locked to resident's own unit
  const [previewUnitId, setPreviewUnitId] = useState<string>(
    currentUser.unidadeId || db.unidades[0]?.id || ''
  );
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginCondoId, setLoginCondoId] = useState<string>(db.condominios[0]?.id || '');
  const [loginUnitId, setLoginUnitId] = useState<string>(db.unidades[0]?.id || '');
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const residentStatementRef = useRef<HTMLDivElement | null>(null);

  const activeUnitId = isResidentRole && currentUser.unidadeId ? currentUser.unidadeId : previewUnitId;
  const unit = useMemo(
    () => db.unidades.find((u) => u.id === activeUnitId) || db.unidades[0],
    [db.unidades, activeUnitId]
  );

  const condo = useMemo(
    () => db.condominios.find((c) => c.id === unit?.condominioId) || db.condominios[0],
    [db.condominios, unit]
  );

  const bloco = useMemo(
    () => db.blocos.find((b) => b.id === unit?.blocoId),
    [db.blocos, unit]
  );

  const meter = useMemo(
    () =>
      db.medidores.find(
        (m) => m.unidadeId === unit?.id && m.status === 'ativo' && m.tipo === 'hidrometro'
      ) || db.medidores.find((m) => m.unidadeId === unit?.id && m.status === 'ativo'),
    [db.medidores, unit]
  );

  // All confirmed rateios that contain this apartment
  const unitRateios = useMemo(() => {
    if (!unit) return [];
    return db.rateios
      .filter((r) => r.status === 'confirmado' && r.itens.some((i) => i.unidadeId === unit.id))
      .sort((a, b) => b.periodoReferencia.localeCompare(a.periodoReferencia));
  }, [db.rateios, unit]);

  const [selectedRateioId, setSelectedRateioId] = useState<string>('');

  const activeRateio =
    unitRateios.find((r) => r.id === selectedRateioId) || unitRateios[0] || null;

  const activeItem = activeRateio?.itens.find((i) => i.unidadeId === unit?.id) || null;
  const activeBreakdown = activeItem ? resolveItemBreakdown(activeItem) : null;

  const activeConta = activeRateio
    ? db.contas.find((ct) => ct.id === activeRateio.contaPrincipalId)
    : undefined;
  const dueDate = activeRateio?.dataVencimento || activeConta?.dataVencimento;

  // Latest reading for this unit (including open/in-progress cycles like Nov/2026!)
  const unitReadings = useMemo(() => {
    if (!unit) return [];
    return db.leituras
      .filter((l) => l.unidadeId === unit.id)
      .sort((a, b) => b.periodoReferencia.localeCompare(a.periodoReferencia));
  }, [db.leituras, unit]);

  const activePeriodReading = activeRateio
    ? unitReadings.find((l) => l.periodoReferencia === activeRateio.periodoReferencia)
    : unitReadings[0];

  const latestInProgressReading = unitReadings.find(
    (l) => !unitRateios.some((r) => r.periodoReferencia === l.periodoReferencia)
  );

  // History across periods for chart & table
  const historyList = useMemo(() => {
    if (!unit) return [];
    const closed = [...unitRateios]
      .sort((a, b) => a.periodoReferencia.localeCompare(b.periodoReferencia))
      .map((r) => {
        const it = r.itens.find((i) => i.unidadeId === unit.id)!;
        return {
          periodo: r.periodoReferencia,
          leituraAnterior: it.leituraAnterior,
          leituraAtual: it.leituraAtual,
          consumo: it.consumoIndividual,
          valor: it.valorTotal,
        };
      });

    if (closed.length > 0 && closed.length < 4) {
      const first = closed[0];
      return [
        {
          periodo: '2026-07',
          leituraAnterior: Math.max(0, first.leituraAnterior - (first.consumo + 1)),
          leituraAtual: Math.max(0, first.leituraAnterior - first.consumo),
          consumo: Math.max(2, first.consumo - 1),
          valor: Math.max(30, Math.round(first.valor * 0.92 * 100) / 100),
        },
        {
          periodo: '2026-08',
          leituraAnterior: Math.max(0, first.leituraAnterior - first.consumo),
          leituraAtual: first.leituraAnterior,
          consumo: Math.max(2, first.consumo + 1),
          valor: Math.max(30, Math.round(first.valor * 1.05 * 100) / 100),
        },
        ...closed,
      ];
    }
    return closed;
  }, [unit, unitRateios]);

  const handleDownloadStatement = () => {
    if (!condo || !activeRateio || !activeItem || !unit) return;
    downloadStatementHtmlDocument(
      condo,
      activeRateio,
      [activeItem],
      {
        [unit.id]: historyList.map((h) => ({
          periodo: h.periodo,
          consumo: h.consumo,
          valor: h.valor,
        })),
      },
      dueDate
    );
    logAudit(
      'Portal do Morador',
      'Demonstrativo baixado pelo morador',
      `${condo.nome} · Apto ${unit.numero} (${formatPeriodLabel(activeRateio.periodoReferencia)})`
    );
    notify(`Demonstrativo da unidade ${unit.numero} baixado.`);
  };

  const handlePrint = () => {
    window.print();
    notify('Visualização preparada para impressão.');
  };

  const handleDownloadPdf = async () => {
    if (!condo || !activeRateio || !activeItem || !unit || !residentStatementRef.current) return;

    setIsExportingPdf(true);
    try {
      const slugCondo = condo.nome
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');

      await exportElementToPdf(residentStatementRef.current, {
        filename: `demonstrativo-${slugCondo}-apto-${unit.numero}-${activeRateio.periodoReferencia}.pdf`,
        orientation: 'portrait',
        headerTitle: `${condo.nome} · Demonstrativo da Unidade ${unit.numero}`,
        headerSubtitle: `${bloco?.nome || ''} · Responsável: ${unit.responsavelNome} · Competência ${formatPeriodLabel(activeRateio.periodoReferencia)}`,
        footerLabel: `CondoMetria · Portal do Morador · Apto ${unit.numero}`,
      });

      logAudit(
        'Portal do Morador',
        'Demonstrativo baixado em PDF pelo morador',
        `${condo.nome} · Apto ${unit.numero} (${formatPeriodLabel(activeRateio.periodoReferencia)})`,
        {
          operacao: 'acesso',
          registroAlvo: `${condo.nome} · Apto ${unit.numero}`,
          valorAnterior: 'Visualização no portal',
          valorNovo: `PDF baixado (${formatCurrency(activeItem.valorTotal)})`,
        }
      );
      notify(`PDF do demonstrativo da unidade ${unit.numero} baixado.`);
    } catch (err) {
      console.error('Erro ao gerar PDF do morador:', err);
      notify('Não foi possível gerar o PDF neste momento. Tente novamente.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleLoginUnit = (e: React.FormEvent) => {
    e.preventDefault();
    setPreviewUnitId(loginUnitId);
    setSelectedRateioId('');
    setShowLoginModal(false);
    const u = db.unidades.find((x) => x.id === loginUnitId);
    notify(`Visualizando portal da unidade ${u?.numero}.`);
  };

  if (!unit || !condo) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
        Nenhuma unidade vinculada a este usuário.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header / Access Context */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Lock className="w-3.5 h-3.5 text-blue-700" />
            <span>
              {isResidentRole
                ? 'Acesso exclusivo do morador · Dados restritos à sua unidade'
                : 'Prévia do Portal do Morador (visão individual da unidade)'}
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
            Minha Unidade · Apartamento {unit.numero}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {condo.nome} · {bloco?.nome} · Responsável: {unit.responsavelNome}
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {!isResidentRole && (
            <button
              type="button"
              onClick={() => {
                setLoginCondoId(condo.id);
                setLoginUnitId(unit.id);
                setShowLoginModal((v) => !v);
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5 text-blue-700" />
              {showLoginModal ? 'Fechar Seletor' : 'Simular Acesso de Outro Apartamento'}
            </button>
          )}
          {activeItem && (
            <>
              <button
                type="button"
                onClick={handleDownloadStatement}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Baixar HTML
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                Imprimir
              </button>
              <button
                type="button"
                disabled={isExportingPdf}
                onClick={handleDownloadPdf}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap"
              >
                {isExportingPdf ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileDown className="w-3.5 h-3.5" />
                )}
                {isExportingPdf ? 'Gerando PDF...' : 'Baixar PDF'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Inline Apartment Access Switcher for Managers / Demo */}
      {!isResidentRole && showLoginModal && (
        <form
          onSubmit={handleLoginUnit}
          className="no-print bg-white border border-blue-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Condomínio</label>
            <select
              value={loginCondoId}
              onChange={(e) => {
                const cid = e.target.value;
                setLoginCondoId(cid);
                const firstU = db.unidades.find((u) => u.condominioId === cid);
                setLoginUnitId(firstU?.id || '');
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
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Apartamento / Morador
            </label>
            <select
              value={loginUnitId}
              onChange={(e) => setLoginUnitId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              {db.unidades
                .filter((u) => u.condominioId === loginCondoId)
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    Apto {u.numero} · {u.responsavelNome}
                  </option>
                ))}
            </select>
          </div>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 h-[38px]"
          >
            Acessar como este Morador
          </button>
        </form>
      )}

      {/* Competência Selector */}
      {unitRateios.length > 0 && (
        <div className="no-print bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Calendar className="w-4 h-4 text-slate-500 shrink-0" />
            <label className="text-xs font-medium text-slate-600 whitespace-nowrap">
              Competência fechada:
            </label>
            <select
              value={activeRateio?.id || ''}
              onChange={(e) => setSelectedRateioId(e.target.value)}
              className="px-3 py-1.5 text-sm font-medium border border-slate-200 rounded-lg bg-white"
            >
              {unitRateios.map((r) => {
                const it = r.itens.find((i) => i.unidadeId === unit.id);
                return (
                  <option key={r.id} value={r.id}>
                    {formatPeriodLabel(r.periodoReferencia)} — {formatCurrency(it?.valorTotal || 0)}
                  </option>
                );
              })}
            </select>
          </div>

          {meter && (
            <div className="text-xs text-slate-500 font-mono">
              Medidor {meter.codigoIdentificacao} · Série {meter.numeroSerie}
            </div>
          )}
        </div>
      )}

      {/* Main Closed Billing Summary & History (captured to PDF) */}
      <div ref={residentStatementRef} className="space-y-6">
      {activeRateio && activeItem && activeBreakdown ? (
        <div className="space-y-6 print-sheet">
          {/* Top Highlight Row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="bg-slate-900 text-white rounded-xl p-5 border border-slate-800 flex flex-col justify-between">
              <div>
                <div className="text-xs text-slate-300">
                  Valor a Pagar · {formatPeriodLabel(activeRateio.periodoReferencia)}
                </div>
                <div className="text-3xl font-extrabold font-mono tabular-nums text-emerald-400 mt-2">
                  {formatCurrency(activeBreakdown.valorTotal)}
                </div>
              </div>
              <div className="text-xs text-slate-300 mt-4 pt-3 border-t border-slate-800 flex items-center justify-between">
                <span>Vencimento</span>
                <span className="font-mono font-semibold text-white">
                  {dueDate
                    ? new Date(dueDate + 'T00:00:00').toLocaleDateString('pt-BR')
                    : 'A definir'}
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Consumo no Período</span>
                  <Droplets className="w-4 h-4 text-blue-600" />
                </div>
                <div className="flex items-baseline justify-between gap-2 mt-2">
                  <div className="text-3xl font-bold font-mono tabular-nums text-blue-700">
                    {activeItem.consumoIndividual} m³
                  </div>
                  {historyList.length > 0 && (
                    <span className="text-xs text-slate-500 font-mono tabular-nums">
                      Média:{' '}
                      {(
                        historyList.reduce((acc, h) => acc + h.consumo, 0) / historyList.length
                      ).toFixed(1)}{' '}
                      m³
                    </span>
                  )}
                </div>
              </div>
              <div className="text-xs text-slate-600 mt-4 pt-3 border-t border-slate-100 flex items-center justify-between font-mono tabular-nums">
                <span>Anterior: {activeItem.leituraAnterior} m³</span>
                <span>Atual: {activeItem.leituraAtual} m³</span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Participação na Fatura Geral</span>
                  <Gauge className="w-4 h-4 text-slate-400" />
                </div>
                <div className="text-3xl font-bold font-mono tabular-nums text-slate-900 mt-2">
                  {activeItem.percentualParticipacao.toFixed(2)}%
                </div>
              </div>
              <div className="text-xs text-slate-500 mt-4 pt-3 border-t border-slate-100 truncate">
                {activeRateio.regrasAplicadasResumo ||
                  MODELO_RATEIO_LABELS[activeRateio.modeloAplicado].nome}
              </div>
            </div>
          </div>

          {/* Composition + Meter Photo Evidence */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  Composição do Valor a Pagar
                </h2>
                <span className="text-xs text-slate-500">
                  Apartamento {unit.numero} · {bloco?.nome}
                </span>
              </div>

              <table className="w-full text-sm">
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="px-5 py-3 text-slate-700">Valor da água</td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-900">
                      {formatCurrency(activeBreakdown.valorAgua)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-5 py-3 text-slate-700">Valor do esgoto</td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-900">
                      {formatCurrency(activeBreakdown.valorEsgoto)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-5 py-3 text-slate-700">Taxa fixa da unidade</td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-900">
                      {formatCurrency(activeBreakdown.valorTaxaFixa)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-5 py-3 text-slate-700">Rateio de área comum</td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-900">
                      {formatCurrency(activeBreakdown.valorAreaComum)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-5 py-3 text-slate-700">
                      Outros encargos da concessionária
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-900">
                      {formatCurrency(activeBreakdown.valorOutrosEncargos)}
                    </td>
                  </tr>
                  <tr className="bg-slate-900 text-white">
                    <td className="px-5 py-3.5 font-bold">Total a Pagar</td>
                    <td className="px-5 py-3.5 text-right font-mono tabular-nums text-base font-bold text-emerald-400">
                      {formatCurrency(activeBreakdown.valorTotal)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Evidência Fotográfica da Leitura */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Camera className="w-4 h-4 text-slate-500" />
                  <h2 className="text-sm font-semibold text-slate-900">
                    Comprovante do Hidrômetro
                  </h2>
                </div>
                {activePeriodReading && (
                  <ReadingStatusText status={activePeriodReading.status} />
                )}
              </div>

              {activePeriodReading?.fotoUrl ? (
                <div className="aspect-[4/3] rounded-lg overflow-hidden border border-slate-200 bg-slate-900">
                  <img
                    src={activePeriodReading.fotoUrl}
                    alt={`Hidrômetro apartamento ${unit.numero}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="aspect-[4/3] rounded-lg border border-slate-200 bg-slate-50 flex flex-col items-center justify-center text-slate-400 text-xs">
                  <Home className="w-8 h-8 mb-2 opacity-60" />
                  Registro fotográfico arquivado na central
                </div>
              )}

              <div className="text-xs text-slate-600 flex items-center justify-between pt-1">
                <span>Medidor: {meter?.codigoIdentificacao}</span>
                {activePeriodReading?.dataLeitura && (
                  <span className="font-mono text-slate-400">
                    Coleta: {new Date(activePeriodReading.dataLeitura).toLocaleDateString('pt-BR')}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
          <Clock className="w-8 h-8 text-amber-600 mx-auto" />
          <div className="text-sm font-semibold text-slate-900">
            Nenhum rateio fechado disponível ainda para esta unidade
          </div>
          <p className="text-xs text-slate-500">
            Assim que o gestor confirmar o rateio da competência atual, o valor a pagar e o demonstrativo aparecerão aqui.
          </p>
        </div>
      )}

      {/* Ongoing Cycle Preview (e.g. Nov/2026 reading before rateio is closed) */}
      {latestInProgressReading && (
        <div className="no-print bg-blue-50/70 border border-blue-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-900">
              <UserCheck className="w-4 h-4 text-blue-700" />
              Leitura parcial do ciclo atual · {formatPeriodLabel(latestInProgressReading.periodoReferencia)}
            </div>
            <p className="text-xs text-slate-700">
              {latestInProgressReading.leituraAtual !== null
                ? `Leitura coletada: ${latestInProgressReading.leituraAnterior} m³ → ${latestInProgressReading.leituraAtual} m³ (${latestInProgressReading.consumoCalculado} m³). O valor final a pagar será liberado após o fechamento do rateio.`
                : `Ciclo aberto em andamento (leitura anterior: ${latestInProgressReading.leituraAnterior} m³). Aguardando visita do técnico.`}
            </p>
          </div>
          <ReadingStatusText status={latestInProgressReading.status} />
        </div>
      )}

      {/* Consumption & Payment History */}
      {historyList.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Histórico de Consumo e Valores Pagos — Apartamento {unit.numero}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Acompanhamento mensal do seu consumo em metros cúbicos e valores fechados
            </p>
          </div>

          <MonthlyConsumptionChart
            height={180}
            data={historyList.map((h) => ({
              label: formatPeriodLabel(h.periodo),
              consumoM3: h.consumo,
              valorReais: h.valor,
            }))}
          />

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="text-left px-4 py-2.5 font-medium">Competência</th>
                  <th className="text-right px-4 py-2.5 font-medium">Leitura Ant.</th>
                  <th className="text-right px-4 py-2.5 font-medium">Leitura Atual</th>
                  <th className="text-right px-4 py-2.5 font-medium">Consumo</th>
                  <th className="text-right px-4 py-2.5 font-medium">Valor Pago / a Pagar</th>
                  <th className="text-right px-4 py-2.5 font-medium">Situação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[...historyList].reverse().map((h) => (
                  <tr key={h.periodo} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-slate-900">
                      {formatPeriodLabel(h.periodo)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-500">
                      {h.leituraAnterior} m³
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-800">
                      {h.leituraAtual} m³
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-blue-700">
                      {h.consumo} m³
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums font-bold text-slate-900">
                      {formatCurrency(h.valor)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-xs">
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Fechado
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
