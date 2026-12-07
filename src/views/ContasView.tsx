import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileText,
  Loader2,
  Plus,
  Receipt,
  ScanText,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Modal } from '../components/Modal';
import { AuditLogPanel } from '../components/AuditLogPanel';
import { ContaExtraidaIA, simulateUtilityBillOCR } from '../services/aiSimulationService';
import { formatCurrency, formatPeriodLabel } from '../services/exportService';
import { MeterType } from '../types/domain';

export function ContasView() {
  const { db, addConta, deleteConta, setActiveNav, permissions } = useApp();

  const [condoFilter, setCondoFilter] = useState('todos');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isNewOpen, setIsNewOpen] = useState(false);
  const [isAiImporting, setIsAiImporting] = useState(false);
  const [aiPreview, setAiPreview] = useState<ContaExtraidaIA | null>(null);

  const [form, setForm] = useState({
    condominioId: db.condominios[0]?.id || '',
    tipoConsumo: 'hidrometro' as MeterType,
    concessionaria: 'Sabesp — Companhia de Saneamento Básico',
    numeroFatura: '',
    periodoReferencia: '2026-11',
    dataVencimento: '2026-12-10',
    consumoTotalRegistrado: 0,
    valorTotalFatura: 0,
    taxasAdicionais: 0,
    multasJuros: 0,
    arquivoAnexoNome: '',
    importadaPorIA: false,
  });

  const condoMap = new Map(db.condominios.map((c) => [c.id, c]));

  const filteredBills = useMemo(() => {
    return db.contas.filter(
      (c) => condoFilter === 'todos' || c.condominioId === condoFilter
    );
  }, [db.contas, condoFilter]);

  const handleRunAiImport = async (fileNameOverride?: string) => {
    setIsAiImporting(true);
    setAiPreview(null);
    const condo = condoMap.get(form.condominioId);
    const fileName =
      fileNameOverride ||
      form.arquivoAnexoNome ||
      `fatura-${form.tipoConsumo}-${form.periodoReferencia}.pdf`;

    const extracted = await simulateUtilityBillOCR({
      fileName,
      condominio: condo,
      tipoConsumo: form.tipoConsumo,
      periodoSugerido: form.periodoReferencia,
    });

    setAiPreview(extracted);
    setForm((prev) => ({
      ...prev,
      concessionaria: extracted.concessionaria,
      numeroFatura: extracted.numeroFatura,
      periodoReferencia: extracted.periodoReferencia,
      dataVencimento: extracted.dataVencimento,
      consumoTotalRegistrado: extracted.consumoTotalRegistrado,
      valorTotalFatura: extracted.valorTotalFatura,
      taxasAdicionais: extracted.taxasAdicionais,
      multasJuros: extracted.multasJuros,
      arquivoAnexoNome: fileName,
      importadaPorIA: true,
    }));
    setIsAiImporting(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setForm((prev) => ({ ...prev, arquivoAnexoNome: file.name }));
  };

  const handleConfirmSave = (e: React.FormEvent) => {
    e.preventDefault();
    addConta({
      condominioId: form.condominioId,
      tipoConsumo: form.tipoConsumo,
      concessionaria: form.concessionaria,
      numeroFatura: form.numeroFatura || `FAT-${Date.now().toString().slice(-6)}`,
      periodoReferencia: form.periodoReferencia,
      dataVencimento: form.dataVencimento,
      consumoTotalRegistrado: Number(form.consumoTotalRegistrado),
      valorTotalFatura: Number(form.valorTotalFatura),
      taxasAdicionais: Number(form.taxasAdicionais),
      multasJuros: Number(form.multasJuros),
      arquivoAnexoNome: form.arquivoAnexoNome || undefined,
      importadaPorIA: form.importadaPorIA,
      status: 'aguardando_processamento',
    });
    setIsNewOpen(false);
    setAiPreview(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Gestão de Contas Principais
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Registre faturas das concessionárias ou utilize a leitura automática com IA para conferência.
          </p>
        </div>

        {permissions.canManageBills && (
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setAiPreview(null);
                setIsNewOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Registrar / Importar Conta
            </button>
          </div>
        )}
      </div>

      {/* Filter bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <label className="text-xs font-medium text-slate-600 whitespace-nowrap">
            Filtrar condomínio:
          </label>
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
        </div>

        <div className="text-xs text-slate-500 font-mono tabular-nums">
          {filteredBills.length} fatura(s) ·{' '}
          {filteredBills.filter((b) => b.status === 'aguardando_processamento').length} aguardando rateio
        </div>
      </div>

      {/* Bills Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="text-left px-5 py-3 font-medium">Condomínio</th>
                <th className="text-left px-5 py-3 font-medium">Concessionária / Fatura</th>
                <th className="text-left px-5 py-3 font-medium">Referência</th>
                <th className="text-left px-5 py-3 font-medium">Vencimento</th>
                <th className="text-right px-5 py-3 font-medium">Consumo Geral</th>
                <th className="text-right px-5 py-3 font-medium">Valor Total</th>
                <th className="text-left px-5 py-3 font-medium">Situação</th>
                <th className="text-right px-5 py-3 font-medium">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredBills.map((conta) => {
                const condo = condoMap.get(conta.condominioId);
                return (
                  <tr key={conta.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-900">{condo?.nome}</div>
                      <div className="text-xs text-slate-500 capitalize">
                        {conta.tipoConsumo === 'hidrometro' ? 'Água / Esgoto' : conta.tipoConsumo}
                        {conta.importadaPorIA && ' · Leitura por IA'}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="text-slate-800">{conta.concessionaria}</div>
                      <div className="text-xs font-mono text-slate-400">
                        {conta.numeroFatura}
                        {conta.arquivoAnexoNome ? ` · ${conta.arquivoAnexoNome}` : ''}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-medium text-slate-800">
                      {formatPeriodLabel(conta.periodoReferencia)}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-600 tabular-nums">
                      {new Date(conta.dataVencimento).toLocaleDateString('pt-BR')}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-800">
                      {conta.consumoTotalRegistrado}{' '}
                      {conta.tipoConsumo === 'energia' ? 'kWh' : 'm³'}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {formatCurrency(conta.valorTotalFatura)}
                    </td>
                    <td className="px-5 py-3.5 text-xs">
                      {conta.status === 'processada' ? (
                        <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Processada
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-amber-700 font-medium">
                          <Receipt className="w-3.5 h-3.5" />
                          Aguardando rateio
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        {conta.status === 'aguardando_processamento' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setActiveNav('rateio')}
                              className="px-3 py-1.5 text-xs font-semibold text-blue-700 border border-blue-200 rounded-lg hover:bg-blue-50 whitespace-nowrap"
                            >
                              Ratear Conta
                            </button>
                            {permissions.canManageBills &&
                              (confirmDeleteId === conta.id ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      deleteConta(conta.id);
                                      setConfirmDeleteId(null);
                                    }}
                                    className="px-2.5 py-1.5 text-xs font-semibold text-white bg-rose-600 rounded-lg hover:bg-rose-700 whitespace-nowrap"
                                  >
                                    Confirmar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="px-2 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50"
                                  >
                                    Não
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(conta.id)}
                                  title="Excluir conta não processada"
                                  className="p-1.5 text-rose-600 border border-rose-200 rounded-lg hover:bg-rose-50"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              ))}
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setActiveNav('demonstrativos')}
                            className="px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                          >
                            Demonstrativos
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Registrar / Importar Conta com IA */}
      <Modal
        open={isNewOpen}
        onClose={() => setIsNewOpen(false)}
        title="Registrar Conta da Concessionária"
        subtitle="Anexe o PDF ou fotografia da fatura e clique em Importar Conta com IA para preencher e conferir os valores."
        maxWidth="4xl"
      >
        <form onSubmit={handleConfirmSave} className="space-y-5">
          {/* AI Upload & Trigger Box */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <ScanText className="w-4 h-4 text-blue-700" />
                Leitura Automática de Fatura (OCR Simulado)
              </div>
              <p className="text-xs text-slate-600">
                Anexe um arquivo PDF/imagem real ou teste com um documento demonstrativo para extrair valores, consumo e vencimento.
              </p>
              <div className="flex items-center gap-3 pt-1 flex-wrap">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  {form.arquivoAnexoNome ? form.arquivoAnexoNome : 'Anexar PDF / Foto da conta'}
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
                {!form.arquivoAnexoNome && (
                  <span className="text-[11px] text-slate-400">
                    Ou clique direto no botão ao lado para simular fatura Sabesp/Sanasa
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              disabled={isAiImporting}
              onClick={() => handleRunAiImport()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {isAiImporting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Interpretando fatura...
                </>
              ) : (
                <>
                  <ScanText className="w-4 h-4" />
                  IMPORTAR CONTA COM IA
                </>
              )}
            </button>
          </div>

          {/* Tela de Conferência da IA */}
          {aiPreview && (
            <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-blue-900">
                  Tela de Conferência · Dados identificados pela IA (revise abaixo antes de confirmar)
                </span>
                <span className="text-xs font-mono font-semibold text-blue-800 tabular-nums">
                  Confiança {aiPreview.confiancaExtracao}% · Tarifa média{' '}
                  {formatCurrency(aiPreview.tarifaMediaUnitaria)}/unid
                </span>
              </div>
              <div className="flex items-center gap-3 flex-wrap text-[11px] text-blue-800">
                {aiPreview.camposDetectados.map((campo) => (
                  <span key={campo} className="inline-flex items-center gap-1">
                    <FileText className="w-3 h-3" />
                    {campo}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Editable Review Form */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Condomínio *</label>
              <select
                value={form.condominioId}
                onChange={(e) => setForm({ ...form, condominioId: e.target.value })}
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
                Tipo de consumo *
              </label>
              <select
                value={form.tipoConsumo}
                onChange={(e) => setForm({ ...form, tipoConsumo: e.target.value as MeterType })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="hidrometro">Água e Esgoto (m³)</option>
                <option value="energia">Energia Elétrica (kWh)</option>
                <option value="gas">Gás Canalizado (m³)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Concessionária *
              </label>
              <input
                required
                type="text"
                value={form.concessionaria}
                onChange={(e) => setForm({ ...form, concessionaria: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Número da fatura *
              </label>
              <input
                required
                type="text"
                value={form.numeroFatura}
                onChange={(e) => setForm({ ...form, numeroFatura: e.target.value })}
                placeholder="FAT-202611-001"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Período de referência *
              </label>
              <input
                required
                type="month"
                value={form.periodoReferencia}
                onChange={(e) => setForm({ ...form, periodoReferencia: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Data de vencimento *
              </label>
              <input
                required
                type="date"
                value={form.dataVencimento}
                onChange={(e) => setForm({ ...form, dataVencimento: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Consumo total registrado *
              </label>
              <input
                required
                type="number"
                min={0}
                step="0.1"
                value={form.consumoTotalRegistrado}
                onChange={(e) =>
                  setForm({ ...form, consumoTotalRegistrado: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Valor total da fatura (R$) *
              </label>
              <input
                required
                type="number"
                min={0}
                step="0.01"
                value={form.valorTotalFatura}
                onChange={(e) => setForm({ ...form, valorTotalFatura: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono tabular-nums font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Taxas adicionais (R$)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.taxasAdicionais}
                onChange={(e) => setForm({ ...form, taxasAdicionais: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Multas e juros (R$)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.multasJuros}
                onChange={(e) => setForm({ ...form, multasJuros: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setIsNewOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
            >
              Confirmar e Salvar Conta
            </button>
          </div>
        </form>
      </Modal>

      <AuditLogPanel
        modulos={['Contas Principais']}
        title="Log de Auditoria — Contas Principais"
      />
    </div>
  );
}
