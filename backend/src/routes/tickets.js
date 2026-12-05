const express = require('express');
const prisma = require('../prisma');
const { authenticate, authorize } = require('../middleware/auth');
const { toInitials, maskDocument, serializePublicTicket } = require('../utils/lgpd');
const {
  RISK_CONFIG,
  LEGAL_PRIORITIES,
  getStartOfToday,
  sortWaitingQueue,
  generateTicketCode,
  computeAverageWaitMinutes,
} = require('../utils/queue');
const { logAudit } = require('../utils/audit');
const { broadcastQueueUpdate, broadcastTicketCalled } = require('../socket');

const router = express.Router();

function getPeriodStartDate(period) {
  const now = new Date();
  switch (period) {
    case 'day':
      return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    case 'week': {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0);
      return d;
    }
    case 'month': {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29, 0, 0, 0, 0);
      return d;
    }
    case 'semester':
      return new Date(now.getFullYear(), now.getMonth() - 5, 1, 0, 0, 0, 0);
    case 'year':
      return new Date(now.getFullYear(), now.getMonth() - 11, 1, 0, 0, 0, 0);
    default:
      return null;
  }
}

router.get('/queue', authenticate, authorize('ADMIN', 'PROFESSIONAL'), async (req, res) => {
  try {
    const startOfToday = getStartOfToday();

    const [config, issuedToday, waitingRaw, calledAndInService, completedToday, avgWaitMinutes, activeAlerts] =
      await Promise.all([
        prisma.clinicConfig.findUnique({ where: { id: 1 } }),
        prisma.ticket.count({ where: { createdAt: { gte: startOfToday } } }),
        prisma.ticket.findMany({
          where: { status: 'WAITING' },
          include: { handledBy: { select: { id: true, name: true } } },
        }),
        prisma.ticket.findMany({
          where: { status: { in: ['CALLED', 'IN_SERVICE'] } },
          orderBy: [{ calledAt: 'desc' }, { createdAt: 'desc' }],
          include: { handledBy: { select: { id: true, name: true } } },
        }),
        prisma.ticket.findMany({
          where: {
            status: 'COMPLETED',
            completedAt: { gte: startOfToday },
          },
          orderBy: { completedAt: 'desc' },
          take: 10,
          include: { handledBy: { select: { id: true, name: true } } },
        }),
        computeAverageWaitMinutes(prisma),
        prisma.emergencyAlert.findMany({
          where: { active: true },
          orderBy: { createdAt: 'desc' },
          include: { triggeredBy: { select: { id: true, name: true, role: true } } },
        }),
      ]);

    const dailyLimit = config?.dailyTicketLimit ?? 120;
    const waitingQueue = sortWaitingQueue(waitingRaw);

    return res.json({
      dailyLimit,
      issuedToday,
      availableToday: Math.max(0, dailyLimit - issuedToday),
      avgWaitMinutes,
      waitingQueue,
      activeService: calledAndInService,
      completedToday,
      activeAlerts,
    });
  } catch (err) {
    console.error('Erro ao buscar fila operacional:', err);
    return res.status(500).json({ error: 'Erro ao carregar fila de atendimento.' });
  }
});

router.get('/history', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const {
      period = 'month',
      riskLevel = '',
      status = '',
      search = '',
      page = '1',
      limit = '20',
    } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(5, parseInt(limit, 10) || 20));
    const where = {};

    const startDate = getPeriodStartDate(period);
    if (startDate) {
      where.createdAt = { gte: startDate };
    }
    if (riskLevel && RISK_CONFIG[riskLevel]) {
      where.riskLevel = riskLevel;
    }
    if (status) {
      where.status = status;
    }
    if (search && String(search).trim()) {
      const q = String(search).trim();
      where.OR = [
        { code: { contains: q.toUpperCase() } },
        { patientName: { contains: q } },
        { patientInitials: { contains: q.toUpperCase() } },
        { maskedDocument: { contains: q.toUpperCase() } },
      ];
    }

    const [total, items] = await Promise.all([
      prisma.ticket.count({ where }),
      prisma.ticket.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (pageNum - 1) * limitNum,
        take: limitNum,
        include: {
          handledBy: { select: { id: true, name: true, email: true } },
        },
      }),
    ]);

    return res.json({
      items,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    });
  } catch (err) {
    console.error('Erro ao buscar histórico:', err);
    return res.status(500).json({ error: 'Erro ao consultar histórico de atendimentos.' });
  }
});

router.post('/', authenticate, authorize('ADMIN', 'PROFESSIONAL'), async (req, res) => {
  try {
    const { patientName, document, riskLevel, legalPriority = 'NONE', triageNotes = '' } = req.body || {};

    if (!patientName || !String(patientName).trim()) {
      return res.status(400).json({ error: 'Nome ou iniciais do paciente são obrigatórios.' });
    }
    if (!RISK_CONFIG[riskLevel]) {
      return res.status(400).json({ error: 'Classificação de risco inválida.' });
    }
    const normalizedLegal = LEGAL_PRIORITIES.includes(legalPriority) ? legalPriority : 'NONE';
    const hasLegalPriority = normalizedLegal !== 'NONE';

    const startOfToday = getStartOfToday();
    const [config, issuedToday] = await Promise.all([
      prisma.clinicConfig.findUnique({ where: { id: 1 } }),
      prisma.ticket.count({ where: { createdAt: { gte: startOfToday } } }),
    ]);

    const dailyLimit = config?.dailyTicketLimit ?? 120;
    if (issuedToday >= dailyLimit) {
      return res.status(400).json({
        error: `Limite diário de fichas atingido (${dailyLimit}).`,
      });
    }

    const riskMeta = RISK_CONFIG[riskLevel];
    const code = await generateTicketCode(prisma, riskLevel, hasLegalPriority);
    const patientInitials = toInitials(patientName);
    const maskedDocument = maskDocument(document);

    const ticket = await prisma.ticket.create({
      data: {
        code,
        patientName: String(patientName).trim().slice(0, 80),
        patientInitials,
        maskedDocument,
        riskLevel,
        riskWeight: riskMeta.weight,
        legalPriority: normalizedLegal,
        hasLegalPriority,
        triageNotes: triageNotes ? String(triageNotes).trim().slice(0, 240) : null,
        status: 'WAITING',
      },
    });

    await logAudit({
      prisma,
      req,
      user: req.user,
      action: 'TICKET_CREATED',
      entity: 'Ticket',
      entityId: ticket.id,
      details: `Senha ${ticket.code} emitida (${riskMeta.label}${hasLegalPriority ? `, prioridade ${normalizedLegal}` : ''}) para ${ticket.patientInitials}`,
    });

    await broadcastQueueUpdate(prisma);

    return res.status(201).json({ ticket });
  } catch (err) {
    console.error('Erro ao emitir senha:', err);
    return res.status(500).json({ error: 'Erro interno ao emitir senha.' });
  }
});

router.post('/call-next', authenticate, authorize('ADMIN', 'PROFESSIONAL'), async (req, res) => {
  try {
    const room = String(req.body?.room || 'Consultório 01').trim().slice(0, 60);
    const waitingRaw = await prisma.ticket.findMany({
      where: { status: 'WAITING' },
    });

    if (waitingRaw.length === 0) {
      return res.status(404).json({ error: 'Não há pacientes aguardando na fila.' });
    }

    const sorted = sortWaitingQueue(waitingRaw);
    const nextTicket = sorted[0];
    const now = new Date();
    const waitTimeMinutes = Math.max(
      0,
      Math.round((now.getTime() - new Date(nextTicket.createdAt).getTime()) / 60000)
    );

    const updated = await prisma.ticket.update({
      where: { id: nextTicket.id },
      data: {
        status: 'CALLED',
        room,
        calledAt: now,
        waitTimeMinutes,
        handledById: req.user.id,
      },
      include: { handledBy: { select: { id: true, name: true } } },
    });

    await logAudit({
      prisma,
      req,
      user: req.user,
      action: 'TICKET_CALLED',
      entity: 'Ticket',
      entityId: updated.id,
      details: `Senha ${updated.code} chamada para ${room} por ${req.user.name}`,
    });

    broadcastTicketCalled(serializePublicTicket(updated));
    await broadcastQueueUpdate(prisma);

    return res.json({ ticket: updated });
  } catch (err) {
    console.error('Erro ao chamar próximo:', err);
    return res.status(500).json({ error: 'Erro ao chamar próximo paciente.' });
  }
});

router.patch('/:id/status', authenticate, authorize('ADMIN', 'PROFESSIONAL'), async (req, res) => {
  try {
    const { id } = req.params;
    const { status, room } = req.body || {};

    const ticket = await prisma.ticket.findUnique({ where: { id } });
    if (!ticket) {
      return res.status(404).json({ error: 'Senha não encontrada.' });
    }

    const allowedNext = ['CALLED', 'IN_SERVICE', 'COMPLETED', 'CANCELLED'];
    if (!allowedNext.includes(status)) {
      return res.status(400).json({ error: 'Status de destino inválido.' });
    }

    const now = new Date();
    const updateData = {
      status,
      handledById: req.user.id,
    };

    let auditAction = 'TICKET_UPDATED';
    let auditDetail = `Status da senha ${ticket.code} alterado para ${status}`;

    if (status === 'CALLED') {
      const targetRoom = room ? String(room).trim().slice(0, 60) : ticket.room || 'Consultório 01';
      updateData.room = targetRoom;
      updateData.calledAt = now;
      if (ticket.waitTimeMinutes === null) {
        updateData.waitTimeMinutes = Math.max(
          0,
          Math.round((now.getTime() - new Date(ticket.createdAt).getTime()) / 60000)
        );
      }
      auditAction = 'TICKET_CALLED';
      auditDetail = `Senha ${ticket.code} (re)chamada para ${targetRoom}`;
    } else if (status === 'IN_SERVICE') {
      updateData.startedAt = now;
      if (!ticket.calledAt) {
        updateData.calledAt = now;
      }
      if (!ticket.room) {
        updateData.room = room ? String(room).trim().slice(0, 60) : 'Consultório 01';
      }
      if (ticket.waitTimeMinutes === null) {
        updateData.waitTimeMinutes = Math.max(
          0,
          Math.round((now.getTime() - new Date(ticket.createdAt).getTime()) / 60000)
        );
      }
      auditAction = 'TICKET_STARTED';
      auditDetail = `Atendimento iniciado para senha ${ticket.code} em ${updateData.room || ticket.room}`;
    } else if (status === 'COMPLETED') {
      const refStart = ticket.startedAt || ticket.calledAt || ticket.createdAt;
      updateData.completedAt = now;
      if (!ticket.startedAt) updateData.startedAt = refStart;
      if (ticket.waitTimeMinutes === null) {
        updateData.waitTimeMinutes = Math.max(
          0,
          Math.round((new Date(refStart).getTime() - new Date(ticket.createdAt).getTime()) / 60000)
        );
      }
      updateData.serviceTimeMinutes = Math.max(
        1,
        Math.round((now.getTime() - new Date(refStart).getTime()) / 60000)
      );
      auditAction = 'TICKET_COMPLETED';
      auditDetail = `Atendimento finalizado para senha ${ticket.code}`;
    } else if (status === 'CANCELLED') {
      updateData.completedAt = now;
      auditAction = 'TICKET_CANCELLED';
      auditDetail = `Senha ${ticket.code} cancelada por ${req.user.name}`;
    }

    const updated = await prisma.ticket.update({
      where: { id },
      data: updateData,
      include: { handledBy: { select: { id: true, name: true } } },
    });

    await logAudit({
      prisma,
      req,
      user: req.user,
      action: auditAction,
      entity: 'Ticket',
      entityId: updated.id,
      details: auditDetail,
    });

    if (status === 'CALLED') {
      broadcastTicketCalled(serializePublicTicket(updated));
    }
    await broadcastQueueUpdate(prisma);

    return res.json({ ticket: updated });
  } catch (err) {
    console.error('Erro ao atualizar status da senha:', err);
    return res.status(500).json({ error: 'Erro ao atualizar status da senha.' });
  }
});

module.exports = router;
