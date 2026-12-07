import React, { useState } from 'react';
import { Check, Plus, Shield, UserCheck } from 'lucide-react';
import { ROLE_LABELS, ROLE_PERMISSIONS, useApp } from '../context/AppContext';
import { Modal } from '../components/Modal';
import { AuditLogPanel } from '../components/AuditLogPanel';
import { UserRole } from '../types/domain';

export function UsuariosView() {
  const {
    db,
    currentUser,
    switchUser,
    addUsuario,
    toggleUsuarioAtivo,
    permissions,
  } = useApp();

  const [tab, setTab] = useState<'usuarios' | 'permissoes' | 'auditoria'>('usuarios');
  const [isNewOpen, setIsNewOpen] = useState(false);

  const [form, setForm] = useState({
    nome: '',
    email: '',
    telefone: '',
    perfil: 'tecnico' as UserRole,
    condominiosAtribuidosIds: db.condominios.map((c) => c.id),
    unidadeId: db.unidades[0]?.id || '',
  });

  const handleSaveUser = (e: React.FormEvent) => {
    e.preventDefault();
    addUsuario({
      nome: form.nome,
      email: form.email,
      telefone: form.telefone,
      perfil: form.perfil,
      condominiosAtribuidosIds:
        form.perfil === 'morador'
          ? [db.unidades.find((u) => u.id === form.unidadeId)?.condominioId || db.condominios[0]?.id]
          : form.condominiosAtribuidosIds,
      unidadeId: form.perfil === 'morador' ? form.unidadeId : undefined,
      ativo: true,
    });
    setIsNewOpen(false);
    setForm({ ...form, nome: '', email: '', telefone: '' });
  };

  const permissionMatrixLabels: { key: keyof typeof ROLE_PERMISSIONS.administrador; label: string }[] = [
    { key: 'canViewDashboard', label: 'Dashboard Executivo' },
    { key: 'canManageCondos', label: 'Gerenciar Condomínios e Unidades' },
    { key: 'canManageMeters', label: 'Gerenciar e Substituir Medidores' },
    { key: 'canManageBills', label: 'Importar e Gerir Contas Principais' },
    { key: 'canManageReadings', label: 'Ciclos e Validação de Leituras' },
    { key: 'canUseTechApp', label: 'App Mobile do Técnico' },
    { key: 'canExecuteRateio', label: 'Executar Motor de Rateio' },
    { key: 'canViewStatements', label: 'Emitir Demonstrativos e Lotes' },
    { key: 'canViewResidentPortal', label: 'Portal do Morador (Unidade)' },
    { key: 'canViewReports', label: 'Relatórios Gerenciais' },
    { key: 'canManageUsers', label: 'Administrar Usuários e Auditoria' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Gestão de Técnicos, Usuários e Auditoria
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Controle perfis de acesso, alterne usuários para testar permissões e acompanhe a trilha de auditoria.
          </p>
        </div>

        {permissions.canManageUsers && (
          <button
            type="button"
            onClick={() => setIsNewOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Novo Usuário / Técnico
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="bg-white border border-slate-200 rounded-xl p-1.5 inline-flex items-center gap-1">
        {(
          [
            ['usuarios', `Usuários e Técnicos (${db.usuarios.length})`],
            ['permissoes', 'Matriz de Permissões'],
            ['auditoria', `Histórico de Auditoria (${db.auditoria.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              tab === id
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'usuarios' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="text-left px-5 py-3 font-medium">Nome / Contato</th>
                    <th className="text-left px-5 py-3 font-medium">Perfil</th>
                    <th className="text-left px-5 py-3 font-medium">Condomínios Atribuídos</th>
                    <th className="text-left px-5 py-3 font-medium">Status</th>
                    <th className="text-right px-5 py-3 font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {db.usuarios.map((u) => {
                    const isCurrent = u.id === currentUser.id;
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3">
                          <div className="font-semibold text-slate-900">
                            {u.nome}
                            {isCurrent && (
                              <span className="ml-2 text-xs font-medium text-blue-700">
                                (Sessão atual)
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500">
                            {u.email} · {u.telefone}
                          </div>
                        </td>
                        <td className="px-5 py-3 text-slate-800 font-medium">
                          {ROLE_LABELS[u.perfil]}
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-600 font-mono">
                          {u.condominiosAtribuidosIds.length} condomínio(s)
                        </td>
                        <td className="px-5 py-3 text-xs">
                          {u.ativo ? (
                            <span className="text-emerald-700 font-medium">Ativo</span>
                          ) : (
                            <span className="text-slate-400 font-medium">Inativo</span>
                          )}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            {!isCurrent && (
                              <button
                                type="button"
                                onClick={() => switchUser(u.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 border border-blue-200 rounded-lg hover:bg-blue-50 whitespace-nowrap"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                Simular Acesso
                              </button>
                            )}
                            {permissions.canManageUsers && !isCurrent && (
                              <button
                                type="button"
                                onClick={() => toggleUsuarioAtivo(u.id)}
                                className="px-2.5 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                              >
                                {u.ativo ? 'Desativar' : 'Ativar'}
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

          <AuditLogPanel
            modulos={['Usuários', 'Acesso ao Sistema']}
            title="Log de Auditoria — Usuários e Acessos"
          />
        </div>
      )}

      {tab === 'permissoes' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
            <Shield className="w-4 h-4 text-slate-500" />
            <h2 className="text-sm font-semibold text-slate-900">
              Permissões por Perfil de Acesso
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="text-left px-5 py-3 font-medium">Capacidade do Sistema</th>
                  <th className="text-center px-4 py-3 font-medium">Administrador</th>
                  <th className="text-center px-4 py-3 font-medium">Gestor Operacional</th>
                  <th className="text-center px-4 py-3 font-medium">Técnico</th>
                  <th className="text-center px-4 py-3 font-medium">Financeiro</th>
                  <th className="text-center px-4 py-3 font-medium">Morador</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {permissionMatrixLabels.map((row) => (
                  <tr key={row.key}>
                    <td className="px-5 py-2.5 text-slate-800">{row.label}</td>
                    {(
                      [
                        'administrador',
                        'gestor_operacional',
                        'tecnico',
                        'financeiro',
                        'morador',
                      ] as UserRole[]
                    ).map((role) => (
                      <td key={role} className="px-4 py-2.5 text-center">
                        {ROLE_PERMISSIONS[role][row.key] ? (
                          <Check className="w-4 h-4 text-emerald-700 mx-auto" />
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'auditoria' && (
        <AuditLogPanel
          showModuleFilter
          defaultExpanded
          title="Trilha Completa de Auditoria do Sistema"
          subtitle="Visão consolidada de todas as criações, edições, exclusões e aprovações em todos os módulos."
        />
      )}

      {/* Modal: Novo Usuário */}
      <Modal
        open={isNewOpen}
        onClose={() => setIsNewOpen(false)}
        title="Cadastrar Usuário ou Técnico"
        maxWidth="md"
      >
        <form onSubmit={handleSaveUser} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Nome completo *</label>
            <input
              required
              type="text"
              value={form.nome}
              onChange={(e) => setForm({ ...form, nome: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">E-mail *</label>
            <input
              required
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Telefone *</label>
            <input
              required
              type="text"
              value={form.telefone}
              onChange={(e) => setForm({ ...form, telefone: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Perfil de acesso *</label>
            <select
              value={form.perfil}
              onChange={(e) => setForm({ ...form, perfil: e.target.value as UserRole })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="tecnico">Técnico de Campo</option>
              <option value="gestor_operacional">Gestor Operacional</option>
              <option value="financeiro">Financeiro</option>
              <option value="morador">Morador (Acesso ao Apartamento)</option>
              <option value="administrador">Administrador</option>
            </select>
          </div>
          {form.perfil === 'morador' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Apartamento vinculado *
              </label>
              <select
                value={form.unidadeId}
                onChange={(e) => setForm({ ...form, unidadeId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {db.unidades.map((u) => {
                  const condoName =
                    db.condominios.find((c) => c.id === u.condominioId)?.nome || '';
                  return (
                    <option key={u.id} value={u.id}>
                      {condoName} · Apto {u.numero} ({u.responsavelNome})
                    </option>
                  );
                })}
              </select>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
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
              Cadastrar
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
