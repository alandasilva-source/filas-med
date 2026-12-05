const express = require('express');
const bcrypt = require('bcryptjs');
const prisma = require('../prisma');
const { authenticate, authorize } = require('../middleware/auth');
const { logAudit } = require('../utils/audit');

const router = express.Router();

const USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  specialty: true,
  active: true,
  createdAt: true,
};

router.get('/', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: USER_SELECT,
      orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
    });
    return res.json({ users });
  } catch (err) {
    console.error('Erro ao listar usuários:', err);
    return res.status(500).json({ error: 'Erro ao listar usuários.' });
  }
});

router.post('/', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const { name, email, password, role = 'PROFESSIONAL', specialty = '' } = req.body || {};

    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'Nome é obrigatório.' });
    }
    if (!email || !String(email).trim()) {
      return res.status(400).json({ error: 'E-mail é obrigatório.' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ error: 'A senha deve ter pelo menos 6 caracteres.' });
    }
    if (!['ADMIN', 'PROFESSIONAL'].includes(role)) {
      return res.status(400).json({ error: 'Perfil inválido.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      return res.status(409).json({ error: 'Já existe um usuário cadastrado com este e-mail.' });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const created = await prisma.user.create({
      data: {
        name: String(name).trim().slice(0, 80),
        email: normalizedEmail,
        passwordHash,
        role,
        specialty: specialty ? String(specialty).trim().slice(0, 80) : null,
        active: true,
      },
      select: USER_SELECT,
    });

    await logAudit({
      prisma,
      req,
      user: req.user,
      action: 'USER_CREATED',
      entity: 'User',
      entityId: created.id,
      details: `Usuário ${created.name} (${created.email}, ${created.role}) cadastrado`,
    });

    return res.status(201).json({ user: created });
  } catch (err) {
    console.error('Erro ao criar usuário:', err);
    return res.status(500).json({ error: 'Erro ao cadastrar usuário.' });
  }
});

router.patch('/:id', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, role, specialty, active } = req.body || {};

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) {
      return res.status(404).json({ error: 'Usuário não encontrado.' });
    }

    if (id === req.user.id && active === false) {
      return res.status(400).json({ error: 'Você não pode desativar sua própria conta.' });
    }
    if (id === req.user.id && role && role !== 'ADMIN') {
      return res.status(400).json({ error: 'Você não pode remover seu próprio perfil de Administrador.' });
    }

    const data = {};
    if (name !== undefined && String(name).trim()) data.name = String(name).trim().slice(0, 80);
    if (role !== undefined && ['ADMIN', 'PROFESSIONAL'].includes(role)) data.role = role;
    if (specialty !== undefined) data.specialty = specialty ? String(specialty).trim().slice(0, 80) : null;
    if (typeof active === 'boolean') data.active = active;

    const updated = await prisma.user.update({
      where: { id },
      data,
      select: USER_SELECT,
    });

    await logAudit({
      prisma,
      req,
      user: req.user,
      action: 'USER_UPDATED',
      entity: 'User',
      entityId: updated.id,
      details: `Usuário ${updated.email} atualizado (ativo: ${updated.active}, perfil: ${updated.role})`,
    });

    return res.json({ user: updated });
  } catch (err) {
    console.error('Erro ao atualizar usuário:', err);
    return res.status(500).json({ error: 'Erro ao atualizar usuário.' });
  }
});

router.delete('/:id', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const { id } = req.params;
    if (id === req.user.id) {
      return res.status(400).json({ error: 'Você não pode excluir sua própria conta.' });
    }

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) {
      return res.status(404).json({ error: 'Usuário não encontrado.' });
    }

    await prisma.user.delete({ where: { id } });

    await logAudit({
      prisma,
      req,
      user: req.user,
      action: 'USER_DELETED',
      entity: 'User',
      entityId: id,
      details: `Usuário ${target.email} removido pelo administrador ${req.user.email}`,
    });

    return res.json({ message: 'Usuário excluído com sucesso.' });
  } catch (err) {
    console.error('Erro ao excluir usuário:', err);
    return res.status(500).json({ error: 'Erro ao excluir usuário.' });
  }
});

module.exports = router;
