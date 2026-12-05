const express = require('express');
const prisma = require('../prisma');
const { authenticate, authorize } = require('../middleware/auth');
const { RISK_CONFIG } = require('../utils/queue');

const router = express.Router();

const MONTHS_PT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const WEEKDAYS_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

function getRangeForPeriod(period) {
  const now = new Date();
  const end = now;
  let start;

  switch (period) {
    case 'day':
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
      break;
    case 'week':
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0);
      break;
    case 'month':
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29, 0, 0, 0, 0);
      break;
    case 'semester':
      start = new Date(now.getFullYear(), now.getMonth() - 5, 1, 0, 0, 0, 0);
      break;
    case 'year':
      start = new Date(now.getFullYear(), now.getMonth() - 11, 1, 0, 0, 0, 0);
      break;
    default:
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29, 0, 0, 0, 0);
      break;
  }

  return { start, end };
}

function formatDayMonth(date) {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}`;
}

function formatMonthYear(date) {
  const m = MONTHS_PT[date.getMonth()];
  const yy = String(date.getFullYear()).slice(-2);
  return `${m}/${yy}`;
}

function buildVolumeBuckets(period, start, end, tickets) {
  const buckets = [];
  const bucketMap = new Map();

  if (period === 'day') {
    const maxHour = end.getHours();
    for (let h = 0; h <= Math.max(23, maxHour); h += 1) {
      const key = String(h).padStart(2, '0');
      const item = { key, label: `${key}h`, total: 0, completed: 0, waitSum: 0, waitCount: 0 };
      buckets.push(item);
      bucketMap.set(key, item);
    }
    tickets.forEach((t) => {
      const d = new Date(t.createdAt);
      const key = String(d.getHours()).padStart(2, '0');
      const b = bucketMap.get(key);
      if (b) {
        b.total += 1;
        if (t.status === 'COMPLETED') b.completed += 1;
        if (typeof t.waitTimeMinutes === 'number') {
          b.waitSum += t.waitTimeMinutes;
          b.waitCount += 1;
        }
      }
    });
  } else if (period === 'week' || period === 'month') {
    const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate());
    while (cursor <= endDay) {
      const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(
        cursor.getDate()
      ).padStart(2, '0')}`;
      const item = {
        key,
        label: formatDayMonth(cursor),
        total: 0,
        completed: 0,
        waitSum: 0,
        waitCount: 0,
      };
      buckets.push(item);
      bucketMap.set(key, item);
      cursor.setDate(cursor.getDate() + 1);
    }
    tickets.forEach((t) => {
      const d = new Date(t.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      const b = bucketMap.get(key);
      if (b) {
        b.total += 1;
        if (t.status === 'COMPLETED') b.completed += 1;
        if (typeof t.waitTimeMinutes === 'number') {
          b.waitSum += t.waitTimeMinutes;
          b.waitCount += 1;
        }
      }
    });
  } else {
    const monthsCount = period === 'semester' ? 6 : 12;
    for (let i = monthsCount - 1; i >= 0; i -= 1) {
      const d = new Date(end.getFullYear(), end.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const item = {
        key,
        label: formatMonthYear(d),
        total: 0,
        completed: 0,
        waitSum: 0,
        waitCount: 0,
      };
      buckets.push(item);
      bucketMap.set(key, item);
    }
    tickets.forEach((t) => {
      const d = new Date(t.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const b = bucketMap.get(key);
      if (b) {
        b.total += 1;
        if (t.status === 'COMPLETED') b.completed += 1;
        if (typeof t.waitTimeMinutes === 'number') {
          b.waitSum += t.waitTimeMinutes;
          b.waitCount += 1;
        }
      }
    });
  }

  return buckets.map(({ label, total, completed, waitSum, waitCount }) => ({
    label,
    total,
    completed,
    avgWait: waitCount > 0 ? Math.round(waitSum / waitCount) : 0,
  }));
}

router.get('/metrics', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const period = ['day', 'week', 'month', 'semester', 'year'].includes(req.query.period)
      ? req.query.period
      : 'month';

    const { start, end } = getRangeForPeriod(period);

    const [tickets, activeInQueue, severeAlertsCount] = await Promise.all([
      prisma.ticket.findMany({
        where: {
          createdAt: { gte: start, lte: end },
        },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.ticket.count({
        where: { status: { in: ['WAITING', 'CALLED', 'IN_SERVICE'] } },
      }),
      prisma.emergencyAlert.count({
        where: { createdAt: { gte: start, lte: end } },
      }),
    ]);

    const completedTickets = tickets.filter((t) => t.status === 'COMPLETED');
    const waitValues = tickets.map((t) => t.waitTimeMinutes).filter((v) => typeof v === 'number');
    const serviceValues = completedTickets
      .map((t) => t.serviceTimeMinutes)
      .filter((v) => typeof v === 'number');

    const avgWaitMinutes =
      waitValues.length > 0
        ? Math.round(waitValues.reduce((a, b) => a + b, 0) / waitValues.length)
        : 0;

    const avgServiceMinutes =
      serviceValues.length > 0
        ? Math.round(serviceValues.reduce((a, b) => a + b, 0) / serviceValues.length)
        : 0;

    const legalPriorityCount = tickets.filter((t) => t.hasLegalPriority).length;

    const riskKeys = ['EMERGENCY', 'URGENT', 'LESS_URGENT', 'NON_URGENT'];
    const totalForDist = tickets.length || 1;
    const riskDistribution = riskKeys.map((key) => {
      const count = tickets.filter((t) => t.riskLevel === key).length;
      return {
        riskLevel: key,
        label: RISK_CONFIG[key].label,
        color: RISK_CONFIG[key].color,
        count,
        percentage: Math.round((count / totalForDist) * 100),
      };
    });

    const volumeSeries = buildVolumeBuckets(period, start, end, tickets);

    const hourCounts = Array.from({ length: 24 }, (_, h) => ({
      hour: `${String(h).padStart(2, '0')}h`,
      count: 0,
    }));
    const dayCounts = WEEKDAYS_PT.map((day) => ({ day, count: 0 }));

    tickets.forEach((t) => {
      const d = new Date(t.createdAt);
      hourCounts[d.getHours()].count += 1;
      dayCounts[d.getDay()].count += 1;
    });

    const peakHourObj = hourCounts.reduce(
      (best, cur) => (cur.count > best.count ? cur : best),
      hourCounts[0]
    );
    const peakDayObj = dayCounts.reduce(
      (best, cur) => (cur.count > best.count ? cur : best),
      dayCounts[0]
    );

    return res.json({
      period,
      range: { start: start.toISOString(), end: end.toISOString() },
      kpis: {
        totalIssued: tickets.length,
        totalCompleted: completedTickets.length,
        activeInQueue,
        avgWaitMinutes,
        avgServiceMinutes,
        legalPriorityCount,
        severeAlertsCount,
      },
      riskDistribution,
      volumeSeries,
      peakHours: hourCounts,
      peakHour: { label: peakHourObj.hour, count: peakHourObj.count },
      peakDays: dayCounts,
      peakDay: { label: peakDayObj.day, count: peakDayObj.count },
    });
  } catch (err) {
    console.error('Erro ao calcular métricas do dashboard:', err);
    return res.status(500).json({ error: 'Erro ao carregar indicadores gerenciais.' });
  }
});

module.exports = router;
