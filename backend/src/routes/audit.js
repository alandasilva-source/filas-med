const express = require('express');
const prisma = require('../prisma');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const { action = '', search = '', page = '1', limit = '25' } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(5, parseInt(limit, 10) || 25));

    const where = {};
    if (action && String(action).trim()) {
      where.action = String(action).trim();
    }
    if (search && String(search).trim()) {
      const q = String(search).trim();
      where.OR = [
        { userEmail: { contains: q.toLowerCase() } },
        { details: { contains: q } },
        { entity: { contains: q } },
      ];
    }

    const [total, logs, distinctActionsRaw] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (pageNum - 1) * limitNum,
        take: limitNum,
        include: {
          user: { select: { id: true, name: true, email: true, role: true } },
        },
      }),
      prisma.auditLog.findMany({
        distinct: ['action'],
        select: { action: true },
        orderBy: { action: 'asc' },
      }),
    ]);

    return res.json({
      items: logs,
      actions: distinctActionsRaw.map((a) => a.action),
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    });
  } catch (err) {
    console.error('Erro ao buscar logs de auditoria:', err);
    return res.status(500).json({ error: 'Erro ao carregar logs de auditoria.' });
  }
});

module.exports = router;
