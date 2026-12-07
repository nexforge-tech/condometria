import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Calculator,
  Camera,
  CheckCircle2,
  ClipboardList,
  Droplets,
  FileSpreadsheet,
  FileText,
  Gauge,
  Receipt,
  Smartphone,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  MonthlyConsumptionChart,
  RevenueComparisonChart,
  RevenueComparisonDatum,
  SituationBreakdownChart,
} from '../components/Charts';
import { formatCurrency, formatPeriodLabel } from '../services/exportService';
import { ReadingStatusText } from '../components/StatusIndicator';

export function DashboardView() {
  const { db, setActiveNav, setSelectedCondoId, permissions, currentUser } = useApp();
  const [showDemoGuide, setShowDemoGuide] = useState(false);
  const [financePeriod, setFinancePeriod] = useState<'2026-11' | '2026-10'>('2026-11');

  const metrics = useMemo(() => {
    const totalCondominios = db.condominios.length;
    const totalUnidades = db.unidades.length;

    const currentPeriod = '2026-11';
    const leiturasMes = db.leituras.filter((l) => l.periodoReferencia === currentPeriod);
    const leiturasRealizadasMes = leiturasMes.filter((l) => l.status !== 'pendente').length;
    const leiturasPendentes = leiturasMes.filter((l) => l.status === 'pendente').length;

    const contasAguardando = db.contas.filter(
      (c) => c.status === 'aguardando_processamento'
    ).length;

    const rateiosConfirmados = db.rateios.filter((r) => r.status === 'confirmado');
    const totalRateios = rateiosConfirmados.length;
    const valorTotalProcessado = rateiosConfirmados.reduce(
      (acc, r) => acc + r.valorTotalConta,
      0
    );

    return {
      totalCondominios,
      totalUnidades,
      leiturasRealizadasMes,
      leiturasPendentes,
      contasAguardando,
      totalRateios,
      valorTotalProcessado,
      leiturasMes,
    };
  }, [db]);

  const monthlyChartData = useMemo(() => {
    // 6-month commercial view combining real db periods + historical baseline
    const baseHistory = [
      { label: 'Jun/26', consumoM3: 342, valorReais: 5410.0 },
      { label: 'Jul/26', consumoM3: 358, valorReais: 5690.5 },
      { label: 'Ago/26', consumoM3: 331, valorReais: 5280.2 },
    ];

    const periodTotals = (ym: string, fallbackCons: number, fallbackVal: number) => {
      const contas = db.contas.filter((c) => c.periodoReferencia === ym);
      if (contas.length === 0) return { consumoM3: fallbackCons, valorReais: fallbackVal };
      return {
        consumoM3: contas.reduce((a, c) => a + c.consumoTotalRegistrado, 0),
        valorReais: contas.reduce((a, c) => a + c.valorTotalFatura, 0),
      };
    };

    const set = periodTotals('2026-09', 362, 5780);
    const out = periodTotals('2026-10', 388, 6190);
    const nov = periodTotals('2026-11', 395, 6310);

    return [
      ...baseHistory,
      { label: 'Set/26', ...set },
      { label: 'Out/26', ...out },
      { label: 'Nov/26', ...nov },
    ];
  }, [db.contas]);

  const situationSlices = useMemo(() => {
    const list = metrics.leiturasMes;
    return [
      {
        label: 'Leitura aprovada',
        count: list.filter((l) => l.status === 'aprovada').length,
        colorClass: 'text-emerald-700',
        barColor: 'bg-emerald-600',
      },
      {
        label: 'Aguardando validação',
        count: list.filter((l) => l.status === 'aguardando_validacao').length,
        colorClass: 'text-amber-700',
        barColor: 'bg-amber-500',
      },
      {
        label: 'Leitura com inconsistência',
        count: list.filter((l) => l.status === 'inconsistencia').length,
        colorClass: 'text-red-700',
        barColor: 'bg-red-600',
      },
      {
        label: 'Pendente de visita',
        count: list.filter((l) => l.status === 'pendente').length,
        colorClass: 'text-slate-600',
        barColor: 'bg-slate-300',
      },
    ];
  }, [metrics.leiturasMes]);

  const alertsList = useMemo(() => {
    return db.leituras
      .filter((l) => l.status === 'inconsistencia' || l.status === 'aguardando_validacao')
      .slice(0, 5);
  }, [db.leituras]);

  const condoMap = new Map(db.condominios.map((c) => [c.id, c]));
  const unitMap = new Map(db.unidades.map((u) => [u.id, u]));

  const financeMetrics = useMemo(() => {
    const rows: RevenueComparisonDatum[] = db.condominios.map((cond) => {
      const contasMes = db.contas.filter(
        (c) => c.condominioId === cond.id && c.periodoReferencia === financePeriod
      );
      const rateiosMes = db.rateios.filter(
        (r) =>
          r.condominioId === cond.id &&
          r.periodoReferencia === financePeriod &&
          r.status === 'confirmado'
      );

      const faturada = rateiosMes.reduce((acc, r) => acc + r.totalDistribuido, 0);

      let estimada = contasMes.reduce((acc, c) => acc + c.valorTotalFatura, 0);
      if (estimada === 0) {
        const latestBill = db.contas
          .filter((c) => c.condominioId === cond.id)
          .sort((a, b) => b.periodoReferencia.localeCompare(a.periodoReferencia))[0];
        estimada = latestBill ? latestBill.valorTotalFatura : 0;
      }

      return {
        id: cond.id,
        label: cond.nome,
        estimada: Math.max(estimada, faturada),
        faturada,
        rateiosProcessados: rateiosMes.length,
      };
    });

    const totalEstimada = rows.reduce((acc, r) => acc + r.estimada, 0);
    const totalFaturada = rows.reduce((acc, r) => acc + r.faturada, 0);
    const saldoPendente = Math.max(0, totalEstimada - totalFaturada);
    const rateiosProcessadosTotal = rows.reduce((acc, r) => acc + r.rateiosProcessados, 0);
    const realizacaoPct =
      totalEstimada > 0 ? Math.round((totalFaturada / totalEstimada) * 100) : 0;

    return {
      rows,
      totalEstimada,
      totalFaturada,
      saldoPendente,
      rateiosProcessadosTotal,
      realizacaoPct,
    };
  }, [db.condominios, db.contas, db.rateios, financePeriod]);

  const financialManagerCard = permissions.canManageBills ? (
    <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0 mt-0.5">
            <TrendingUp className="w-4 h-4 text-emerald-700" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-semibold text-slate-900">
                Receita Estimada vs. Faturada
              </h2>
              <span className="text-[11px] font-semibold text-emerald-700">
                · Gestor Financeiro
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Comparativo do mês ({formatPeriodLabel(financePeriod)}) baseado nos rateios já processados e confirmados.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setFinancePeriod('2026-11')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                financePeriod === '2026-11'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Mês Corrente (Nov/26)
            </button>
            <button
              type="button"
              onClick={() => setFinancePeriod('2026-10')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                financePeriod === '2026-10'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Out/26
            </button>
          </div>
          <button
            type="button"
            onClick={() => setActiveNav('rateio')}
            className="px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 whitespace-nowrap"
          >
            Processar Rateios
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
          <div className="text-xs text-slate-500">Receita Estimada ({formatPeriodLabel(financePeriod)})</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {formatCurrency(financeMetrics.totalEstimada)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Projeção total das carteiras ativas
          </div>
        </div>

        <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3.5">
          <div className="text-xs text-emerald-900 font-medium">
            Faturada (Rateios Processados)
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            {formatCurrency(financeMetrics.totalFaturada)}
          </div>
          <div className="text-[11px] text-emerald-800 mt-0.5 tabular-nums">
            {financeMetrics.rateiosProcessadosTotal} rateio(s) confirmado(s) · {financeMetrics.realizacaoPct}% da meta
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
          <div className="text-xs text-slate-500">Saldo a Faturar</div>
          <div className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-1">
            {formatCurrency(financeMetrics.saldoPendente)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {financeMetrics.saldoPendente > 0
              ? 'Aguardando fechamento de rateio'
              : '100% da competência faturada'}
          </div>
        </div>
      </div>

      <RevenueComparisonChart data={financeMetrics.rows} />
    </section>
  ) : null;

  const demoSteps = [
    { step: '1. Dashboard Executivo', nav: 'dashboard' as const, desc: 'Visão geral e indicadores da operação' },
    { step: '2. Abrir Condomínio', nav: 'condominios' as const, desc: '8 abas completas do Residencial Parque das Águas' },
    { step: '3. Blocos e Unidades', nav: 'unidades' as const, desc: 'Apartamentos, moradores e histórico individual' },
    { step: '4. Medidores Cadastrados', nav: 'medidores' as const, desc: 'Hidrômetros e substituição com histórico' },
    { step: '5. Importar Conta com IA', nav: 'contas' as const, desc: 'Extração OCR de faturas Sabesp/Sanasa' },
    { step: '6. Ciclo de Leituras', nav: 'leituras' as const, desc: 'Acompanhar unidades e validar fotos com IA' },
    { step: '7. App do Técnico (Mobile)', nav: 'tecnico-app' as const, desc: 'Câmera, IA em campo e modo offline' },
    { step: '8. Motor de Rateio', nav: 'rateio' as const, desc: 'Simulação em 4 modelos e conferência de divergência' },
    { step: '9. Demonstrativo PDF/CSV', nav: 'demonstrativos' as const, desc: 'Individual, lote completo e planilha consolidada' },
  ];

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Visão Geral da Operação
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Competência ativa: Novembro/2026 · Monitoramento de hidrômetros, faturas e rateios
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => setShowDemoGuide((v) => !v)}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            {showDemoGuide ? 'Ocultar Roteiro Comercial' : 'Roteiro de Demonstração'}
          </button>
          <button
            type="button"
            onClick={() => setActiveNav('tecnico-app')}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Smartphone className="w-3.5 h-3.5 text-blue-700" />
            App do Técnico
          </button>
          <button
            type="button"
            onClick={() => setActiveNav('rateio')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Calculator className="w-3.5 h-3.5" />
            Executar Rateio
          </button>
        </div>
      </div>

      {/* Commercial Demo Flow Drawer */}
      {showDemoGuide && (
        <div className="bg-slate-900 text-white rounded-xl p-5 border border-slate-800">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Roteiro Guiado de Apresentação Comercial
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                Navegue pelo fluxo completo ponta a ponta: do cadastro à emissão do demonstrativo em PDF.
              </p>
            </div>
            <span className="text-xs font-mono text-blue-300 whitespace-nowrap">9 etapas conectadas</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {demoSteps.map((item) => (
              <button
                key={item.step}
                type="button"
                onClick={() => {
                  if (item.nav === 'condominios') {
                    setSelectedCondoId('cond-1');
                  }
                  setActiveNav(item.nav);
                }}
                className="text-left p-3 rounded-lg bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 transition-colors group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white">{item.step}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-400 transition-colors shrink-0" />
                </div>
                <p className="text-[11px] text-slate-400 mt-1 leading-snug">{item.desc}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Gestor Financeiro Spotlight (placed first when signed in as Financeiro) */}
      {currentUser.perfil === 'financeiro' && financialManagerCard}

      {/* KPI Strip — 7 operational indicators */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-7 gap-3">
        <button
          type="button"
          onClick={() => setActiveNav('condominios')}
          className="text-left bg-white p-4 rounded-xl border border-slate-200 hover:border-blue-300 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Condomínios</span>
            <Building2 className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-2">
            {metrics.totalCondominios}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Contratos ativos</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveNav('unidades')}
          className="text-left bg-white p-4 rounded-xl border border-slate-200 hover:border-blue-300 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Unidades</span>
            <Gauge className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-2">
            {metrics.totalUnidades}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Consumidoras</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveNav('leituras')}
          className="text-left bg-white p-4 rounded-xl border border-slate-200 hover:border-blue-300 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Leituras no mês</span>
            <Camera className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-700 tabular-nums mt-2">
            {metrics.leiturasRealizadasMes}
          </div>
          <div className="text-[11px] text-emerald-700 mt-1">Coletadas em Nov/26</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveNav('tecnico-app')}
          className="text-left bg-white p-4 rounded-xl border border-slate-200 hover:border-blue-300 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Pendentes</span>
            <ClipboardList className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-amber-700 tabular-nums mt-2">
            {metrics.leiturasPendentes}
          </div>
          <div className="text-[11px] text-amber-700 mt-1">Aguardando campo</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveNav('contas')}
          className="text-left bg-white p-4 rounded-xl border border-slate-200 hover:border-blue-300 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Contas pendentes</span>
            <Receipt className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-2">
            {metrics.contasAguardando}
          </div>
          <div className="text-[11px] text-amber-700 mt-1">Aguardando rateio</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveNav('demonstrativos')}
          className="text-left bg-white p-4 rounded-xl border border-slate-200 hover:border-blue-300 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Rateios feitos</span>
            <FileSpreadsheet className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-2">
            {metrics.totalRateios}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Lotes fechados</div>
        </button>

        <div className="bg-slate-900 text-white p-4 rounded-xl border border-slate-800 col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-slate-300">
            <span className="text-xs font-medium">Total processado</span>
            <Droplets className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-xl font-bold text-white tabular-nums mt-2">
            {formatCurrency(metrics.valorTotalProcessado)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Rateado nos últimos ciclos</div>
        </div>
      </div>

      {/* Gestor Financeiro Summary Card (for Admin view) */}
      {currentUser.perfil !== 'financeiro' && financialManagerCard}

      {/* Main Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Evolução de Consumo Mensal (m³)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Volume total faturado pelas concessionárias nos últimos 6 meses
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500 whitespace-nowrap">
              Base · Todas as carteiras
            </span>
          </div>
          <MonthlyConsumptionChart data={monthlyChartData} height={225} />
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Leituras por Situação
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">Ciclo Novembro/2026</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveNav('leituras')}
                className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
              >
                Abrir fila
              </button>
            </div>
            <SituationBreakdownChart slices={situationSlices} />
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Total de unidades no ciclo</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {metrics.leiturasMes.length} unidades
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Row: Inconsistency Alerts & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <h2 className="text-base font-semibold text-slate-900">
                Alertas de Inconsistência e Validação
              </h2>
            </div>
            <button
              type="button"
              onClick={() =>
                setActiveNav(permissions.canValidateReadings ? 'conferencia-leituras' : 'leituras')
              }
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
            >
              Validar tudo
            </button>
          </div>

          {alertsList.length === 0 ? (
            <div className="p-8 text-center">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-900">Nenhuma inconsistência pendente</p>
              <p className="text-xs text-slate-500 mt-1">
                Todas as leituras do ciclo atual foram conferidas e aprovadas.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {alertsList.map((alerta) => {
                const condo = condoMap.get(alerta.condominioId);
                const unit = unitMap.get(alerta.unidadeId);
                return (
                  <div
                    key={alerta.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/80 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                        <span className="truncate">{condo?.nome}</span>
                        <span className="text-slate-300">·</span>
                        <span className="font-mono text-xs text-slate-700 shrink-0">
                          Unid. {unit?.numero}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-3 flex-wrap">
                        <ReadingStatusText status={alerta.status} />
                        {alerta.analiseIA?.alertaInconsistencia && (
                          <span className="text-xs text-slate-500 truncate max-w-md">
                            {alerta.analiseIA.alertaInconsistencia}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveNav(
                          permissions.canValidateReadings ? 'conferencia-leituras' : 'leituras'
                        )
                      }
                      className="px-3 py-1.5 text-xs font-medium text-blue-700 border border-blue-200 rounded-lg hover:bg-blue-50 transition-colors whitespace-nowrap shrink-0"
                    >
                      Conferir
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-slate-500" />
              <h2 className="text-base font-semibold text-slate-900">Atividades Recentes</h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveNav('usuarios')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
            >
              Ver auditoria
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {db.auditoria.slice(0, 5).map((item) => (
              <div key={item.id} className="px-5 py-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-slate-900">{item.acao}</span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                    {new Date(item.dataHora).toLocaleDateString('pt-BR')} ·{' '}
                    {new Date(item.dataHora).toLocaleTimeString('pt-BR', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-0.5">{item.detalhes}</p>
                <div className="text-[11px] text-slate-400 mt-1">
                  {item.usuarioNome} · {item.modulo}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Pending Utility Bills Quick Bar */}
      {metrics.contasAguardando > 0 && (
        <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold text-slate-900">
              {metrics.contasAguardando} conta(s) principal(is) aguardando processamento de rateio
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              Faturas importadas de {formatPeriodLabel('2026-11')} já possuem valores extraídos e podem ser simuladas no Motor de Rateio.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveNav('rateio')}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
          >
            Abrir Motor de Rateio
          </button>
        </div>
      )}
    </div>
  );
}
