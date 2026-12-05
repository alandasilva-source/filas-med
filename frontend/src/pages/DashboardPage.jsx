import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, Clock, HeartPulse, Users, Calendar } from 'lucide-react';
import { apiRequest } from '../services/api';
import { PERIOD_OPTIONS } from '../utils/constants';

export default function DashboardPage() {
  const [period, setPeriod] = useState('month');
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    async function fetchMetrics() {
      setLoading(true);
      setError('');
      try {
        const data = await apiRequest(`/dashboard/metrics?period=${period}`);
        if (mounted) setMetrics(data);
      } catch (err) {
        if (mounted) setError(err.message);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    fetchMetrics();
    return () => {
      mounted = false;
    };
  }, [period]);

  const kpis = metrics?.kpis;
  const riskDistribution = metrics?.riskDistribution || [];
  const volumeSeries = metrics?.volumeSeries || [];
  const peakHours = metrics?.peakHours || [];
  const peakDays = metrics?.peakDays || [];

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6">
      {/* Cabeçalho + Filtros Obrigatórios de Período */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">Dashboard Gerencial</h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Indicadores assistenciais, volume de atendimentos, espera média e horários de pico.
          </p>
        </div>

        <div className="inline-flex flex-wrap gap-1 rounded-2xl border border-slate-200 bg-slate-100 p-1">
          {PERIOD_OPTIONS.map((opt) => {
            const active = period === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setPeriod(opt.value)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      {loading && !metrics ? (
        <div className="rounded-3xl border border-slate-200 bg-white py-16 text-center text-sm text-slate-500">
          Carregando indicadores gerenciais...
        </div>
      ) : (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Pacientes Atendidos</span>
                <Users className="h-4 w-4 text-sky-600" />
              </div>
              <p className="mt-2 text-3xl font-extrabold text-slate-900">
                {kpis?.totalCompleted ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {kpis?.totalIssued ?? 0} senhas emitidas no período
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Tempo Médio de Espera</span>
                <Clock className="h-4 w-4 text-amber-600" />
              </div>
              <p className="mt-2 text-3xl font-extrabold text-slate-900">
                {kpis?.avgWaitMinutes ?? 0} min
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Atendimento médio: {kpis?.avgServiceMinutes ?? 0} min
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Prioridades Legais</span>
                <HeartPulse className="h-4 w-4 text-purple-600" />
              </div>
              <p className="mt-2 text-3xl font-extrabold text-slate-900">
                {kpis?.legalPriorityCount ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-500">Idoso, Gestante e PcD no período</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Pico de Demanda</span>
                <Calendar className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-3xl font-extrabold text-slate-900">
                {metrics?.peakHour?.label || '--'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Dia mais intenso: {metrics?.peakDay?.label || '--'} ({metrics?.peakDay?.count ?? 0}{' '}
                atend.)
              </p>
            </div>
          </div>

          {/* Linha 1 de Gráficos: Volume + Distribuição de Risco */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-8">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Volume de Atendimentos e Espera Média
                  </h2>
                  <p className="text-xs text-slate-500">
                    Comparativo entre total de atendimentos e tempo médio de espera (min)
                  </p>
                </div>
                <Activity className="h-4 w-4 text-sky-600" />
              </div>

              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={volumeSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      tick={{ fontSize: 11, fill: '#D97706' }}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        borderColor: '#E2E8F0',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar
                      yAxisId="left"
                      dataKey="completed"
                      name="Atendidos"
                      fill="#0284C7"
                      radius={[6, 6, 0, 0]}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="avgWait"
                      name="Espera Média (min)"
                      stroke="#D97706"
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-4">
              <h2 className="text-base font-bold text-slate-900">
                Distribuição por Classificação de Risco
              </h2>
              <p className="text-xs text-slate-500">Proporção no período selecionado</p>

              <div className="mt-2 h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={riskDistribution}
                      dataKey="count"
                      nameKey="label"
                      innerRadius={48}
                      outerRadius={78}
                      paddingAngle={3}
                    >
                      {riskDistribution.map((entry) => (
                        <Cell key={entry.riskLevel} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-2 space-y-2">
                {riskDistribution.map((item) => (
                  <div key={item.riskLevel} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="font-semibold text-slate-700">{item.label}</span>
                    </div>
                    <span className="font-bold text-slate-900">
                      {item.count} ({item.percentage}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Linha 2 de Gráficos: Horários de Pico + Dias da Semana */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
              <h2 className="text-base font-bold text-slate-900">Horários de Pico (00h–23h)</h2>
              <p className="text-xs text-slate-500">
                Concentração de entrada de pacientes por hora do dia
              </p>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={peakHours}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="hour" tick={{ fontSize: 10, fill: '#64748B' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Pacientes" radius={[4, 4, 0, 0]}>
                      {peakHours.map((entry) => (
                        <Cell
                          key={entry.hour}
                          fill={
                            entry.hour === metrics?.peakHour?.label && entry.count > 0
                              ? '#DC2626'
                              : '#0EA5E9'
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
              <h2 className="text-base font-bold text-slate-900">Demanda por Dia da Semana</h2>
              <p className="text-xs text-slate-500">
                Volume consolidado de atendimentos por dia da semana
              </p>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={peakDays}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Atendimentos" radius={[6, 6, 0, 0]}>
                      {peakDays.map((entry) => (
                        <Cell
                          key={entry.day}
                          fill={
                            entry.day === metrics?.peakDay?.label && entry.count > 0
                              ? '#0D9488'
                              : '#6366F1'
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
