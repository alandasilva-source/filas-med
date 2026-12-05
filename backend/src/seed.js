require('dotenv').config();
const bcrypt = require('bcryptjs');
const prisma = require('./prisma');
const { toInitials, maskDocument } = require('./utils/lgpd');
const { RISK_CONFIG } = require('./utils/queue');

const SAMPLE_NAMES = [
  'Ana Paula Ferreira',
  'Bruno Henrique Souza',
  'Carla Beatriz Lima',
  'Diego Almeida Santos',
  'Eduarda Cristina Rocha',
  'Felipe Augusto Pereira',
  'Gabriela Martins Costa',
  'Henrique Oliveira Dias',
  'Isabela Fernandes Gomes',
  'João Pedro Carvalho',
  'Larissa Nogueira Ribeiro',
  'Marcos Vinícius Barbosa',
  'Natália Cardoso Teixeira',
  'Otávio Mendes Moreira',
  'Patrícia Duarte Correia',
  'Rafael Monteiro Araújo',
  'Sabrina Vieira Cavalcanti',
  'Thiago Barros Andrade',
  'Vanessa Lopes Freitas',
  'Wesley Santana Castro',
];

const ROOMS = [
  'Consultório 01',
  'Consultório 02',
  'Consultório 03',
  'Triagem 01',
  'Sala Vermelha',
  'Sala de Medicação',
];

function deterministicRand(seed) {
  let x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

function pickWeightedRisk(r) {
  if (r < 0.08) return 'EMERGENCY';
  if (r < 0.32) return 'URGENT';
  if (r < 0.72) return 'LESS_URGENT';
  return 'NON_URGENT';
}

function pickLegalPriority(r) {
  if (r < 0.14) return 'ELDERLY';
  if (r < 0.21) return 'PREGNANT';
  if (r < 0.26) return 'PCD';
  return 'NONE';
}

function waitMinutesForRisk(riskLevel, r) {
  switch (riskLevel) {
    case 'EMERGENCY':
      return 2 + Math.floor(r * 5);
    case 'URGENT':
      return 10 + Math.floor(r * 13);
    case 'LESS_URGENT':
      return 20 + Math.floor(r * 23);
    default:
      return 35 + Math.floor(r * 34);
  }
}

function serviceMinutesForRisk(riskLevel, r) {
  switch (riskLevel) {
    case 'EMERGENCY':
      return 22 + Math.floor(r * 20);
    case 'URGENT':
      return 14 + Math.floor(r * 15);
    case 'LESS_URGENT':
      return 10 + Math.floor(r * 10);
    default:
      return 8 + Math.floor(r * 9);
  }
}

function pickPeakHour(r) {
  // Concentra demanda nos horários de pico hospitalares (08h-11h e 14h-17h)
  if (r < 0.38) return 8 + Math.floor((r / 0.38) * 4);
  if (r < 0.72) return 14 + Math.floor(((r - 0.38) / 0.34) * 4);
  if (r < 0.9) return 18 + Math.floor(((r - 0.72) / 0.18) * 4);
  return 6 + Math.floor(((r - 0.9) / 0.1) * 2);
}

function buildHistoricalTicket(index, createdAt, professionalId) {
  const r1 = deterministicRand(index * 13 + 1);
  const r2 = deterministicRand(index * 29 + 3);
  const r3 = deterministicRand(index * 47 + 7);
  const r4 = deterministicRand(index * 61 + 11);

  const riskLevel = pickWeightedRisk(r1);
  const legalPriority = pickLegalPriority(r2);
  const hasLegalPriority = legalPriority !== 'NONE';
  const riskMeta = RISK_CONFIG[riskLevel];
  const waitMinutes = waitMinutesForRisk(riskLevel, r3);
  const serviceMinutes = serviceMinutesForRisk(riskLevel, r4);

  const calledAt = new Date(createdAt.getTime() + waitMinutes * 60000);
  const startedAt = new Date(calledAt.getTime() + 60000);
  const completedAt = new Date(startedAt.getTime() + serviceMinutes * 60000);

  const name = SAMPLE_NAMES[index % SAMPLE_NAMES.length];
  const cpfTail = String(10000 + ((index * 137) % 89999));
  const rawDoc =
    index % 3 === 0
      ? `PRONT-${1000 + index}`
      : `123456${cpfTail}`;

  const seq = String((index % 900) + 100).padStart(3, '0');
  const code = `${riskMeta.prefix}-${seq}${hasLegalPriority ? 'P' : ''}`;

  return {
    code,
    patientName: name,
    patientInitials: toInitials(name),
    maskedDocument: maskDocument(rawDoc),
    riskLevel,
    riskWeight: riskMeta.weight,
    legalPriority,
    hasLegalPriority,
    triageNotes: riskLevel === 'EMERGENCY' ? 'Atendimento prioritário imediato' : null,
    status: 'COMPLETED',
    room: ROOMS[index % ROOMS.length],
    createdAt,
    calledAt,
    startedAt,
    completedAt,
    waitTimeMinutes: waitMinutes,
    serviceTimeMinutes: serviceMinutes,
    handledById: professionalId,
  };
}

async function runSeed() {
  await prisma.clinicConfig.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      hospitalName: 'Hospital Universitário Vida Plena',
      dailyTicketLimit: 120,
    },
  });

  const adminPasswordHash = await bcrypt.hash('admin123', 10);
  const proPasswordHash = await bcrypt.hash('medico123', 10);

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@hospital.com' },
    update: {},
    create: {
      name: 'Dr. Carlos Mendes',
      email: 'admin@hospital.com',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
      specialty: 'Diretoria Clínica',
      active: true,
    },
  });

  const proUser = await prisma.user.upsert({
    where: { email: 'medico@hospital.com' },
    update: {},
    create: {
      name: 'Dra. Juliana Costa',
      email: 'medico@hospital.com',
      passwordHash: proPasswordHash,
      role: 'PROFESSIONAL',
      specialty: 'Triagem e Pronto Atendimento',
      active: true,
    },
  });

  const existingTickets = await prisma.ticket.count();
  if (existingTickets > 0) {
    return { seeded: false, message: 'Banco já populado.' };
  }

  const now = new Date();
  const historicalData = [];
  let idx = 1;

  // 1. Hoje: ~14 atendimentos já concluídos antes do horário atual
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const currentMinutesToday = Math.max(60, now.getHours() * 60 + now.getMinutes());
  for (let i = 0; i < 14; i += 1) {
    const offsetMin = Math.floor(((i + 1) / 16) * (currentMinutesToday - 45));
    const createdAt = new Date(todayStart.getTime() + Math.max(15, offsetMin) * 60000);
    historicalData.push(buildHistoricalTicket(idx++, createdAt, proUser.id));
  }

  // 2. Esta semana (1 a 6 dias atrás): ~42 atendimentos
  for (let dayOffset = 1; dayOffset <= 6; dayOffset += 1) {
    const countForDay = 6 + (dayOffset % 3); // 6 a 8 por dia
    for (let j = 0; j < countForDay; j += 1) {
      const rHour = deterministicRand(idx * 17 + j);
      const hour = pickPeakHour(rHour);
      const minute = (j * 17) % 60;
      const createdAt = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - dayOffset,
        hour,
        minute,
        0,
        0
      );
      historicalData.push(buildHistoricalTicket(idx++, createdAt, proUser.id));
    }
  }

  // 3. Este mês (7 a 29 dias atrás): ~75 atendimentos
  for (let i = 0; i < 75; i += 1) {
    const dayOffset = 7 + Math.floor((i / 75) * 23);
    const rHour = deterministicRand(idx * 19 + i);
    const hour = pickPeakHour(rHour);
    const minute = (i * 13) % 60;
    const createdAt = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - dayOffset,
      hour,
      minute,
      0,
      0
    );
    historicalData.push(buildHistoricalTicket(idx++, createdAt, proUser.id));
  }

  // 4. Últimos 6 meses (1 a 5 meses atrás): ~75 atendimentos
  for (let i = 0; i < 75; i += 1) {
    const monthOffset = 1 + (i % 5);
    const dayOfMonth = 1 + ((i * 3) % 26);
    const rHour = deterministicRand(idx * 23 + i);
    const hour = pickPeakHour(rHour);
    const createdAt = new Date(
      now.getFullYear(),
      now.getMonth() - monthOffset,
      dayOfMonth,
      hour,
      (i * 11) % 60,
      0,
      0
    );
    historicalData.push(buildHistoricalTicket(idx++, createdAt, proUser.id));
  }

  // 5. Último ano (6 a 11 meses atrás): ~75 atendimentos
  for (let i = 0; i < 75; i += 1) {
    const monthOffset = 6 + (i % 6);
    const dayOfMonth = 1 + ((i * 5) % 26);
    const rHour = deterministicRand(idx * 31 + i);
    const hour = pickPeakHour(rHour);
    const createdAt = new Date(
      now.getFullYear(),
      now.getMonth() - monthOffset,
      dayOfMonth,
      hour,
      (i * 7) % 60,
      0,
      0
    );
    historicalData.push(buildHistoricalTicket(idx++, createdAt, proUser.id));
  }

  await prisma.ticket.createMany({ data: historicalData });

  // 6. Fila ativa hoje: 1 senha já chamada no painel + 6 pacientes aguardando com prioridades distintas
  const activeTickets = [
    {
      code: 'UR-001P',
      patientName: 'Maria Aparecida Silva',
      patientInitials: 'M. A. S.',
      maskedDocument: '***.***.482-19',
      riskLevel: 'URGENT',
      riskWeight: 2,
      legalPriority: 'ELDERLY',
      hasLegalPriority: true,
      triageNotes: 'Dor torácica leve e hipertensão controlada',
      status: 'CALLED',
      room: 'Consultório 01',
      createdAt: new Date(now.getTime() - 18 * 60000),
      calledAt: new Date(now.getTime() - 2 * 60000),
      waitTimeMinutes: 16,
      handledById: proUser.id,
    },
    {
      code: 'EM-002',
      patientName: 'Roberto Carlos Nogueira',
      patientInitials: 'R. C. N.',
      maskedDocument: '***.***.910-44',
      riskLevel: 'EMERGENCY',
      riskWeight: 1,
      legalPriority: 'NONE',
      hasLegalPriority: false,
      triageNotes: 'Dispneia intensa e saturação baixa na triagem',
      status: 'WAITING',
      createdAt: new Date(now.getTime() - 4 * 60000),
    },
    {
      code: 'UR-003P',
      patientName: 'Helena Souza Batista',
      patientInitials: 'H. S. B.',
      maskedDocument: 'PRONT-2048',
      riskLevel: 'URGENT',
      riskWeight: 2,
      legalPriority: 'ELDERLY',
      hasLegalPriority: true,
      triageNotes: 'Febre persistente há 48h e tontura',
      status: 'WAITING',
      createdAt: new Date(now.getTime() - 15 * 60000),
    },
    {
      code: 'UR-004',
      patientName: 'Lucas Eduardo Martins',
      patientInitials: 'L. E. M.',
      maskedDocument: '***.***.305-71',
      riskLevel: 'URGENT',
      riskWeight: 2,
      legalPriority: 'NONE',
      hasLegalPriority: false,
      triageNotes: 'Corte profundo em membro superior, sem sangramento ativo',
      status: 'WAITING',
      createdAt: new Date(now.getTime() - 12 * 60000),
    },
    {
      code: 'PU-005P',
      patientName: 'Camila Ferreira Duarte',
      patientInitials: 'C. F. D.',
      maskedDocument: '***.***.674-02',
      riskLevel: 'LESS_URGENT',
      riskWeight: 3,
      legalPriority: 'PREGNANT',
      hasLegalPriority: true,
      triageNotes: 'Náuseas e desconforto abdominal leve (gestante 2º trimestre)',
      status: 'WAITING',
      createdAt: new Date(now.getTime() - 24 * 60000),
    },
    {
      code: 'PU-006',
      patientName: 'Mateus Ribeiro Alves',
      patientInitials: 'M. R. A.',
      maskedDocument: 'PRONT-2055',
      riskLevel: 'LESS_URGENT',
      riskWeight: 3,
      legalPriority: 'NONE',
      hasLegalPriority: false,
      triageNotes: 'Entorse leve em tornozelo direito',
      status: 'WAITING',
      createdAt: new Date(now.getTime() - 20 * 60000),
    },
    {
      code: 'NU-007P',
      patientName: 'Fernanda Gomes Teixeira',
      patientInitials: 'F. G. T.',
      maskedDocument: '***.***.129-88',
      riskLevel: 'NON_URGENT',
      riskWeight: 4,
      legalPriority: 'PCD',
      hasLegalPriority: true,
      triageNotes: 'Renovação de receita e avaliação de rotina',
      status: 'WAITING',
      createdAt: new Date(now.getTime() - 32 * 60000),
    },
  ];

  for (const t of activeTickets) {
    await prisma.ticket.create({ data: t });
  }

  // 7. Logs iniciais de auditoria
  await prisma.auditLog.createMany({
    data: [
      {
        userId: adminUser.id,
        userEmail: adminUser.email,
        userRole: adminUser.role,
        action: 'SYSTEM_SEED',
        entity: 'ClinicConfig',
        details: 'Base inicial populada com histórico de 12 meses e fila ativa de demonstração.',
        createdAt: new Date(now.getTime() - 40 * 60000),
      },
      {
        userId: proUser.id,
        userEmail: proUser.email,
        userRole: proUser.role,
        action: 'LOGIN_SUCCESS',
        entity: 'User',
        entityId: proUser.id,
        details: `Login realizado por ${proUser.name} (PROFESSIONAL)`,
        createdAt: new Date(now.getTime() - 25 * 60000),
      },
      {
        userId: proUser.id,
        userEmail: proUser.email,
        userRole: proUser.role,
        action: 'TICKET_CALLED',
        entity: 'Ticket',
        details: 'Senha UR-001P chamada para Consultório 01 por Dra. Juliana Costa',
        createdAt: new Date(now.getTime() - 2 * 60000),
      },
    ],
  });

  return {
    seeded: true,
    historicalCount: historicalData.length,
    activeCount: activeTickets.length,
  };
}

if (require.main === module) {
  runSeed()
    .then((result) => {
      console.log('Resultado do seed:', result);
    })
    .catch((err) => {
      console.error('Erro ao executar seed:', err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

module.exports = { runSeed };
