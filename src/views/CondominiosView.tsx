import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  MapPin,
  Phone,
  Plus,
  Search,
  Settings,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Modal } from '../components/Modal';
import { AuditLogPanel } from '../components/AuditLogPanel';
import {
  ContractStatusText,
  MeterStatusText,
  ReadingStatusText,
  UnitStatusText,
} from '../components/StatusIndicator';
import { ApportionmentModel, Condominio, ContractStatus } from '../types/domain';
import { formatCurrency, formatPeriodLabel } from '../services/exportService';
import { MODELO_RATEIO_LABELS } from '../services/rateioEngine';

type DetailTab =
  | 'dados'
  | 'unidades'
  | 'medidores'
  | 'contas'
  | 'leituras'
  | 'rateios'
  | 'historico'
  | 'configuracoes';

const TAB_LABELS: { id: DetailTab; label: string }[] = [
  { id: 'dados', label: '1. Dados gerais' },
  { id: 'unidades', label: '2. Blocos e unidades' },
  { id: 'medidores', label: '3. Medidores' },
  { id: 'contas', label: '4. Contas de consumo' },
  { id: 'leituras', label: '5. Leituras' },
  { id: 'rateios', label: '6. Rateios' },
  { id: 'historico', label: '7. Histórico' },
  { id: 'configuracoes', label: '8. Configurações' },
];

export function CondominiosView() {
  const {
    db,
    selectedCondoId,
    setSelectedCondoId,
    addCondominio,
    updateCondominio,
    setActiveNav,
    permissions,
  } = useApp();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todos' | ContractStatus>('todos');
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<DetailTab>('dados');

  const [form, setForm] = useState({
    nome: '',
    cnpj: '',
    endereco: '',
    cep: '',
    cidade: 'São Paulo',
    estado: 'SP',
    sindicoNome: '',
    sindicoTelefone: '',
    sindicoEmail: '',
    qtdBlocos: 1,
    qtdApartamentos: 8,
    dataInicioContrato: '2026-11-01',
    statusContrato: 'ativo' as ContractStatus,
  });

  const filteredCondos = useMemo(() => {
    return db.condominios.filter((c) => {
      const matchSearch =
        c.nome.toLowerCase().includes(search.toLowerCase()) ||
        c.cidade.toLowerCase().includes(search.toLowerCase()) ||
        c.sindicoNome.toLowerCase().includes(search.toLowerCase());
      const matchStatus = statusFilter === 'todos' || c.statusContrato === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [db.condominios, search, statusFilter]);

  const selectedCondo = useMemo(
    () => db.condominios.find((c) => c.id === selectedCondoId) || null,
    [db.condominios, selectedCondoId]
  );

  const handleCreateCondo = (e: React.FormEvent) => {
    e.preventDefault();
    const created = addCondominio({
      ...form,
      qtdBlocos: Number(form.qtdBlocos),
      qtdApartamentos: Number(form.qtdApartamentos),
      configuracoes: {
        modeloRateioPadrao: 'proporcional_consumo',
        taxaFixaPadrao: 15,
        percentualEsgoto: 100,
        toleranciaDivergenciaPct: 15,
        divisaoAreaComum: 'proporcional',
        exigirFotoLeitura: true,
      },
    });
    setIsNewModalOpen(false);
    setSelectedCondoId(created.id);
    setActiveTab('dados');
  };

  if (selectedCondo) {
    return (
      <CondominioDetail
        condo={selectedCondo}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onBack={() => setSelectedCondoId(null)}
        onSaveConfig={(updated) => updateCondominio(updated)}
        onNavigate={setActiveNav}
        canEdit={permissions.canManageCondos}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Cadastro de Condomínios
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Gerencie contratos, estrutura predial, medidores e regras de rateio por empreendimento.
          </p>
        </div>

        {permissions.canManageCondos && (
          <button
            type="button"
            onClick={() => setIsNewModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Novo Condomínio
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, cidade ou síndico..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {(['todos', 'ativo', 'implantacao', 'suspenso'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === st
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st === 'todos'
                ? 'Todos'
                : st === 'ativo'
                ? 'Ativos'
                : st === 'implantacao'
                ? 'Implantação'
                : 'Suspensos'}
            </button>
          ))}
        </div>
      </div>

      {/* Grid of Condominiums */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {filteredCondos.map((condo) => {
          const blocosCount = db.blocos.filter((b) => b.condominioId === condo.id).length;
          const unidadesCount = db.unidades.filter((u) => u.condominioId === condo.id).length;
          const medidoresCount = db.medidores.filter(
            (m) => m.condominioId === condo.id && m.status === 'ativo'
          ).length;

          return (
            <div
              key={condo.id}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between hover:border-blue-300 transition-colors"
            >
              <div>
                <div className="h-36 bg-slate-100 relative overflow-hidden">
                  {condo.imagemCapa ? (
                    <img
                      src={condo.imagemCapa}
                      alt={condo.nome}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900 text-slate-400">
                      <Building2 className="w-10 h-10" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 text-white">
                    <h3 className="text-base font-bold leading-snug truncate">{condo.nome}</h3>
                    <div className="text-xs text-slate-200 flex items-center gap-1.5 mt-0.5 truncate">
                      <MapPin className="w-3 h-3 shrink-0" />
                      {condo.cidade}/{condo.estado} · CNPJ {condo.cnpj}
                    </div>
                  </div>
                </div>

                <div className="p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <ContractStatusText status={condo.statusContrato} />
                    <span className="text-xs text-slate-400 font-mono tabular-nums">
                      Desde {new Date(condo.dataInicioContrato).toLocaleDateString('pt-BR')}
                    </span>
                  </div>

                  <div className="text-xs text-slate-600 space-y-1 pt-2 border-t border-slate-100">
                    <div className="flex items-center gap-2">
                      <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">Síndico: {condo.sindicoNome}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="tabular-nums">{condo.sindicoTelefone}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 text-center">
                    <div>
                      <div className="text-base font-bold text-slate-900 tabular-nums">
                        {blocosCount || condo.qtdBlocos}
                      </div>
                      <div className="text-[11px] text-slate-500">Blocos</div>
                    </div>
                    <div>
                      <div className="text-base font-bold text-slate-900 tabular-nums">
                        {unidadesCount || condo.qtdApartamentos}
                      </div>
                      <div className="text-[11px] text-slate-500">Unidades</div>
                    </div>
                    <div>
                      <div className="text-base font-bold text-slate-900 tabular-nums">
                        {medidoresCount}
                      </div>
                      <div className="text-[11px] text-slate-500">Medidores</div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3">
                <span className="text-[11px] text-slate-500 truncate">
                  {MODELO_RATEIO_LABELS[condo.configuracoes.modeloRateioPadrao].nome.split('·')[1]}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCondoId(condo.id);
                    setActiveTab('dados');
                  }}
                  className="px-3.5 py-1.5 text-xs font-semibold text-blue-700 bg-white border border-blue-200 rounded-lg hover:bg-blue-50 transition-colors whitespace-nowrap shrink-0"
                >
                  Gerenciar
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create Condominium Modal */}
      <Modal
        open={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        title="Cadastrar Novo Condomínio"
        subtitle="Informe os dados cadastrais, síndico responsável e parâmetros contratuais."
      >
        <form onSubmit={handleCreateCondo} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nome do condomínio *
              </label>
              <input
                required
                type="text"
                value={form.nome}
                onChange={(e) => setForm({ ...form, nome: e.target.value })}
                placeholder="Ex: Residencial Jardim das Palmeiras"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">CNPJ *</label>
              <input
                required
                type="text"
                value={form.cnpj}
                onChange={(e) => setForm({ ...form, cnpj: e.target.value })}
                placeholder="00.000.000/0001-00"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">CEP *</label>
              <input
                required
                type="text"
                value={form.cep}
                onChange={(e) => setForm({ ...form, cep: e.target.value })}
                placeholder="00000-000"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Endereço completo *
              </label>
              <input
                required
                type="text"
                value={form.endereco}
                onChange={(e) => setForm({ ...form, endereco: e.target.value })}
                placeholder="Rua / Avenida, número e bairro"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Cidade *</label>
              <input
                required
                type="text"
                value={form.cidade}
                onChange={(e) => setForm({ ...form, cidade: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Estado (UF) *</label>
              <input
                required
                maxLength={2}
                type="text"
                value={form.estado}
                onChange={(e) => setForm({ ...form, estado: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nome do síndico *
              </label>
              <input
                required
                type="text"
                value={form.sindicoNome}
                onChange={(e) => setForm({ ...form, sindicoNome: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Telefone *</label>
              <input
                required
                type="text"
                value={form.sindicoTelefone}
                onChange={(e) => setForm({ ...form, sindicoTelefone: e.target.value })}
                placeholder="(11) 99999-0000"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">E-mail *</label>
              <input
                required
                type="email"
                value={form.sindicoEmail}
                onChange={(e) => setForm({ ...form, sindicoEmail: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Qtd. de blocos
              </label>
              <input
                type="number"
                min={1}
                value={form.qtdBlocos}
                onChange={(e) => setForm({ ...form, qtdBlocos: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Qtd. de apartamentos
              </label>
              <input
                type="number"
                min={1}
                value={form.qtdApartamentos}
                onChange={(e) => setForm({ ...form, qtdApartamentos: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Início do contrato
              </label>
              <input
                type="date"
                value={form.dataInicioContrato}
                onChange={(e) => setForm({ ...form, dataInicioContrato: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Status do contrato
              </label>
              <select
                value={form.statusContrato}
                onChange={(e) =>
                  setForm({ ...form, statusContrato: e.target.value as ContractStatus })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="ativo">Ativo</option>
                <option value="implantacao">Em implantação</option>
                <option value="suspenso">Suspenso</option>
                <option value="encerrado">Encerrado</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setIsNewModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
            >
              Salvar Condomínio
            </button>
          </div>
        </form>
      </Modal>

      <AuditLogPanel
        modulos={['Condomínios']}
        title="Log de Auditoria — Condomínios"
      />
    </div>
  );
}

function CondominioDetail({
  condo,
  activeTab,
  setActiveTab,
  onBack,
  onSaveConfig,
  onNavigate,
  canEdit,
}: {
  condo: Condominio;
  activeTab: DetailTab;
  setActiveTab: (tab: DetailTab) => void;
  onBack: () => void;
  onSaveConfig: (condo: Condominio) => void;
  onNavigate: (nav: any) => void;
  canEdit: boolean;
}) {
  const { db } = useApp();
  const [configDraft, setConfigDraft] = useState(condo.configuracoes);
  const [generalDraft, setGeneralDraft] = useState(condo);

  const blocos = db.blocos.filter((b) => b.condominioId === condo.id);
  const unidades = db.unidades.filter((u) => u.condominioId === condo.id);
  const medidores = db.medidores.filter((m) => m.condominioId === condo.id);
  const contas = db.contas.filter((c) => c.condominioId === condo.id);
  const leituras = db.leituras.filter((l) => l.condominioId === condo.id);
  const rateios = db.rateios.filter((r) => r.condominioId === condo.id);
  const historico = db.auditoria.filter(
    (a) => a.detalhes.includes(condo.nome) || a.modulo === 'Condomínios'
  );

  const blocoMap = new Map(blocos.map((b) => [b.id, b.nome]));
  const unitMap = new Map(unidades.map((u) => [u.id, u]));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 shrink-0"
            aria-label="Voltar à lista"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold text-slate-900">{condo.nome}</h1>
              <ContractStatusText status={condo.statusContrato} />
            </div>
            <p className="text-xs text-slate-500 mt-1">
              CNPJ {condo.cnpj} · {condo.endereco}, {condo.cidade}/{condo.estado} · CEP {condo.cep}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('unidades')}
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            Gerenciar Unidades
          </button>
          <button
            type="button"
            onClick={() => onNavigate('rateio')}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap"
          >
            Simular Rateio
          </button>
        </div>
      </div>

      {/* 8 Navigation Tabs */}
      <div className="bg-white border border-slate-200 rounded-xl p-1.5 flex items-center gap-1 overflow-x-auto">
        {TAB_LABELS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              activeTab === tab.id
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'dados' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Nome do condomínio
                </label>
                <input
                  disabled={!canEdit}
                  type="text"
                  value={generalDraft.nome}
                  onChange={(e) => setGeneralDraft({ ...generalDraft, nome: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">CNPJ</label>
                <input
                  disabled={!canEdit}
                  type="text"
                  value={generalDraft.cnpj}
                  onChange={(e) => setGeneralDraft({ ...generalDraft, cnpj: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono disabled:bg-slate-50"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-500 mb-1">Endereço</label>
                <input
                  disabled={!canEdit}
                  type="text"
                  value={generalDraft.endereco}
                  onChange={(e) => setGeneralDraft({ ...generalDraft, endereco: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Síndico</label>
                <input
                  disabled={!canEdit}
                  type="text"
                  value={generalDraft.sindicoNome}
                  onChange={(e) =>
                    setGeneralDraft({ ...generalDraft, sindicoNome: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Telefone / E-mail
                </label>
                <input
                  disabled={!canEdit}
                  type="text"
                  value={`${generalDraft.sindicoTelefone} · ${generalDraft.sindicoEmail}`}
                  readOnly
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 text-slate-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Início do contrato
                </label>
                <input
                  disabled={!canEdit}
                  type="date"
                  value={generalDraft.dataInicioContrato}
                  onChange={(e) =>
                    setGeneralDraft({ ...generalDraft, dataInicioContrato: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Status</label>
                <select
                  disabled={!canEdit}
                  value={generalDraft.statusContrato}
                  onChange={(e) =>
                    setGeneralDraft({
                      ...generalDraft,
                      statusContrato: e.target.value as ContractStatus,
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white disabled:bg-slate-50"
                >
                  <option value="ativo">Ativo</option>
                  <option value="implantacao">Em implantação</option>
                  <option value="suspenso">Suspenso</option>
                  <option value="encerrado">Encerrado</option>
                </select>
              </div>
            </div>

            <div className="space-y-4">
              {condo.imagemCapa && (
                <img
                  src={condo.imagemCapa}
                  alt={condo.nome}
                  referrerPolicy="no-referrer"
                  className="w-full h-40 object-cover rounded-lg border border-slate-200"
                />
              )}
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Blocos cadastrados</span>
                  <span className="font-mono font-semibold text-slate-900">{blocos.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Unidades vinculadas</span>
                  <span className="font-mono font-semibold text-slate-900">{unidades.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Medidores ativos</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {medidores.filter((m) => m.status === 'ativo').length}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {canEdit && (
            <div className="pt-4 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => onSaveConfig(generalDraft)}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
              >
                Salvar Dados Gerais
              </button>
            </div>
          )}
        </div>
      )}

      {activeTab === 'unidades' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Blocos ({blocos.length}) e Unidades ({unidades.length})
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('unidades')}
              className="text-xs font-medium text-blue-700 hover:underline"
            >
              Cadastrar bloco ou unidade
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="text-left px-5 py-3 font-medium">Bloco</th>
                  <th className="text-left px-5 py-3 font-medium">Unidade</th>
                  <th className="text-left px-5 py-3 font-medium">Responsável</th>
                  <th className="text-right px-5 py-3 font-medium">Moradores</th>
                  <th className="text-left px-5 py-3 font-medium">Situação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {unidades.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 text-slate-600">{blocoMap.get(u.blocoId)}</td>
                    <td className="px-5 py-3 font-mono font-semibold text-slate-900">
                      {u.numero}
                    </td>
                    <td className="px-5 py-3 text-slate-800">{u.responsavelNome}</td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-600">
                      {u.qtdMoradores}
                    </td>
                    <td className="px-5 py-3">
                      <UnitStatusText status={u.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'medidores' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Medidores Instalados ({medidores.length})
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('medidores')}
              className="text-xs font-medium text-blue-700 hover:underline"
            >
              Gerenciar / Substituir medidores
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="text-left px-5 py-3 font-medium">Código</th>
                  <th className="text-left px-5 py-3 font-medium">Série</th>
                  <th className="text-left px-5 py-3 font-medium">Unidade</th>
                  <th className="text-left px-5 py-3 font-medium">Tipo</th>
                  <th className="text-right px-5 py-3 font-medium">Última leitura</th>
                  <th className="text-left px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {medidores.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-mono font-medium text-slate-900">
                      {m.codigoIdentificacao}
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-500">{m.numeroSerie}</td>
                    <td className="px-5 py-3 font-mono text-slate-700">
                      {unitMap.get(m.unidadeId)?.numero || '-'}
                    </td>
                    <td className="px-5 py-3 capitalize text-slate-600">{m.tipo}</td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums font-semibold">
                      {m.ultimaLeitura}
                    </td>
                    <td className="px-5 py-3">
                      <MeterStatusText status={m.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'contas' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Contas Principais da Concessionária ({contas.length})
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('contas')}
              className="text-xs font-medium text-blue-700 hover:underline"
            >
              Importar nova conta com IA
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="text-left px-5 py-3 font-medium">Referência</th>
                  <th className="text-left px-5 py-3 font-medium">Concessionária</th>
                  <th className="text-left px-5 py-3 font-medium">Fatura</th>
                  <th className="text-right px-5 py-3 font-medium">Consumo Geral</th>
                  <th className="text-right px-5 py-3 font-medium">Valor Total</th>
                  <th className="text-left px-5 py-3 font-medium">Situação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {contas.map((ct) => (
                  <tr key={ct.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-medium text-slate-900">
                      {formatPeriodLabel(ct.periodoReferencia)}
                    </td>
                    <td className="px-5 py-3 text-slate-600">{ct.concessionaria}</td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-500">
                      {ct.numeroFatura}
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums">
                      {ct.consumoTotalRegistrado} m³
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums font-semibold">
                      {formatCurrency(ct.valorTotalFatura)}
                    </td>
                    <td className="px-5 py-3 text-xs">
                      {ct.status === 'processada' ? (
                        <span className="text-emerald-700 font-medium">Rateio concluído</span>
                      ) : (
                        <span className="text-amber-700 font-medium">Aguardando rateio</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'leituras' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Registros de Leituras ({leituras.length})
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('leituras')}
              className="text-xs font-medium text-blue-700 hover:underline"
            >
              Abrir módulo de leituras
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="text-left px-5 py-3 font-medium">Período</th>
                  <th className="text-left px-5 py-3 font-medium">Unidade</th>
                  <th className="text-right px-5 py-3 font-medium">Anterior</th>
                  <th className="text-right px-5 py-3 font-medium">Atual</th>
                  <th className="text-right px-5 py-3 font-medium">Consumo</th>
                  <th className="text-left px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {leituras.slice(0, 20).map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 text-slate-600">
                      {formatPeriodLabel(l.periodoReferencia)}
                    </td>
                    <td className="px-5 py-3 font-mono font-medium text-slate-900">
                      {unitMap.get(l.unidadeId)?.numero || '-'}
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-600">
                      {l.leituraAnterior}
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-900">
                      {l.leituraAtual ?? '—'}
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums font-semibold text-blue-700">
                      {l.consumoCalculado !== null ? `${l.consumoCalculado} m³` : '—'}
                    </td>
                    <td className="px-5 py-3">
                      <ReadingStatusText status={l.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'rateios' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Rateios Executados ({rateios.length})
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('demonstrativos')}
              className="text-xs font-medium text-blue-700 hover:underline"
            >
              Ver demonstrativos individuais
            </button>
          </div>
          {rateios.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Nenhum rateio confirmado ainda para este condomínio.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {rateios.map((r) => (
                <div key={r.id} className="px-5 py-4 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      Competência {formatPeriodLabel(r.periodoReferencia)} ·{' '}
                      {MODELO_RATEIO_LABELS[r.modeloAplicado].nome}
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      Consumo geral: {r.consumoGeralConcessionaria} m³ · Soma medidores:{' '}
                      {r.somaConsumosIndividuais} m³ · Diferença: {r.diferencaPercentual.toFixed(1)}%
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-base font-bold text-slate-900 font-mono tabular-nums">
                      {formatCurrency(r.totalDistribuido)}
                    </div>
                    <div className="text-xs text-emerald-700 font-medium">
                      {r.itens.length} unidades rateadas
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'historico' && (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {historico.map((h) => (
            <div key={h.id} className="px-5 py-3.5 flex items-start justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-slate-900">{h.acao}</div>
                <div className="text-xs text-slate-600 mt-0.5">{h.detalhes}</div>
                <div className="text-[11px] text-slate-400 mt-1">
                  {h.usuarioNome} · {h.modulo}
                </div>
              </div>
              <span className="text-xs font-mono text-slate-400 shrink-0">
                {new Date(h.dataHora).toLocaleDateString('pt-BR')}
              </span>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'configuracoes' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
            <Settings className="w-4 h-4 text-slate-500" />
            <h3 className="text-sm font-semibold text-slate-900">
              Regras Padrão de Leitura e Rateio do Condomínio
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Modelo de rateio padrão
              </label>
              <select
                disabled={!canEdit}
                value={configDraft.modeloRateioPadrao}
                onChange={(e) =>
                  setConfigDraft({
                    ...configDraft,
                    modeloRateioPadrao: e.target.value as ApportionmentModel,
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {Object.entries(MODELO_RATEIO_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.nome}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Taxa fixa por unidade (R$)
              </label>
              <input
                disabled={!canEdit}
                type="number"
                step="0.5"
                value={configDraft.taxaFixaPadrao}
                onChange={(e) =>
                  setConfigDraft({ ...configDraft, taxaFixaPadrao: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Percentual de esgoto (%)
              </label>
              <input
                disabled={!canEdit}
                type="number"
                value={configDraft.percentualEsgoto}
                onChange={(e) =>
                  setConfigDraft({ ...configDraft, percentualEsgoto: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tolerância de divergência (%) antes de exigir justificativa
              </label>
              <input
                disabled={!canEdit}
                type="number"
                value={configDraft.toleranciaDivergenciaPct}
                onChange={(e) =>
                  setConfigDraft({
                    ...configDraft,
                    toleranciaDivergenciaPct: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Divisão da diferença / área comum
              </label>
              <select
                disabled={!canEdit}
                value={configDraft.divisaoAreaComum}
                onChange={(e) =>
                  setConfigDraft({
                    ...configDraft,
                    divisaoAreaComum: e.target.value as 'proporcional' | 'igualitaria',
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="proporcional">Proporcional ao consumo individual</option>
                <option value="igualitaria">Igualitária entre todas as unidades</option>
              </select>
            </div>

            <div className="flex items-center gap-2 pt-5">
              <input
                id="exigir-foto"
                disabled={!canEdit}
                type="checkbox"
                checked={configDraft.exigirFotoLeitura}
                onChange={(e) =>
                  setConfigDraft({ ...configDraft, exigirFotoLeitura: e.target.checked })
                }
                className="rounded border-slate-300 text-blue-700"
              />
              <label htmlFor="exigir-foto" className="text-sm text-slate-700">
                Exigir evidência fotográfica em todas as leituras de campo
              </label>
            </div>
          </div>

          {canEdit && (
            <div className="pt-4 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => onSaveConfig({ ...condo, configuracoes: configDraft })}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
              >
                Salvar Regras de Rateio
              </button>
            </div>
          )}
        </div>
      )}

      <AuditLogPanel
        modulos={['Condomínios']}
        title={`Log de Auditoria — ${condo.nome}`}
      />
    </div>
  );
}
