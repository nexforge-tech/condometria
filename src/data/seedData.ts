import {
  AppDatabase,
  AuditoriaRegistro,
  Bloco,
  CicloLeitura,
  Condominio,
  ContaPrincipal,
  Leitura,
  Medidor,
  ModuloSistema,
  Rateio,
  Unidade,
  Usuario,
} from '../types/domain';
import { simularRateio } from '../services/rateioEngine';

const PHOTO_CLEAR = '/src/assets/images/meter_water_clear_1795713906934.jpg';
const PHOTO_CONDENSATION = '/src/assets/images/meter_water_condensation_1795713907010.jpg';
const PHOTO_NEW = '/src/assets/images/meter_water_new_1795713907510.jpg';
const CONDO_FACADE = '/src/assets/images/condo_modern_facade_1795713908053.jpg';

const RESIDENT_NAMES = [
  'Mariana Albuquerque',
  'Ricardo Vasconcelos',
  'Fernanda Silveira',
  'Eduardo Guimarães',
  'Camila Nogueira',
  'Gustavo Henrique Lima',
  'Patrícia Montenegro',
  'Rodrigo Campos',
  'Juliana Bittencourt',
  'Bruno Azevedo',
  'Larissa Macedo',
  'Thiago Peixoto',
  'Vanessa Mendonça',
  'André Luiz Ferreira',
  'Beatriz Cavalcanti',
  'Lucas Siqueira',
  'Helena Rezende',
  'Marcelo Tavares',
  'Renata Queiroz',
  'Felipe Nascimento',
  'Aline Duarte',
  'Daniel Moreira',
  'Priscila Santana',
  'Henrique Barreto',
  'Clínica OdontoVida Ltda',
  'Escritório Moraes & Associados',
  'Norte Sul Consultoria',
  'Studio ArqDesign',
  'TechFlow Soluções',
  'Bistrô Corporativo Horizonte',
  'Vértice Contabilidade',
  'Nexus Engenharia Civil',
];

export function createSeedDatabase(): AppDatabase {
  const condominios: Condominio[] = [
    {
      id: 'cond-1',
      nome: 'Residencial Parque das Águas',
      cnpj: '14.892.310/0001-42',
      endereco: 'Av. das Nações Unidas, 1420',
      cep: '04578-000',
      cidade: 'São Paulo',
      estado: 'SP',
      sindicoNome: 'Roberto Carlos Mendes',
      sindicoTelefone: '(11) 98421-3300',
      sindicoEmail: 'sindico@parquedasaguas.com.br',
      qtdBlocos: 2,
      qtdApartamentos: 16,
      dataInicioContrato: '2025-03-01',
      statusContrato: 'ativo',
      imagemCapa: CONDO_FACADE,
      configuracoes: {
        modeloRateioPadrao: 'regras_personalizadas',
        taxaFixaPadrao: 18.5,
        percentualEsgoto: 100,
        toleranciaDivergenciaPct: 15,
        divisaoAreaComum: 'igualitaria',
        exigirFotoLeitura: true,
      },
    },
    {
      id: 'cond-2',
      nome: 'Edifício Aura Jardins',
      cnpj: '29.410.785/0001-19',
      endereco: 'Rua Barão de Jaguara, 890',
      cep: '13015-001',
      cidade: 'Campinas',
      estado: 'SP',
      sindicoNome: 'Helena Cristina Farias',
      sindicoTelefone: '(19) 99142-7780',
      sindicoEmail: 'helena.farias@aurajardins.com.br',
      qtdBlocos: 1,
      qtdApartamentos: 8,
      dataInicioContrato: '2025-07-15',
      statusContrato: 'ativo',
      imagemCapa: CONDO_FACADE,
      configuracoes: {
        modeloRateioPadrao: 'proporcional_consumo',
        taxaFixaPadrao: 0,
        percentualEsgoto: 80,
        toleranciaDivergenciaPct: 12,
        divisaoAreaComum: 'proporcional',
        exigirFotoLeitura: true,
      },
    },
    {
      id: 'cond-3',
      nome: 'Condomínio Comercial Horizonte',
      cnpj: '41.203.944/0001-08',
      endereco: 'Alameda Rio Negro, 500',
      cep: '06454-000',
      cidade: 'Barueri',
      estado: 'SP',
      sindicoNome: 'Sérgio Augusto Braga',
      sindicoTelefone: '(11) 97701-5521',
      sindicoEmail: 'administracao@horizontecomercial.com.br',
      qtdBlocos: 1,
      qtdApartamentos: 8,
      dataInicioContrato: '2026-01-10',
      statusContrato: 'ativo',
      configuracoes: {
        modeloRateioPadrao: 'consumo_mais_taxa_fixa',
        taxaFixaPadrao: 32.0,
        percentualEsgoto: 100,
        toleranciaDivergenciaPct: 10,
        divisaoAreaComum: 'proporcional',
        exigirFotoLeitura: true,
      },
    },
  ];

  const blocos: Bloco[] = [
    { id: 'bloco-1', condominioId: 'cond-1', nome: 'Torre A · Ipê', andarTotal: 8 },
    { id: 'bloco-2', condominioId: 'cond-1', nome: 'Torre B · Jatobá', andarTotal: 8 },
    { id: 'bloco-3', condominioId: 'cond-2', nome: 'Torre Única', andarTotal: 8 },
    { id: 'bloco-4', condominioId: 'cond-3', nome: 'Bloco Corporativo', andarTotal: 6 },
  ];

  const unidades: Unidade[] = [];
  const medidores: Medidor[] = [];

  // 16 units in Cond 1 (8 in Torre A, 8 in Torre B)
  for (let i = 0; i < 16; i++) {
    const isTorreA = i < 8;
    const blocoId = isTorreA ? 'bloco-1' : 'bloco-2';
    const num = isTorreA ? `${101 + i}` : `${201 + (i - 8)}`;
    const uid = `unid-${i + 1}`;
    const baseReading = 1120 + i * 35;

    unidades.push({
      id: uid,
      condominioId: 'cond-1',
      blocoId,
      numero: num,
      responsavelNome: RESIDENT_NAMES[i],
      responsavelEmail: `morador.${num}@parquedasaguas.com.br`,
      responsavelTelefone: `(11) 99${String(100 + i).slice(0, 3)}-${String(4100 + i * 17)}`,
      qtdMoradores: (i % 4) + 1,
      status: i === 13 ? 'vago' : i === 7 ? 'inadimplente' : 'ocupado',
    });

    medidores.push({
      id: `med-${i + 1}`,
      codigoIdentificacao: `HID-PA-${num}`,
      numeroSerie: `2190123${String(40 + i).padStart(2, '0')}`,
      tipo: 'hidrometro',
      condominioId: 'cond-1',
      blocoId,
      unidadeId: uid,
      dataInstalacao: '2025-03-05',
      leituraInicial: 1000,
      ultimaLeitura: i === 0 ? 1250 : baseReading,
      status: 'ativo',
      historicoSubstituicoes:
        i === 4
          ? [
              {
                id: 'sub-1',
                dataSubstituicao: '2026-04-12',
                medidorAnteriorId: 'med-ant-105',
                codigoAnterior: 'HID-PA-105-OLD',
                numeroSerieAnterior: '198840120',
                leituraFinalAnterior: 942,
                motivo: 'Visor travado por desgaste mecânico',
              },
            ]
          : [],
    });
  }

  // 8 units in Cond 2 (Torre Única)
  for (let i = 0; i < 8; i++) {
    const idx = 16 + i;
    const num = `${11 + i}`;
    const uid = `unid-${idx + 1}`;
    const baseReading = 810 + i * 24;

    unidades.push({
      id: uid,
      condominioId: 'cond-2',
      blocoId: 'bloco-3',
      numero: num,
      responsavelNome: RESIDENT_NAMES[idx],
      responsavelEmail: `apto${num}@aurajardins.com.br`,
      responsavelTelefone: `(19) 98${String(200 + i)}-${String(3200 + i * 19)}`,
      qtdMoradores: (i % 3) + 2,
      status: 'ocupado',
    });

    medidores.push({
      id: `med-${idx + 1}`,
      codigoIdentificacao: `HID-AJ-${num}`,
      numeroSerie: `4421980${String(10 + i)}`,
      tipo: 'hidrometro',
      condominioId: 'cond-2',
      blocoId: 'bloco-3',
      unidadeId: uid,
      dataInstalacao: '2025-07-18',
      leituraInicial: 500,
      ultimaLeitura: baseReading,
      status: 'ativo',
      historicoSubstituicoes: [],
    });
  }

  // 8 units in Cond 3 (Bloco Corporativo)
  for (let i = 0; i < 8; i++) {
    const idx = 24 + i;
    const num = `Sala ${301 + i}`;
    const uid = `unid-${idx + 1}`;
    const baseReading = 620 + i * 18;

    unidades.push({
      id: uid,
      condominioId: 'cond-3',
      blocoId: 'bloco-4',
      numero: num,
      responsavelNome: RESIDENT_NAMES[idx],
      responsavelEmail: `contato.sala${301 + i}@horizontecomercial.com.br`,
      responsavelTelefone: `(11) 97${String(400 + i)}-${String(6100 + i * 13)}`,
      qtdMoradores: 6 + (i % 5),
      status: 'ocupado',
    });

    medidores.push({
      id: `med-${idx + 1}`,
      codigoIdentificacao: `HID-CH-${301 + i}`,
      numeroSerie: `7782100${String(20 + i)}`,
      tipo: 'hidrometro',
      condominioId: 'cond-3',
      blocoId: 'bloco-4',
      unidadeId: uid,
      dataInstalacao: '2026-01-12',
      leituraInicial: 400,
      ultimaLeitura: baseReading,
      status: 'ativo',
      historicoSubstituicoes: [],
    });
  }

  // Extra gas/energy meters for demonstration of multi-meter types
  medidores.push(
    {
      id: 'med-33',
      codigoIdentificacao: 'GAS-PA-101',
      numeroSerie: 'CG-902114',
      tipo: 'gas',
      condominioId: 'cond-1',
      blocoId: 'bloco-1',
      unidadeId: 'unid-1',
      dataInstalacao: '2025-03-05',
      leituraInicial: 120,
      ultimaLeitura: 284,
      status: 'ativo',
      historicoSubstituicoes: [],
    },
    {
      id: 'med-34',
      codigoIdentificacao: 'ENE-CH-301',
      numeroSerie: 'EN-554120',
      tipo: 'energia',
      condominioId: 'cond-3',
      blocoId: 'bloco-4',
      unidadeId: 'unid-25',
      dataInstalacao: '2026-01-12',
      leituraInicial: 1400,
      ultimaLeitura: 4290,
      status: 'ativo',
      historicoSubstituicoes: [],
    }
  );

  const usuarios: Usuario[] = [
    {
      id: 'usr-admin',
      nome: 'Lucas Cavalcanti',
      email: 'lucas.cavalcanti@condometria.com.br',
      telefone: '(11) 99100-1000',
      perfil: 'administrador',
      ativo: true,
      condominiosAtribuidosIds: ['cond-1', 'cond-2', 'cond-3'],
      ultimoAcesso: '2026-11-26T09:10:00',
    },
    {
      id: 'usr-gestor',
      nome: 'Fernanda Moraes',
      email: 'fernanda.moraes@condometria.com.br',
      telefone: '(11) 99210-2000',
      perfil: 'gestor_operacional',
      ativo: true,
      condominiosAtribuidosIds: ['cond-1', 'cond-2', 'cond-3'],
      ultimoAcesso: '2026-11-26T08:45:00',
    },
    {
      id: 'usr-fin',
      nome: 'Eduardo Almeida',
      email: 'eduardo.financeiro@condometria.com.br',
      telefone: '(11) 99320-3000',
      perfil: 'financeiro',
      ativo: true,
      condominiosAtribuidosIds: ['cond-1', 'cond-2', 'cond-3'],
      ultimoAcesso: '2026-11-25T17:30:00',
    },
    {
      id: 'tec-1',
      nome: 'Carlos Eduardo Souza',
      email: 'carlos.tecnico@condometria.com.br',
      telefone: '(11) 98765-4321',
      perfil: 'tecnico',
      ativo: true,
      condominiosAtribuidosIds: ['cond-1', 'cond-2'],
      ultimoAcesso: '2026-11-26T09:18:00',
    },
    {
      id: 'tec-2',
      nome: 'Mariana Silva',
      email: 'mariana.tecnico@condometria.com.br',
      telefone: '(19) 98841-1122',
      perfil: 'tecnico',
      ativo: true,
      condominiosAtribuidosIds: ['cond-2', 'cond-3'],
      ultimoAcesso: '2026-11-26T07:55:00',
    },
    {
      id: 'tec-3',
      nome: 'Rafael Costa',
      email: 'rafael.tecnico@condometria.com.br',
      telefone: '(11) 98112-8899',
      perfil: 'tecnico',
      ativo: true,
      condominiosAtribuidosIds: ['cond-1', 'cond-3'],
      ultimoAcesso: '2026-11-25T16:12:00',
    },
    {
      id: 'mor-1',
      nome: 'Mariana Albuquerque',
      email: 'morador.101@parquedasaguas.com.br',
      telefone: '(11) 99100-4100',
      perfil: 'morador',
      ativo: true,
      condominiosAtribuidosIds: ['cond-1'],
      unidadeId: 'unid-1',
      ultimoAcesso: '2026-11-26T09:05:00',
    },
    {
      id: 'mor-2',
      nome: 'Helena Rezende',
      email: 'apto11@aurajardins.com.br',
      telefone: '(19) 98200-3200',
      perfil: 'morador',
      ativo: true,
      condominiosAtribuidosIds: ['cond-2'],
      unidadeId: 'unid-17',
      ultimoAcesso: '2026-11-25T20:15:00',
    },
  ];

  const contas: ContaPrincipal[] = [
    {
      id: 'conta-pa-09',
      condominioId: 'cond-1',
      tipoConsumo: 'hidrometro',
      concessionaria: 'Sabesp — Companhia de Saneamento Básico',
      numeroFatura: 'FAT-202609-44812',
      periodoReferencia: '2026-09',
      dataVencimento: '2026-10-10',
      consumoTotalRegistrado: 174,
      valorTotalFatura: 2890.4,
      taxasAdicionais: 112.0,
      multasJuros: 0,
      arquivoAnexoNome: 'sabesp-parque-aguas-set-2026.pdf',
      importadaPorIA: true,
      status: 'processada',
      criadaEm: '2026-09-28T10:15:00',
    },
    {
      id: 'conta-pa-10',
      condominioId: 'cond-1',
      tipoConsumo: 'hidrometro',
      concessionaria: 'Sabesp — Companhia de Saneamento Básico',
      numeroFatura: 'FAT-202610-51904',
      periodoReferencia: '2026-10',
      dataVencimento: '2026-11-10',
      consumoTotalRegistrado: 182,
      valorTotalFatura: 3045.8,
      taxasAdicionais: 112.0,
      multasJuros: 0,
      arquivoAnexoNome: 'sabesp-parque-aguas-out-2026.pdf',
      importadaPorIA: true,
      status: 'processada',
      criadaEm: '2026-10-29T11:05:00',
    },
    {
      id: 'conta-pa-11',
      condominioId: 'cond-1',
      tipoConsumo: 'hidrometro',
      concessionaria: 'Sabesp — Companhia de Saneamento Básico',
      numeroFatura: 'FAT-202611-60321',
      periodoReferencia: '2026-11',
      dataVencimento: '2026-12-10',
      consumoTotalRegistrado: 185,
      valorTotalFatura: 3180.0,
      taxasAdicionais: 120.0,
      multasJuros: 0,
      arquivoAnexoNome: 'sabesp-parque-aguas-nov-2026.pdf',
      importadaPorIA: true,
      status: 'aguardando_processamento',
      criadaEm: '2026-11-24T09:30:00',
    },
    {
      id: 'conta-aj-10',
      condominioId: 'cond-2',
      tipoConsumo: 'hidrometro',
      concessionaria: 'Sanasa Campinas',
      numeroFatura: 'SAN-202610-19822',
      periodoReferencia: '2026-10',
      dataVencimento: '2026-11-12',
      consumoTotalRegistrado: 94,
      valorTotalFatura: 1620.5,
      taxasAdicionais: 64.0,
      multasJuros: 0,
      arquivoAnexoNome: 'sanasa-aura-out-2026.pdf',
      importadaPorIA: false,
      status: 'processada',
      criadaEm: '2026-10-30T14:20:00',
    },
    {
      id: 'conta-aj-11',
      condominioId: 'cond-2',
      tipoConsumo: 'hidrometro',
      concessionaria: 'Sanasa Campinas',
      numeroFatura: 'SAN-202611-20415',
      periodoReferencia: '2026-11',
      dataVencimento: '2026-12-08',
      consumoTotalRegistrado: 98,
      valorTotalFatura: 1695.0,
      taxasAdicionais: 64.0,
      multasJuros: 0,
      arquivoAnexoNome: 'sanasa-aura-nov-2026.pdf',
      importadaPorIA: true,
      status: 'aguardando_processamento',
      criadaEm: '2026-11-24T14:20:00',
    },
    {
      id: 'conta-ch-11',
      condominioId: 'cond-3',
      tipoConsumo: 'hidrometro',
      concessionaria: 'Sabesp — Companhia de Saneamento Básico',
      numeroFatura: 'FAT-202611-77109',
      periodoReferencia: '2026-11',
      dataVencimento: '2026-11-24',
      consumoTotalRegistrado: 112,
      valorTotalFatura: 2140.0,
      taxasAdicionais: 96.0,
      multasJuros: 0,
      arquivoAnexoNome: 'sabesp-horizonte-nov-2026.pdf',
      importadaPorIA: true,
      status: 'aguardando_processamento',
      criadaEm: '2026-11-14T15:00:00',
    },
  ];

  const ciclos: CicloLeitura[] = [
    {
      id: 'ciclo-pa-09',
      condominioId: 'cond-1',
      periodoReferencia: '2026-09',
      dataPrevista: '2026-09-25',
      tecnicoResponsavelId: 'tec-1',
      status: 'concluido',
      criadoEm: '2026-09-20T08:00:00',
    },
    {
      id: 'ciclo-pa-10',
      condominioId: 'cond-1',
      periodoReferencia: '2026-10',
      dataPrevista: '2026-10-25',
      tecnicoResponsavelId: 'tec-1',
      status: 'concluido',
      criadoEm: '2026-10-20T08:00:00',
    },
    {
      id: 'ciclo-pa-11',
      condominioId: 'cond-1',
      periodoReferencia: '2026-11',
      dataPrevista: '2026-11-24',
      tecnicoResponsavelId: 'tec-1',
      status: 'em_andamento',
      criadoEm: '2026-11-20T08:00:00',
    },
    {
      id: 'ciclo-aj-10',
      condominioId: 'cond-2',
      periodoReferencia: '2026-10',
      dataPrevista: '2026-10-26',
      tecnicoResponsavelId: 'tec-2',
      status: 'concluido',
      criadoEm: '2026-10-21T09:00:00',
    },
    {
      id: 'ciclo-aj-11',
      condominioId: 'cond-2',
      periodoReferencia: '2026-11',
      dataPrevista: '2026-11-25',
      tecnicoResponsavelId: 'tec-2',
      status: 'concluido',
      criadoEm: '2026-11-21T09:00:00',
    },
    {
      id: 'ciclo-ch-11',
      condominioId: 'cond-3',
      periodoReferencia: '2026-11',
      dataPrevista: '2026-11-27',
      tecnicoResponsavelId: 'tec-3',
      status: 'em_andamento',
      criadoEm: '2026-11-23T09:00:00',
    },
  ];

  const leituras: Leitura[] = [];

  // Helper to build readings for Cond 1 (Set and Out completed)
  const cond1Units = unidades.filter((u) => u.condominioId === 'cond-1');
  const cond1Meters = medidores.filter(
    (m) => m.condominioId === 'cond-1' && m.tipo === 'hidrometro'
  );

  // Set/2026 & Out/2026 for Cond 1
  cond1Units.forEach((u, idx) => {
    const m = cond1Meters[idx];
    const outEnd = m.ultimaLeitura;
    const outCons = idx === 13 ? 1 : 8 + ((idx * 3) % 9);
    const outStart = outEnd - outCons;
    const setCons = idx === 13 ? 0 : 7 + ((idx * 5) % 8);
    const setStart = outStart - setCons;

    leituras.push({
      id: `leit-pa09-${idx + 1}`,
      cicloId: 'ciclo-pa-09',
      condominioId: 'cond-1',
      blocoId: u.blocoId,
      unidadeId: u.id,
      medidorId: m.id,
      periodoReferencia: '2026-09',
      tecnicoId: 'tec-1',
      leituraAnterior: setStart,
      leituraAtual: outStart,
      consumoCalculado: setCons,
      fotoUrl: PHOTO_CLEAR,
      dataLeitura: '2026-09-25T10:15:00',
      status: 'aprovada',
      validadoPor: 'Fernanda Moraes',
      dataValidacao: '2026-09-26T09:00:00',
    });

    leituras.push({
      id: `leit-pa10-${idx + 1}`,
      cicloId: 'ciclo-pa-10',
      condominioId: 'cond-1',
      blocoId: u.blocoId,
      unidadeId: u.id,
      medidorId: m.id,
      periodoReferencia: '2026-10',
      tecnicoId: 'tec-1',
      leituraAnterior: outStart,
      leituraAtual: outEnd,
      consumoCalculado: outCons,
      fotoUrl: PHOTO_CLEAR,
      dataLeitura: '2026-10-25T10:40:00',
      status: 'aprovada',
      validadoPor: 'Fernanda Moraes',
      dataValidacao: '2026-10-26T11:20:00',
    });

    // Nov/2026 active cycle for Cond 1:
    // 0 (101) -> aguardando_validacao with PHOTO_CLEAR (1250 -> 1258 = 8 m³)
    // 1..9 -> aprovada
    // 10 (203) -> aguardando_validacao with PHOTO_CONDENSATION (low confidence 68%)
    // 11 (204) -> inconsistencia with PHOTO_NEW (reading 14 < previous!)
    // 12..15 -> pendente (ready for Technician App demo!)
    if (idx === 0) {
      leituras.push({
        id: `leit-pa11-${idx + 1}`,
        cicloId: 'ciclo-pa-11',
        condominioId: 'cond-1',
        blocoId: u.blocoId,
        unidadeId: u.id,
        medidorId: m.id,
        periodoReferencia: '2026-11',
        tecnicoId: 'tec-1',
        leituraAnterior: 1250,
        leituraAtual: 1258,
        consumoCalculado: 8,
        fotoUrl: PHOTO_CLEAR,
        fotoNome: 'hidrometro-101-nov26.jpg',
        dataLeitura: '2026-11-26T08:15:00',
        status: 'aguardando_validacao',
        analiseIA: {
          numeracaoIdentificada: 1258,
          tipoMedidorDetectado: 'Hidrômetro Analógico Multijato (m³)',
          casasDecimais: 3,
          qualidadeImagem: 'alta',
          confiancaPercentual: 97,
          observacaoIA: 'Dígitos alinhados e contraste excelente. Consumo dentro da média histórica.',
        },
      });
    } else if (idx >= 1 && idx <= 9) {
      const novCons = 8 + ((idx * 2) % 9);
      leituras.push({
        id: `leit-pa11-${idx + 1}`,
        cicloId: 'ciclo-pa-11',
        condominioId: 'cond-1',
        blocoId: u.blocoId,
        unidadeId: u.id,
        medidorId: m.id,
        periodoReferencia: '2026-11',
        tecnicoId: 'tec-1',
        leituraAnterior: outEnd,
        leituraAtual: outEnd + novCons,
        consumoCalculado: novCons,
        fotoUrl: PHOTO_CLEAR,
        dataLeitura: '2026-11-26T08:30:00',
        status: 'aprovada',
        validadoPor: 'Fernanda Moraes',
        dataValidacao: '2026-11-26T08:50:00',
        analiseIA: {
          numeracaoIdentificada: outEnd + novCons,
          tipoMedidorDetectado: 'Hidrômetro Analógico Multijato (m³)',
          casasDecimais: 3,
          qualidadeImagem: 'alta',
          confiancaPercentual: 96,
          observacaoIA: 'Leitura validada automaticamente dentro da tolerância.',
        },
      });
    } else if (idx === 10) {
      leituras.push({
        id: `leit-pa11-${idx + 1}`,
        cicloId: 'ciclo-pa-11',
        condominioId: 'cond-1',
        blocoId: u.blocoId,
        unidadeId: u.id,
        medidorId: m.id,
        periodoReferencia: '2026-11',
        tecnicoId: 'tec-1',
        leituraAnterior: outEnd,
        leituraAtual: outEnd + 7,
        consumoCalculado: 7,
        fotoUrl: PHOTO_CONDENSATION,
        fotoNome: 'hidrometro-203-nov26.jpg',
        dataLeitura: '2026-11-26T08:42:00',
        status: 'aguardando_validacao',
        analiseIA: {
          numeracaoIdentificada: outEnd + 7,
          tipoMedidorDetectado: 'Hidrômetro Analógico Multijato (m³)',
          casasDecimais: 3,
          qualidadeImagem: 'baixa',
          confiancaPercentual: 68,
          observacaoIA: 'Condensação parcial no visor dificulta leitura automática dos últimos dígitos.',
          alertaInconsistencia: 'Confiança de OCR (68%) abaixo de 85%. Validação humana obrigatória.',
        },
      });
    } else if (idx === 11) {
      leituras.push({
        id: `leit-pa11-${idx + 1}`,
        cicloId: 'ciclo-pa-11',
        condominioId: 'cond-1',
        blocoId: u.blocoId,
        unidadeId: u.id,
        medidorId: m.id,
        periodoReferencia: '2026-11',
        tecnicoId: 'tec-1',
        leituraAnterior: outEnd,
        leituraAtual: 14,
        consumoCalculado: 0,
        fotoUrl: PHOTO_NEW,
        fotoNome: 'hidrometro-204-nov26.jpg',
        dataLeitura: '2026-11-26T08:50:00',
        status: 'inconsistencia',
        observacaoTecnico: 'Medidor aparenta ter sido trocado recentemente pelo morador.',
        analiseIA: {
          numeracaoIdentificada: 14,
          tipoMedidorDetectado: 'Hidrômetro Analógico Multijato (m³)',
          casasDecimais: 3,
          qualidadeImagem: 'alta',
          confiancaPercentual: 95,
          observacaoIA: 'Equipamento novo identificado (00014 m³).',
          alertaInconsistencia: `Leitura atual (14) é inferior à anterior (${outEnd}). Possível troca de medidor, virada ou erro.`,
        },
      });
    } else {
      leituras.push({
        id: `leit-pa11-${idx + 1}`,
        cicloId: 'ciclo-pa-11',
        condominioId: 'cond-1',
        blocoId: u.blocoId,
        unidadeId: u.id,
        medidorId: m.id,
        periodoReferencia: '2026-11',
        tecnicoId: 'tec-1',
        leituraAnterior: outEnd,
        leituraAtual: null,
        consumoCalculado: null,
        status: 'pendente',
      });
    }
  });

  // Readings for Cond 2 (Out/2026 completed + Nov/2026 100% approved & ready for rateio review)
  const cond2Units = unidades.filter((u) => u.condominioId === 'cond-2');
  const cond2Meters = medidores.filter((m) => m.condominioId === 'cond-2');
  cond2Units.forEach((u, idx) => {
    const m = cond2Meters[idx];
    const cons = 9 + ((idx * 3) % 7);
    const novCons = 10 + ((idx * 2) % 6);
    leituras.push({
      id: `leit-aj10-${idx + 1}`,
      cicloId: 'ciclo-aj-10',
      condominioId: 'cond-2',
      blocoId: u.blocoId,
      unidadeId: u.id,
      medidorId: m.id,
      periodoReferencia: '2026-10',
      tecnicoId: 'tec-2',
      leituraAnterior: m.ultimaLeitura - cons,
      leituraAtual: m.ultimaLeitura,
      consumoCalculado: cons,
      fotoUrl: PHOTO_CLEAR,
      dataLeitura: '2026-10-26T10:00:00',
      status: 'aprovada',
      validadoPor: 'Lucas Cavalcanti',
      dataValidacao: '2026-10-27T09:10:00',
    });

    leituras.push({
      id: `leit-aj11-${idx + 1}`,
      cicloId: 'ciclo-aj-11',
      condominioId: 'cond-2',
      blocoId: u.blocoId,
      unidadeId: u.id,
      medidorId: m.id,
      periodoReferencia: '2026-11',
      tecnicoId: 'tec-2',
      leituraAnterior: m.ultimaLeitura,
      leituraAtual: m.ultimaLeitura + novCons,
      consumoCalculado: novCons,
      fotoUrl: PHOTO_CLEAR,
      fotoNome: `hidrometro-aj-${u.numero}-nov26.jpg`,
      dataLeitura: '2026-11-25T10:30:00',
      status: 'aprovada',
      validadoPor: 'Fernanda Moraes',
      dataValidacao: '2026-11-25T15:15:00',
      analiseIA: {
        numeracaoIdentificada: m.ultimaLeitura + novCons,
        tipoMedidorDetectado: 'Hidrômetro Analógico Multijato (m³)',
        casasDecimais: 3,
        qualidadeImagem: 'alta',
        confiancaPercentual: 97,
        observacaoIA: 'Dígitos nítidos e leitura conferida sem ressalvas.',
      },
    });
  });

  // Readings for Cond 3 (Nov/2026 in progress — 5 approved, 3 pending)
  const cond3Units = unidades.filter((u) => u.condominioId === 'cond-3');
  const cond3Meters = medidores.filter(
    (m) => m.condominioId === 'cond-3' && m.tipo === 'hidrometro'
  );
  cond3Units.forEach((u, idx) => {
    const m = cond3Meters[idx];
    if (idx < 3) {
      const cons = 11 + ((idx * 2) % 6);
      leituras.push({
        id: `leit-ch11-${idx + 1}`,
        cicloId: 'ciclo-ch-11',
        condominioId: 'cond-3',
        blocoId: u.blocoId,
        unidadeId: u.id,
        medidorId: m.id,
        periodoReferencia: '2026-11',
        tecnicoId: 'tec-3',
        leituraAnterior: m.ultimaLeitura,
        leituraAtual: m.ultimaLeitura + cons,
        consumoCalculado: cons,
        fotoUrl: PHOTO_CLEAR,
        fotoNome: `hidrometro-${u.numero}-nov26.jpg`,
        dataLeitura: '2026-11-25T14:20:00',
        status: 'aprovada',
        validadoPor: 'Fernanda Moraes',
        dataValidacao: '2026-11-25T16:00:00',
        analiseIA: {
          numeracaoIdentificada: m.ultimaLeitura + cons,
          tipoMedidorDetectado: 'Hidrômetro Analógico Multijato (m³)',
          casasDecimais: 3,
          qualidadeImagem: 'alta',
          confiancaPercentual: 96,
          observacaoIA: 'Visor limpo e leitura confirmada dentro da média da sala comercial.',
        },
      });
    } else if (idx === 3 || idx === 4) {
      const cons = idx === 3 ? 13 : 19;
      const isLowConf = idx === 4;
      leituras.push({
        id: `leit-ch11-${idx + 1}`,
        cicloId: 'ciclo-ch-11',
        condominioId: 'cond-3',
        blocoId: u.blocoId,
        unidadeId: u.id,
        medidorId: m.id,
        periodoReferencia: '2026-11',
        tecnicoId: 'tec-3',
        leituraAnterior: m.ultimaLeitura,
        leituraAtual: m.ultimaLeitura + cons,
        consumoCalculado: cons,
        fotoUrl: isLowConf ? PHOTO_CONDENSATION : PHOTO_CLEAR,
        fotoNome: `hidrometro-${u.numero}-nov26.jpg`,
        dataLeitura: '2026-11-26T09:10:00',
        status: 'aguardando_validacao',
        observacaoTecnico: isLowConf
          ? 'Reflexo leve no vidro do shaft comercial.'
          : 'Foto registrada em shaft iluminado.',
        analiseIA: {
          numeracaoIdentificada: m.ultimaLeitura + cons,
          tipoMedidorDetectado: 'Hidrômetro Analógico Multijato (m³)',
          casasDecimais: 3,
          qualidadeImagem: isLowConf ? 'media' : 'alta',
          confiancaPercentual: isLowConf ? 79 : 95,
          observacaoIA: isLowConf
            ? 'Leve condensação próxima ao último dígito vermelho; recomenda-se conferência visual.'
            : 'Numeração nítida e alinhada ao registro anterior.',
          alertaInconsistencia: isLowConf
            ? 'Confiança OCR (79%) abaixo do limiar automático de 85%.'
            : undefined,
        },
      });
    } else {
      leituras.push({
        id: `leit-ch11-${idx + 1}`,
        cicloId: 'ciclo-ch-11',
        condominioId: 'cond-3',
        blocoId: u.blocoId,
        unidadeId: u.id,
        medidorId: m.id,
        periodoReferencia: '2026-11',
        tecnicoId: 'tec-3',
        leituraAnterior: m.ultimaLeitura,
        leituraAtual: null,
        consumoCalculado: null,
        status: 'pendente',
      });
    }
  });

  // Build confirmed historical rateios using the actual rateioEngine!
  const rateios: Rateio[] = [];
  const rateioConfigs: { condId: string; contaId: string; cicloId: string; id: string }[] = [
    { condId: 'cond-1', contaId: 'conta-pa-09', cicloId: 'ciclo-pa-09', id: 'rat-pa-09' },
    { condId: 'cond-1', contaId: 'conta-pa-10', cicloId: 'ciclo-pa-10', id: 'rat-pa-10' },
    { condId: 'cond-2', contaId: 'conta-aj-10', cicloId: 'ciclo-aj-10', id: 'rat-aj-10' },
  ];

  rateioConfigs.forEach((cfg) => {
    const cond = condominios.find((c) => c.id === cfg.condId)!;
    const conta = contas.find((ct) => ct.id === cfg.contaId)!;
    const sim = simularRateio({
      condominio: cond,
      conta,
      cicloId: cfg.cicloId,
      modelo: cond.configuracoes.modeloRateioPadrao,
      taxaFixaPorUnidade: cond.configuracoes.taxaFixaPadrao,
      percentualEsgoto: cond.configuracoes.percentualEsgoto,
      divisaoAreaComum: cond.configuracoes.divisaoAreaComum,
      unidades: unidades.filter((u) => u.condominioId === cond.id),
      blocos: blocos.filter((b) => b.condominioId === cond.id),
      leituras: leituras.filter((l) => l.cicloId === cfg.cicloId),
    });

    rateios.push({
      ...sim.rateioSimulado,
      id: cfg.id,
      status: 'confirmado',
      confirmadoPor: 'Eduardo Almeida',
    });
  });

  const auditoria: AuditoriaRegistro[] = [
    {
      id: 'aud-1',
      dataHora: '2026-11-26T08:50:00',
      usuarioNome: 'Carlos Eduardo Souza',
      usuarioPerfil: 'tecnico',
      modulo: 'Leituras',
      operacao: 'edicao',
      registroAlvo: 'Unid. 204 · Parque das Águas',
      acao: 'Inconsistência detectada na Unid. 204',
      detalhes: 'Leitura 14 m³ inferior à anterior (1505 m³). Foto anexada para análise de troca de medidor.',
      valorAnterior: 'Pendente (ant. 1505 m³)',
      valorNovo: '14 m³ (Inconsistência)',
      alteracoes: [
        { campo: 'Leitura Atual', anterior: 'Pendente', novo: '14 m³' },
        { campo: 'Situação', anterior: 'Pendente', novo: 'Inconsistência' },
      ],
    },
    {
      id: 'aud-2',
      dataHora: '2026-11-26T08:42:00',
      usuarioNome: 'Carlos Eduardo Souza',
      usuarioPerfil: 'tecnico',
      modulo: 'Conferência de Leituras',
      operacao: 'edicao',
      registroAlvo: 'Unid. 203 · Parque das Águas',
      acao: 'Baixa confiança sinalizada (Unid. 203)',
      detalhes: 'OCR obteve 68% de confiança devido à condensação no visor. Enviado para fila de conferência.',
      valorAnterior: 'Pendente',
      valorNovo: 'Aguardando validação (OCR 68%)',
    },
    {
      id: 'aud-3',
      dataHora: '2026-11-25T15:15:00',
      usuarioNome: 'Fernanda Moraes',
      usuarioPerfil: 'gestor_operacional',
      modulo: 'Conferência de Leituras',
      operacao: 'aprovacao',
      registroAlvo: 'Unid. 11 · Edifício Aura Jardins',
      acao: 'Leitura conferida e aprovada (Nov/2026)',
      detalhes: 'Conferência visual com foto original confirmou os dígitos detectados pela IA (97%).',
      valorAnterior: 'Aguardando validação',
      valorNovo: 'Aprovada',
      alteracoes: [
        { campo: 'Status', anterior: 'Aguardando validação', novo: 'Aprovada' },
        { campo: 'Validado por', anterior: '—', novo: 'Fernanda Moraes' },
      ],
    },
    {
      id: 'aud-4',
      dataHora: '2026-11-24T09:30:00',
      usuarioNome: 'Eduardo Almeida',
      usuarioPerfil: 'financeiro',
      modulo: 'Contas Principais',
      operacao: 'criacao',
      registroAlvo: 'FAT-202611-60321 · Parque das Águas',
      acao: 'Fatura Sabesp importada com IA',
      detalhes: 'Residencial Parque das Águas · Ref. Nov/2026 · R$ 3.180,00 (185 m³).',
      valorAnterior: '—',
      valorNovo: 'R$ 3.180,00 · 185 m³',
    },
    {
      id: 'aud-5',
      dataHora: '2026-11-20T11:10:00',
      usuarioNome: 'Lucas Cavalcanti',
      usuarioPerfil: 'administrador',
      modulo: 'Condomínios',
      operacao: 'edicao',
      registroAlvo: 'Residencial Parque das Águas',
      acao: 'Regra de tolerância de divergência atualizada',
      detalhes: 'Ajuste de parâmetro de integridade no cadastro do condomínio.',
      valorAnterior: 'Tolerância: 12% · Taxa fixa: R$ 15,00',
      valorNovo: 'Tolerância: 15% · Taxa fixa: R$ 18,50',
      alteracoes: [
        { campo: 'Tolerância de divergência', anterior: '12%', novo: '15%' },
        { campo: 'Taxa fixa padrão', anterior: 'R$ 15,00', novo: 'R$ 18,50' },
      ],
    },
    {
      id: 'aud-6',
      dataHora: '2026-11-18T14:25:00',
      usuarioNome: 'Fernanda Moraes',
      usuarioPerfil: 'gestor_operacional',
      modulo: 'Medidores',
      operacao: 'edicao',
      registroAlvo: 'Unid. 102 · Parque das Águas',
      acao: 'Substituição de hidrômetro registrada',
      detalhes: 'Troca preventiva por desgaste mecânico do visor.',
      valorAnterior: 'HID-PA-102-OLD (1.180 m³)',
      valorNovo: 'HID-PA-102 (0 m³)',
    },
    {
      id: 'aud-7',
      dataHora: '2026-11-15T10:05:00',
      usuarioNome: 'Lucas Cavalcanti',
      usuarioPerfil: 'administrador',
      modulo: 'Blocos e Unidades',
      operacao: 'edicao',
      registroAlvo: 'Unid. 101 · Bloco A',
      acao: 'Atualização de responsável da unidade',
      detalhes: 'Cadastro atualizado após alteração de locatário.',
      valorAnterior: 'Moradores: 2 · Status: Vago',
      valorNovo: 'Mariana Albuquerque · Moradores: 3 · Ocupado',
      alteracoes: [
        { campo: 'Responsável', anterior: 'Proprietário Anterior', novo: 'Mariana Albuquerque' },
        { campo: 'Qtd. Moradores', anterior: '2', novo: '3' },
        { campo: 'Status', anterior: 'Vago', novo: 'Ocupado' },
      ],
    },
    {
      id: 'aud-8',
      dataHora: '2026-10-30T16:40:00',
      usuarioNome: 'Eduardo Almeida',
      usuarioPerfil: 'financeiro',
      modulo: 'Motor de Rateio',
      operacao: 'aprovacao',
      registroAlvo: 'Parque das Águas · Out/2026',
      acao: 'Rateio Out/2026 conferido e confirmado',
      detalhes: 'Residencial Parque das Águas · R$ 3.045,80 distribuídos em 16 demonstrativos.',
      valorAnterior: 'Simulação em aberto',
      valorNovo: 'Confirmado (R$ 3.045,80)',
    },
  ];

  const modulos: ModuloSistema[] = [
    {
      id: 'mod-agua',
      nome: 'Gestão de Água e Hidrometria',
      descricao:
        'Leitura individualizada de hidrômetros com captura fotográfica, validação por IA, motor de rateio e emissão de demonstrativos.',
      categoria: 'core',
      status: 'ativo',
      habilitado: true,
      recursos: [
        'Leitura inteligente por imagem (OCR)',
        'Motor de cálculo com 4 modelos de rateio',
        'App mobile para técnicos com modo offline',
        'Demonstrativos individuais e exportação em lote',
      ],
    },
    {
      id: 'mod-energia',
      nome: 'Energia Elétrica',
      descricao:
        'Gestão de medidores de energia em áreas comuns, garagens de recarga EV e submedição comercial.',
      categoria: 'expansao',
      status: 'em_breve',
      habilitado: false,
      recursos: ['Leitura de kWh e demanda ponta/fora ponta', 'Rateio de carregadores veiculares'],
    },
    {
      id: 'mod-gas',
      nome: 'Gás Canalizado',
      descricao:
        'Controle individualizado de medidores de gás GLP/GN com conversão de fator térmico e faturamento integrado.',
      categoria: 'expansao',
      status: 'em_breve',
      habilitado: false,
      recursos: ['Conversão m³/kg', 'Alertas de vazamento contínuo'],
    },
    {
      id: 'mod-vistorias',
      nome: 'Inspeções e Vistorias',
      descricao:
        'Checklists digitais com evidências fotográficas para áreas comuns, casas de máquinas e recebimento de obras.',
      categoria: 'expansao',
      status: 'em_breve',
      habilitado: false,
      recursos: ['Checklists personalizáveis', 'Laudo técnico automático em PDF'],
    },
    {
      id: 'mod-manutencao',
      nome: 'Manutenção Predial',
      descricao:
        'Plano de manutenção preventiva e corretiva (PMOC, bombas, reservatórios e elevadores) com agenda automática.',
      categoria: 'expansao',
      status: 'em_breve',
      habilitado: false,
      recursos: ['Ordens de serviço recorrentes', 'Controle de garantias e fornecedores'],
    },
    {
      id: 'mod-limpeza',
      nome: 'Gestão de Limpeza',
      descricao:
        'Escalas de conservação, validação por QR Code em setores do condomínio e controle de insumos.',
      categoria: 'expansao',
      status: 'em_breve',
      habilitado: false,
      recursos: ['Check-in por QR Code', 'Relatório de conformidade diária'],
    },
    {
      id: 'mod-equipes',
      nome: 'Controle de Equipes',
      descricao:
        'Alocação de zeladores, porteiros e técnicos volantes com roteirização e produtividade em campo.',
      categoria: 'expansao',
      status: 'em_breve',
      habilitado: false,
      recursos: ['Roteiros otimizados', 'Indicadores de SLA em campo'],
    },
    {
      id: 'mod-chamados',
      nome: 'Gestão de Chamados',
      descricao:
        'Central de atendimento para síndicos e moradores acompanharem solicitações, dúvidas de consumo e revisões.',
      categoria: 'expansao',
      status: 'em_breve',
      habilitado: false,
      recursos: ['Portal de abertura de tickets', 'Histórico vinculado à unidade'],
    },
  ];

  return {
    condominios,
    blocos,
    unidades,
    medidores,
    contas,
    ciclos,
    leituras,
    rateios,
    usuarios,
    auditoria,
    modulos,
  };
}
