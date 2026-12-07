import { Condominio, Rateio, RateioItem } from '../types/domain';
import { MODELO_RATEIO_LABELS } from './rateioEngine';

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

export function formatPeriodLabel(ym: string): string {
  const [year, month] = ym.split('-');
  const months = [
    'Jan',
    'Fev',
    'Mar',
    'Abr',
    'Mai',
    'Jun',
    'Jul',
    'Ago',
    'Set',
    'Out',
    'Nov',
    'Dez',
  ];
  const mIdx = Number(month) - 1;
  return `${months[mIdx] || month}/${year}`;
}

export function resolveItemBreakdown(item: RateioItem) {
  const valorTaxaFixa =
    item.valorTaxaFixa !== undefined ? item.valorTaxaFixa : item.valorTaxasAdicionais || 0;
  const valorOutrosEncargos =
    item.valorOutrosEncargos !== undefined ? item.valorOutrosEncargos : 0;
  return {
    valorAgua: item.valorConsumo,
    valorEsgoto: item.valorEsgoto,
    valorTaxaFixa,
    valorAreaComum: item.valorAreaComum,
    valorOutrosEncargos,
    valorTotal: item.valorTotal,
  };
}

export function downloadCsvFile(
  filename: string,
  headers: string[],
  rows: (string | number)[][]
): void {
  const escape = (cell: string | number) => {
    const str = String(cell ?? '');
    if (str.includes(';') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent =
    '\uFEFF' +
    [headers.map(escape).join(';'), ...rows.map((r) => r.map(escape).join(';'))].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportRateioConsolidadoCsv(
  condominio: Condominio,
  rateio: Rateio,
  customItems?: RateioItem[]
): void {
  const headers = [
    'Condomínio',
    'Competência',
    'Apartamento',
    'Bloco',
    'Responsável',
    'Leitura Anterior (m³)',
    'Leitura Atual (m³)',
    'Consumo (m³)',
    'Participação (%)',
    'Valor da Água (R$)',
    'Valor do Esgoto (R$)',
    'Taxa Fixa (R$)',
    'Área Comum (R$)',
    'Outros Encargos (R$)',
    'Valor Total a Pagar (R$)',
  ];

  const source = customItems || rateio.itens;
  const rows = source.map((item) => {
    const b = resolveItemBreakdown(item);
    return [
      condominio.nome,
      formatPeriodLabel(rateio.periodoReferencia),
      item.unidadeNumero,
      item.blocoNome,
      item.responsavelNome,
      item.leituraAnterior,
      item.leituraAtual,
      item.consumoIndividual,
      item.percentualParticipacao.toFixed(2).replace('.', ','),
      b.valorAgua.toFixed(2).replace('.', ','),
      b.valorEsgoto.toFixed(2).replace('.', ','),
      b.valorTaxaFixa.toFixed(2).replace('.', ','),
      b.valorAreaComum.toFixed(2).replace('.', ','),
      b.valorOutrosEncargos.toFixed(2).replace('.', ','),
      b.valorTotal.toFixed(2).replace('.', ','),
    ];
  });

  downloadCsvFile(
    `rateio-${condominio.nome.toLowerCase().replace(/\s+/g, '-')}-${rateio.periodoReferencia}.csv`,
    headers,
    rows
  );
}

export function downloadStatementHtmlDocument(
  condominio: Condominio,
  rateio: Rateio,
  items: RateioItem[],
  historyByUnit: Record<string, { periodo: string; consumo: number; valor: number }[]>,
  dataVencimento?: string
): void {
  const vencimentoFmt = dataVencimento
    ? new Date(dataVencimento + 'T00:00:00').toLocaleDateString('pt-BR')
    : 'Não informado';
  const regrasText =
    rateio.regrasAplicadasResumo || MODELO_RATEIO_LABELS[rateio.modeloAplicado].nome;

  const sections = items
    .map((item) => {
      const b = resolveItemBreakdown(item);
      const hist = historyByUnit[item.unidadeId] || [];
      const histRows = hist
        .map(
          (h) => `
          <tr>
            <td style="padding:6px 10px;border-bottom:1px solid #e2e8f0;">${formatPeriodLabel(h.periodo)}</td>
            <td style="padding:6px 10px;border-bottom:1px solid #e2e8f0;text-align:right;font-family:monospace;">${h.consumo} m³</td>
            <td style="padding:6px 10px;border-bottom:1px solid #e2e8f0;text-align:right;font-family:monospace;font-weight:600;">${formatCurrency(h.valor)}</td>
          </tr>`
        )
        .join('');

      return `
      <section style="page-break-after:always;padding:32px;max-width:780px;margin:0 auto 24px auto;background:#fff;border:1px solid #cbd5e1;border-radius:12px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0f172a;padding-bottom:16px;margin-bottom:20px;">
          <div>
            <div style="font-size:12px;color:#1d4ed8;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;">CondoMetria · Demonstrativo Individual de Consumo</div>
            <h1 style="margin:6px 0 4px 0;font-size:20px;color:#0f172a;">${condominio.nome}</h1>
            <div style="font-size:12px;color:#475569;">CNPJ ${condominio.cnpj} · ${condominio.endereco} · ${condominio.cidade}/${condominio.estado}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:11px;color:#64748b;">Competência</div>
            <div style="font-size:16px;font-weight:700;color:#1d4ed8;">${formatPeriodLabel(rateio.periodoReferencia)}</div>
            <div style="font-size:11px;color:#475569;margin-top:4px;">Vencimento: <strong>${vencimentoFmt}</strong></div>
          </div>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;background:#0f172a;color:#fff;padding:16px 20px;border-radius:10px;margin-bottom:18px;">
          <div>
            <div style="font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:0.05em;">Valor Final a Pagar</div>
            <div style="font-size:12px;color:#cbd5e1;margin-top:2px;">${item.blocoNome} · Apartamento ${item.unidadeNumero} · ${item.responsavelNome}</div>
          </div>
          <div style="font-size:24px;font-weight:800;font-family:monospace;color:#ffffff;">${formatCurrency(b.valorTotal)}</div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:18px;">
          <div style="border:1px solid #e2e8f0;padding:12px;border-radius:8px;">
            <div style="font-size:11px;color:#64748b;">Leitura Anterior</div>
            <div style="font-size:18px;font-weight:700;font-family:monospace;">${item.leituraAnterior} m³</div>
          </div>
          <div style="border:1px solid #e2e8f0;padding:12px;border-radius:8px;">
            <div style="font-size:11px;color:#64748b;">Leitura Atual</div>
            <div style="font-size:18px;font-weight:700;font-family:monospace;">${item.leituraAtual} m³</div>
          </div>
          <div style="border:1px solid #bfdbfe;background:#eff6ff;padding:12px;border-radius:8px;">
            <div style="font-size:11px;color:#1e40af;">Consumo Individual</div>
            <div style="font-size:18px;font-weight:700;color:#1d4ed8;font-family:monospace;">${item.consumoIndividual} m³ (${item.percentualParticipacao.toFixed(1)}%)</div>
          </div>
        </div>

        <table style="width:100%;border-collapse:collapse;margin-bottom:16px;font-size:13px;">
          <thead>
            <tr style="background:#f1f5f9;text-align:left;">
              <th style="padding:8px 10px;border-bottom:1px solid #cbd5e1;">Composição Detalhada dos Valores</th>
              <th style="padding:8px 10px;border-bottom:1px solid #cbd5e1;text-align:right;">Valor</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">Valor da água</td>
              <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:right;font-family:monospace;">${formatCurrency(b.valorAgua)}</td>
            </tr>
            <tr>
              <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">Valor do esgoto</td>
              <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:right;font-family:monospace;">${formatCurrency(b.valorEsgoto)}</td>
            </tr>
            <tr>
              <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">Taxa fixa</td>
              <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:right;font-family:monospace;">${formatCurrency(b.valorTaxaFixa)}</td>
            </tr>
            <tr>
              <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">Rateio de área comum</td>
              <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:right;font-family:monospace;">${formatCurrency(b.valorAreaComum)}</td>
            </tr>
            <tr>
              <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">Outros encargos da fatura</td>
              <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:right;font-family:monospace;">${formatCurrency(b.valorOutrosEncargos)}</td>
            </tr>
            <tr style="background:#0f172a;color:#ffffff;">
              <td style="padding:10px;font-weight:700;">Valor Final a Pagar</td>
              <td style="padding:10px;text-align:right;font-weight:700;font-family:monospace;font-size:15px;">${formatCurrency(b.valorTotal)}</td>
            </tr>
          </tbody>
        </table>

        <div style="font-size:11px;color:#475569;background:#f8fafc;border:1px solid #e2e8f0;padding:10px 12px;border-radius:8px;margin-bottom:16px;">
          <strong>Regras de rateio aplicadas:</strong> ${regrasText}
        </div>

        ${
          hist.length > 0
            ? `<div style="margin-top:16px;">
                <div style="font-size:12px;font-weight:700;color:#334155;margin-bottom:8px;">Histórico de Consumo e Valores</div>
                <table style="width:100%;border-collapse:collapse;font-size:12px;">
                  <thead>
                    <tr style="background:#f8fafc;text-align:left;">
                      <th style="padding:6px 10px;border-bottom:1px solid #cbd5e1;">Competência</th>
                      <th style="padding:6px 10px;border-bottom:1px solid #cbd5e1;text-align:right;">Consumo</th>
                      <th style="padding:6px 10px;border-bottom:1px solid #cbd5e1;text-align:right;">Valor a Pagar</th>
                    </tr>
                  </thead>
                  <tbody>${histRows}</tbody>
                </table>
              </div>`
            : ''
        }
      </section>`;
    })
    .join('\n');

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>Demonstrativo - ${condominio.nome} - ${rateio.periodoReferencia}</title>
</head>
<body style="font-family:system-ui,-apple-system,sans-serif;background:#f1f5f9;margin:0;padding:24px;color:#0f172a;">
  ${sections}
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const suffix = items.length === 1 ? `unid-${items[0].unidadeNumero}` : 'lote-completo';
  link.href = url;
  link.setAttribute(
    'download',
    `demonstrativo-${condominio.nome.toLowerCase().replace(/\s+/g, '-')}-${rateio.periodoReferencia}-${suffix}.html`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
