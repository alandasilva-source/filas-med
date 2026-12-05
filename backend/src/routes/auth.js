const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../prisma');
const { authenticate, JWT_SECRET } = require('../middleware/auth');
const { logAudit } = require('../utils/audit');

const router = express.Router();

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'E-mail e senha são obrigatórios.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });

    if (!user || !user.active) {
      await logAudit({
        prisma,
        req,
        user: { email: normalizedEmail, role: 'ANONYMOUS' },
        action: 'LOGIN_FAILED',
        entity: 'User',
        details: `Tentativa de login falhou para ${normalizedEmail}`,
      });
      return res.status(401).json({ error: 'Credenciais inválidas ou usuário inativo.' });
    }

    const passwordValid = await bcrypt.compare(String(password), user.passwordHash);
    if (!passwordValid) {
      await logAudit({
        prisma,
        req,
        user: { id: user.id, email: user.email, role: user.role },
        action: 'LOGIN_FAILED',
        entity: 'User',
        entityId: user.id,
        details: `Senha incorreta para ${user.email}`,
      });
      return res.status(401).json({ error: 'Credenciais inválidas ou usuário inativo.' });
    }

    const token = jwt.sign(
      { sub: user.id, role: user.role, email: user.email },
      JWT_SECRET,
      { expiresIn: '12h' }
    );

    await logAudit({
      prisma,
      req,
      user,
      action: 'LOGIN_SUCCESS',
      entity: 'User',
      entityId: user.id,
      details: `Login realizado por ${user.name} (${user.role})`,
    });

    return res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        specialty: user.specialty,
      },
    });
  } catch (err) {
    console.error('Erro no login:', err);
    return res.status(500).json({ error: 'Erro interno ao autenticar.' });
  }
});

router.get('/me', authenticate, (req, res) => {
  return res.json({ user: req.user });
});

module.exports = router;
