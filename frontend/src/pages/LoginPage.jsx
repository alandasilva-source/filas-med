import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, Lock, Mail, UserCheck, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const loggedUser = await login(email, password);
      if (loggedUser.role === 'ADMIN') {
        navigate('/dashboard');
      } else {
        navigate('/operacao');
      }
    } catch (err) {
      setError(err.message || 'Não foi possível entrar. Verifique suas credenciais.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail, demoPass) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    setError('');
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-80px)] max-w-md items-center px-4 py-10">
      <div className="w-full rounded-3xl border border-slate-200 bg-white p-7 shadow-xl">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-600 text-white shadow">
            <Activity className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-slate-900">Acesso da Equipe</h1>
          <p className="mt-1 text-xs text-slate-500">
            Área restrita a Profissionais de Saúde e Administradores (RBAC + JWT)
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700">E-mail institucional</label>
            <div className="relative mt-1">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nome@hospital.com"
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Senha</label>
            <div className="relative mt-1">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-sky-600 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-sky-700 disabled:opacity-60"
          >
            {submitting ? 'Autenticando...' : 'Entrar no Sistema'}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-100 pt-5">
          <p className="mb-2.5 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Credenciais de Demonstração (Seed)
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => fillDemo('medico@hospital.com', 'medico123')}
              className="flex flex-col items-start rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-left hover:border-sky-300 hover:bg-sky-50"
            >
              <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-800">
                <UserCheck className="h-3.5 w-3.5 text-sky-600" />
                Profissional
              </span>
              <span className="mt-0.5 text-[11px] text-slate-500">medico@hospital.com</span>
            </button>

            <button
              type="button"
              onClick={() => fillDemo('admin@hospital.com', 'admin123')}
              className="flex flex-col items-start rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-left hover:border-indigo-300 hover:bg-indigo-50"
            >
              <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-800">
                <Shield className="h-3.5 w-3.5 text-indigo-600" />
                Administrador
              </span>
              <span className="mt-0.5 text-[11px] text-slate-500">admin@hospital.com</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
