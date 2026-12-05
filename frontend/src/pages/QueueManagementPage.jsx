import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Megaphone,
  Play,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../services/api';
import socket from '../services/socket';
import RiskBadge from '../components/RiskBadge';
import {
  LEGAL_PRIORITY_LABELS,
  RISK_LEVELS,
  ROOMS_LIST,
  STATUS_LABELS,
} from '../utils/constants';

export default function QueueManagementPage() {
  const [queueData, setQueueData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedRoom, setSelectedRoom] = useState(ROOMS_LIST[0]);
  const [actionMsg, setActionMsg] = useState('');
  const [actionError, setActionError] = useState('');
  const [busyId, setBusyId] = useState(null);

  // Formulário de nova senha
  const [patientName, setPatientName] = useState('');
  const [document, setDocument] = useState('');
  const [riskLevel, setRiskLevel] = useState('URGENT');
  const [legalPriority, setLegalPriority] = useState('NONE');
  const [triageNotes, setTriageNotes] = useState('');
  const [creating, setCreating] = useState(false);

  // Modal de alerta grave
  const [alertModalOpen, setAlertModalOpen] = useState(false);
  const [alertTicketCode, setAlertTicketCode] = useState('');
  const [alertLocation, setAlertLocation] = useState('Sala de Espera / Triagem');
  const [alertSymptom, setAlertSymptom] = useState('');
  const [sendingAlert, setSendingAlert] = useState(false);

  const loadQueue = useCallback(async () => {
    try {
      const data = await apiRequest('/tickets/queue');
      setQueueData(data);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQueue();
    const refresh = () => loadQueue();
    socket.on('queue:updated', refresh);
    socket.on('alert:severe', refresh);
    socket.on('alert:resolved', refresh);
    return () => {
      socket.off('queue:updated', refresh);
      socket.off('alert:severe', refresh);
      socket.off('alert:resolved', refresh);
    };
  }, [loadQueue]);

  const showFeedback = (msg) => {
    setActionError('');
    setActionMsg(msg);
    setTimeout(() => setActionMsg(''), 4000);
  };

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    setActionError('');
    setCreating(true);
    try {
      const res = await apiRequest('/tickets', {
        method: 'POST',
        body: JSON.stringify({
          patientName,
          document,
          riskLevel,
          legalPriority,
          triageNotes,
        }),
      });
      setPatientName('');
      setDocument('');
      setTriageNotes('');
      setLegalPriority('NONE');
      showFeedback(`Senha ${res.ticket.code} emitida e inserida na fila priorizada.`);
      await loadQueue();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleCallNext = async () => {
    setActionError('');
    setBusyId('call-next');
    try {
      const res = await apiRequest('/tickets/call-next', {
        method: 'POST',
        body: JSON.stringify({ room: selectedRoom }),
      });
      showFeedback(`Senha ${res.ticket.code} chamada para ${selectedRoom}.`);
      await loadQueue();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleStatusChange = async (ticketId, status, roomOverride) => {
    setActionError('');
    setBusyId(ticketId);
    try {
      const res = await apiRequest(`/tickets/${ticketId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, room: roomOverride || selectedRoom }),
      });
      const label = STATUS_LABELS[status]?.label || status;
      showFeedback(`Senha ${res.ticket.code} atualizada para "${label}".`);
      await loadQueue();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleSendSevereAlert = async (e) => {
    e.preventDefault();
    setSendingAlert(true);
    setActionError('');
    try {
      await apiRequest('/alerts', {
        method: 'POST',
        body: JSON.stringify({
          ticketCode: alertTicketCode || null,
          location: alertLocation,
          symptom: alertSymptom,
        }),
      });
      setAlertModalOpen(false);
      setAlertTicketCode('');
      setAlertSymptom('');
      showFeedback('Alerta de sintoma grave transmitido em tempo real para toda a equipe.');
      await loadQueue();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setSendingAlert(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 text-center text-sm text-slate-500">
        Carregando módulo operacional da fila...
      </div>
    );
  }

  const waiting = queueData?.waitingQueue || [];
  const activeService = queueData?.activeService || [];

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6">
      {/* Barra de ações rápidas */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">
            Gestão e Triagem de Filas (Tempo Real)
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Fichas hoje: <strong>{queueData?.issuedToday ?? 0}</strong> /{' '}
            {queueData?.dailyLimit ?? 120} • Aguardando: <strong>{waiting.length}</strong> • Espera
            média: <strong>{queueData?.avgWaitMinutes ?? 0} min</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedRoom}
            onChange={(e) => setSelectedRoom(e.target.value)}
            className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-800 focus:border-sky-500 focus:outline-none"
            aria-label="Selecionar consultório ou guichê"
          >
            {ROOMS_LIST.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleCallNext}
            disabled={busyId === 'call-next' || waiting.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-sky-700 disabled:opacity-50"
          >
            <Megaphone className="h-4 w-4" />
            {busyId === 'call-next' ? 'Chamando...' : 'Chamar Próximo'}
          </button>

          <button
            type="button"
            onClick={() => setAlertModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-red-700"
          >
            <AlertTriangle className="h-4 w-4" />
            Disparar Alerta de Sintoma Grave
          </button>
        </div>
      </div>

      {actionMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          {actionMsg}
        </div>
      )}
      {actionError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
          {actionError}
        </div>
      )}

      {/* Em Chamada / Em Atendimento */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">
          Pacientes Chamados e Em Atendimento ({activeService.length})
        </h2>

        {activeService.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">
            Nenhuma senha chamada ou em atendimento no momento. Clique em &ldquo;Chamar Próximo&rdquo;.
          </p>
        ) : (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {activeService.map((ticket) => (
              <div
                key={ticket.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-lg font-extrabold text-slate-900">{ticket.code}</span>
                    <span className="text-sm font-semibold text-slate-700">
                      {ticket.patientName}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                        STATUS_LABELS[ticket.status]?.badgeClass || ''
                      }`}
                    >
                      {STATUS_LABELS[ticket.status]?.label}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <RiskBadge riskLevel={ticket.riskLevel} legalPriority={ticket.legalPriority} />
                    <span className="text-xs font-medium text-slate-500">
                      • {ticket.room || selectedRoom} • Doc: {ticket.maskedDocument}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {ticket.status === 'CALLED' && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === ticket.id}
                        onClick={() => handleStatusChange(ticket.id, 'CALLED', ticket.room)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        title="Rechamar no painel"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Rechamar
                      </button>
                      <button
                        type="button"
                        disabled={busyId === ticket.id}
                        onClick={() => handleStatusChange(ticket.id, 'IN_SERVICE')}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
                      >
                        <Play className="h-3.5 w-3.5" />
                        Iniciar Atendimento
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    disabled={busyId === ticket.id}
                    onClick={() => handleStatusChange(ticket.id, 'COMPLETED')}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Finalizar Atendimento
                  </button>

                  <button
                    type="button"
                    disabled={busyId === ticket.id}
                    onClick={() => handleStatusChange(ticket.id, 'CANCELLED')}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Cancelar
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Grid: Emitir Senha + Fila Aguardando */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Formulário de Emissão */}
        <section className="lg:col-span-4">
          <form
            onSubmit={handleCreateTicket}
            className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex items-center gap-2">
              <PlusCircle className="h-5 w-5 text-sky-600" />
              <h2 className="text-base font-bold text-slate-900">Emitir Nova Senha</h2>
            </div>
            <p className="mt-1 flex items-center gap-1 text-[11px] text-teal-700">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              LGPD: CPF é mascarado automaticamente antes de gravar no banco.
            </p>

            <div className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Nome ou Iniciais do Paciente *
                </label>
                <input
                  type="text"
                  required
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="Ex: João Pedro Silva ou J. P. S."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  CPF ou ID de Prontuário
                </label>
                <input
                  type="text"
                  value={document}
                  onChange={(e) => setDocument(e.target.value)}
                  placeholder="Ex: 123.456.789-01 ou PRONT-3021"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Classificação de Risco *
                </label>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  {Object.values(RISK_LEVELS).map((risk) => {
                    const active = riskLevel === risk.key;
                    return (
                      <button
                        key={risk.key}
                        type="button"
                        onClick={() => setRiskLevel(risk.key)}
                        className={`flex items-center gap-2 rounded-xl border p-2.5 text-left text-xs font-bold transition ${
                          active
                            ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${risk.dotClass}`} />
                        <span>{risk.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Prioridade Legal
                </label>
                <select
                  value={legalPriority}
                  onChange={(e) => setLegalPriority(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                >
                  {Object.entries(LEGAL_PRIORITY_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Observação Breve de Triagem
                </label>
                <textarea
                  rows={2}
                  value={triageNotes}
                  onChange={(e) => setTriageNotes(e.target.value)}
                  placeholder="Queixa principal sucinta..."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={creating}
                className="w-full rounded-xl bg-sky-600 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-sky-700 disabled:opacity-60"
              >
                {creating ? 'Emitindo...' : 'Emitir Senha na Fila'}
              </button>
            </div>
          </form>
        </section>

        {/* Fila Aguardando */}
        <section className="lg:col-span-8">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Fila de Espera Priorizada ({waiting.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Ordem automática: Classificação de Risco → Prioridade Legal → Ordem de Chegada
                </p>
              </div>
            </div>

            {waiting.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 py-12 text-center text-sm text-slate-500">
                Fila vazia no momento.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <th className="py-2.5 pr-3">Pos.</th>
                      <th className="py-2.5 pr-3">Senha</th>
                      <th className="py-2.5 pr-3">Paciente / Doc.</th>
                      <th className="py-2.5 pr-3">Classificação</th>
                      <th className="py-2.5 pr-3">Chegada</th>
                      <th className="py-2.5 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {waiting.map((t, index) => (
                      <tr key={t.id} className="hover:bg-slate-50/80">
                        <td className="py-3 pr-3 font-bold text-slate-400">#{index + 1}</td>
                        <td className="py-3 pr-3 font-extrabold text-slate-900">{t.code}</td>
                        <td className="py-3 pr-3">
                          <p className="font-semibold text-slate-800">{t.patientName}</p>
                          <p className="text-xs text-slate-500">
                            {t.maskedDocument}
                            {t.triageNotes ? ` • ${t.triageNotes}` : ''}
                          </p>
                        </td>
                        <td className="py-3 pr-3">
                          <RiskBadge riskLevel={t.riskLevel} legalPriority={t.legalPriority} />
                        </td>
                        <td className="py-3 pr-3 text-xs text-slate-600">
                          {new Date(t.createdAt).toLocaleTimeString('pt-BR', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busyId === t.id}
                              onClick={() => handleStatusChange(t.id, 'CALLED', selectedRoom)}
                              className="rounded-lg bg-sky-50 px-2.5 py-1 text-xs font-bold text-sky-700 hover:bg-sky-100"
                            >
                              Chamar
                            </button>
                            <button
                              type="button"
                              disabled={busyId === t.id}
                              onClick={() => handleStatusChange(t.id, 'IN_SERVICE', selectedRoom)}
                              className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                            >
                              Atender
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Modal Alerta de Sintoma Grave */}
      {alertModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-red-700">
                <AlertTriangle className="h-5 w-5" />
                <h3 className="text-lg font-bold">Alerta de Sintoma Grave</h3>
              </div>
              <button
                type="button"
                onClick={() => setAlertModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Este alerta dispara uma notificação visual imediata em tempo real via WebSocket para
              toda a equipe clínica.
            </p>

            <form onSubmit={handleSendSevereAlert} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Senha do Paciente (opcional)
                </label>
                <input
                  type="text"
                  value={alertTicketCode}
                  onChange={(e) => setAlertTicketCode(e.target.value.toUpperCase())}
                  placeholder="Ex: EM-002"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase focus:border-red-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Localização *</label>
                <input
                  type="text"
                  required
                  value={alertLocation}
                  onChange={(e) => setAlertLocation(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-red-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Sintoma / Intercorrência Grave *
                </label>
                <textarea
                  rows={3}
                  required
                  value={alertSymptom}
                  onChange={(e) => setAlertSymptom(e.target.value)}
                  placeholder="Ex: Dor torácica aguda com sudorese e queda de saturação"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-red-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAlertModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={sendingAlert}
                  className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {sendingAlert ? 'Transmitindo...' : 'Disparar Alerta Agora'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
