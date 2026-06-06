# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Development
npm run dev              # watch mode (nest start --watch)
npm run build            # compile to dist/
npm run start:prod       # run compiled output (node dist/main)

# Code quality
npm run lint             # eslint --fix across src/ and test/
npm run format           # prettier --write

# Testing
npm test                 # unit tests (jest, rootDir: src/)
npm run test:watch       # watch mode
npm run test:cov         # with coverage
npm run test:e2e         # e2e suite (test/jest.json config)

# Database
npx prisma migrate dev           # apply migrations + regenerate client
npx prisma migrate deploy        # production migration (no generate)
npx prisma generate              # regenerate client after schema change
npx prisma db seed               # run prisma/seed.ts
npx prisma studio                # visual DB browser

# Run a single unit test file
npx jest src/modules/items/items.service.spec.ts
```

## Environment Setup

Copy `.env.example` to `.env`. Required for local dev:
- `DATABASE_URL` — PostgreSQL connection string
- `AUTH_JWT_SECRET` — any non-empty string locally
- `REDIS_HOST` / `REDIS_PORT` — Redis for BullMQ queues and cache
- `GEMINI_API_KEY` — required for plan generation and content-type detection; without it the queue workers will throw

Infrastructure is available via `docker-compose.yml` (PostgreSQL + Redis).

## Architecture

### Module Layout

```
src/
├── app/                  # Root AppModule — imports everything
├── common/               # Cross-cutting infrastructure (exported via CommonModule)
│   ├── auth/             # JWT strategy, guards, decorators, AuthCookieService
│   ├── cache/            # Redis cache-manager + @Cached() decorator
│   ├── config/           # Typed config factories (one per domain: app, auth, aws, …)
│   ├── database/         # PrismaService (extends PrismaClient)
│   ├── file/             # S3 presigned URL service
│   ├── helper/           # PaginationService
│   ├── queue/            # BullMQ queues + workers (ItemsQueueService, QueueProcessingService)
│   ├── creator-plan/     # CreatorPlanCompletionService (shared between days/steps)
│   ├── response/         # Global exception filter + response interceptor
│   └── utils/            # normalizeUrl, scrapeWithPuppeteer, detectIsPlanRequired
└── modules/              # Feature modules — each has controller/service/dtos
    ├── customer/         # Auth (register, login, refresh, logout, profile)
    ├── items/            # SavedItem CRUD + reminder scheduling
    ├── plans/            # AI plan generation (Gemini) + plan CRUD
    ├── days/             # PlanDay complete/uncomplete (bulk-completes child steps)
    ├── steps/            # PlanStep complete/uncomplete (propagates up to day/plan)
    ├── shortlinks/       # ShortLink creation, analytics counters
    ├── enrollments/      # Creator plan enrollment → clones plan into user's library
    ├── creator-plans/    # Creator-owned plan lifecycle (DRAFT → PUBLISHED → ARCHIVED)
    ├── creator-plan-days/  # CUD for days on a creator plan (draft-only)
    ├── creator-plan-steps/ # CUD for steps on a creator plan (draft-only)
    ├── categories/       # Predefined category list
    └── tags/             # Tag autocomplete
```

### Data Model (key relationships)

```
User
 ├── SavedItem (1-many, cascade delete)
 │    └── Plan (1-1, cascade delete) — "PERSONAL" or "CREATOR_ENROLLMENT"
 │         └── PlanDay[]
 │              └── PlanStep[]
 ├── ShortLink (1-many, SetNull on delete)
 ├── CreatorPlan (1-many, cascade delete)
 └── Enrollment (1-many)
      ├── → CreatorPlan
      └── → Plan (the cloned copy created at enrollment time)
```

When a user enrolls in a `CreatorPlan`:
1. A `SavedItem` is created with `source: 'creator_plan_enrollment'`
2. A `Plan` with `planType: 'CREATOR_ENROLLMENT'` is created as a full structural copy of the creator plan
3. An `Enrollment` record links `User ↔ CreatorPlan ↔ Plan`
4. `CreatorPlan.enrollCount` is incremented

Plan completion propagation: `PlanStep.complete` → marks day done if all steps done → marks plan done if all days done → triggers `CreatorPlanCompletionService.onPlanCompleted` (updates `Enrollment.completedAt` and `CreatorPlan.completeCount`).

### Auth Flow

JWT is accepted in two ways (checked in order by the Passport strategy):
1. HttpOnly cookie: `{AUTH_COOKIE_PREFIX}_customer_access`
2. `Authorization: Bearer <token>` header

Refresh token lives in `{AUTH_COOKIE_PREFIX}_customer_refresh`. Token rotation happens on `POST /api/v1/auth/refresh` — both cookies are reissued.

Guards: `JwtAccessGuard` is the global default. Use `@Public()` on routes that bypass auth. `@Roles(UserRole.CREATOR)` + `RolesGuard` protects creator-only endpoints.

### Queue Architecture

Three BullMQ queues, all on the same Redis connection (`ItemsQueueService`):

| Queue | Trigger | Worker |
|-------|---------|--------|
| `items-metadata` | Item created | Fetches OG metadata via Cheerio → falls back to Puppeteer |
| `items-detect-type` | After metadata | Calls Gemini API to classify `ContentType` |
| `items-reminder` | Reminder set on item | Delayed job fires at `remindAt` |

`QueueProcessingService` contains all processing logic. After metadata is fetched, `enqueueDetectTypeJob` is called inside the metadata worker — the two queues are chained, not parallel.

### Config System

All config is in `src/common/config/` — one factory per domain (app, auth, aws, database, queue, redis, shortlink, sentry). Access values as `configService.get<T>('domain.key')`. **Do not use `process.env` directly in services** — use `configService.get` so the typed config factories are the single source of truth.

### Key Conventions

- **Transactions**: Use `prisma.$transaction(async (tx) => { ... })` for any multi-step write. Services that participate in an external transaction accept an optional `tx?: Prisma.TransactionClient` parameter.
- **Ownership checks**: Each module has a dedicated ownership helper (`ensureOwned`, `CreatorPlanOwnershipService`) — always verify resource ownership before mutations.
- **Soft delete**: `ShortLink` uses `deletedAt` (soft delete). All other models use hard deletes with cascade.
- **Creator plan editability**: Structural changes (days/steps) to a `CreatorPlan` are only allowed while `status === DRAFT`. Guards via `CreatorPlanOwnershipService.assertDraft()`.
- **Response shape**: A global response interceptor wraps all successful responses. Exception filter standardizes error shape. Do not return raw Prisma objects — use select fields or map to DTOs.
- **Swagger**: Only enabled in non-production environments. Available at `/api/docs`.
