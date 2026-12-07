import { AnaliseIALeitura, Condominio, MeterType } from '../types/domain';

export interface ContaExtraidaIA {
  concessionaria: string;
  numeroFatura: string;
  periodoReferencia: string;
  dataVencimento: string;
  consumoTotalRegistrado: number;
  valorTotalFatura: number;
  taxasAdicionais: number;
  multasJuros: number;
  tarifaMediaUnitaria: number;
  confiancaExtracao: number;
  camposDetectados: string[];
}

export const SAMPLE_METER_PRESETS = [
  {
    id: 'sample-clear',
    label: 'Hidrômetro Nítido (01258 m³)',
    description: 'Leitura clara com alta luminosidade e dígitos legíveis',
    fotoUrl: '/src/assets/images/meter_water_clear_1795713906934.jpg',
    simulatedDigits: 1258,
    quality: 'alta' as const,
    confidence: 97,
  },
  {
    id: 'sample-condensation',
    label: 'Visor com Condensação (00842 m³)',
    description: 'Sombra parcial e umidade no visor — exige conferência',
    fotoUrl: '/src/assets/images/meter_water_condensation_1795713907010.jpg',
    simulatedDigits: 842,
    quality: 'baixa' as const,
    confidence: 68,
  },
  {
    id: 'sample-new',
    label: 'Medidor Substituído (00014 m³)',
    description: 'Equipamento novo com leitura inferior à anterior (alerta)',
    fotoUrl: '/src/assets/images/meter_water_new_1795713907510.jpg',
    simulatedDigits: 14,
    quality: 'alta' as const,
    confidence: 95,
  },
];

/**
 * Simulates AI OCR extraction for a concessionaire utility bill (PDF/Photo).
 * Designed with an adapter interface ready to plug into Gemini / Document AI.
 */
export async function simulateUtilityBillOCR(params: {
  fileName: string;
  condominio?: Condominio;
  tipoConsumo: MeterType;
  periodoSugerido?: string;
}): Promise<ContaExtraidaIA> {
  await new Promise((resolve) => setTimeout(resolve, 950));

  const { fileName, condominio, tipoConsumo, periodoSugerido } = params;
  const lower = fileName.toLowerCase();

  let concessionaria = 'Sabesp — Companhia de Saneamento Básico';
  if (tipoConsumo === 'energia' || lower.includes('enel') || lower.includes('energia')) {
    concessionaria = 'Enel Distribuição São Paulo';
  } else if (tipoConsumo === 'gas' || lower.includes('comgas') || lower.includes('gas')) {
    concessionaria = 'Comgás — Cia de Gás de São Paulo';
  } else if (condominio?.cidade.toLowerCase().includes('campinas')) {
    concessionaria = 'Sanasa Campinas';
  }

  const unitsCount = condominio?.qtdApartamentos || 16;
  const baseConsumption =
    tipoConsumo === 'hidrometro'
      ? Math.round(unitsCount * 11.5)
      : tipoConsumo === 'energia'
      ? Math.round(unitsCount * 185)
      : Math.round(unitsCount * 9.5);

  const tarifaMedia =
    tipoConsumo === 'energia' ? 0.89 : tipoConsumo === 'gas' ? 7.45 : 14.25;

  const valorConsumo = Number((baseConsumption * tarifaMedia).toFixed(2));
  const taxasAdicionais = Number((unitsCount * 6.5).toFixed(2));
  const valorTotal = Number((valorConsumo + taxasAdicionais).toFixed(2));

  const periodo = periodoSugerido || '2026-11';
  const [yr, mo] = periodo.split('-');
  const nextMonth = Number(mo) === 12 ? 1 : Number(mo) + 1;
  const nextYear = Number(mo) === 12 ? Number(yr) + 1 : Number(yr);
  const vencimento = `${nextYear}-${String(nextMonth).padStart(2, '0')}-10`;

  return {
    concessionaria,
    numeroFatura: `FAT-${yr}${mo}-${Math.floor(10000 + Math.random() * 89999)}`,
    periodoReferencia: periodo,
    dataVencimento: vencimento,
    consumoTotalRegistrado: baseConsumption,
    valorTotalFatura: valorTotal,
    taxasAdicionais,
    multasJuros: 0,
    tarifaMediaUnitaria: tarifaMedia,
    confiancaExtracao: 96,
    camposDetectados: [
      'CNPJ e Razão Social da Concessionária',
      'Código de Instalação / RGI',
      'Leitura Anterior e Atual do Medidor Geral',
      'Faixas Tarifárias (Água + Esgoto)',
      'Data de Vencimento e Código de Barras',
    ],
  };
}

/**
 * Simulates "Leitura Inteligente por IA" on a meter photograph.
 * Evaluates image quality, OCR confidence, decimal places, and anomaly checks against previous reading.
 */
export async function simulateMeterPhotoOCR(params: {
  leituraAnterior: number;
  tipoMedidor: MeterType;
  presetId?: string;
  fileName?: string;
  mediaHistoricaUnidade?: number;
}): Promise<AnaliseIALeitura> {
  await new Promise((resolve) => setTimeout(resolve, 900));

  const {
    leituraAnterior,
    tipoMedidor,
    presetId,
    fileName = '',
    mediaHistoricaUnidade = 10,
  } = params;

  let numeracaoIdentificada: number;
  let qualidadeImagem: 'alta' | 'media' | 'baixa' = 'alta';
  let confiancaPercentual = 96;
  let observacaoIA =
    'Dígitos mecânicos alinhados, iluminação uniforme e sem reflexos obstrutivos.';

  const preset = SAMPLE_METER_PRESETS.find((p) => p.id === presetId);
  if (preset) {
    // Adjust clear sample intelligently if leituraAnterior is near 1250 so 1258 gives 8m³ demo!
    if (preset.id === 'sample-clear') {
      numeracaoIdentificada =
        leituraAnterior >= 1200 && leituraAnterior <= 1255
          ? 1258
          : leituraAnterior + 9;
    } else if (preset.id === 'sample-condensation') {
      numeracaoIdentificada = leituraAnterior + 7;
    } else {
      numeracaoIdentificada = preset.simulatedDigits;
    }
    qualidadeImagem = preset.quality;
    confiancaPercentual = preset.confidence;
    if (qualidadeImagem === 'baixa') {
      observacaoIA =
        'Condensação parcial no visor e contraste reduzido nos últimos dois dígitos. Validação humana obrigatória.';
    }
  } else {
    const lower = fileName.toLowerCase();
    if (lower.includes('emba') || lower.includes('escur') || lower.includes('blur')) {
      qualidadeImagem = 'baixa';
      confiancaPercentual = 71;
      numeracaoIdentificada = leituraAnterior + 11;
      observacaoIA =
        'Nitidez reduzida detectada no enquadramento do visor. Recomenda-se revisão manual.';
    } else if (lower.includes('troca') || lower.includes('novo')) {
      qualidadeImagem = 'alta';
      confiancaPercentual = 94;
      numeracaoIdentificada = 14;
      observacaoIA =
        'Leitura nítida em medidor aparentemente novo. Divergência severa em relação à leitura anterior.';
    } else {
      const delta = Math.max(4, Math.round(mediaHistoricaUnidade * (0.8 + Math.random() * 0.5)));
      numeracaoIdentificada = leituraAnterior + delta;
      qualidadeImagem = 'alta';
      confiancaPercentual = 95;
    }
  }

  let alertaInconsistencia: string | undefined;
  if (numeracaoIdentificada < leituraAnterior) {
    alertaInconsistencia = `Leitura atual (${numeracaoIdentificada}) é inferior à anterior (${leituraAnterior}). Possível troca de medidor, virada de relógio (rollover) ou erro de leitura.`;
  } else if (confiancaPercentual < 85) {
    alertaInconsistencia = `Confiança de OCR abaixo do limiar automático (${confiancaPercentual}% < 85%). Validação humana obrigatória antes de aprovar.`;
  } else if (numeracaoIdentificada - leituraAnterior > mediaHistoricaUnidade * 2.5) {
    alertaInconsistencia = `Consumo de ${numeracaoIdentificada - leituraAnterior} m³ excede em mais de 150% a média da unidade (${mediaHistoricaUnidade} m³). Verificar possível vazamento.`;
  }

  const tipoLabel =
    tipoMedidor === 'hidrometro'
      ? 'Hidrômetro Analógico Multijato (m³)'
      : tipoMedidor === 'energia'
      ? 'Medidor Digital Energia (kWh)'
      : tipoMedidor === 'gas'
      ? 'Medidor de Gás Diafragma (m³)'
      : 'Medidor Auxiliar';

  return {
    numeracaoIdentificada,
    tipoMedidorDetectado: tipoLabel,
    casasDecimais: 3,
    qualidadeImagem,
    confiancaPercentual,
    observacaoIA,
    alertaInconsistencia,
  };
}
