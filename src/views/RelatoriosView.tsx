import React, { useMemo, useRef, useState } from 'react';
import { BarChart3, Download, FileDown, Loader2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AuditLogPanel } from '../components/AuditLogPanel';
import { MonthlyConsumptionChart } from '../components/Charts';
import {
  downloadCsvFile,
  formatCurrency,
  formatPeriodLabel,
} from '../services/exportService';
import { exportElementToPdf } from '../services/pdfService';
import { ReadingStatusText } from '../components/StatusIndicator';
import { MeterType } from '../types/domain';

type ReportTab =
  | 'condominio'
  | 'apartamento'
  | 'tecnicos'
  | 'inconsistencias'
  | 'contas';

const REPORT_TAB_LABELS: Record<ReportTab, string> = {
  condominio: 'Consumo por Condomínio',
  apartamento: 'Consumo por Apartamento',
  tecnicos: 'Produtividade dos Técnicos',
  inconsistencias: 'Pendências e Inconsistências',
  contas: 'Contas e Valores Rateados',
};

export function RelatoriosView() {
  const { db, notify, logAudit } = useApp();

  const [tab, setTab] = useState<ReportTab>('condominio');
  const [condoFilter, setCondoFilter] = useState('todos');
  const [periodFilter, setPeriodFilter] = useState('todos');
  const [blocoFilter, setBlocoFilter] = useState('todos');
  const [tipoFilter, setTipoFilter] = useState<'todos' | MeterType>('todos');
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const reportSheetRef = useRef<HTMLDivElement | null>(null);

  const condoMap = new Map(db.condominios.map((c) => [c.id, c]));
  const unitMap = new Map(db.unidades.map((u) => [u.id, u]));
  const blocoMap = new Map(db.blocos.map((b) => [b.id, b]));
  const meterMap = new Map(db.medidores.map((m) => [m.id, m]));
  const userMap = new Map(db.usuarios.map((u) => [u.id, u]));

  const periods = useMemo(() => {
    const set = new Set<string>();
    db.leituras.forEach((l) => set.add(l.periodoReferencia));
    db.contas.forEach((c) => set.add(c.periodoReferencia));
    return Array.from(set).sort().reverse();
  }, [db.leituras, db.contas]);

  const filteredReadings = useMemo(() => {
    return db.leituras.filter((l) => {
      const m = meterMap.get(l.medidorId);
      return (
        (condoFilter === 'todos' || l.condominioId === condoFilter) &&
        (periodFilter === 'todos' || l.periodoReferencia === periodFilter) &&
        (blocoFilter === 'todos' || l.blocoId === blocoFilter) &&
        (tipoFilter === 'todos' || m?.tipo === tipoFilter)
      );
    });
  }, [db.leituras, condoFilter, periodFilter, blocoFilter, tipoFilter]);

  const condoSummary = useMemo(() => {
    return db.condominios
      .filter((c) => condoFilter === 'todos' || c.id === condoFilter)
      .map((c) => {
        const contas = db.contas.filter(
          (ct) =>
            ct.condominioId === c.id &&
            (periodFilter === 'todos' || ct.periodoReferencia === periodFilter) &&
            (tipoFilter === 'todos' || ct.tipoConsumo === tipoFilter)
        );
        const leituras = filteredReadings.filter((l) => l.condominioId === c.id);
        const consumoInd = leituras.reduce((a, l) => a + (l.consumoCalculado || 0), 0);
        const valorContas = contas.reduce((a, ct) => a + ct.valorTotalFatura, 0);
        const consumoGeral = contas.reduce((a, ct) => a + ct.consumoTotalRegistrado, 0);
        return {
          condo: c,
          qtdContas: contas.length,
          consumoGeral,
          consumoInd,
          valorContas,
        };
      });
  }, [db.condominios, db.contas, condoFilter, periodFilter, tipoFilter, filteredReadings]);

  const techProductivity = useMemo(() => {
    return db.usuarios
      .filter((u) => u.perfil === 'tecnico')
      .map((tec) => {
        const assigned = filteredReadings.filter((l) => l.tecnicoId === tec.id);
        const done = assigned.filter((l) => l.status !== 'pendente').length;
        const approved = assigned.filter((l) => l.status === 'aprovada').length;
        const issues = assigned.filter((l) => l.status === 'inconsistencia').length;
        return {
          tec,
          total: assigned.length,
          done,
          approved,
          issues,
          pct: assigned.length > 0 ? Math.round((done / assigned.length) * 100) : 0,
        };
      });
  }, [db.usuarios, filteredReadings]);

  const handleExportReportCsv = () => {
    const headers = ['Condomínio', 'Bloco', 'Unidade', 'Período', 'Leitura Ant.', 'Leitura Atual', 'Consumo (m³)', 'Status'];
    const rows = filteredReadings.map((l) => [
      condoMap.get(l.condominioId)?.nome || '',
      blocoMap.get(l.blocoId)?.nome || '',
      unitMap.get(l.unidadeId)?.numero || '',
      formatPeriodLabel(l.periodoReferencia),
      l.leituraAnterior,
      l.leituraAtual ?? '',
      l.consumoCalculado ?? '',
      l.status,
    ]);
    downloadCsvFile('relatorio-condometria.csv', headers, rows);
    notify('Relatório exportado em CSV.');
  };

  const handleExportReportPdf = async () => {
    if (!reportSheetRef.current) return;

    setIsExportingPdf(true);
    try {
      const condoLabel =
        condoFilter === 'todos'
          ? 'Todos os condomínios'
          : condoMap.get(condoFilter)?.nome || 'Condomínio';
      const periodLabel =
        periodFilter === 'todos' ? 'Todos os períodos' : formatPeriodLabel(periodFilter);
      const blocoLabel =
        blocoFilter === 'todos' ? 'Todos os blocos' : blocoMap.get(blocoFilter)?.nome || 'Bloco';
      const tipoLabel =
        tipoFilter === 'todos'
          ? 'Todos os tipos'
          : tipoFilter === 'hidrometro'
          ? 'Água'
          : tipoFilter === 'energia'
          ? 'Energia'
          : 'Gás';

      const tabTitle = REPORT_TAB_LABELS[tab];
      const orientation =
        tab === 'apartamento' || tab === 'tecnicos' || tab === 'contas'
          ? 'landscape'
          : 'portrait';

      await exportElementToPdf(reportSheetRef.current, {
        filename: `relatorio-${tab}-${periodFilter === 'todos' ? 'consolidado' : periodFilter}.pdf`,
        orientation,
        headerTitle: `CondoMetria · Relatório: ${tabTitle}`,
        headerSubtitle: `${condoLabel} · ${periodLabel} · ${blocoLabel} · ${tipoLabel}`,
        footerLabel: `CondoMetria · Relatórios Operacionais e Financeiros`,
      });

      logAudit(
        'Relatórios',
        'Relatório financeiro/operacional baixado em PDF',
        `${tabTitle} (${condoLabel} · ${periodLabel})`,
        {
          operacao: 'acesso',
          registroAlvo: `Relatório — ${tabTitle}`,
          valorAnterior: 'Visualização em tela',
          valorNovo: `PDF exportado (${condoLabel} · ${periodLabel})`,
        }
      );
      notify(`PDF do relatório "${tabTitle}" baixado.`);
    } catch (err) {
      console.error('Erro ao gerar PDF do relatório:', err);
      notify('Não foi possível gerar o PDF do relatório. Tente novamente.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Relatórios Operacionais e Financeiros
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Analise consumos por condomínio e apartamento, produtividade dos técnicos, inconsistências e contas rateadas.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={handleExportReportCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar CSV Filtrado
          </button>
          <button
            type="button"
            disabled={isExportingPdf}
            onClick={handleExportReportPdf}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap"
          >
            {isExportingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileDown className="w-3.5 h-3.5" />
            )}
            {isExportingPdf ? 'Gerando PDF...' : 'Baixar Relatório (PDF)'}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <select
          value={condoFilter}
          onChange={(e) => {
            setCondoFilter(e.target.value);
            setBlocoFilter('todos');
          }}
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
          value={periodFilter}
          onChange={(e) => setPeriodFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
        >
          <option value="todos">Todos os períodos</option>
          {periods.map((p) => (
            <option key={p} value={p}>
              {formatPeriodLabel(p)}
            </option>
          ))}
        </select>

        <select
          value={blocoFilter}
          onChange={(e) => setBlocoFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
        >
          <option value="todos">Todos os blocos</option>
          {db.blocos
            .filter((b) => condoFilter === 'todos' || b.condominioId === condoFilter)
            .map((b) => (
              <option key={b.id} value={b.id}>
                {b.nome}
              </option>
            ))}
        </select>

        <select
          value={tipoFilter}
          onChange={(e) => setTipoFilter(e.target.value as 'todos' | MeterType)}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
        >
          <option value="todos">Todos os tipos de consumo</option>
          <option value="hidrometro">Água (Hidrômetro)</option>
          <option value="energia">Energia Elétrica</option>
          <option value="gas">Gás</option>
        </select>
      </div>

      {/* Report Tabs */}
      <div className="bg-white border border-slate-200 rounded-xl p-1.5 flex items-center gap-1 overflow-x-auto">
        {(
          [
            ['condominio', 'Consumo por Condomínio'],
            ['apartamento', 'Consumo por Apartamento'],
            ['tecnicos', 'Produtividade dos Técnicos'],
            ['inconsistencias', 'Pendências e Inconsistências'],
            ['contas', 'Contas e Valores Rateados'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              tab === id
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab Content (captured cleanly to PDF preserving screen layout) */}
      <div ref={reportSheetRef} className="space-y-5">
      {tab === 'condominio' && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <BarChart3 className="w-4 h-4 text-blue-700" />
              <h2 className="text-sm font-semibold text-slate-900">
                Comparativo por Condomínio (Consumo Geral Faturado)
              </h2>
            </div>
            <MonthlyConsumptionChart
              height={200}
              data={condoSummary.map((s) => ({
                label: s.condo.nome.split(' ').slice(0, 2).join(' '),
                consumoM3: s.consumoGeral,
                valorReais: s.valorContas,
              }))}
            />
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="text-left px-5 py-3 font-medium">Condomínio</th>
                  <th className="text-right px-5 py-3 font-medium">Faturas</th>
                  <th className="text-right px-5 py-3 font-medium">Consumo Geral</th>
                  <th className="text-right px-5 py-3 font-medium">Consumo Individual Medido</th>
                  <th className="text-right px-5 py-3 font-medium">Valor Faturado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {condoSummary.map((s) => (
                  <tr key={s.condo.id}>
                    <td className="px-5 py-3 font-medium text-slate-900">{s.condo.nome}</td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums">{s.qtdContas}</td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums">
                      {s.consumoGeral} m³
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-blue-700 font-semibold">
                      {s.consumoInd} m³
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums font-semibold">
                      {formatCurrency(s.valorContas)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'apartamento' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="text-left px-5 py-3 font-medium">Condomínio</th>
                  <th className="text-left px-5 py-3 font-medium">Unidade</th>
                  <th className="text-left px-5 py-3 font-medium">Período</th>
                  <th className="text-right px-5 py-3 font-medium">Anterior</th>
                  <th className="text-right px-5 py-3 font-medium">Atual</th>
                  <th className="text-right px-5 py-3 font-medium">Consumo</th>
                  <th className="text-left px-5 py-3 font-medium">Situação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredReadings.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50">
                    <td className="px-5 py-2.5 text-slate-700">
                      {condoMap.get(l.condominioId)?.nome}
                    </td>
                    <td className="px-5 py-2.5 font-mono font-semibold text-slate-900">
                      {unitMap.get(l.unidadeId)?.numero}
                    </td>
                    <td className="px-5 py-2.5 text-slate-600">
                      {formatPeriodLabel(l.periodoReferencia)}
                    </td>
                    <td className="px-5 py-2.5 text-right font-mono tabular-nums">
                      {l.leituraAnterior}
                    </td>
                    <td className="px-5 py-2.5 text-right font-mono tabular-nums">
                      {l.leituraAtual ?? '—'}
                    </td>
                    <td className="px-5 py-2.5 text-right font-mono tabular-nums font-semibold text-blue-700">
                      {l.consumoCalculado !== null ? `${l.consumoCalculado} m³` : '—'}
                    </td>
                    <td className="px-5 py-2.5">
                      <ReadingStatusText status={l.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'tecnicos' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="text-left px-5 py-3 font-medium">Técnico</th>
                <th className="text-right px-5 py-3 font-medium">Atribuídas</th>
                <th className="text-right px-5 py-3 font-medium">Coletadas</th>
                <th className="text-right px-5 py-3 font-medium">Aprovadas</th>
                <th className="text-right px-5 py-3 font-medium">Inconsistências</th>
                <th className="text-right px-5 py-3 font-medium">Conclusão</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {techProductivity.map((tp) => (
                <tr key={tp.tec.id}>
                  <td className="px-5 py-3 font-medium text-slate-900">{tp.tec.nome}</td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums">{tp.total}</td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums text-blue-700 font-semibold">
                    {tp.done}
                  </td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums text-emerald-700">
                    {tp.approved}
                  </td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums text-red-700">
                    {tp.issues}
                  </td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums font-semibold">
                    {tp.pct}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'inconsistencias' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="text-left px-5 py-3 font-medium">Condomínio / Unidade</th>
                <th className="text-left px-5 py-3 font-medium">Técnico</th>
                <th className="text-left px-5 py-3 font-medium">Situação</th>
                <th className="text-left px-5 py-3 font-medium">Motivo / Diagnóstico IA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredReadings
                .filter((l) => l.status !== 'aprovada')
                .map((l) => (
                  <tr key={l.id}>
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900">
                        {condoMap.get(l.condominioId)?.nome} · Unid. {unitMap.get(l.unidadeId)?.numero}
                      </div>
                      <div className="text-xs text-slate-400">
                        {formatPeriodLabel(l.periodoReferencia)}
                      </div>
                    </td>
                    <td className="px-5 py-3 text-slate-600">{userMap.get(l.tecnicoId)?.nome}</td>
                    <td className="px-5 py-3">
                      <ReadingStatusText status={l.status} />
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600">
                      {l.analiseIA?.alertaInconsistencia ||
                        (l.status === 'pendente'
                          ? 'Unidade ainda não visitada no ciclo'
                          : 'Aguardando conferência do gestor')}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'contas' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="text-left px-5 py-3 font-medium">Condomínio</th>
                <th className="text-left px-5 py-3 font-medium">Competência</th>
                <th className="text-right px-5 py-3 font-medium">Consumo Geral</th>
                <th className="text-right px-5 py-3 font-medium">Soma Medidores</th>
                <th className="text-right px-5 py-3 font-medium">Valor Rateado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.rateios
                .filter(
                  (r) =>
                    (condoFilter === 'todos' || r.condominioId === condoFilter) &&
                    (periodFilter === 'todos' || r.periodoReferencia === periodFilter)
                )
                .map((r) => (
                  <tr key={r.id}>
                    <td className="px-5 py-3 font-medium text-slate-900">
                      {condoMap.get(r.condominioId)?.nome}
                    </td>
                    <td className="px-5 py-3 text-slate-600">
                      {formatPeriodLabel(r.periodoReferencia)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums">
                      {r.consumoGeralConcessionaria} m³
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-blue-700">
                      {r.somaConsumosIndividuais} m³
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums font-bold">
                      {formatCurrency(r.totalDistribuido)}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
      </div>

      <AuditLogPanel
        showModuleFilter
        title="Log de Auditoria — Visão Gerencial"
      />
    </div>
  );
}
