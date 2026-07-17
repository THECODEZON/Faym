# User Payout Management System

A production-ready User Payout Management System built with **Node.js**, **Express**, **PostgreSQL**, **Prisma ORM**, and **TypeScript**. Handles the complete lifecycle of sales, advance payouts, reconciliation, wallet management, and withdrawals with enterprise-grade concurrency safety.

---

## 🏗 Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Client (REST API)                     │
└─────────────────────┬───────────────────────────────────┘
                      │
┌─────────────────────▼───────────────────────────────────┐
│  Middleware Layer (Auth · Validation · Error Handling)    │
└─────────────────────┬───────────────────────────────────┘
                      │
┌─────────────────────▼───────────────────────────────────┐
│  Controller Layer (Request/Response handling)             │
└─────────────────────┬───────────────────────────────────┘
                      │
┌─────────────────────▼───────────────────────────────────┐
│  Service Layer (Business Logic · Orchestration)          │
└─────────────────────┬───────────────────────────────────┘
                      │
┌─────────────────────▼───────────────────────────────────┐
│  Repository Layer (Data Access · Prisma Queries)         │
└─────────────────────┬───────────────────────────────────┘
                      │
┌─────────────────────▼───────────────────────────────────┐
│  PostgreSQL (via Prisma ORM)                             │
└─────────────────────────────────────────────────────────┘
```

---

## 📁 Folder Structure

```
src/
├── config/           # App config, Winston logger
├── controllers/      # Request handlers
├── docs/             # Swagger/OpenAPI spec
├── jobs/             # Cron job implementations
├── middleware/        # Auth, validation, error handling
├── prisma/           # Schema, client, seed
├── repositories/     # Data access layer
├── routes/           # Express route definitions
├── scheduler/        # node-cron setup
├── services/         # Business logic layer
├── types/            # TypeScript declarations
├── utils/            # Error classes, response helpers
├── validators/       # Zod validation schemas
├── app.ts            # Express app factory
└── index.ts          # Entry point
tests/
├── mocks/            # Prisma mock
├── unit/             # Unit tests
└── setup.ts          # Test environment setup
```

---

## 🚀 Quick Start

### Prerequisites

- Node.js ≥ 20
- Docker & Docker Compose
- npm

### Setup

```bash
# 1. Clone the repository
git clone <repo-url>
cd user-payout-system

# 2. Install dependencies
npm install

# 3. Start PostgreSQL
docker-compose up postgres -d

# 4. Generate Prisma client
npx prisma generate --schema=src/prisma/schema.prisma

# 5. Run migrations
npx prisma migrate dev --schema=src/prisma/schema.prisma --name init

# 6. Seed database
npm run prisma:seed

# 7. Start development server
npm run dev
```

### With Docker (Full Stack)

```bash
docker-compose up --build -d
```

### Access Points

| Service | URL |
|---------|-----|
| API | http://localhost:3000/api/v1 |
| Swagger Docs | http://localhost:3000/api-docs |
| Health Check | http://localhost:3000/health |
| Metrics | http://localhost:3000/metrics |

---

## 🔐 Authentication

All protected endpoints require a Bearer JWT token:

```
Authorization: Bearer <token>
```

### Default Credentials (Seeded)

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@payouts.com | Password123! |
| User | user@payouts.com | Password123! |

---

## 📡 API Endpoints

| Method | Path | Auth | Role | Description |
|--------|------|------|------|-------------|
| POST | /auth/register | ✗ | — | Register user |
| POST | /auth/login | ✗ | — | Login |
| POST | /sales | ✓ | USER | Create sale |
| GET | /sales | ✓ | ALL | List sales |
| GET | /sales/:id | ✓ | ALL | Get sale |
| POST | /advance/run | ✓ | ADMIN | Batch advance payout |
| POST | /reconciliation | ✓ | ADMIN | Reconcile sale |
| GET | /wallet | ✓ | USER | Get balance |
| POST | /withdraw | ✓ | USER | Request withdrawal |
| POST | /withdraw/:id/retry | ✓ | USER | Retry failed withdrawal |
| GET | /transactions | ✓ | USER | Transaction history |
| GET | /reports | ✓ | ADMIN | Payout reports |

---

## 💼 Business Rules

1. **Sales** start as `PENDING`
2. Every pending sale receives **10% advance** on commission
3. Advance **NEVER** happens twice (DB unique constraint + app-level check)
4. Admin reconciles sales → `APPROVED` or `REJECTED`
5. **Approved**: `final_payout = commission - advance_already_paid`
6. **Rejected**: Advance becomes negative adjustment (clawback)
7. **One withdrawal per 24 hours**
8. **Failed withdrawal** → balance credited back → user can retry

---

## 🛡 Concurrency Safety

| Mechanism | Where | Why |
|-----------|-------|-----|
| DB Transactions | All balance mutations | Atomicity |
| Unique Constraint | `advance_payouts.saleId` | Prevents duplicate advance |
| Optimistic Locking | `wallets.version` | Prevents concurrent balance corruption |
| Idempotency Keys | Advance, withdrawal | Safe retries |

---

## 🧪 Testing

```bash
# Run all tests
npm test

# Unit tests only
npm run test:unit

# With coverage
npm run test:coverage
```

---

## 📋 Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start dev server |
| `npm run build` | Compile TypeScript |
| `npm start` | Start production server |
| `npm test` | Run tests |
| `npm run lint` | Lint code |
| `npm run format` | Format code |
| `npm run prisma:generate` | Generate Prisma client |
| `npm run prisma:migrate` | Run migrations |
| `npm run prisma:seed` | Seed database |
| `npm run prisma:studio` | Prisma Studio GUI |

---

## 🔮 Future Improvements

- **Redis** for caching wallet balances and rate limiting
- **Kafka/RabbitMQ** for event-driven architecture (async payout processing)
- **CQRS** pattern for separating read/write models
- **Horizontal scaling** with stateless services + shared Redis
- **Microservices** decomposition (Wallet Service, Payout Service, etc.)
- **Webhooks** for real payment gateway integration
- **Audit trail** expansion with event sourcing
- **Multi-currency** support with exchange rate integration
- **Real-time notifications** via WebSocket/SSE

---

## 📄 License

MIT
