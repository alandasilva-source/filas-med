import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, MapPin } from 'lucide-react';
import socket from '../services/socket';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function SevereAlertBanner() {
  const { isStaff } = useAuth();
  const [alerts, setAlerts] = useState([]);
  const [resolvingId, setResolvingId] = useState(null);

  useEffect(() => {
    let mounted = true;

    async function loadInitial() {
      try {
        if (isStaff) {
          const data = await apiRequest('/alerts');
          if (mounted) setAlerts(data.active || []);
        } else {
          const data = await apiRequest('/public/panel');
          if (mounted) setAlerts(data.activeAlerts || []);
        }
      } catch {
        // Silencioso em caso de offline momentâneo
      }
    }

    loadInitial();

    const onSevere = (payload) => {
      if (isStaff) {
        setAlerts((prev) => [payload, ...prev.filter((a) => a.id !== payload.id)]);
      } else {
        // LGPD: público recebe apenas sinalização anônima de prioridade emergencial
        setAlerts((prev) => [
          { id: payload.id, active: true, createdAt: payload.createdAt },
          ...prev.filter((a) => a.id !== payload.id),
        ]);
      }
    };

    const onResolved = ({ id }) => {
      setAlerts((prev) => prev.filter((a) => a.id !== id));
    };

    socket.on('alert:severe', onSevere);
    socket.on('alert:resolved', onResolved);

    return () => {
      mounted = false;
      socket.off('alert:severe', onSevere);
      socket.off('alert:resolved', onResolved);
    };
  }, [isStaff]);

  const handleResolve = async (id) => {
    try {
      setResolvingId(id);
      await apiRequest(`/alerts/${id}/resolve`, { method: 'PATCH' });
      setAlerts((prev) => prev.filter((a) => a.id !== id));
    } catch (err) {
      console.error('Erro ao resolver alerta:', err.message);
    } finally {
      setResolvingId(null);
    }
  };

  if (alerts.length === 0) return null;

  if (!isStaff) {
    return (
      <div className="border-b border-red-300 bg-red-600 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 px-4 py-2 text-xs font-semibold sm:text-sm">
          <AlertTriangle className="h-4 w-4 shrink-0 animate-bounce" />
          <span>
            Atendimento emergencial em andamento pela equipe médica. Demais senhas seguem em fila
            normalmente.
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="border-b border-red-300 bg-red-50 px-4 py-3">
      <div className="mx-auto max-w-7xl space-y-2">
        {alerts.map((alert) => (
          <div
            key={alert.id}
            className="animate-alert-pulse flex flex-col gap-3 rounded-xl border-2 border-red-500 bg-red-600 px-4 py-3 text-white shadow-lg sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <div className="mt-0.5 rounded-lg bg-white/20 p-2">
                <AlertTriangle className="h-5 w-5 text-white" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-red-100">
                    Alerta de Sintoma Grave
                  </span>
                  {alert.ticketCode && (
                    <span className="rounded-md bg-white px-2 py-0.5 text-xs font-bold text-red-700">
                      Senha {alert.ticketCode}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 rounded-md bg-red-800/70 px-2 py-0.5 text-xs font-medium">
                    <MapPin className="h-3 w-3" />
                    {alert.location || 'Pronto Atendimento'}
                  </span>
                </div>
                <p className="mt-1 text-sm font-semibold text-white">
                  {alert.symptom || 'Intercorrência clínica grave reportada'}
                </p>
                <p className="mt-0.5 text-xs text-red-100">
                  Disparado por {alert.triggeredByName || alert.triggeredBy?.name || 'Equipe'} às{' '}
                  {new Date(alert.createdAt).toLocaleTimeString('pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={resolvingId === alert.id}
              onClick={() => handleResolve(alert.id)}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-bold text-red-700 shadow hover:bg-red-50 disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" />
              {resolvingId === alert.id ? 'Finalizando...' : 'Marcar como Atendido'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
