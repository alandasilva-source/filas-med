const express = require('express');
const prisma = require('../prisma');
const { serializePublicTicket } = require('../utils/lgpd');
const {
  getPublicPanelPayload,
  sortWaitingQueue,
  computeAverageWaitMinutes,
} = require('../utils/queue');

const router = express.Router();

router.get('/panel', async (req, res) => {
  try {
    const payload = await getPublicPanelPayload(prisma);
    return res.json(payload);
  } catch (err) {
    console.error('Erro ao buscar painel público:', err);
    return res.status(500).json({ error: 'Erro ao carregar painel público.' });
  }
});

router.get('/tickets/:code', async (req, res) => {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    if (!code) {
      return res.status(400).json({ error: 'Código da senha é obrigatório.' });
    }

    const ticket = await prisma.ticket.findFirst({
      where: { code },
      orderBy: { createdAt: 'desc' },
    });

    if (!ticket) {
      return res.status(404).json({ error: `Senha "${code}" não encontrada.` });
    }

    const avgWait = await computeAverageWaitMinutes(prisma);
    let positionAhead = null;
    let position = null;
    let estimatedWaitMinutes = null;

    if (ticket.status === 'WAITING') {
      const waitingAll = await prisma.ticket.findMany({
        where: { status: 'WAITING' },
      });
      const sorted = sortWaitingQueue(waitingAll);
      const index = sorted.findIndex((item) => item.id === ticket.id);
      if (index >= 0) {
        positionAhead = index;
        position = index + 1;
        estimatedWaitMinutes = Math.max(5, Math.round((index + 1) * Math.max(6, Math.round(avgWait * 0.7))));
      }
    }

    return res.json({
      ticket: serializePublicTicket(ticket),
      positionAhead,
      position,
      estimatedWaitMinutes,
      hospitalAvgWaitMinutes: avgWait,
    });
  } catch (err) {
    console.error('Erro ao consultar senha:', err);
    return res.status(500).json({ error: 'Erro ao consultar senha.' });
  }
});

module.exports = router;
