import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, FileSearch, Search } from 'lucide-react';
import { apiRequest } from '../services/api';

const ACTION_BADGES = {
  LOGIN_SUCCESS: 'bg-emerald-100 text-emerald-800',
  LOGIN_FAILED: 'bg-rose-100 text-rose-800',
  TICKET_CREATED: 'bg-sky-100 text-sky-800',
  TICKET_CALLED: 'bg-amber-100 text-amber-800',
  TICKET_STARTED: 'bg-indigo-100 text-indigo-800',
  TICKET_COMPLETED: 'bg-teal-100 text-teal-800',
  TICKET_CANCELLED: 'bg-slate-200 text-slate-700',
  SEVERE_ALERT_TRIGGERED: 'bg-red-100 text-red-800',
  SEVERE_ALERT_RESOLVED: 'bg-emerald-100 text-emerald-800',
  USER_CREATED: 'bg-purple-100 text-purple-800',
  USER_UPDATED: 'bg-purple-100 text-purple-800',
  USER_DELETED: 'bg-rose-100 text-rose-800',
};

export default function AuditLogsPage() {
  const [action, setAction] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({
    items: [],
    actions: [],
    pagination: { total: 0, page: 1, totalPages: 1 },
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        action,
        search,
        page: String(page),
        limit: '20',
      });
      const res = await apiRequest(`/audit-logs?${params.toString()}`);
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [action, search, page]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6">
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2">
          <FileSearch className="h-5 w-5 text-sky-600" />
          <h1 className="text-xl font-extrabold text-slate-900">Logs de Auditoria (LGPD)</h1>
        </div>
        <p className="mt-0.5 text-xs text-slate-500">
          Rastreabilidade completa de logins, emissão e chamada de senhas, alterações de status e
          alertas clínicos (restrito ao Administrador).
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Filtrar por e-mail do usuário ou detalhes da ação..."
              className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>

          <select
            value={action}
            onChange={(e) => {
              setAction(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Todas as Ações</option>
            {data.actions.map((act) => (
              <option key={act} value={act}>
                {act}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <th className="px-4 py-3">Data / Hora</th>
                <th className="px-4 py-3">Usuário</th>
                <th className="px-4 py-3">Perfil</th>
                <th className="px-4 py-3">Ação</th>
                <th className="px-4 py-3">Entidade</th>
                <th className="px-4 py-3">Detalhes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    Carregando logs de auditoria...
                  </td>
                </tr>
              ) : data.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    Nenhum log encontrado.
                  </td>
                </tr>
              ) : (
                data.items.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                      {new Date(log.createdAt).toLocaleString('pt-BR')}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs font-bold text-slate-800">
                        {log.user?.name || 'Sistema / Anônimo'}
                      </p>
                      <p className="text-[11px] text-slate-500">{log.userEmail}</p>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-600">
                      {log.userRole}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          ACTION_BADGES[log.action] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-600">{log.entity}</td>
                    <td className="px-4 py-3 text-xs text-slate-700">{log.details}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
          <span>
            Total: <strong>{data.pagination.total}</strong> eventos • Página{' '}
            <strong>{data.pagination.page}</strong> de{' '}
            <strong>{data.pagination.totalPages}</strong>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              Anterior
            </button>
            <button
              type="button"
              disabled={page >= data.pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold hover:bg-slate-50 disabled:opacity-40"
            >
              Próxima
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
