import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calculator,
  Droplets,
  Eye,
  EyeOff,
  Home,
  Lock,
  Mail,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import { ROLE_LABELS, useApp } from '../context/AppContext';
import { UserRole, Usuario } from '../types/domain';

function getRoleIcon(perfil: UserRole) {
  switch (perfil) {
    case 'administrador':
      return <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0" />;
    case 'gestor_operacional':
      return <UserCheck className="w-4 h-4 text-emerald-700 shrink-0" />;
    case 'financeiro':
      return <Calculator className="w-4 h-4 text-slate-700 shrink-0" />;
    case 'tecnico':
      return <Smartphone className="w-4 h-4 text-amber-700 shrink-0" />;
    case 'morador':
      return <Home className="w-4 h-4 text-blue-700 shrink-0" />;
  }
}

function getRoleDescription(perfil: UserRole): string {
  switch (perfil) {
    case 'administrador':
      return 'Acesso completo, auditoria, usuários e módulos';
    case 'gestor_operacional':
      return 'Ciclos, Conferência de Leituras e Rateios';
    case 'financeiro':
      return 'Contas principais, Rateios e Demonstrativos';
    case 'tecnico':
      return 'App Mobile de campo com câmera, IA e modo offline';
    case 'morador':
      return 'Portal individual com consumo e fatura da unidade';
  }
}

export function LoginView() {
  const { db, loginAsUser, loginWithCredentials, resetDemoData } = useApp();

  const [email, setEmail] = useState('lucas.cavalcanti@condometria.com.br');
  const [password, setPassword] = useState('demo123');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const condoMap = useMemo(
    () => new Map(db.condominios.map((c) => [c.id, c.nome])),
    [db.condominios]
  );
  const unitMap = useMemo(
    () => new Map(db.unidades.map((u) => [u.id, u])),
    [db.unidades]
  );

  const activeUsers = useMemo(
    () => db.usuarios.filter((u) => u.ativo),
    [db.usuarios]
  );

  const groupedUsers = useMemo(
    () => [
      {
        title: 'Gestão & Financeiro',
        users: activeUsers.filter((u) =>
          ['administrador', 'gestor_operacional', 'financeiro'].includes(u.perfil)
        ),
      },
      {
        title: 'Operação de Campo (Técnicos)',
        users: activeUsers.filter((u) => u.perfil === 'tecnico'),
      },
      {
        title: 'Moradores (Acesso por Unidade)',
        users: activeUsers.filter((u) => u.perfil === 'morador'),
      },
    ],
    [activeUsers]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const res = loginWithCredentials(email, password);
    if (!res.ok && res.error) {
      setErrorMsg(res.error);
    }
  };

  const handleQuickLogin = (user: Usuario) => {
    setErrorMsg(null);
    const res = loginAsUser(user.id);
    if (!res.ok && res.error) {
      setErrorMsg(res.error);
    }
  };

  const handleFillForm = (user: Usuario) => {
    setErrorMsg(null);
    setEmail(user.email);
    setPassword('demo123');
  };

  const getUserScope = (u: Usuario): string => {
    if (u.perfil === 'morador' && u.unidadeId) {
      const unit = unitMap.get(u.unidadeId);
      const condoName = condoMap.get(u.condominiosAtribuidosIds[0] || '');
      return `${condoName || 'Condomínio'} · Unid. ${unit?.numero || '-'}`;
    }
    if (u.condominiosAtribuidosIds.length === db.condominios.length) {
      return `Todos os condomínios (${u.condominiosAtribuidosIds.length})`;
    }
    const names = u.condominiosAtribuidosIds
      .map((id) => condoMap.get(id))
      .filter(Boolean);
    return names.join(', ') || 'Sem vínculo';
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 text-slate-900">
      {/* Left Brand & Architecture Panel */}
      <aside className="lg:w-[430px] xl:w-[470px] bg-slate-950 text-white p-8 lg:p-10 flex flex-col justify-between shrink-0">
        <div className="space-y-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-700 flex items-center justify-center shrink-0">
              <Droplets className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="font-display text-xl font-bold tracking-tight text-white block leading-none">
                CondoMetria
              </span>
              <span className="text-xs text-slate-400">
                Submedição e Rateio Inteligente
              </span>
            </div>
          </div>

          <div className="space-y-3">
            <h1 className="text-2xl lg:text-[26px] font-bold tracking-tight leading-snug text-white">
              Plataforma completa de leituras por IA, conferência humana e demonstrativos.
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Acesse com qualquer perfil da demonstração para navegar pela visão do gestor, aplicativo do técnico em campo, controle financeiro ou portal individual do morador.
            </p>
          </div>

          <div className="space-y-3 pt-2 border-t border-slate-800/90">
            <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Perfis disponíveis na Demo
            </div>
            <ul className="space-y-2.5 text-xs text-slate-300">
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-white">Administrador & Gestor:</strong> cadastros, ciclos, conferência lado a lado com foto original e liberação de rateio.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Smartphone className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-white">Técnico de Campo:</strong> coleta mobile-first com câmera, OCR e fila offline.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Calculator className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-white">Financeiro & Morador:</strong> faturas, conciliação exata e extrato individual da unidade.
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 mt-8 border-t border-slate-900 flex items-center justify-between gap-4 text-xs text-slate-400">
          <span>Ambiente local interativo · {db.condominios.length} condomínios</span>
          <button
            type="button"
            onClick={resetDemoData}
            className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restaurar Demo
          </button>
        </div>
      </aside>

      {/* Right Access Form & Demo Users Directory */}
      <main className="flex-1 p-5 sm:p-8 lg:p-10 overflow-y-auto">
        <div className="max-w-3xl mx-auto space-y-6">
          {/* Standard Credentials Card */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Acesso à Plataforma</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Entre com as credenciais de um usuário cadastrado ou escolha um perfil da demonstração abaixo para acesso imediato.
              </p>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 flex items-center gap-2 text-xs text-red-800">
                <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-end">
              <div className="sm:col-span-5">
                <label
                  htmlFor="login-email"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  E-mail corporativo ou do morador
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nome@condometria.com.br"
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  />
                </div>
              </div>

              <div className="sm:col-span-4">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Senha de acesso
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="demo123"
                    className="w-full pl-9 pr-9 py-2 text-sm border border-slate-200 rounded-lg bg-white font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label="Mostrar ou ocultar senha"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="sm:col-span-3">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap"
                >
                  Entrar
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>

            <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <span>
                Senha padrão da conta demo: <strong className="font-mono text-slate-800">demo123</strong>
              </span>
              <span>Auditoria registra automaticamente todos os acessos.</span>
            </div>
          </section>

          {/* Demo Users Quick-Access List */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                Usuários da Demo ({activeUsers.length} perfis ativos)
              </h2>
              <span className="text-xs text-slate-500">
                Clique em <strong>Entrar</strong> para acessar diretamente
              </span>
            </div>

            <div className="space-y-4">
              {groupedUsers.map((group) =>
                group.users.length === 0 ? null : (
                  <div
                    key={group.title}
                    className="bg-white border border-slate-200 rounded-xl overflow-hidden"
                  >
                    <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
                      {group.title}
                    </div>
                    <div className="divide-y divide-slate-100">
                      {group.users.map((user) => (
                        <div
                          key={user.id}
                          className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              {getRoleIcon(user.perfil)}
                              <span className="text-sm font-semibold text-slate-900">
                                {user.nome}
                              </span>
                              <span className="text-xs font-medium text-blue-700">
                                · {ROLE_LABELS[user.perfil]}
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 pl-6">
                              <span className="font-mono text-[11px] text-slate-700">
                                {user.email}
                              </span>
                              <span className="text-slate-300">•</span>
                              <span>{getUserScope(user)}</span>
                            </div>
                            <div className="text-[11px] text-slate-400 pl-6">
                              {getRoleDescription(user.perfil)}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 pl-6 sm:pl-0">
                            <button
                              type="button"
                              onClick={() => handleFillForm(user)}
                              className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                            >
                              Preencher
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQuickLogin(user)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap"
                            >
                              Entrar
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
