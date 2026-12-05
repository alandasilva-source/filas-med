const { serializePublicTicket } = require('./lgpd');

const RISK_CONFIG = {
  EMERGENCY: { weight: 1, prefix: 'EM', label: 'Emergência', color: '#DC2626' },
  URGENT: { weight: 2, prefix: 'UR', label: 'Urgente', color: '#D97706' },
  LESS_URGENT: { weight: 3, prefix: 'PU', label: 'Pouco Urgente', color: '#16A34A' },
  NON_URGENT: { weight: 4, prefix: 'NU', label: 'Não Urgente', color: '#2563EB' },
};

const LEGAL_PRIORITIES = ['NONE', 'ELDERLY', 'PREGNANT', 'PCD'];

const VALID_STATUSES = ['WAITING', 'CALLED', 'IN_SERVICE', 'COMPLETED', 'CANCELLED'];

function getStartOfToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
}

/**
 * Ordena a fila respeitando:
 * 1. Prioridade de Risco (riskWeight ASC: 1 -> 4)
 * 2. Prioridade Legal dentro do mesmo nível de risco (hasLegalPriority DESC)
 * 3. Ordem de chegada (createdAt ASC)
 */
function sortWaitingQueue(tickets) {
  return [...tickets].sort((a, b) => {
    if (a.riskWeight !== b.riskWeight) {
      return a.riskWeight - b.riskWeight;
    }
    if (a.hasLegalPriority !== b.hasLegalPriority) {
      return a.hasLegalPriority ? -1 : 1;
    }
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });
}

async function generateTicketCode(prisma, riskLevel, hasLegalPriority) {
  const config = RISK_CONFIG[riskLevel] || RISK_CONFIG.NON_URGENT;
  const startOfToday = getStartOfToday();

  const todayCount = await prisma.ticket.count({
    where: {
      createdAt: { gte: startOfToday },
    },
  });

  let seq = todayCount + 1;
  while (true) {
    const seqStr = String(seq).padStart(3, '0');
    const code = `${config.prefix}-${seqStr}${hasLegalPriority ? 'P' : ''}`;
    const existing = await prisma.ticket.findFirst({
      where: {
        code,
        createdAt: { gte: startOfToday },
      },
      select: { id: true },
    });
    if (!existing) {
      return code;
    }
    seq += 1;
  }
}

async function computeAverageWaitMinutes(prisma) {
  const startOfToday = getStartOfToday();

  const todayTickets = await prisma.ticket.findMany({
    where: {
      createdAt: { gte: startOfToday },
      waitTimeMinutes: { not: null },
    },
    select: { waitTimeMinutes: true },
  });

  if (todayTickets.length > 0) {
    const sum = todayTickets.reduce((acc, t) => acc + (t.waitTimeMinutes || 0), 0);
    return Math.max(1, Math.round(sum / todayTickets.length));
  }

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const recentTickets = await prisma.ticket.findMany({
    where: {
      createdAt: { gte: sevenDaysAgo },
      waitTimeMinutes: { not: null },
    },
    select: { waitTimeMinutes: true },
  });

  if (recentTickets.length > 0) {
    const sum = recentTickets.reduce((acc, t) => acc + (t.waitTimeMinutes || 0), 0);
    return Math.max(1, Math.round(sum / recentTickets.length));
  }

  return 18;
}

async function getPublicPanelPayload(prisma) {
  const startOfToday = getStartOfToday();

  const [config, issuedToday, waitingRaw, currentCalledRaw, recentCallsRaw, avgWaitMinutes, activeAlertsRaw] =
    await Promise.all([
      prisma.clinicConfig.findUnique({ where: { id: 1 } }),
      prisma.ticket.count({ where: { createdAt: { gte: startOfToday } } }),
      prisma.ticket.findMany({
        where: { status: 'WAITING' },
      }),
      prisma.ticket.findFirst({
        where: { status: { in: ['CALLED', 'IN_SERVICE'] } },
        orderBy: [{ calledAt: 'desc' }, { createdAt: 'desc' }],
      }),
      prisma.ticket.findMany({
        where: {
          status: { in: ['CALLED', 'IN_SERVICE', 'COMPLETED'] },
          calledAt: { gte: startOfToday },
        },
        orderBy: { calledAt: 'desc' },
        take: 4,
      }),
      computeAverageWaitMinutes(prisma),
      prisma.emergencyAlert.findMany({
        where: { active: true },
        orderBy: { createdAt: 'desc' },
        select: { id: true, active: true, createdAt: true },
      }),
    ]);

  const dailyLimit = config?.dailyTicketLimit ?? 120;
  const availableToday = Math.max(0, dailyLimit - issuedToday);
  const waitingQueue = sortWaitingQueue(waitingRaw).map(serializePublicTicket);

  return {
    hospitalName: config?.hospitalName || 'Hospital Universitário Vida Plena',
    dailyLimit,
    issuedToday,
    availableToday,
    waitingCount: waitingQueue.length,
    estimatedWaitMinutes: avgWaitMinutes,
    currentTicket: serializePublicTicket(currentCalledRaw),
    recentCalls: recentCallsRaw.map(serializePublicTicket),
    waitingQueue,
    activeAlerts: activeAlertsRaw,
    updatedAt: new Date().toISOString(),
  };
}

module.exports = {
  RISK_CONFIG,
  LEGAL_PRIORITIES,
  VALID_STATUSES,
  getStartOfToday,
  sortWaitingQueue,
  generateTicketCode,
  computeAverageWaitMinutes,
  getPublicPanelPayload,
};
