import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Clock,
  Megaphone,
  Search,
  Ticket,
  Users,
  Volume2,
  VolumeX,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import { apiRequest } from '../services/api';
import socket from '../services/socket';
import RiskBadge from '../components/RiskBadge';
import { RISK_LEVELS, STATUS_LABELS } from '../utils/constants';

function playCallChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    [523.25, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      gain.gain.setValueAtTime(0.001, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.12, now + i * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.28);
    });
  } catch {
    // Navegador pode bloquear áudio antes de interação do usuário
  }
}

export default function PublicPanelPage() {
  const [panel, setPanel] = useState(null);
  const [loading, setLoading] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const soundEnabledRef = useRef(false);

  const [lookupCode, setLookupCode] = useState('');
  const [lookupResult, setLookupResult] = useState(null);
  const [lookupError, setLookupError] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const trackedCodeRef = useRef('');

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const fetchLookup = useCallback(async (codeToSearch) => {
    const normalized = String(codeToSearch || '').trim().toUpperCase();
    if (!normalized) return;

    setLookupLoading(true);
    setLookupError('');
    try {
      const data = await apiRequest(`/public/tickets/${encodeURIComponent(normalized)}`);
      setLookupResult(data);
      trackedCodeRef.current = normalized;
    } catch (err) {
      setLookupResult(null);
      setLookupError(err.message || 'Senha não encontrada.');
    } finally {
      setLookupLoading(false);
    }
  }, []);

  const fetchPanel = useCallback(async () => {
    try {
      const data = await apiRequest('/public/panel');
      setPanel(data);
    } catch (err) {
      console.error('Erro ao carregar painel:', err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPanel();

    const onQueueUpdated = (payload) => {
      setPanel(payload);
      if (trackedCodeRef.current) {
        fetchLookup(trackedCodeRef.current);
      }
    };

    const onTicketCalled = () => {
      if (soundEnabledRef.current) {
        playCallChime();
      }
    };

    socket.on('queue:updated', onQueueUpdated);
    socket.on('ticket:called', onTicketCalled);

    return () => {
      socket.off('queue:updated', onQueueUpdated);
      socket.off('ticket:called', onTicketCalled);
    };
  }, [fetchPanel, fetchLookup]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchLookup(lookupCode);
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 text-center text-sm text-slate-500">
        Carregando painel de atendimento em tempo real...
      </div>
    );
  }

  const current = panel?.currentTicket;
  const waiting = panel?.waitingQueue || [];
  const recentCalls = panel?.recentCalls || [];

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6">
      {/* Cabeçalho do Hospital + Áudio */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            {panel?.hospitalName || 'Painel de Chamadas ao Vivo'}
          </h1>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-teal-600" />
            Painel público anonimizado em conformidade com a LGPD (exibição apenas de senha e iniciais).
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSoundEnabled((v) => !v)}
          className={`inline-flex items-center gap-2 self-start rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
            soundEnabled
              ? 'border-sky-300 bg-sky-50 text-sky-800'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          {soundEnabled ? 'Alerta Sonoro Ativo' : 'Ativar Som de Chamada'}
        </button>
      </div>

      {/* KPIs públicos em tempo real */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Tempo Médio de Espera</span>
            <Clock className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {panel?.estimatedWaitMinutes ?? 18} min
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">Estimativa atualizada em tempo real</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Fichas Disponíveis Hoje</span>
            <Ticket className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-emerald-700">
            {panel?.availableToday ?? 0}{' '}
            <span className="text-sm font-semibold text-slate-400">/ {panel?.dailyLimit ?? 120}</span>
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {panel?.issuedToday ?? 0} fichas emitidas hoje
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Pacientes na Fila</span>
            <Users className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">{waiting.length}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">Ordenados por classificação de risco</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Última Atualização</span>
            <Megaphone className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {panel?.updatedAt
              ? new Date(panel.updatedAt).toLocaleTimeString('pt-BR', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })
              : '--:--'}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">Sincronização via WebSocket</p>
        </div>
      </div>

      {/* Grid Principal: Chamada Atual + Consulta Interativa */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Chamada Atual em Destaque */}
        <section className="lg:col-span-7">
          <div className="flex h-full flex-col justify-between rounded-3xl bg-gradient-to-br from-slate-900 via-sky-950 to-slate-900 p-6 text-white shadow-xl sm:p-8">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-sky-200">
                <span className="h-2 w-2 animate-ping rounded-full bg-emerald-400" />
                Senha Atual Chamada
              </span>
              {current?.calledAt && (
                <span className="text-xs text-slate-300">
                  Chamada às{' '}
                  {new Date(current.calledAt).toLocaleTimeString('pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              )}
            </div>

            {current ? (
              <div className="my-6">
                <div className="flex flex-wrap items-baseline justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-sky-300">
                      Senha
                    </p>
                    <p className="mt-1 text-5xl font-black tracking-tight text-white sm:text-6xl">
                      {current.code}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white/10 px-5 py-3 text-right backdrop-blur">
                    <p className="text-xs uppercase tracking-wider text-sky-200">Local / Guichê</p>
                    <p className="mt-0.5 text-xl font-bold text-white sm:text-2xl">
                      {current.room || 'Consultório 01'}
                    </p>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                  <div>
                    <span className="text-xs text-slate-300">Paciente (iniciais): </span>
                    <span className="text-base font-bold text-white">{current.patientInitials}</span>
                  </div>
                  <RiskBadge
                    riskLevel={current.riskLevel}
                    legalPriority={current.legalPriority}
                    size="lg"
                  />
                </div>
              </div>
            ) : (
              <div className="my-10 text-center">
                <p className="text-xl font-bold text-slate-200">Aguardando próxima chamada</p>
                <p className="mt-1 text-sm text-slate-400">
                  Assim que a equipe chamar uma senha, ela aparecerá aqui automaticamente.
                </p>
              </div>
            )}

            {/* Chamadas recentes */}
            {recentCalls.length > 0 && (
              <div className="border-t border-white/10 pt-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Chamadas Recentes
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {recentCalls.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-white/10 bg-white/5 px-3 py-2"
                    >
                      <p className="text-sm font-bold text-white">{item.code}</p>
                      <p className="truncate text-[11px] text-slate-300">
                        {item.room || 'Atendimento'}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Consulta Interativa da Senha do Paciente */}
        <section className="lg:col-span-5">
          <div className="flex h-full flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Consulte Sua Posição na Fila</h2>
              <p className="mt-1 text-xs text-slate-500">
                Digite o código da sua ficha para acompanhar em tempo real quantas pessoas faltam
                para a sua vez.
              </p>

              <form onSubmit={handleSearchSubmit} className="mt-4 flex gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={lookupCode}
                    onChange={(e) => setLookupCode(e.target.value.toUpperCase())}
                    placeholder="Ex: PU-005P"
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-9 pr-3 text-sm font-semibold uppercase text-slate-900 placeholder:normal-case placeholder:font-normal focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                  />
                </div>
                <button
                  type="submit"
                  disabled={lookupLoading || !lookupCode.trim()}
                  className="rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
                >
                  {lookupLoading ? 'Buscando...' : 'Consultar'}
                </button>
              </form>

              {waiting.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-slate-400">Senhas na fila:</span>
                  {waiting.slice(0, 5).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setLookupCode(t.code);
                        fetchLookup(t.code);
                      }}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700"
                    >
                      {t.code}
                    </button>
                  ))}
                </div>
              )}

              {lookupError && (
                <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
                  {lookupError}
                </div>
              )}

              {lookupResult && (
                <div className="mt-4 rounded-2xl border border-sky-200 bg-sky-50/70 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold uppercase text-sky-700">
                        Senha {lookupResult.ticket.code} • {lookupResult.ticket.patientInitials}
                      </p>
                      <div className="mt-1">
                        <RiskBadge
                          riskLevel={lookupResult.ticket.riskLevel}
                          legalPriority={lookupResult.ticket.legalPriority}
                        />
                      </div>
                    </div>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                        STATUS_LABELS[lookupResult.ticket.status]?.badgeClass || ''
                      }`}
                    >
                      {STATUS_LABELS[lookupResult.ticket.status]?.label ||
                        lookupResult.ticket.status}
                    </span>
                  </div>

                  {lookupResult.ticket.status === 'WAITING' ? (
                    <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-white p-3 shadow-sm">
                      <div>
                        <p className="text-[11px] font-medium text-slate-500">Pessoas à frente</p>
                        <p className="text-2xl font-extrabold text-sky-700">
                          {lookupResult.positionAhead}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {lookupResult.positionAhead === 0
                            ? 'Você é o próximo da fila!'
                            : `${lookupResult.position}º lugar na fila`}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-medium text-slate-500">Espera estimada</p>
                        <p className="text-2xl font-extrabold text-slate-900">
                          ~{lookupResult.estimatedWaitMinutes} min
                        </p>
                        <p className="text-[11px] text-slate-400">Atualiza automaticamente</p>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 flex items-center gap-2 rounded-xl bg-white p-3 text-xs font-semibold text-slate-700 shadow-sm">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      {lookupResult.ticket.status === 'CALLED'
                        ? `Dirija-se ao local: ${lookupResult.ticket.room || 'Consultório 01'}.`
                        : lookupResult.ticket.status === 'IN_SERVICE'
                        ? `Paciente em atendimento (${lookupResult.ticket.room || 'Consultório'}).`
                        : 'Atendimento encerrado.'}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="mt-5 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
              <strong>Ordem de chamada:</strong> Prioridade de Risco (Vermelho → Amarelo → Verde →
              Azul), prioridade legal (Idoso, Gestante, PcD) e ordem de chegada.
            </div>
          </div>
        </section>
      </div>

      {/* Lista das Próximas Senhas */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Próximas Senhas na Fila</h2>
            <p className="text-xs text-slate-500">
              Ordenação automática em tempo real respeitando protocolo clínico e prioridade legal.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
            {waiting.length} aguardando
          </span>
        </div>

        {waiting.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
            Nenhum paciente aguardando na fila no momento.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {waiting.map((ticket, index) => {
              const riskMeta = RISK_LEVELS[ticket.riskLevel] || RISK_LEVELS.NON_URGENT;
              return (
                <div
                  key={ticket.id}
                  className={`flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/50 p-4 ${riskMeta.cardBorderClass}`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-400">#{index + 1}</span>
                      <span className="text-lg font-extrabold text-slate-900">{ticket.code}</span>
                      <span className="rounded-md bg-white px-2 py-0.5 text-xs font-semibold text-slate-600 shadow-sm">
                        {ticket.patientInitials}
                      </span>
                    </div>
                    <div className="mt-2">
                      <RiskBadge
                        riskLevel={ticket.riskLevel}
                        legalPriority={ticket.legalPriority}
                      />
                    </div>
                  </div>
                  <div className="text-right text-[11px] text-slate-500">
                    <p>Chegada</p>
                    <p className="font-semibold text-slate-700">
                      {new Date(ticket.createdAt).toLocaleTimeString('pt-BR', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
