const express = require('express');
const prisma = require('../prisma');
const { authenticate, authorize } = require('../middleware/auth');
const { logAudit } = require('../utils/audit');
const {
  broadcastSevereAlert,
  broadcastAlertResolved,
  broadcastQueueUpdate,
} = require('../socket');

const router = express.Router();

router.get('/', authenticate, authorize('ADMIN', 'PROFESSIONAL'), async (req, res) => {
  try {
    const [active, recentResolved] = await Promise.all([
      prisma.emergencyAlert.findMany({
        where: { active: true },
        orderBy: { createdAt: 'desc' },
        include: { triggeredBy: { select: { id: true, name: true, role: true } } },
      }),
      prisma.emergencyAlert.findMany({
        where: { active: false },
        orderBy: { resolvedAt: 'desc' },
        take: 10,
        include: { triggeredBy: { select: { id: true, name: true, role: true } } },
      }),
    ]);

    return res.json({ active, recentResolved });
  } catch (err) {
    console.error('Erro ao listar alertas:', err);
    return res.status(500).json({ error: 'Erro ao listar alertas de emergência.' });
  }
});

router.post('/', authenticate, authorize('ADMIN', 'PROFESSIONAL'), async (req, res) => {
  try {
    const { ticketCode = null, location, symptom } = req.body || {};

    if (!location || !String(location).trim()) {
      return res.status(400).json({ error: 'Local do paciente é obrigatório.' });
    }
    if (!symptom || !String(symptom).trim()) {
      return res.status(400).json({ error: 'Descrição do sintoma grave é obrigatória.' });
    }

    const normalizedCode = ticketCode ? String(ticketCode).trim().toUpperCase().slice(0, 24) : null;
    const alert = await prisma.emergencyAlert.create({
      data: {
        ticketCode: normalizedCode,
        location: String(location).trim().slice(0, 80),
        symptom: String(symptom).trim().slice(0, 180),
        triggeredById: req.user.id,
        active: true,
      },
      include: {
        triggeredBy: { select: { id: true, name: true, role: true } },
      },
    });

    await logAudit({
      prisma,
      req,
      user: req.user,
      action: 'SEVERE_ALERT_TRIGGERED',
      entity: 'EmergencyAlert',
      entityId: alert.id,
      details: `Alerta grave disparado (${alert.location}): ${alert.symptom}${alert.ticketCode ? ` [Senha ${alert.ticketCode}]` : ''}`,
    });

    broadcastSevereAlert({
      id: alert.id,
      ticketCode: alert.ticketCode,
      location: alert.location,
      symptom: alert.symptom,
      triggeredByName: alert.triggeredBy.name,
      createdAt: alert.createdAt,
      active: true,
    });
    await broadcastQueueUpdate(prisma);

    return res.status(201).json({ alert });
  } catch (err) {
    console.error('Erro ao disparar alerta grave:', err);
    return res.status(500).json({ error: 'Erro ao disparar alerta de sintoma grave.' });
  }
});

router.patch('/:id/resolve', authenticate, authorize('ADMIN', 'PROFESSIONAL'), async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await prisma.emergencyAlert.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: 'Alerta não encontrado.' });
    }

    const updated = await prisma.emergencyAlert.update({
      where: { id },
      data: { active: false, resolvedAt: new Date() },
      include: { triggeredBy: { select: { id: true, name: true, role: true } } },
    });

    await logAudit({
      prisma,
      req,
      user: req.user,
      action: 'SEVERE_ALERT_RESOLVED',
      entity: 'EmergencyAlert',
      entityId: updated.id,
      details: `Alerta grave resolvido (${updated.location}${updated.ticketCode ? ` - ${updated.ticketCode}` : ''}) por ${req.user.name}`,
    });

    broadcastAlertResolved(updated.id);
    await broadcastQueueUpdate(prisma);

    return res.json({ alert: updated });
  } catch (err) {
    console.error('Erro ao resolver alerta:', err);
    return res.status(500).json({ error: 'Erro ao resolver alerta.' });
  }
});

module.exports = router;
