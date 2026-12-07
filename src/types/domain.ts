export type NavSection =
  | 'dashboard'
  | 'condominios'
  | 'unidades'
  | 'medidores'
  | 'contas'
  | 'leituras'
  | 'conferencia-leituras'
  | 'tecnico-app'
  | 'rateio'
  | 'demonstrativos'
  | 'relatorios'
  | 'usuarios'
  | 'modulos'
  | 'notificacoes'
  | 'portal-morador';

export type ContractStatus = 'ativo' | 'implantacao' | 'suspenso' | 'encerrado';
export type UnitStatus = 'ocupado' | 'vago' | 'inadimplente' | 'reforma';
export type MeterType = 'hidrometro' | 'energia' | 'gas' | 'outro';
export type MeterStatus = 'ativo' | 'manutencao' | 'substituido' | 'inativo';

export type ReadingStatus =
  | 'pendente'
  | 'realizada'
  | 'aguardando_validacao'
  | 'aprovada'
  | 'inconsistencia';

export type ApportionmentModel =
  | 'proporcional_consumo'
  | 'consumo_mais_taxa_fixa'
  | 'faixas_consumo'
  | 'regras_personalizadas';

export type UserRole =
  | 'administrador'
  | 'gestor_operacional'
  | 'tecnico'
  | 'financeiro'
  | 'morador';

export interface CondominioConfig {
  modeloRateioPadrao: ApportionmentModel;
  taxaFixaPadrao: number;
  percentualEsgoto: number; // e.g., 100 means 100% of water value
  toleranciaDivergenciaPct: number; // e.g., 15%
  divisaoAreaComum: 'proporcional' | 'igualitaria';
  exigirFotoLeitura: boolean;
}

export interface Condominio {
  id: string;
  nome: string;
  cnpj: string;
  endereco: string;
  cep: string;
  cidade: string;
  estado: string;
  sindicoNome: string;
  sindicoTelefone: string;
  sindicoEmail: string;
  qtdBlocos: number;
  qtdApartamentos: number;
  dataInicioContrato: string;
  statusContrato: ContractStatus;
  imagemCapa?: string;
  configuracoes: CondominioConfig;
}

export interface Bloco {
  id: string;
  condominioId: string;
  nome: string;
  andarTotal: number;
}

export interface Unidade {
  id: string;
  condominioId: string;
  blocoId: string;
  numero: string;
  responsavelNome: string;
  responsavelEmail: string;
  responsavelTelefone: string;
  qtdMoradores: number;
  status: UnitStatus;
}

export interface HistoricoSubstituicaoMedidor {
  id: string;
  dataSubstituicao: string;
  medidorAnteriorId: string;
  codigoAnterior: string;
  numeroSerieAnterior: string;
  leituraFinalAnterior: number;
  motivo: string;
}

export interface Medidor {
  id: string;
  codigoIdentificacao: string;
  numeroSerie: string;
  tipo: MeterType;
  tipoCustomizado?: string;
  condominioId: string;
  blocoId: string;
  unidadeId: string;
  dataInstalacao: string;
  leituraInicial: number;
  ultimaLeitura: number;
  status: MeterStatus;
  historicoSubstituicoes: HistoricoSubstituicaoMedidor[];
}

export interface ContaPrincipal {
  id: string;
  condominioId: string;
  tipoConsumo: MeterType;
  concessionaria: string;
  numeroFatura: string;
  periodoReferencia: string; // YYYY-MM
  dataVencimento: string;
  consumoTotalRegistrado: number;
  valorTotalFatura: number;
  taxasAdicionais: number;
  multasJuros: number;
  arquivoAnexoNome?: string;
  importadaPorIA: boolean;
  status: 'aguardando_processamento' | 'processada';
  criadaEm: string;
}

export interface CicloLeitura {
  id: string;
  condominioId: string;
  periodoReferencia: string; // YYYY-MM
  dataPrevista: string;
  tecnicoResponsavelId: string;
  status: 'aberto' | 'em_andamento' | 'concluido';
  criadoEm: string;
}

export interface AnaliseIALeitura {
  numeracaoIdentificada: number;
  tipoMedidorDetectado: string;
  casasDecimais: number;
  qualidadeImagem: 'alta' | 'media' | 'baixa';
  confiancaPercentual: number;
  observacaoIA: string;
  alertaInconsistencia?: string;
}

export interface Leitura {
  id: string;
  cicloId: string;
  condominioId: string;
  blocoId: string;
  unidadeId: string;
  medidorId: string;
  periodoReferencia: string;
  tecnicoId: string;
  leituraAnterior: number;
  leituraAtual: number | null;
  consumoCalculado: number | null;
  fotoUrl?: string;
  fotoNome?: string;
  dataLeitura?: string;
  status: ReadingStatus;
  analiseIA?: AnaliseIALeitura;
  observacaoTecnico?: string;
  observacaoConferencia?: string;
  validadoPor?: string;
  dataValidacao?: string;
  sincronizadoOffline?: boolean;
}

export interface RateioItem {
  unidadeId: string;
  unidadeNumero: string;
  blocoNome: string;
  responsavelNome: string;
  leituraAnterior: number;
  leituraAtual: number;
  consumoIndividual: number;
  percentualParticipacao: number;
  valorConsumo: number;
  valorEsgoto: number;
  valorTaxaFixa?: number;
  valorOutrosEncargos?: number;
  valorTaxasAdicionais: number;
  valorAreaComum: number;
  valorTotal: number;
}

export interface Rateio {
  id: string;
  condominioId: string;
  contaPrincipalId: string;
  cicloLeituraId: string;
  periodoReferencia: string;
  dataVencimento?: string;
  modeloAplicado: ApportionmentModel;
  regrasAplicadasResumo?: string;
  valorTotalConta: number;
  consumoGeralConcessionaria: number;
  somaConsumosIndividuais: number;
  diferencaConsumo: number;
  diferencaPercentual: number;
  justificativaDivergencia?: string;
  totalDistribuido: number;
  taxaFixaAplicada: number;
  percentualEsgotoAplicado: number;
  status: 'simulacao' | 'confirmado';
  criadoEm: string;
  confirmadoPor?: string;
  conferidoPor?: string;
  dataConferencia?: string;
  parecerConferencia?: string;
  itens: RateioItem[];
}

export interface Usuario {
  id: string;
  nome: string;
  email: string;
  telefone: string;
  perfil: UserRole;
  ativo: boolean;
  condominiosAtribuidosIds: string[];
  unidadeId?: string;
  ultimoAcesso: string;
}

export type AuditOperation = 'criacao' | 'edicao' | 'exclusao' | 'aprovacao' | 'acesso';

export interface AuditFieldChange {
  campo: string;
  anterior: string;
  novo: string;
}

export interface AuditoriaRegistro {
  id: string;
  dataHora: string;
  usuarioNome: string;
  usuarioPerfil: UserRole;
  modulo: string;
  operacao?: AuditOperation;
  registroAlvo?: string;
  acao: string;
  detalhes: string;
  valorAnterior?: string;
  valorNovo?: string;
  alteracoes?: AuditFieldChange[];
}

export interface ModuloSistema {
  id: string;
  nome: string;
  descricao: string;
  categoria: 'core' | 'expansao';
  status: 'ativo' | 'em_breve';
  habilitado: boolean;
  recursos: string[];
}

export type AlertGroupKey =
  | 'leituras'
  | 'vencimentos'
  | 'rateios'
  | 'conferencia'
  | 'sistema';

export interface NotificationGroupPreference {
  sinoHeader: boolean;
  navegador: boolean;
  avisoTela: boolean;
}

export interface NotificationPreferences {
  canais: {
    sinoHeader: boolean;
    navegador: boolean;
    avisoTela: boolean;
  };
  somenteUrgentesNavegador: boolean;
  grupos: Record<AlertGroupKey, NotificationGroupPreference>;
  atualizadoEm: string;
}

export interface AppDatabase {
  condominios: Condominio[];
  blocos: Bloco[];
  unidades: Unidade[];
  medidores: Medidor[];
  contas: ContaPrincipal[];
  ciclos: CicloLeitura[];
  leituras: Leitura[];
  rateios: Rateio[];
  usuarios: Usuario[];
  auditoria: AuditoriaRegistro[];
  modulos: ModuloSistema[];
}
