require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');

const prisma = require('./prisma');
const { initSocket } = require('./socket');
const { runSeed } = require('./seed');

const authRoutes = require('./routes/auth');
const publicRoutes = require('./routes/public');
const ticketRoutes = require('./routes/tickets');
const alertRoutes = require('./routes/alerts');
const dashboardRoutes = require('./routes/dashboard');
const auditRoutes = require('./routes/audit');
const userRoutes = require('./routes/users');

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(
  cors({
    origin: process.env.CLIENT_URL || '*',
    credentials: true,
  })
);
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'filamed-backend', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/alerts', alertRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/audit-logs', auditRoutes);
app.use('/api/users', userRoutes);

app.use((err, req, res, next) => {
  console.error('Erro não tratado:', err);
  res.status(500).json({ error: 'Erro interno do servidor.' });
});

const server = http.createServer(app);
initSocket(server);

async function bootstrap() {
  try {
    const seedResult = await runSeed();
    console.log('Seed automático:', seedResult.message || `${seedResult.historicalCount} históricos + ${seedResult.activeCount} ativos.`);
    server.listen(PORT, () => {
      console.log(`FilaMed Backend rodando em http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Falha ao inicializar servidor:', err);
    await prisma.$disconnect();
    process.exit(1);
  }
}

bootstrap();
