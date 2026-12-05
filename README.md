# FilaMed — Gerenciamento de Filas Hospitalares

MVP acadêmico para organização de atendimentos hospitalares em tempo real, com classificação de risco, dashboard gerencial, controle de acesso por perfil (RBAC) e conformidade com a LGPD.

## Stack Tecnológica

- **Frontend:** React (Vite) + Tailwind CSS + Lucide Icons + Recharts + Socket.io Client
- **Backend:** Node.js + Express + Socket.io + JWT + bcryptjs
- **Banco de Dados:** Prisma ORM + SQLite local (estrutura compatível com PostgreSQL)

## Como Rodar Localmente

### 1. Backend

```bash
cd backend
npm install
npm run dev
```

O script `dev` aplica o schema no SQLite (`prisma db push`), executa o **seed automático** na inicialização e sobe a API + WebSocket em `http://localhost:3001`.

### 2. Frontend

Em outro terminal:

```bash
cd frontend
npm install
npm run dev
```

Acesse a aplicação em `http://localhost:5173`.

> **Nota para Windows PowerShell:** caso a política de execução bloqueie `npm`, utilize `npm.cmd` (ex.: `npm.cmd install` e `npm.cmd run dev`).

## Credenciais de Teste (Seed Automático)

| Perfil | E-mail | Senha | Acesso |
| --- | --- | --- | --- |
| **Administrador** | `admin@hospital.com` | `admin123` | Acesso total (Operação, Dashboard, Histórico, Auditoria e Usuários) |
| **Profissional de Saúde** | `medico@hospital.com` | `medico123` | Gestão de fila, triagem, chamadas e alertas graves |
| **Paciente / Público** | *Sem login* | — | Painel ao vivo (`/painel`) e consulta de senha |

## Rotas Principais

- `/painel` — Painel público ao vivo, fichas disponíveis, espera média e consulta da senha
- `/login` — Autenticação da equipe
- `/operacao` — Emissão de senhas, ordenação automática, chamadas e alerta de sintoma grave
- `/dashboard` — Indicadores gerenciais (Dia, Semana, Mês, Semestre e Ano) e gráficos de pico
- `/historico` — Histórico completo paginado
- `/auditoria` — Logs de auditoria (Admin)
- `/usuarios` — Gestão de usuários e perfis RBAC (Admin)

## Conformidade LGPD & Banco de Dados

- **Minimização e Anonimização:** CPFs informados são mascarados automaticamente para `***.***.XXX-XX` antes de persistir no banco. O painel público exibe apenas código da senha e iniciais do paciente.
- **PostgreSQL:** Para migrar do SQLite para PostgreSQL, basta alterar `provider = "postgresql"` em `backend/prisma/schema.prisma` e atualizar `DATABASE_URL` no `.env`.
