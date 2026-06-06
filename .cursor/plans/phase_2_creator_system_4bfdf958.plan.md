---
name: Phase 2 Creator System
overview: Implement the Creator Plan System (schema migration + 4 NestJS feature modules + 21 API endpoints) on top of the existing personal-plan stack, reusing Phase 1 auth guards and transactional patterns from plans/items.
todos:
  - id: phase2-migration
    content: Create and apply prisma migrate dev --name creator_plans; verify 4 tables + planType/enrollment in DB
    status: completed
  - id: phase2-upgrade-creator
    content: Add POST /customer/auth/upgrade-to-creator in customer module with idempotent CREATOR upgrade
    status: completed
  - id: phase2-creator-plans-module
    content: Build creator-plans module (CRUD, publish, archive, discover, by-share-code, analytics) + register in AppModule
    status: completed
  - id: phase2-creator-days-steps
    content: Build creator-plan-days and creator-plan-steps modules with DRAFT-only mutations and reorder transaction
    status: completed
  - id: phase2-enrollments
    content: Build enrollments module with transactional enroll/unenroll (SavedItem + Plan copy + enrollCount)
    status: completed
  - id: phase2-completion-hook
    content: Wire CreatorPlan.completeCount and Enrollment.completedAt when CREATOR_ENROLLMENT plan completes
    status: completed
  - id: phase2-tests-docs
    content: Add unit/e2e tests for role guards, route order, enrollment; document new endpoints in ActionLayer_API.md
    status: completed
isProject: false
---

# Phase 2 — Creator Plan System (Implementation Plan)

**Source spec:** [ActionLayer_Development_Phases.md](ActionLayer_Development_Phases.md) (sections 2.1–2.6)  
**Goal:** Ship the creator-side product — plan builder, publish/discover, enrollment with personal-plan copy, and analytics.  
**Estimate:** 10–14 dev days (per spec), assuming Phase 1 verification is ~0.5 day.

---

## Current state (what you have vs what Phase 2 needs)

| Area | Status |
|------|--------|
| Prisma models (`CreatorPlan`, `CreatorPlanDay`, `CreatorPlanStep`, `Enrollment`, enums) | **Defined** in [prisma/schema.prisma](prisma/schema.prisma) (lines 41–290) |
| DB migration for creator tables | **Missing** — no `creator_plan` / `enrollment` in any [prisma/migrations/](prisma/migrations/) SQL |
| `planType` + `enrollment` on `Plan` | **In schema**, not in DB until migration |
| Phase 1 auth (`role` in JWT, `RolesGuard`, `@Roles`) | **Done** — [customer.service.ts](src/modules/customer/customer.service.ts), [roles.guard.ts](src/common/auth/guards/roles.guard.ts) |
| Creator / enrollment modules | **None** — [app.module.ts](src/app/app.module.ts) has no creator imports |
| `POST /customer/auth/upgrade-to-creator` | **Not implemented** |
| Public share-code lookup (`GET /creator-plans/by-share-code/:code`) | **Required by Phase 6 mobile flow** (doc line 1369) but **not listed in 2.2** — add in Phase 2 |

```mermaid
flowchart TB
  subgraph creator [Creator APIs - CREATOR role]
    CP[CreatorPlansModule]
    CPD[CreatorPlanDaysModule]
    CPS[CreatorPlanStepsModule]
  end
  subgraph consumer [Consumer APIs - any auth user]
    EN[EnrollmentsModule]
    UP[upgrade-to-creator]
  end
  subgraph existing [Existing stack - reuse]
    PL[PlansModule pattern]
    IT[ItemsModule pattern]
    ST[Steps/Days completion]
  end
  CP --> CPD --> CPS
  EN -->|"transaction: copy structure"| PL
  EN -->|"create SavedItem"| IT
  ST -->|"on CREATOR_ENROLLMENT complete"| CP
  UP --> CP
```

---

## Prerequisite gate (before writing creator APIs)

Treat Phase 1 as **mostly complete** in code; close these gaps first (~0.5–1 day):

1. **Run and verify migration drift** — `schema.prisma` is ahead of applied migrations (init migration has no `UserRole`, short links, or creator tables). Do not assume `prisma db push` in prod; use `prisma migrate dev --name creator_plans`.
2. **Confirm JWT `req.user.role`** is populated on protected routes (already in [jwt-access.strategy.ts](src/common/auth/strategies/jwt-access.strategy.ts)).
3. **Smoke-test** existing personal flows still work after migration (items, plans, steps).

Optional Phase 1 item (not blocking Phase 2 API work): shared `AiService` — Phase 2 analytics in the spec is **SQL/rule-based**, not Gemini (Gemini dropout is Phase 3).

---

## Workstream 1 — Database (Day 1)

**Task:** Align database with [prisma/schema.prisma](prisma/schema.prisma).

1. Generate migration `creator_plans` (spec §2.1) including:
   - Enums: `PlanVisibility`, `CreatorPlanStatus`, `TaskType`
   - Tables: `creator_plan`, `creator_plan_day`, `creator_plan_step`, `enrollment`
   - `User.role`, short-link counters, `saved_item` processing fields if not already migrated
   - `plan.planType` + `enrollment` relation on `plan`
2. Run `npx prisma migrate dev` + `npx prisma generate` in dev/staging.
3. Validate in Prisma Studio: 4 new tables, existing personal plans untouched.

**Acceptance:** Migration applies cleanly; no manual SQL edits unless Prisma diff requires review.

---

## Workstream 2 — Shared patterns and auth (Day 1–2)

Mirror existing module conventions from [plans.module.ts](src/modules/plans/plans.module.ts) / [items.service.ts](src/modules/items/items.service.ts):

| Pattern | Reuse from |
|---------|------------|
| Thin controllers + fat services | `PlansController`, `ItemsController` |
| Ownership checks (`creatorId` / `userId`) | `getOwnedSavedItem` style in `PlansService` |
| Transactions for multi-table writes | `PlansService.createOrReplace` (`$transaction`) |
| Swagger `@DocResponse` + DTOs | All existing modules |
| Guards | `@UseGuards(JwtAccessGuard, RolesGuard)` + `@Roles(UserRole.CREATOR)` |

**2.6 Creator upgrade** (spec §2.6) — extend [customer.controller.ts](src/modules/customer/customer.controller.ts) + [customer.service.ts](src/modules/customer/customer.service.ts):

- `POST /customer/auth/upgrade-to-creator` (authenticated)
- Idempotent: `CONSUMER` → `CREATOR`; already `CREATOR` → 200 + message
- Client must **refresh token** to get `role: CREATOR` in JWT (document in API notes)

Register new modules in [app.module.ts](src/app/app.module.ts).

---

## Workstream 3 — Creator plan CRUD + lifecycle (Days 2–5)

**Module:** `src/modules/creator-plans/` (spec §2.2)

### Service rules (business-critical)

| Method | Rules |
|--------|--------|
| `create` | `user.role === CREATOR`; status `DRAFT`; no `shareCode` |
| `update` | Owner only; block `estimatedDays` / `dailyMinutes` if `PUBLISHED` |
| `delete` | **DRAFT only**; published → 400 “Archive instead” |
| `publish` | ≥1 day, each with ≥1 step; `nanoid(8)` for `shareCode`; set `publishedAt` |
| `archive` | Set `ARCHIVED`; enrollments unchanged |
| `discover` | Public; `PUBLISHED` only; pagination + filters |
| `getAnalytics` | Owner only; aggregate enrollments + per-day completion from **copied** `PlanStep` rows |

### Routes (9 + 1 public lookup)

Declare **before** param routes to avoid Nest shadowing:

```
GET    /creator-plans/discover              @PublicRoute or optional auth
GET    /creator-plans/by-share-code/:code   public — for deep link go.actionlayer.app/p/{code}
POST   /creator-plans                       @Roles(CREATOR)
GET    /creator-plans                       @Roles(CREATOR)
GET    /creator-plans/:id                   @Roles(CREATOR)
PATCH  /creator-plans/:id                   @Roles(CREATOR)
DELETE /creator-plans/:id                   @Roles(CREATOR)
POST   /creator-plans/:id/publish           @Roles(CREATOR)
POST   /creator-plans/:id/archive           @Roles(CREATOR)
GET    /creator-plans/:id/analytics         @Roles(CREATOR)
```

**DTOs:** `create`, `update` (PartialType), `publish` (if needed), `creator-plan-response`, `discover-query`, `analytics-response`.

**Dependency note:** Spec mentions `AiModule` for analytics — **defer**; implement analytics with Prisma aggregates in Phase 2 (Phase 3 adds AI dropout).

---

## Workstream 4 — Plan builder: days + steps (Days 5–8)

### `src/modules/creator-plan-days/` (spec §2.3)

| Route | Guard | Rule |
|-------|-------|------|
| `POST /creator-plans/:planId/days` | CREATOR | Parent plan `DRAFT`; unique `dayNumber` |
| `PATCH /creator-plan-days/:id` | CREATOR | Ownership via plan join |
| `DELETE /creator-plan-days/:id` | CREATOR | Parent `DRAFT`; cascade steps |
| `POST /creator-plans/:planId/days/reorder` | CREATOR | Transactional `dayNumber` rewrite |

### `src/modules/creator-plan-steps/` (spec §2.4)

| Route | Rule |
|-------|------|
| `POST /creator-plan-days/:dayId/steps` | Parent plan `DRAFT` |
| `PATCH /creator-plan-steps/:id` | Owner via day → plan |
| `DELETE /creator-plan-steps/:id` | Parent `DRAFT` |

Validate `taskType` enum; `url` required for `WATCH`/`READ`/`DOWNLOAD` when product rules demand it (optional for `PRACTICE`/`REFLECT` per spec tests).

**Module wiring:** Import `CreatorPlansModule` into days/steps modules for ownership helpers, or extract `CreatorPlanOwnershipService` to avoid circular imports (prefer a small shared provider in `creator-plans` exported to child modules).

---

## Workstream 5 — Enrollment (Days 8–11) — highest complexity

**Module:** `src/modules/enrollments/` (spec §2.5)

### `enroll()` transaction (single `$transaction`)

```mermaid
sequenceDiagram
  participant Client
  participant EnrollSvc
  participant DB
  Client->>EnrollSvc: POST /enrollments
  EnrollSvc->>DB: Load CreatorPlan PUBLISHED
  EnrollSvc->>DB: Check TIMED enrollBy
  EnrollSvc->>DB: Check unique userId+creatorPlanId
  EnrollSvc->>DB: Create SavedItem
  EnrollSvc->>DB: Create Plan planType=CREATOR_ENROLLMENT
  EnrollSvc->>DB: Copy days/steps
  EnrollSvc->>DB: Create Enrollment link planId
  EnrollSvc->>DB: Increment enrollCount
```

**Field mapping (creator → personal `Plan`):**

| CreatorPlan field | Personal `Plan` field |
|-------------------|----------------------|
| `title` | `planTitle`, part of `userGoal` (e.g. “Complete: {title}”) |
| `estimatedDays` | `targetDays` |
| `dailyMinutes` | `dailyMinutes` |
| `difficulty` | `experienceLevel` (default `"Beginner"` if null) |
| `completionMilestone` | `completionMilestone` (fallback string if null) |

**`PlanStep` copy:** `description` is **required** in schema — use `creatorStep.description ?? creatorStep.actionPrompt ?? ''`.

**`SavedItem` on enroll:**

- `source: 'creator_plan_enrollment'`
- `contentType: PLAYLIST`, `isProcessed: true`, `isPlanRequired: true`
- `originalUrl`: use creator plan id URI placeholder or cover/share URL strategy (document one approach; e.g. `actionlayer://creator-plan/{id}`) — **decide once** and keep consistent for mobile

**Routes:**

```
POST   /enrollments
GET    /enrollments
GET    /enrollments/status/:creatorPlanId
DELETE /enrollments/:id
```

**`unenroll()`:** Delete enrollment → personal plan (cascade days/steps) → saved item → decrement `enrollCount`.

### Integration with existing completion flow

When a copied plan (`planType === 'CREATOR_ENROLLMENT'`) reaches `COMPLETED` in [steps.service.ts](src/modules/steps/steps.service.ts) / [days.service.ts](src/modules/days/days.service.ts):

- Increment `CreatorPlan.completeCount`
- Set `Enrollment.completedAt`
- **Do not** call short-link `incrementCompleteCount` (no `shortLinkCode` on enrollment items)

Extract a small `CreatorPlanAnalyticsService` or hook in `EnrollmentsService` to keep steps module from importing enrollments module circularly — e.g. event emitter or shared analytics helper in `common/`.

---

## Workstream 6 — Testing and documentation (Days 11–14)

### Unit tests (follow [plans.service.spec.ts](src/modules/plans/plans.service.spec.ts) style)

- `creator-plans.service.spec.ts` — publish validation, DRAFT-only delete, discover filter
- `enrollments.service.spec.ts` — 409 duplicate, TIMED closed, transaction creates plan + item
- `creator-plan-days.service.spec.ts` — reorder transaction, PUBLISHED blocked

### E2E / routing

Extend [test/missing-endpoints.e2e-spec.ts](test/missing-endpoints.e2e-spec.ts) or add `test/creator-plans.e2e-spec.ts` for:

- Route order (`/discover`, `/by-share-code/:code` before `/:id`)
- CONSUMER → 403 on `POST /creator-plans`
- CREATOR → 201 after upgrade

### API doc (minimal in Phase 2; full pass is Phase 4)

Add creator + enrollment sections to [ActionLayer_API.md](ActionLayer_API.md) with request/response examples and role requirements.

---

## Phase 2 deliverables checklist (from spec + gaps)

- [ ] Migration applied — 4 creator tables + `planType` / enrollment link
- [ ] `CreatorPlansModule` — 10 routes (9 spec + share-code lookup)
- [ ] `CreatorPlanDaysModule` — 4 routes
- [ ] `CreatorPlanStepsModule` — 3 routes
- [ ] `EnrollmentsModule` — 4 routes
- [ ] `POST /customer/auth/upgrade-to-creator`
- [ ] `completeCount` + `Enrollment.completedAt` wired on plan completion
- [ ] All `@Roles(CREATOR)` guards verified
- [ ] Enrollment copy + unenroll cascade verified
- [ ] Discover returns only `PUBLISHED` plans

---

## Risk register

| Risk | Mitigation |
|------|------------|
| Schema/migration drift | Run migrate on clean DB first; never edit applied migration SQL |
| `Plan.savedItemId` required | Always create `SavedItem` before `Plan` in enroll transaction |
| Circular module imports | Shared ownership helper or one-way imports (days/steps → creator-plans) |
| Route shadowing | Static routes before `:id` |
| Analytics without AI | Prisma `groupBy` on completed `PlanStep` joined through enrollment |

---

## Suggested implementation order

1. Migration + generate client  
2. Upgrade-to-creator endpoint  
3. `creator-plans` (CRUD, publish, archive, discover, share-code, analytics)  
4. `creator-plan-days` + `creator-plan-steps`  
5. `enrollments` + completion hook  
6. Tests + API doc slice  

**Out of scope for Phase 2** (per roadmap): dead-letter queue (Phase 3), full API doc pass (Phase 4), Gemini dropout analysis (Phase 3).
