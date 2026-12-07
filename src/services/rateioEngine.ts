import {
  ApportionmentModel,
  Bloco,
  Condominio,
  ContaPrincipal,
  Leitura,
  Rateio,
  RateioItem,
  Unidade,
} from '../types/domain';

export interface SimularRateioInput {
  condominio: Condominio;
  conta: ContaPrincipal;
  cicloId: string;
  modelo: ApportionmentModel;
  taxaFixaPorUnidade: number;
  percentualEsgoto: number;
  divisaoAreaComum: 'proporcional' | 'igualitaria';
  unidades: Unidade[];
  blocos: Bloco[];
  leituras: Leitura[];
  justificativaDivergencia?: string;
}

export interface SimularRateioResult {
  rateioSimulado: Rateio;
  bloqueadoPorDivergencia: boolean;
  motivoBloqueio?: string;
  leiturasPendentesOuInconsistentes: number;
  apartamentosRateados: number;
  apartamentosPendentes: number;
  valorMedioPorApartamento: number;
  diferencaValorFatura: number;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Tiered progressive water tariff simulation (Modelo 3: Faixas de Consumo)
 */
function calcularCustoPorFaixas(consumo: number): number {
  if (consumo <= 0) return 0;
  let total = 0;
  const faixa1 = Math.min(consumo, 10);
  total += faixa1 * 6.8;
  if (consumo > 10) {
    const faixa2 = Math.min(consumo - 10, 10);
    total += faixa2 * 10.5;
  }
  if (consumo > 20) {
    const faixa3 = consumo - 20;
    total += faixa3 * 16.4;
  }
  return total;
}

export function simularRateio(input: SimularRateioInput): SimularRateioResult {
  const {
    condominio,
    conta,
    cicloId,
    modelo,
    taxaFixaPorUnidade,
    percentualEsgoto,
    divisaoAreaComum,
    unidades,
    blocos,
    leituras,
    justificativaDivergencia,
  } = input;

  const blocoMap = new Map(blocos.map((b) => [b.id, b.nome]));
  const leituraPorUnidade = new Map(leituras.map((l) => [l.unidadeId, l]));

  const leiturasPendentesOuInconsistentes = leituras.filter(
    (l) => l.status !== 'aprovada'
  ).length;

  const totalUnidades = Math.max(unidades.length, 1);

  const unitConsumptions = unidades.map((u) => {
    const l = leituraPorUnidade.get(u.id);
    const ant = l?.leituraAnterior ?? 0;
    const atual = l?.leituraAtual ?? ant;
    const consumo = Math.max(0, l?.consumoCalculado ?? atual - ant);
    return {
      unidade: u,
      blocoNome: blocoMap.get(u.blocoId) || 'Bloco Único',
      leituraAnterior: ant,
      leituraAtual: atual,
      consumoIndividual: consumo,
      aprovada: l?.status === 'aprovada',
    };
  });

  const somaConsumosIndividuais = round2(
    unitConsumptions.reduce((acc, item) => acc + item.consumoIndividual, 0)
  );
  const consumoGeral = conta.consumoTotalRegistrado;
  const diferencaConsumo = round2(consumoGeral - somaConsumosIndividuais);
  const diferencaPercentual =
    consumoGeral > 0
      ? round2((Math.abs(diferencaConsumo) / consumoGeral) * 100)
      : 0;

  const valorTotalConta = round2(conta.valorTotalFatura);
  const encargosBase = Math.min(
    valorTotalConta,
    round2(conta.taxasAdicionais + conta.multasJuros)
  );
  const valorVariavelTotal = Math.max(0, round2(valorTotalConta - encargosBase));

  const fatorEsgoto = modelo === 'regras_personalizadas' ? percentualEsgoto / 100 : 0;

  let itens: RateioItem[] = [];

  if (modelo === 'proporcional_consumo') {
    const divisor = somaConsumosIndividuais > 0 ? somaConsumosIndividuais : totalUnidades;
    itens = unitConsumptions.map((uc) => {
      const share =
        somaConsumosIndividuais > 0
          ? uc.consumoIndividual / divisor
          : 1 / totalUnidades;
      const valorConsumo = round2(valorVariavelTotal * share);
      const valorOutrosEncargos = round2(encargosBase / totalUnidades);
      return {
        unidadeId: uc.unidade.id,
        unidadeNumero: uc.unidade.numero,
        blocoNome: uc.blocoNome,
        responsavelNome: uc.unidade.responsavelNome,
        leituraAnterior: uc.leituraAnterior,
        leituraAtual: uc.leituraAtual,
        consumoIndividual: uc.consumoIndividual,
        percentualParticipacao: round2(share * 100),
        valorConsumo,
        valorEsgoto: 0,
        valorTaxaFixa: 0,
        valorOutrosEncargos,
        valorTaxasAdicionais: valorOutrosEncargos,
        valorAreaComum: 0,
        valorTotal: round2(valorConsumo + valorOutrosEncargos),
      };
    });
  } else if (modelo === 'consumo_mais_taxa_fixa') {
    const taxaFixaTotalDesejada = round2(taxaFixaPorUnidade * totalUnidades);
    const totalTaxaFixa = Math.min(valorVariavelTotal, taxaFixaTotalDesejada);
    const taxaFixaEfetivaPorUnid = round2(totalTaxaFixa / totalUnidades);
    const restanteVariavel = Math.max(0, round2(valorVariavelTotal - totalTaxaFixa));
    const divisor = somaConsumosIndividuais > 0 ? somaConsumosIndividuais : totalUnidades;

    itens = unitConsumptions.map((uc) => {
      const share =
        somaConsumosIndividuais > 0
          ? uc.consumoIndividual / divisor
          : 1 / totalUnidades;
      const valorConsumo = round2(restanteVariavel * share);
      const valorOutrosEncargos = round2(encargosBase / totalUnidades);
      const valorTaxaFixa = taxaFixaEfetivaPorUnid;
      return {
        unidadeId: uc.unidade.id,
        unidadeNumero: uc.unidade.numero,
        blocoNome: uc.blocoNome,
        responsavelNome: uc.unidade.responsavelNome,
        leituraAnterior: uc.leituraAnterior,
        leituraAtual: uc.leituraAtual,
        consumoIndividual: uc.consumoIndividual,
        percentualParticipacao: round2(share * 100),
        valorConsumo,
        valorEsgoto: 0,
        valorTaxaFixa,
        valorOutrosEncargos,
        valorTaxasAdicionais: round2(valorTaxaFixa + valorOutrosEncargos),
        valorAreaComum: 0,
        valorTotal: round2(valorConsumo + valorTaxaFixa + valorOutrosEncargos),
      };
    });
  } else if (modelo === 'faixas_consumo') {
    const pesos = unitConsumptions.map((uc) => calcularCustoPorFaixas(uc.consumoIndividual));
    const somaPesos = pesos.reduce((a, b) => a + b, 0);
    itens = unitConsumptions.map((uc, idx) => {
      const share = somaPesos > 0 ? pesos[idx] / somaPesos : 1 / totalUnidades;
      const valorConsumo = round2(valorVariavelTotal * share);
      const valorOutrosEncargos = round2(encargosBase / totalUnidades);
      return {
        unidadeId: uc.unidade.id,
        unidadeNumero: uc.unidade.numero,
        blocoNome: uc.blocoNome,
        responsavelNome: uc.unidade.responsavelNome,
        leituraAnterior: uc.leituraAnterior,
        leituraAtual: uc.leituraAtual,
        consumoIndividual: uc.consumoIndividual,
        percentualParticipacao: round2(share * 100),
        valorConsumo,
        valorEsgoto: 0,
        valorTaxaFixa: 0,
        valorOutrosEncargos,
        valorTaxasAdicionais: valorOutrosEncargos,
        valorAreaComum: 0,
        valorTotal: round2(valorConsumo + valorOutrosEncargos),
      };
    });
  } else {
    // Modelo 4: Regras personalizadas por condomínio (água + esgoto + área comum + taxa fixa + outros encargos)
    const taxaFixaTotalDesejada = round2(taxaFixaPorUnidade * totalUnidades);
    const totalTaxaFixa = Math.min(valorVariavelTotal, taxaFixaTotalDesejada);
    const taxaFixaEfetivaPorUnid = round2(totalTaxaFixa / totalUnidades);
    const valorLiquidoConsumo = Math.max(0, round2(valorVariavelTotal - totalTaxaFixa));

    const ratioIndividual =
      consumoGeral > 0
        ? Math.min(1, Math.max(0, somaConsumosIndividuais / consumoGeral))
        : 1;
    const valorIndividualTotal = round2(valorLiquidoConsumo * ratioIndividual);
    const valorAreaComumTotal = round2(valorLiquidoConsumo - valorIndividualTotal);

    const baseAgua = round2(valorIndividualTotal / (1 + fatorEsgoto));
    const baseEsgoto = round2(valorIndividualTotal - baseAgua);

    const divisor = somaConsumosIndividuais > 0 ? somaConsumosIndividuais : totalUnidades;

    itens = unitConsumptions.map((uc) => {
      const share =
        somaConsumosIndividuais > 0
          ? uc.consumoIndividual / divisor
          : 1 / totalUnidades;
      const valorConsumo = round2(baseAgua * share);
      const valorEsgoto = round2(baseEsgoto * share);
      const valorAreaComum =
        divisaoAreaComum === 'igualitaria'
          ? round2(valorAreaComumTotal / totalUnidades)
          : round2(valorAreaComumTotal * share);
      const valorTaxaFixa = taxaFixaEfetivaPorUnid;
      const valorOutrosEncargos = round2(encargosBase / totalUnidades);

      return {
        unidadeId: uc.unidade.id,
        unidadeNumero: uc.unidade.numero,
        blocoNome: uc.blocoNome,
        responsavelNome: uc.unidade.responsavelNome,
        leituraAnterior: uc.leituraAnterior,
        leituraAtual: uc.leituraAtual,
        consumoIndividual: uc.consumoIndividual,
        percentualParticipacao: round2(share * 100),
        valorConsumo,
        valorEsgoto,
        valorTaxaFixa,
        valorOutrosEncargos,
        valorTaxasAdicionais: round2(valorTaxaFixa + valorOutrosEncargos),
        valorAreaComum,
        valorTotal: round2(
          valorConsumo + valorEsgoto + valorAreaComum + valorTaxaFixa + valorOutrosEncargos
        ),
      };
    });
  }

  // Reconcile rounding difference so sum(itens.valorTotal) === valorTotalConta to the exact cent
  const somaAtual = round2(itens.reduce((acc, i) => acc + i.valorTotal, 0));
  const ajusteCentavos = round2(valorTotalConta - somaAtual);
  if (itens.length > 0 && Math.abs(ajusteCentavos) > 0) {
    let targetIdx = 0;
    for (let i = 1; i < itens.length; i++) {
      if (itens[i].valorTotal > itens[targetIdx].valorTotal) targetIdx = i;
    }
    const target = itens[targetIdx];
    const hasOutros = (target.valorOutrosEncargos ?? 0) > 0 || Math.abs(ajusteCentavos) <= 0.5;
    if (hasOutros && (target.valorOutrosEncargos ?? 0) + ajusteCentavos >= 0) {
      const nextOutros = round2((target.valorOutrosEncargos ?? 0) + ajusteCentavos);
      itens[targetIdx] = {
        ...target,
        valorOutrosEncargos: nextOutros,
        valorTaxasAdicionais: round2((target.valorTaxaFixa ?? 0) + nextOutros),
        valorTotal: round2(target.valorTotal + ajusteCentavos),
      };
    } else {
      itens[targetIdx] = {
        ...target,
        valorConsumo: round2(target.valorConsumo + ajusteCentavos),
        valorTotal: round2(target.valorTotal + ajusteCentavos),
      };
    }
  }

  const totalDistribuido = round2(itens.reduce((acc, i) => acc + i.valorTotal, 0));
  const diferencaValorFatura = round2(valorTotalConta - totalDistribuido);

  const tolerancia = condominio.configuracoes.toleranciaDivergenciaPct;
  const excedeTolerancia = diferencaPercentual > tolerancia;
  const temJustificativa = Boolean(
    justificativaDivergencia && justificativaDivergencia.trim().length >= 8
  );

  let bloqueadoPorDivergencia = false;
  let motivoBloqueio: string | undefined;

  if (leiturasPendentesOuInconsistentes > 0) {
    bloqueadoPorDivergencia = true;
    motivoBloqueio = `Existem ${leiturasPendentesOuInconsistentes} leitura(s) pendente(s) ou com inconsistência neste ciclo que comprometem a apuração individual.`;
  } else if (Math.abs(diferencaValorFatura) > 0.01) {
    bloqueadoPorDivergencia = true;
    motivoBloqueio = `Diferença de conciliação financeira (${diferencaValorFatura.toFixed(2)}) entre a fatura principal e o total distribuído.`;
  } else if (excedeTolerancia && !temJustificativa) {
    bloqueadoPorDivergencia = true;
    motivoBloqueio = `Divergência de ${diferencaPercentual.toFixed(1)}% entre o consumo da concessionária (${consumoGeral} m³) e a soma dos medidores (${somaConsumosIndividuais} m³) excede a tolerância de ${tolerancia}%. Informe uma justificativa técnica para liberar a finalização.`;
  }

  const apartamentosRateados = unitConsumptions.filter((u) => u.aprovada).length;
  const apartamentosPendentes = unidades.length - apartamentosRateados;
  const valorMedioPorApartamento = round2(totalDistribuido / totalUnidades);

  const regrasResumoParts = [MODELO_RATEIO_LABELS[modelo].nome];
  if (modelo === 'consumo_mais_taxa_fixa' || modelo === 'regras_personalizadas') {
    regrasResumoParts.push(`Taxa fixa: R$ ${taxaFixaPorUnidade.toFixed(2).replace('.', ',')}/unid.`);
  }
  if (modelo === 'regras_personalizadas') {
    regrasResumoParts.push(`Esgoto: ${percentualEsgoto}%`);
    regrasResumoParts.push(
      `Área comum: ${divisaoAreaComum === 'igualitaria' ? 'Igualitária' : 'Proporcional'}`
    );
  }

  const rateioSimulado: Rateio = {
    id: `rat-sim-${Date.now()}`,
    condominioId: condominio.id,
    contaPrincipalId: conta.id,
    cicloLeituraId: cicloId,
    periodoReferencia: conta.periodoReferencia,
    dataVencimento: conta.dataVencimento,
    modeloAplicado: modelo,
    regrasAplicadasResumo: regrasResumoParts.join(' · '),
    valorTotalConta,
    consumoGeralConcessionaria: consumoGeral,
    somaConsumosIndividuais,
    diferencaConsumo,
    diferencaPercentual,
    justificativaDivergencia,
    totalDistribuido,
    taxaFixaAplicada: taxaFixaPorUnidade,
    percentualEsgotoAplicado: percentualEsgoto,
    status: 'simulacao',
    criadoEm: new Date().toISOString(),
    itens,
  };

  return {
    rateioSimulado,
    bloqueadoPorDivergencia,
    motivoBloqueio,
    leiturasPendentesOuInconsistentes,
    apartamentosRateados,
    apartamentosPendentes,
    valorMedioPorApartamento,
    diferencaValorFatura,
  };
}

export const MODELO_RATEIO_LABELS: Record<ApportionmentModel, { nome: string; resumo: string }> = {
  proporcional_consumo: {
    nome: 'Modelo 1 · Proporcional ao Consumo',
    resumo: 'Distribui o valor variável da fatura na proporção exata do consumo (m³) de cada unidade.',
  },
  consumo_mais_taxa_fixa: {
    nome: 'Modelo 2 · Consumo + Taxa Fixa',
    resumo: 'Aplica tarifa mínima/taxa fixa igualitária por unidade e rateia o saldo pelo consumo.',
  },
  faixas_consumo: {
    nome: 'Modelo 3 · Faixas Progressivas de Consumo',
    resumo: 'Aplica pesos progressivos (0–10 m³, 11–20 m³, +21 m³) penalizando grandes consumidores.',
  },
  regras_personalizadas: {
    nome: 'Modelo 4 · Regras Personalizadas do Condomínio',
    resumo: 'Separa água, percentual de esgoto, área comum (diferença do geral) e taxa fixa.',
  },
};
