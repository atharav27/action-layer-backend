# ActionLayer — Development Phases

> This document defines every phase of development required to build ActionLayer from current state to full V1 launch. Each phase lists every file change, every new module, every schema migration, and every test required. Nothing is assumed — everything is explicit.

---

## Current State (Baseline)

Before phases begin, the following already exists in the codebase:

**Backend (NestJS) — Already Built**
- `src/modules/customer/` — auth module (register, login, logout, refresh, me, update, password, delete)
- `src/modules/items/` — saved items module (11 endpoints including check + categories)
- `src/modules/plans/` — plans module (preview, regenerate, save, get, status, delete)
- `src/modules/steps/` — plan steps module (complete, uncomplete, note)
- `src/modules/days/` — plan days module (get, complete, uncomplete)
- `src/modules/shortlinks/` — short links module (6 endpoints)
- `src/common/queue/` — BullMQ worker (metadata fetch + Gemini type detection)
- Global rate limiting via ThrottlerGuard
- Stateless JWT refresh (Option A — no DB table)
- Cheerio metadata fetch working
- Prisma schema with all personal plan tables + UserRole enum + isPlanRequired field

**What Does NOT Exist Yet**
- UserRole not wired through JWT or me endpoint
- isPlanRequired not set during processing
- Short link counters (saveCount, planCount, completeCount) never incremented
- Puppeteer fallback missing
- URL normalisation incomplete
- No shared AiService — Gemini duplicated in 3 places
- No creator plan tables in schema (CreatorPlan, CreatorPlanDay, CreatorPlanStep, Enrollment)
- No creator plan module
- No enrollment module
- No creator analytics endpoints
- GEMINI_API_KEY not in .env.example

---

# PHASE 1 — Backend Hardening

> **Goal:** Fix all real gaps in the existing backend before adding any new features. Everything listed here is a fix or wire-up of something that exists in schema or design but is not working in code.
>
> **Estimated time:** 3–5 days  
> **Prerequisite:** None — start here

---

## 1.1 Wire UserRole Through Auth

**Why:** `User.role` exists in schema but JWT hardcodes `'CUSTOMER'` and `GET /me` never returns `role`. Creator guards cannot work until role is in the token.

### Files to change

**`src/modules/customer/customer.service.ts`**
- Find `createAccessToken()` method
- Add `role: user.role` to the JWT payload object
- Find `createRefreshToken()` method
- Add `role: user.role` to the refresh payload as well
- Find `me()` method (or equivalent that returns user profile)
- Add `role` field to the returned object — ensure it is not stripped by any DTO transformer

**`src/modules/customer/dto/auth-token-payload.dto.ts`** (or equivalent token payload type)
- Add `role: UserRole` field to the payload interface/type
- Import `UserRole` enum from Prisma client

**`src/modules/customer/dto/me-response.dto.ts`** (or equivalent)
- Add `role: UserRole` to the response DTO
- Ensure `@Expose()` decorator is present if using class-transformer

### New file to create

**`src/common/guards/roles.guard.ts`**
```
- Create RolesGuard implementing CanActivate
- Read required roles from Reflector using @Roles() decorator metadata
- Extract user from request (set by JwtAuthGuard)
- Check user.role matches required role
- Return 403 if mismatch
```

**`src/common/decorators/roles.decorator.ts`**
```
- Create @Roles(...roles: UserRole[]) decorator
- Uses SetMetadata('roles', roles)
```

**`src/common/guards/index.ts`**
```
- Export RolesGuard
```

### Register globally or per module
- Add `RolesGuard` to `src/common/common.module.ts` providers
- Or register per module where creator routes will live

### Test checklist
- [ ] Register new user → JWT payload contains `role: 'CONSUMER'`
- [ ] `GET /customer/auth/me` response includes `role` field
- [ ] Manually update a user role to CREATOR in DB → refresh token → new JWT has `role: 'CREATOR'`
- [ ] Route decorated with `@Roles('CREATOR')` returns 403 for CONSUMER user
- [ ] Route decorated with `@Roles('CREATOR')` returns 200 for CREATOR user

---

## 1.2 Wire isPlanRequired During Processing

**Why:** `SavedItem.isPlanRequired` exists in schema. Nothing in the processing worker sets it. The mobile app cannot show or hide the Create Plan button correctly without this field being populated.

### New file to create

**`src/common/utils/plan-required.util.ts`**
```typescript
// Rule-based isPlanRequired detection — no AI cost
// Returns true | false | null

const PLAN_KEYWORDS = [
  'course', 'tutorial', 'guide', 'complete', 'full',
  'learn', 'masterclass', 'bootcamp', 'step by step',
  'how to', 'beginner to advanced', 'crash course',
  'hours', 'week', 'day challenge', 'roadmap'
];

export function detectIsPlanRequired(
  title: string | null,
  contentType: string
): boolean | null {
  // PLAYLIST and PDF always true
  if (contentType === 'PLAYLIST') return true;
  if (contentType === 'PDF') return true;

  // BOOKMARK never needs a plan
  if (contentType === 'BOOKMARK') return false;

  // No title — cannot determine
  if (!title) return null;

  const lower = title.toLowerCase();
  const hasKeyword = PLAN_KEYWORDS.some(k => lower.includes(k));
  if (hasKeyword) return true;

  // AUDIO — only if keywords matched above
  if (contentType === 'AUDIO') return false;

  // VIDEO / ARTICLE without keywords — undecided
  return null;
}
```

**`src/common/utils/url-normalizer.util.ts`**
```typescript
// Normalize URLs before saving and before duplicate check
// Handles YouTube short URLs, tracking params, www prefix

export function normalizeUrl(rawUrl: string): string {
  try {
    const url = new URL(rawUrl);

    // Strip tracking params
    const remove = [
      'utm_source','utm_medium','utm_campaign',
      'utm_content','utm_term','feature','si',
      'ref','fbclid','gclid'
    ];
    remove.forEach(p => url.searchParams.delete(p));

    // Normalize youtu.be → youtube.com
    if (url.hostname === 'youtu.be') {
      const videoId = url.pathname.slice(1);
      return `https://www.youtube.com/watch?v=${videoId}`;
    }

    // Remove www
    url.hostname = url.hostname.replace(/^www\./, '');

    // Remove trailing slash
    url.pathname = url.pathname.replace(/\/$/, '') || '/';

    return url.toString();
  } catch {
    return rawUrl;
  }
}
```

**`src/common/utils/index.ts`**
```
- Export detectIsPlanRequired
- Export normalizeUrl
```

### Files to change

**`src/common/queue/queue-processing.service.ts`**
- Import `detectIsPlanRequired` from utils
- After `contentType` is determined (after Gemini detection)
- Call `detectIsPlanRequired(title, contentType)`
- Add `isPlanRequired` to the Prisma `savedItem.update()` call alongside `contentType` and `isProcessed`

### Test checklist
- [ ] Save YouTube playlist URL → `isPlanRequired` becomes `true`
- [ ] Save PDF URL → `isPlanRequired` becomes `true`
- [ ] Save URL with "NestJS Full Course" in title → `isPlanRequired` becomes `true`
- [ ] Save tool/SaaS URL (e.g. github.com/repo) → `isPlanRequired` becomes `false`
- [ ] Save short YouTube video without keywords → `isPlanRequired` becomes `null`

---

## 1.3 Increment Short Link Counters

**Why:** `ShortLink.saveCount`, `planCount`, `completeCount` exist in schema. Nothing increments them. Creator analytics cannot work without these counters.

### Files to change

**`src/modules/items/items.service.ts`**
- Find `saveFromShortlink()` method (handles `POST /items/from-shortlink`)
- After creating the `SavedItem`, add:
  ```typescript
  await this.prisma.shortLink.update({
    where: { code },
    data: { saveCount: { increment: 1 } }
  });
  ```

**`src/modules/plans/plans.service.ts`**
- Find `savePlan()` method (handles `POST /plans`)
- After plan is saved, check if `savedItem.shortLinkCode` is not null
- If yes:
  ```typescript
  await this.prisma.shortLink.update({
    where: { code: savedItem.shortLinkCode },
    data: { planCount: { increment: 1 } }
  });
  ```
- Find the cascade completion logic (where `plan.status` is set to `COMPLETED`)
- This may be in `steps.service.ts` or `plans.service.ts`
- After plan completion, check `savedItem.shortLinkCode`
- If yes: increment `completeCount`

### Test checklist
- [ ] Create short link → `saveCount: 0`
- [ ] Two users save item from that short link → `saveCount: 2`
- [ ] One user creates a plan → `planCount: 1`
- [ ] That user completes the plan → `completeCount: 1`

---

## 1.4 URL Normalisation

**Why:** Duplicate check currently uses exact string match. `youtu.be/abc` and `youtube.com/watch?v=abc` are treated as different URLs.

### Files to change

**`src/modules/items/items.service.ts`**
- Find `create()` method (handles `POST /items`)
- Before saving to DB, call `normalizeUrl(dto.originalUrl)`
- Store the normalised URL as `originalUrl`

- Find `checkDuplicate()` or `check()` method (handles `GET /items/check`)
- Before querying DB, call `normalizeUrl(url)` on the incoming query param
- Query against normalised URL

### Test checklist
- [ ] Save `https://youtu.be/abc123` → stored as `https://www.youtube.com/watch?v=abc123`
- [ ] Save `https://youtube.com/watch?v=abc123&utm_source=ig` → stored without utm params
- [ ] `GET /items/check?url=https://youtu.be/abc123` after saving youtube.com version → `exists: true`

---

## 1.5 Puppeteer Fallback

**Why:** Some pages (Notion public pages, JS-rendered SPAs) return empty HTML to Cheerio. Without Puppeteer fallback, those items get no title or thumbnail.

### Install dependency

```bash
npm install puppeteer
```

### New file to create

**`src/common/utils/puppeteer-scraper.util.ts`**
```
- Launch headless Chrome browser
- Navigate to URL with waitUntil: 'networkidle2', timeout: 15000
- Extract og:title, og:description, og:image via page.evaluate()
- Always close browser in finally block
- Export async function scrapeWithPuppeteer(url): Promise<Metadata>
```

### Files to change

**`src/common/queue/queue-processing.service.ts`**
- After Cheerio fetch, check if `title` is null or empty
- If null: call `scrapeWithPuppeteer(url)`
- Use Puppeteer result as fallback metadata
- Add try/catch around Puppeteer — if it also fails, use URL hostname as title
- Add concurrency limit comment: max 3 simultaneous Puppeteer instances

### Environment consideration
- Add note in `.env.example`:
  ```
  # Puppeteer is memory-intensive. On free tier hosting (Railway/Render)
  # limit concurrent Puppeteer calls or disable by setting:
  PUPPETEER_ENABLED=true
  ```

### Files to change

**`.env.example`**
- Add `PUPPETEER_ENABLED=true`
- Add `GEMINI_API_KEY=your_gemini_api_key_here`

### Test checklist
- [ ] Save a Notion public page URL → title is populated (via Puppeteer)
- [ ] Save a static HTML page → title populated (via Cheerio, Puppeteer not called)
- [ ] Puppeteer times out → item still saved with hostname as title, `processingError` set

---

## 1.6 Shared AiService Refactor (Optional but Recommended)

**Why:** Gemini API logic is duplicated in 3 places. One API key rotation or model change requires editing 3 files.

### New file to create

**`src/common/ai/ai.service.ts`**
```
Methods:
- detectContentType(url, title, description, ogType): Promise<ContentType>
- detectIsPlanRequired(title, contentType): Promise<boolean | null>
- generatePlan(contentMetadata, userInputs): Promise<PlanOutput>
- regeneratePlan(contentMetadata, userInputs, previousPlan, feedback): Promise<PlanOutput>
- safeParseJson(raw: string): any

All methods:
- Use GEMINI_API_KEY from ConfigService
- Use JSON mode (responseMimeType: 'application/json')
- Wrap in try/catch — throw AppException on failure
```

**`src/common/ai/ai.module.ts`**
```
- Register AiService as provider
- Export AiService
```

**`src/common/ai/index.ts`**
```
- Export AiService, AiModule
```

### Files to change
- `src/modules/plans/plans.module.ts` — import AiModule
- `src/modules/plans/plans.service.ts` — inject AiService, remove direct Gemini calls
- `src/modules/shortlinks/shortlinks.service.ts` — inject AiService, remove direct Gemini calls
- `src/common/queue/queue-processing.service.ts` — inject AiService, remove direct Gemini calls
- `src/common/common.module.ts` — import and export AiModule

### Test checklist
- [ ] Plan generation still works after refactor
- [ ] Short link content type detection still works after refactor
- [ ] Processing worker type detection still works after refactor
- [ ] All three use same GEMINI_API_KEY from config

---

## Phase 1 Deliverables Checklist

```
[ ] UserRole wired through JWT and /me endpoint
[ ] RolesGuard and @Roles decorator created
[ ] isPlanRequired set during processing (rule-based)
[ ] normalizeUrl utility created and applied
[ ] URL duplicate check uses normalised URLs
[ ] Short link counters increment correctly (3 locations)
[ ] Puppeteer fallback working with PUPPETEER_ENABLED flag
[ ] GEMINI_API_KEY added to .env.example
[ ] AiService shared module created (optional)
[ ] All test checklists passing
```

---

# PHASE 2 — Creator Plan System (Schema + API)

> **Goal:** Build the complete creator-side feature — plan builder, publishing, enrollment, and analytics. This is the core product differentiator.
>
> **Estimated time:** 10–14 days  
> **Prerequisite:** Phase 1 complete

---

## 2.1 Schema Migration — Creator Plan Tables

### New file

**`prisma/migrations/[timestamp]_creator_plans/migration.sql`**
(Generated automatically by `npx prisma migrate dev --name creator_plans`)

### Changes to `prisma/schema.prisma`

**Add new enums:**
```prisma
enum PlanVisibility {
  PUBLIC
  PRIVATE
  TIMED
}

enum CreatorPlanStatus {
  DRAFT
  PUBLISHED
  ARCHIVED
}

enum TaskType {
  WATCH
  READ
  PRACTICE
  REFLECT
  DOWNLOAD
}
```

**Add new models:**
```prisma
model CreatorPlan {
  id        String @id @default(cuid())
  creatorId String
  creator   User   @relation(fields: [creatorId], references: [id], onDelete: Cascade)

  title               String
  description         String?
  coverImage          String?
  category            String?
  difficulty          String?
  estimatedDays       Int
  dailyMinutes        Int
  completionMilestone String?

  status     CreatorPlanStatus @default(DRAFT)
  visibility PlanVisibility    @default(PUBLIC)
  enrollBy   DateTime?

  shareCode String? @unique

  enrollCount   Int @default(0)
  completeCount Int @default(0)

  days        CreatorPlanDay[]
  enrollments Enrollment[]

  publishedAt DateTime?
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt

  @@map("creator_plan")
}

model CreatorPlanDay {
  id            String      @id @default(cuid())
  creatorPlanId String
  creatorPlan   CreatorPlan @relation(fields: [creatorPlanId], references: [id], onDelete: Cascade)

  dayNumber Int
  title     String

  steps     CreatorPlanStep[]
  createdAt DateTime @default(now())

  @@map("creator_plan_day")
}

model CreatorPlanStep {
  id               String         @id @default(cuid())
  creatorPlanDayId String
  creatorPlanDay   CreatorPlanDay @relation(fields: [creatorPlanDayId], references: [id], onDelete: Cascade)

  title            String
  description      String?
  taskType         TaskType @default(WATCH)
  url              String?
  actionPrompt     String?
  estimatedMinutes Int

  createdAt DateTime @default(now())

  @@map("creator_plan_step")
}

model Enrollment {
  id            String      @id @default(cuid())
  userId        String
  user          User        @relation(fields: [userId], references: [id], onDelete: Cascade)
  creatorPlanId String
  creatorPlan   CreatorPlan @relation(fields: [creatorPlanId], references: [id], onDelete: Cascade)

  planId String? @unique
  plan   Plan?   @relation(fields: [planId], references: [id], onDelete: SetNull)

  enrolledAt  DateTime  @default(now())
  completedAt DateTime?

  @@unique([userId, creatorPlanId])
  @@map("enrollment")
}
```

**Modify existing models:**

`model User` — add:
```prisma
creatorPlans CreatorPlan[]
enrollments  Enrollment[]
```

`model Plan` — add:
```prisma
planType   String      @default("PERSONAL")
enrollment Enrollment?
```

### Run migration
```bash
npx prisma migrate dev --name creator_plans
npx prisma generate
```

### Test checklist
- [ ] Migration runs without errors
- [ ] `npx prisma studio` shows all 4 new tables
- [ ] Existing personal plan data unaffected

---

## 2.2 Creator Plan Module

### New directory structure
```
src/modules/creator-plans/
├── creator-plans.module.ts
├── creator-plans.controller.ts
├── creator-plans.service.ts
├── dto/
│   ├── create-creator-plan.dto.ts
│   ├── update-creator-plan.dto.ts
│   ├── publish-creator-plan.dto.ts
│   └── creator-plan-response.dto.ts
└── creator-plans.controller.spec.ts
```

### `creator-plans.module.ts`
```
- Import PrismaModule
- Import AiModule (for Gemini dropout analysis in analytics)
- Import CommonModule
- Register CreatorPlansController and CreatorPlansService
- Export CreatorPlansService
```

### `create-creator-plan.dto.ts`
```
Fields (all validated with class-validator):
- title: string (required, min 3, max 100)
- description: string (optional, max 500)
- category: string (optional)
- difficulty: 'Beginner' | 'Intermediate' | 'Advanced' (optional)
- estimatedDays: number (required, min 1, max 365)
- dailyMinutes: number (required, min 5, max 480)
- completionMilestone: string (optional, max 200)
- visibility: PlanVisibility (optional, default PUBLIC)
- enrollBy: Date (optional, required only if visibility is TIMED)
```

### `update-creator-plan.dto.ts`
```
- Same fields as create but all optional (PartialType)
- Cannot change after PUBLISHED: estimatedDays, dailyMinutes
```

### `creator-plans.service.ts` — Methods

**`create(creatorId, dto)`**
```
- Verify user.role === CREATOR (or throw 403)
- Create CreatorPlan with DRAFT status
- Return created plan
```

**`findAll(creatorId)`**
```
- Return all creator plans for this creator
- Include day count and step count
- Include enrollCount and completeCount
- Sort by createdAt DESC
```

**`findOne(id, creatorId)`**
```
- Find plan by id where creatorId matches
- Include all days with all steps
- Throw 404 if not found, 403 if not owner
```

**`update(id, creatorId, dto)`**
```
- Find plan, verify ownership
- If status is PUBLISHED and trying to change
  estimatedDays or dailyMinutes → throw 400
- Update allowed fields
- Return updated plan
```

**`delete(id, creatorId)`**
```
- Only DRAFT plans can be deleted
- If PUBLISHED → throw 400 with message:
  "Published plans cannot be deleted. Archive instead."
- If DRAFT → delete (cascades days and steps)
```

**`publish(id, creatorId)`**
```
- Find plan, verify ownership
- Verify status is DRAFT
- Verify plan has at least 1 day with at least 1 step
- Generate shareCode using nanoid(8)
- Set status = PUBLISHED, publishedAt = now()
- Return plan with shareCode
```

**`archive(id, creatorId)`**
```
- Find plan, verify ownership
- Set status = ARCHIVED
- Existing enrollments unaffected (users keep their copies)
- Return updated plan
```

**`getAnalytics(id, creatorId)`**
```
- Find plan, verify ownership
- Query Enrollment table:
  total enrolled, completed count
- Query per-day completion rates:
  For each CreatorPlanDay:
    Count PlanStep completions across all enrolled users
    Calculate dropout percentage
- Return structured analytics object:
  {
    enrollCount,
    completeCount,
    completionRate (percentage),
    days: [{ dayNumber, title, completionRate, dropoutRate }]
  }
```

**`discover(filters)`**
```
- Query PUBLISHED creator plans
- Filter by: category, difficulty, search (title)
- Sort by: enrollCount DESC (default), newest, completion rate
- Paginate: page, limit
- Return plan cards without full day/step detail
```

### `creator-plans.controller.ts` — Routes

```
POST   /creator-plans              @Roles('CREATOR') create()
GET    /creator-plans              @Roles('CREATOR') findAll()
GET    /creator-plans/discover     public            discover()
GET    /creator-plans/:id          @Roles('CREATOR') findOne()
PATCH  /creator-plans/:id          @Roles('CREATOR') update()
DELETE /creator-plans/:id          @Roles('CREATOR') delete()
POST   /creator-plans/:id/publish  @Roles('CREATOR') publish()
POST   /creator-plans/:id/archive  @Roles('CREATOR') archive()
GET    /creator-plans/:id/analytics @Roles('CREATOR') getAnalytics()
```

**Note on route order in controller:**
`/creator-plans/discover` MUST be declared before `/creator-plans/:id` to avoid NestJS matching `discover` as an ID.

### Register in AppModule
- Add `CreatorPlansModule` to `src/app.module.ts` imports

### Test checklist
- [ ] CONSUMER user calling `POST /creator-plans` → 403
- [ ] CREATOR user calling `POST /creator-plans` → 201
- [ ] Create plan → DRAFT status, no shareCode
- [ ] Publish plan with 0 days → 400 error
- [ ] Publish plan with days and steps → shareCode generated, status PUBLISHED
- [ ] Archive plan → status ARCHIVED, existing enrollments untouched
- [ ] Delete PUBLISHED plan → 400 error
- [ ] `GET /creator-plans/discover` returns only PUBLISHED plans
- [ ] Analytics returns correct enrollment and completion rates

---

## 2.3 Creator Plan Days Module

### New directory structure
```
src/modules/creator-plan-days/
├── creator-plan-days.module.ts
├── creator-plan-days.controller.ts
├── creator-plan-days.service.ts
└── dto/
    ├── create-creator-plan-day.dto.ts
    └── update-creator-plan-day.dto.ts
```

### `create-creator-plan-day.dto.ts`
```
- title: string (required, min 1, max 100)
- dayNumber: number (required, min 1)
```

### `update-creator-plan-day.dto.ts`
```
- title: string (optional)
- dayNumber: number (optional — for reordering)
```

### `creator-plan-days.service.ts` — Methods

**`addDay(creatorPlanId, creatorId, dto)`**
```
- Find parent CreatorPlan, verify ownership
- Verify plan is DRAFT (cannot add days to PUBLISHED)
- Check dayNumber uniqueness within plan
- Create CreatorPlanDay
```

**`updateDay(id, creatorId, dto)`**
```
- Find day, verify parent plan ownership via join
- Update title and/or dayNumber
```

**`removeDay(id, creatorId)`**
```
- Find day, verify parent plan ownership
- Verify parent plan is DRAFT
- Delete day (cascades steps)
```

**`reorderDays(creatorPlanId, creatorId, orderedIds: string[])`**
```
- Verify ownership
- Update dayNumber sequentially for each id in orderedIds
- Run in Prisma transaction
```

### `creator-plan-days.controller.ts` — Routes

```
POST   /creator-plans/:planId/days          addDay()
PATCH  /creator-plan-days/:id               updateDay()
DELETE /creator-plan-days/:id               removeDay()
POST   /creator-plans/:planId/days/reorder  reorderDays()
```

All routes: `@Roles('CREATOR')` + `@UseGuards(JwtAuthGuard, RolesGuard)`

### Test checklist
- [ ] Add day to DRAFT plan → 201
- [ ] Add day to PUBLISHED plan → 400
- [ ] Delete day with steps → steps cascade deleted
- [ ] Reorder days → dayNumbers updated correctly

---

## 2.4 Creator Plan Steps Module

### New directory structure
```
src/modules/creator-plan-steps/
├── creator-plan-steps.module.ts
├── creator-plan-steps.controller.ts
├── creator-plan-steps.service.ts
└── dto/
    ├── create-creator-plan-step.dto.ts
    └── update-creator-plan-step.dto.ts
```

### `create-creator-plan-step.dto.ts`
```
- title: string (required, min 1, max 150)
- description: string (optional, max 500)
- taskType: TaskType (required — WATCH/READ/PRACTICE/REFLECT/DOWNLOAD)
- url: string (optional, must be valid URL if provided)
- actionPrompt: string (optional, max 300)
- estimatedMinutes: number (required, min 1, max 300)
```

### `creator-plan-steps.service.ts` — Methods

**`addStep(creatorPlanDayId, creatorId, dto)`**
```
- Find parent day and its parent plan
- Verify plan ownership via creatorId
- Verify plan is DRAFT
- Create CreatorPlanStep
```

**`updateStep(id, creatorId, dto)`**
```
- Find step, walk up to parent plan via join
- Verify plan ownership
- Update fields
```

**`removeStep(id, creatorId)`**
```
- Find step, verify parent plan ownership
- Verify parent plan is DRAFT
- Delete step
```

### `creator-plan-steps.controller.ts` — Routes
```
POST   /creator-plan-days/:dayId/steps   addStep()
PATCH  /creator-plan-steps/:id           updateStep()
DELETE /creator-plan-steps/:id           removeStep()
```

All routes: `@Roles('CREATOR')`

### Test checklist
- [ ] Add step with WATCH type and valid URL → 201
- [ ] Add step with PRACTICE type and no URL → 201 (URL optional for PRACTICE)
- [ ] Add step to PUBLISHED plan → 400
- [ ] Update step title → 200
- [ ] Delete step → 200, parent day still exists

---

## 2.5 Enrollment Module

### New directory structure
```
src/modules/enrollments/
├── enrollments.module.ts
├── enrollments.controller.ts
├── enrollments.service.ts
└── dto/
    ├── create-enrollment.dto.ts
    └── enrollment-response.dto.ts
```

### `create-enrollment.dto.ts`
```
- creatorPlanId: string (required, must be valid cuid)
```

### `enrollments.service.ts` — Methods

**`enroll(userId, dto)`**
```
1. Find CreatorPlan by id
2. Verify plan status is PUBLISHED
3. If visibility is TIMED and enrollBy < now() → throw 400
   "Enrollment period has closed for this plan"
4. Check for existing enrollment → if exists throw 409
   "Already enrolled in this plan"
5. Begin Prisma transaction:
   a. Create Enrollment record (userId + creatorPlanId)
   b. Copy CreatorPlan structure into personal Plan:
      - Create Plan with planType: 'CREATOR_ENROLLMENT'
      - Create PlanDay for each CreatorPlanDay
      - Create PlanStep for each CreatorPlanStep
        (copy title, description, estimatedMinutes)
      - Link Plan to Enrollment via planId
   c. Increment CreatorPlan.enrollCount
6. Create SavedItem for the user:
   - source: 'creator_plan_enrollment'
   - title: creatorPlan.title
   - description: creatorPlan.description
   - contentType: PLAYLIST
   - isProcessed: true
   - isPlanRequired: true
   - Link savedItem to the new Plan
7. Return enrollment with nested plan
```

**`findMyEnrollments(userId)`**
```
- Find all enrollments for user
- Include: creatorPlan (title, creator name, coverImage)
- Include: plan (status, progress summary)
- Return list sorted by enrolledAt DESC
```

**`getEnrollmentStatus(userId, creatorPlanId)`**
```
- Find enrollment for this user + creatorPlanId
- If not found: return { enrolled: false }
- If found: return { enrolled: true, planId, status }
```

**`unenroll(userId, enrollmentId)`**
```
- Find enrollment by id where userId matches
- Delete the personal Plan copy (cascades days and steps)
- Delete the SavedItem created during enrollment
- Delete the Enrollment record
- Decrement CreatorPlan.enrollCount
```

### `enrollments.controller.ts` — Routes
```
POST   /enrollments                    enroll()
GET    /enrollments                    findMyEnrollments()
GET    /enrollments/status/:planId     getEnrollmentStatus()
DELETE /enrollments/:id                unenroll()
```

All routes: `@UseGuards(JwtAuthGuard)` (any authenticated user, no role restriction)

### Register in AppModule
- Add `EnrollmentsModule` to `src/app.module.ts` imports

### Test checklist
- [ ] Enroll in PUBLISHED plan → 201, SavedItem created, Plan copy created
- [ ] Enroll in same plan twice → 409
- [ ] Enroll in DRAFT plan → 400
- [ ] Enroll in TIMED plan after enrollBy date → 400
- [ ] Personal plan copy has correct days and steps
- [ ] CreatorPlan.enrollCount increments
- [ ] Unenroll → Enrollment, Plan, and SavedItem all deleted
- [ ] CreatorPlan.enrollCount decrements on unenroll

---

## 2.6 Creator Role Upgrade Endpoint

**Why:** Users need a way to upgrade from CONSUMER to CREATOR. For V1 this is self-serve — any user can become a creator.

### Files to change

**`src/modules/customer/customer.controller.ts`**
- Add new route: `POST /customer/auth/upgrade-to-creator`

**`src/modules/customer/customer.service.ts`**
- Add method `upgradeToCreator(userId)`:
  ```
  - Find user by id
  - If already CREATOR → return 200 with message "Already a creator"
  - Update user.role = CREATOR
  - Return updated user profile including new role
  ```

### Test checklist
- [ ] CONSUMER calls upgrade → role becomes CREATOR → 200
- [ ] CREATOR calls upgrade again → 200 with "Already a creator" message
- [ ] After upgrade, new JWT (via refresh) contains `role: 'CREATOR'`
- [ ] Can now access creator-only endpoints

---

## Phase 2 Deliverables Checklist

```
[ ] Schema migration run — 4 new tables in DB
[ ] CreatorPlan module (9 endpoints)
[ ] CreatorPlanDay module (4 endpoints)
[ ] CreatorPlanStep module (3 endpoints)
[ ] Enrollment module (4 endpoints)
[ ] Creator role upgrade endpoint
[ ] All cascade behaviors verified
[ ] Analytics endpoint returning correct data
[ ] Discover endpoint returning only PUBLISHED plans
[ ] Enrollment copies plan structure correctly
[ ] SavedItem created automatically on enrollment
[ ] All role guards working correctly
```

---

# PHASE 3 — Processing & AI Enhancements

> **Goal:** Improve the quality and reliability of the processing pipeline and add creator dropout analysis.
>
> **Estimated time:** 4–6 days  
> **Prerequisite:** Phase 1 complete, Phase 2 optional

---

## 3.1 Processing Reliability — Dead Letter Queue

**Why:** If metadata fetch or Gemini call fails, the item stays stuck at `isProcessed: false` forever. Users see permanent spinners.

### Files to change

**`src/common/queue/queue-processing.service.ts`**
- Wrap entire job in try/catch/finally
- On catch after all retries exhausted (BullMQ `attemptsMade >= maxAttempts`):
  ```typescript
  await this.prisma.savedItem.update({
    where: { id: itemId },
    data: {
      isProcessed: true,
      processingStatus: 'FAILED',
      processingError: error.message,
      title: item.title ?? extractHostname(item.originalUrl),
      contentType: 'BOOKMARK',
    }
  });
  ```
- Never leave `isProcessed: false` after final failure

**`src/common/queue/items-queue.service.ts`** (or queue config file)
- Set BullMQ job options:
  ```typescript
  { attempts: 3, backoff: { type: 'exponential', delay: 2000 } }
  ```

### New utility

**`src/common/utils/url-utils.ts`**
```typescript
export function extractHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'Saved Link';
  }
}
```

### Test checklist
- [ ] Save URL that returns 404 → after 3 attempts, `isProcessed: true`, `processingStatus: 'FAILED'`, title = hostname
- [ ] Save valid URL → processes successfully on first attempt
- [ ] Gemini API down → retries 3 times with backoff, then fails gracefully

---

## 3.2 Gemini Dropout Analysis for Creator Plans

**Why:** Creator analytics should include AI-generated suggestions identifying which steps cause high dropout and what to change.

### Files to change

**`src/common/ai/ai.service.ts`** (or wherever Gemini logic lives)

Add method `analyzeDropout(planData, analyticsData)`:
```
Input:
  planData: { title, days: [{ title, steps: [{ title, estimatedMinutes }] }] }
  analyticsData: { days: [{ dayNumber, completionRate }] }

Prompt structure:
  "You are a learning plan optimizer.
   Given this plan structure and day-by-day completion rates,
   identify the 2-3 biggest dropout points and suggest
   specific improvements for each.
   Return JSON: { insights: [{ dayNumber, issue, suggestion }] }"

Output: { insights: InsightItem[] }
Cache result for 24 hours using a hash of planId + analyticsData
```

### Files to change

**`src/modules/creator-plans/creator-plans.service.ts`**
- In `getAnalytics()` method
- After building analytics object
- Check if `cachedAnalysis` exists and is < 24 hours old
- If not cached: call `aiService.analyzeDropout()`
- Add `insights` array to analytics response
- Store cached result on CreatorPlan or in a simple DB field

**`prisma/schema.prisma`** — add to `CreatorPlan`:
```prisma
dropoutAnalysis     Json?
dropoutAnalyzedAt   DateTime?
```

Run: `npx prisma migrate dev --name creator_plan_analysis`

### Test checklist
- [ ] Analytics with no enrollment data → insights array empty
- [ ] Analytics with dropout data → insights returned with specific suggestions
- [ ] Call analytics twice within 24 hours → second call uses cached result (no Gemini call)
- [ ] Call analytics after 24 hours → fresh Gemini call

---

## 3.3 isPlanRequired for Creator Plan Enrollments

**Why:** When a user enrolls in a creator plan, the created SavedItem should always have `isPlanRequired: true` since it is by definition a structured plan.

### Files to change

**`src/modules/enrollments/enrollments.service.ts`**
- In `enroll()` method
- When creating SavedItem: set `isPlanRequired: true` explicitly
- (Already covered in Phase 2.5 spec — verify it is there)

---

## Phase 3 Deliverables Checklist

```
[ ] Dead letter queue — no permanent spinners on processing failure
[ ] BullMQ retry config (3 attempts, exponential backoff)
[ ] extractHostname fallback for failed processing
[ ] Gemini dropout analysis method in AiService
[ ] Analytics endpoint returns insights array
[ ] Dropout analysis cached for 24 hours
[ ] Schema migration for dropoutAnalysis fields
```

---

# PHASE 4 — API Documentation Update

> **Goal:** Bring ActionLayer_API.md fully in sync with the actual implemented endpoints.
>
> **Estimated time:** 1 day  
> **Prerequisite:** Phases 1–3 complete (or do doc in parallel)

---

## 4.1 Changes to ActionLayer_API.md

### Add missing endpoints
- `POST /customer/auth/logout`
- `POST /customer/auth/upgrade-to-creator`
- `GET /items/check?url=`
- `PATCH /shortlinks/:id`

### Remove from doc
- Remove entire `# 7. NOTIFICATIONS` section (V2 — no code)
- Remove entire `# 8. PROCESSING` section (internal BullMQ — not HTTP)

### Add new sections
- `# 7. CREATOR PLANS` (9 endpoints)
- `# 8. CREATOR PLAN DAYS` (4 endpoints)
- `# 9. CREATOR PLAN STEPS` (3 endpoints)
- `# 10. ENROLLMENTS` (4 endpoints)

### Fix summary table
```
Auth          →  9 endpoints (was 7)
Items         → 11 endpoints (was 10)
Plans         →  6 (unchanged)
Steps         →  3 (unchanged)
Days          →  3 (unchanged)
Short Links   →  6 endpoints (was 5)
Creator Plans →  9 (new)
Creator Days  →  4 (new)
Creator Steps →  3 (new)
Enrollments   →  4 (new)
Total         → 58 endpoints
```

### Add undocumented endpoints that exist
- `GET /health`
- `GET /health/simple`
- `POST /file/presign`

---

## Phase 4 Deliverables Checklist

```
[ ] All 3 previously missing endpoints documented
[ ] Notifications section removed
[ ] Processing HTTP section removed
[ ] All creator plan endpoints documented with request/response examples
[ ] All enrollment endpoints documented
[ ] Summary table accurate
[ ] Health and file endpoints documented
```

---

# PHASE 5 — Pre-Launch Polish

> **Goal:** Final quality pass before mobile app integration begins.
>
> **Estimated time:** 3–4 days  
> **Prerequisite:** Phases 1–4 complete

---

## 5.1 Global Error Handling Audit

### Files to check/update

**`src/common/filters/`** (or wherever global exception filter lives)
- Ensure all unhandled exceptions return the standard response format:
  ```json
  {
    "statusCode": 500,
    "message": "Internal server error",
    "timestamp": "...",
    "error": "Internal Server Error"
  }
  ```
- Prisma `P2002` (unique constraint) → return 409 with readable message
- Prisma `P2025` (record not found) → return 404
- JWT `TokenExpiredError` → return 401 with "Token expired"
- JWT `JsonWebTokenError` → return 401 with "Invalid token"

---

## 5.2 Input Validation Audit

### Check all DTOs have:
- `@IsString()`, `@IsEmail()`, `@IsUrl()` etc on all fields
- `@MaxLength()` on all string fields
- `@IsOptional()` on optional fields
- `@Transform(({ value }) => value?.trim())` on string inputs

### Files to audit:
- All files in `src/modules/*/dto/`
- All files in `src/modules/creator-plans/dto/`
- All files in `src/modules/enrollments/dto/`

---

## 5.3 Ownership Guards Audit

### Every PATCH and DELETE must:
1. Find the resource
2. Verify `resource.userId === req.user.id` (or equivalent ownership field)
3. Throw `ForbiddenException` if mismatch — not `NotFoundException`

### Files to audit:
- `items.service.ts` — all update and delete methods
- `plans.service.ts` — all update and delete methods
- `steps.service.ts` — all update and delete methods
- `days.service.ts` — all update and delete methods
- `shortlinks.service.ts` — all update and delete methods
- `creator-plans.service.ts` — all methods
- `creator-plan-days.service.ts` — all methods
- `creator-plan-steps.service.ts` — all methods
- `enrollments.service.ts` — unenroll method

---

## 5.4 Environment Variables Audit

### `.env.example` must contain:
```
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/actionlayer

# Auth
AUTH_JWT_SECRET=your_jwt_secret_here
AUTH_JWT_EXPIRATION=15m
AUTH_JWT_REFRESH_EXPIRATION=7d

# Redis / BullMQ
REDIS_HOST=localhost
REDIS_PORT=6379

# AI
GEMINI_API_KEY=your_gemini_api_key_here

# Processing
PUPPETEER_ENABLED=true

# App
PORT=3000
NODE_ENV=development

# Short Links
SHORT_LINK_BASE_URL=https://go.actionlayer.app
```

---

## 5.5 Health Check Audit

**`src/modules/health/`** (or wherever health endpoint lives)
- `GET /health` should check:
  - Database connection (Prisma ping)
  - Redis connection (BullMQ queue ping)
  - Return status of each dependency
- `GET /health/simple` returns `{ status: 'ok' }` only

---

## 5.6 Idempotency Verification

### Verify these are idempotent (calling twice returns same result, no error):
- `PATCH /steps/:id/complete` on already-completed step → 200 with current state
- `PATCH /steps/:id/uncomplete` on already-incomplete step → 200 with current state
- `PATCH /days/:id/complete` on already-completed day → 200
- `PATCH /days/:id/uncomplete` on already-incomplete day → 200
- `POST /enrollments` with same planId twice → 409 (already enrolled — not 500)

---

## Phase 5 Deliverables Checklist

```
[ ] Global exception filter handles all Prisma and JWT errors
[ ] All DTOs have complete validation decorators
[ ] All PATCH/DELETE endpoints verify ownership correctly
[ ] .env.example is complete and accurate
[ ] Health endpoint checks DB and Redis
[ ] All idempotent endpoints verified
[ ] Manual smoke test of all 58 endpoints against live DB
```

---

# PHASE 6 — Mobile App Integration Preparation

> **Goal:** Ensure backend is fully ready for the mobile app team to integrate. Create integration guide and Postman/Bruno collection.
>
> **Estimated time:** 2 days  
> **Prerequisite:** All phases complete

---

## 6.1 Postman / Bruno Collection

Create a complete API collection file with:
- All 58 endpoints grouped by module
- Environment variables: `BASE_URL`, `ACCESS_TOKEN`, `REFRESH_TOKEN`
- Pre-request scripts that automatically refresh token if 401 received
- Example request bodies for all POST/PATCH endpoints
- Example response bodies documented as comments

Export as both Postman collection JSON and Bruno collection for team use.

---

## 6.2 Mobile Integration Notes

Create `MOBILE_INTEGRATION.md` with:

### Auth flow for React Native
```
1. Register/Login → store accessToken + refreshToken in expo-secure-store
2. All requests → Authorization: Bearer {accessToken}
3. On 401 → call POST /customer/auth/refresh with refreshToken in cookie
   OR send refreshToken in body if cookie not available on mobile
4. Store new tokens
5. Logout → call POST /customer/auth/logout, delete tokens from SecureStore
```

### Share sheet integration
```
When URL is shared into app:
1. Call GET /items/check?url={normalized_url}
2. If exists: show duplicate bottom sheet
3. If not: call POST /items with source: "share_sheet"
4. Poll GET /items/{id} every 3 seconds until isProcessed: true
5. Update card UI when processed
```

### Deep link handling
```
app opens from go.actionlayer.app/s/{code}:
1. Extract code from URL
2. Call GET /shortlinks/{code} → get metadata
3. If authenticated: call POST /items/from-shortlink with code
4. Navigate to item detail screen

app opens from go.actionlayer.app/p/{code} (creator plan):
1. Extract code from URL
2. Call GET /creator-plans/by-share-code/{code}
3. If authenticated: call POST /enrollments with creatorPlanId
4. Navigate to plan enrollment screen
```

---

## Phase 6 Deliverables Checklist

```
[ ] Postman/Bruno collection exported and shared with team
[ ] MOBILE_INTEGRATION.md created with auth flow
[ ] Share sheet integration guide written
[ ] Deep link handling guide written
[ ] All environment variables documented for mobile team
```

---

# Summary — All Phases

| Phase | Description | Days | Prerequisite |
|---|---|---|---|
| Phase 1 | Backend hardening — wire role, isPlanRequired, counters, URL normalisation, Puppeteer | 3–5 | None |
| Phase 2 | Creator plan system — 4 new tables, 4 new modules, 20 new endpoints | 10–14 | Phase 1 |
| Phase 3 | AI enhancements — dead letter queue, dropout analysis | 4–6 | Phase 1 |
| Phase 4 | API documentation update | 1 | Phases 1–3 |
| Phase 5 | Pre-launch polish — errors, validation, ownership, env | 3–4 | Phases 1–4 |
| Phase 6 | Mobile integration prep — Postman collection, guides | 2 | All |
| **Total** | | **23–32 days** | |

---

*ActionLayer Backend — Development Phases v1.0 — May 2026*
