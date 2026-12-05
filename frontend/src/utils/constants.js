export const RISK_LEVELS = {
  EMERGENCY: {
    key: 'EMERGENCY',
    label: 'Emergência',
    shortLabel: 'Vermelho',
    description: 'Risco imediato à vida — atendimento imediato',
    colorHex: '#DC2626',
    badgeClass: 'bg-red-100 text-red-800 border-red-300',
    dotClass: 'bg-red-600',
    cardBorderClass: 'border-l-4 border-l-red-600',
  },
  URGENT: {
    key: 'URGENT',
    label: 'Urgente',
    shortLabel: 'Amarelo',
    description: 'Gravidade moderada/alta — atendimento prioritário',
    colorHex: '#D97706',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-300',
    dotClass: 'bg-amber-500',
    cardBorderClass: 'border-l-4 border-l-amber-500',
  },
  LESS_URGENT: {
    key: 'LESS_URGENT',
    label: 'Pouco Urgente',
    shortLabel: 'Verde',
    description: 'Sem risco imediato — pode aguardar avaliação',
    colorHex: '#16A34A',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    dotClass: 'bg-emerald-600',
    cardBorderClass: 'border-l-4 border-l-emerald-600',
  },
  NON_URGENT: {
    key: 'NON_URGENT',
    label: 'Não Urgente',
    shortLabel: 'Azul',
    description: 'Baixa complexidade / rotina ambulatorial',
    colorHex: '#2563EB',
    badgeClass: 'bg-blue-100 text-blue-800 border-blue-300',
    dotClass: 'bg-blue-600',
    cardBorderClass: 'border-l-4 border-l-blue-600',
  },
};

export const LEGAL_PRIORITY_LABELS = {
  NONE: 'Sem prioridade legal',
  ELDERLY: 'Idoso (60+)',
  PREGNANT: 'Gestante',
  PCD: 'PcD',
};

export const STATUS_LABELS = {
  WAITING: { label: 'Aguardando', badgeClass: 'bg-slate-100 text-slate-700 border-slate-300' },
  CALLED: { label: 'Chamado', badgeClass: 'bg-amber-100 text-amber-800 border-amber-300' },
  IN_SERVICE: { label: 'Em Atendimento', badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-300' },
  COMPLETED: { label: 'Finalizado', badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  CANCELLED: { label: 'Cancelado', badgeClass: 'bg-rose-100 text-rose-800 border-rose-300' },
};

export const ROOMS_LIST = [
  'Consultório 01',
  'Consultório 02',
  'Consultório 03',
  'Triagem 01',
  'Sala Vermelha',
  'Sala de Medicação',
];

export const PERIOD_OPTIONS = [
  { value: 'day', label: 'Dia' },
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mês' },
  { value: 'semester', label: 'Semestre' },
  { value: 'year', label: 'Ano' },
];
