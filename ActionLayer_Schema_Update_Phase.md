# ActionLayer — Schema Update Implementation Phase
## Category, Tags, Access Control & Module Changes

> This phase covers all code changes required after the schema update.
> Every file change is listed explicitly. Nothing is assumed.

---

## Prerequisites

Before starting this phase:
- [ ] Schema migration has been run successfully
- [ ] `npx prisma generate` has been run
- [ ] `npx prisma studio` confirms new tables exist:
  - `category`
  - `tag`
  - `creator_plan_tag`
- [ ] `sourceCreatorPlanId` column exists on `plan` table
- [ ] `accessType`, `price`, `categoryId`, `dropoutAnalysis`,
      `dropoutAnalyzedAt` columns exist on `creator_plan` table
- [ ] `PlanVisibility.PRIVATE` replaced with `RESTRICTED`
- [ ] `PlanVisibility.TIMED` removed
- [ ] `PlanAccessType` enum exists

---

## Seed File — Run Before Everything Else

### File to create: `prisma/seed.ts`

```typescript
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const categories = [
    { name: 'Fitness',     slug: 'fitness',     icon: '💪' },
    { name: 'Coding',      slug: 'coding',      icon: '💻' },
    { name: 'Business',    slug: 'business',    icon: '📈' },
    { name: 'Finance',     slug: 'finance',     icon: '💰' },
    { name: 'Language',    slug: 'language',    icon: '🗣️' },
    { name: 'Cooking',     slug: 'cooking',     icon: '🍳' },
    { name: 'Design',      slug: 'design',      icon: '🎨' },
    { name: 'Mindset',     slug: 'mindset',     icon: '🧠' },
    { name: 'Marketing',   slug: 'marketing',   icon: '📣' },
    { name: 'Photography', slug: 'photography', icon: '📷' },
  ];

  for (const cat of categories) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      create: cat,
      update: { name: cat.name, icon: cat.icon },
    });
  }

  console.log('Categories seeded successfully');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
```

### Update `package.json`
Add inside the `"prisma"` key (create it if missing):
```json
{
  "prisma": {
    "seed": "ts-node prisma/seed.ts"
  }
}
```

### Run seed
```bash
npx prisma db seed
```

### Verify
```bash
# Should return 10 category rows
npx prisma studio
# Check category table has 10 rows
```

---

---

# CHANGE 1 — creator-plans.service.ts

---

## 1.1 Update DTOs First

### File: `src/modules/creator-plans/dto/create-creator-plan.dto.ts`

**Remove:**
```typescript
category?: string;
```

**Add:**
```typescript
import { IsUUID, IsOptional, IsEnum, IsDecimal } from 'class-validator';
import { PlanVisibility, PlanAccessType } from '@prisma/client';

@IsOptional()
@IsString()
categoryId?: string;   // cuid of a Category record

@IsOptional()
@IsEnum(PlanVisibility)
visibility?: PlanVisibility;  // PUBLIC or RESTRICTED (was PUBLIC/PRIVATE/TIMED)

@IsOptional()
@IsEnum(PlanAccessType)
accessType?: PlanAccessType;  // FREE or PAID

@IsOptional()
price?: number;   // required if accessType is PAID — validate in service
```

**Remove from enum validation (if present):**
- Any reference to `PRIVATE` or `TIMED` in PlanVisibility
- Update to only accept `PUBLIC` and `RESTRICTED`

---

### File: `src/modules/creator-plans/dto/update-creator-plan.dto.ts`

Same changes as create DTO — all fields optional via `PartialType`.

**Also add validation note:**
```typescript
// Note: estimatedDays and dailyMinutes cannot be changed
// on PUBLISHED plans — enforced in service layer, not DTO
```

---

### New file: `src/modules/creator-plans/dto/set-tags.dto.ts`

```typescript
import { IsArray, IsString, ArrayMaxSize, ArrayMinSize } from 'class-validator';

export class SetTagsDto {
  @IsArray()
  @ArrayMinSize(0)
  @ArrayMaxSize(10)          // max 10 tags per plan
  @IsString({ each: true })
  tags: string[];            // array of tag name strings e.g. ["nestjs", "beginner"]
}
```

---

### New file: `src/modules/creator-plans/dto/discover-query.dto.ts`

```typescript
import { IsOptional, IsString, IsEnum, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import { PlanAccessType } from '@prisma/client';

export class DiscoverQueryDto {
  @IsOptional()
  @IsString()
  categorySlug?: string;     // filter by category slug e.g. "fitness"

  @IsOptional()
  @IsString()
  tag?: string;              // filter by tag name

  @IsOptional()
  @IsString()
  difficulty?: string;       // "Beginner" | "Intermediate" | "Advanced"

  @IsOptional()
  @IsString()
  search?: string;           // search plan titles

  @IsOptional()
  @IsEnum(PlanAccessType)
  accessType?: PlanAccessType;  // FREE or PAID

  @IsOptional()
  @IsString()
  sortBy?: 'enrollCount' | 'newest' | 'completionRate';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 20;
}
```

---

## 1.2 Update Service Methods

### File: `src/modules/creator-plans/creator-plans.service.ts`

---

### Method: `create(creatorId, dto)`

**Find this line (approximately):**
```typescript
data: {
  creatorId,
  title: dto.title,
  category: dto.category,   // ← REMOVE THIS LINE
  ...
}
```

**Replace with:**
```typescript
data: {
  creatorId,
  title: dto.title,
  description: dto.description,
  coverImage: dto.coverImage,
  categoryId: dto.categoryId ?? null,   // FK instead of string
  difficulty: dto.difficulty,
  estimatedDays: dto.estimatedDays,
  dailyMinutes: dto.dailyMinutes,
  completionMilestone: dto.completionMilestone,
  visibility: dto.visibility ?? 'PUBLIC',
  accessType: dto.accessType ?? 'FREE',
  price: dto.accessType === 'PAID' ? dto.price : null,
  enrollBy: dto.enrollBy ?? null,
}
```

**Add validation before create:**
```typescript
// Validate: PAID plans must have a price
if (dto.accessType === 'PAID' && !dto.price) {
  throw new BadRequestException('Price is required for paid plans');
}

// Validate: categoryId must exist if provided
if (dto.categoryId) {
  const category = await this.prisma.category.findUnique({
    where: { id: dto.categoryId }
  });
  if (!category) {
    throw new NotFoundException('Category not found');
  }
}
```

---

### Method: `findOne(id, creatorId)`

**Find the Prisma query and update the `include` block:**

```typescript
const plan = await this.prisma.creatorPlan.findUnique({
  where: { id },
  include: {
    category: true,                          // ← ADD
    tags: {                                  // ← ADD
      include: {
        tag: true
      }
    },
    days: {
      orderBy: { dayNumber: 'asc' },
      include: {
        steps: {
          orderBy: { createdAt: 'asc' }
        }
      }
    }
  }
});
```

**After fetching, transform tags for cleaner response:**
```typescript
// Transform tags from join table shape to simple array
const transformed = {
  ...plan,
  tags: plan.tags.map(pt => pt.tag.name),  // ["nestjs", "beginner"]
  category: plan.category                   // { id, name, slug, icon }
};
return transformed;
```

---

### Method: `update(id, creatorId, dto)`

**Find the Prisma update call and change:**

```typescript
// REMOVE
category: dto.category,

// ADD
...(dto.categoryId !== undefined && { categoryId: dto.categoryId }),
...(dto.accessType !== undefined && { accessType: dto.accessType }),
...(dto.price !== undefined && {
  price: dto.accessType === 'PAID' ? dto.price : null
}),
```

**Add guard for published plan restrictions:**
```typescript
if (plan.status === 'PUBLISHED') {
  if (dto.estimatedDays || dto.dailyMinutes) {
    throw new BadRequestException(
      'Cannot change estimatedDays or dailyMinutes on a published plan. Archive and recreate instead.'
    );
  }
}
```

---

### Method: `discover(filters: DiscoverQueryDto)`

**Replace the existing discover query with:**

```typescript
async discover(filters: DiscoverQueryDto) {
  const page = filters.page ?? 1;
  const limit = filters.limit ?? 20;
  const skip = (page - 1) * limit;

  // Build where clause
  const where: any = {
    status: 'PUBLISHED',
    visibility: 'PUBLIC',   // RESTRICTED plans never appear in feed
  };

  // Filter by category slug
  if (filters.categorySlug) {
    const category = await this.prisma.category.findUnique({
      where: { slug: filters.categorySlug }
    });
    if (category) {
      where.categoryId = category.id;
    }
  }

  // Filter by tag
  if (filters.tag) {
    where.tags = {
      some: {
        tag: { name: filters.tag.toLowerCase() }
      }
    };
  }

  // Filter by difficulty
  if (filters.difficulty) {
    where.difficulty = filters.difficulty;
  }

  // Filter by access type
  if (filters.accessType) {
    where.accessType = filters.accessType;
  }

  // Filter by search
  if (filters.search) {
    where.title = {
      contains: filters.search,
      mode: 'insensitive'
    };
  }

  // Build orderBy
  let orderBy: any = { enrollCount: 'desc' };  // default
  if (filters.sortBy === 'newest') {
    orderBy = { publishedAt: 'desc' };
  } else if (filters.sortBy === 'completionRate') {
    // Computed field — sort by completeCount / enrollCount
    // Prisma does not support computed sort natively
    // Use enrollCount as proxy for now — improve in V2
    orderBy = { completeCount: 'desc' };
  }

  const [plans, total] = await this.prisma.$transaction([
    this.prisma.creatorPlan.findMany({
      where,
      skip,
      take: limit,
      orderBy,
      include: {
        category: true,
        tags: { include: { tag: true } },
        creator: { select: { id: true, name: true } }
      }
    }),
    this.prisma.creatorPlan.count({ where })
  ]);

  return {
    plans: plans.map(p => ({
      ...p,
      tags: p.tags.map(pt => pt.tag.name),
      completionRate: p.enrollCount > 0
        ? Math.round((p.completeCount / p.enrollCount) * 100)
        : 0
    })),
    total,
    page,
    totalPages: Math.ceil(total / limit)
  };
}
```

---

### NEW Method: `setTags(planId, creatorId, tagNames: string[])`

**Add this entire method:**

```typescript
async setTags(planId: string, creatorId: string, tagNames: string[]) {
  // Verify ownership
  const plan = await this.prisma.creatorPlan.findUnique({
    where: { id: planId }
  });

  if (!plan) throw new NotFoundException('Plan not found');
  if (plan.creatorId !== creatorId) throw new ForbiddenException();

  // Normalize tag names — lowercase, trim whitespace
  const normalized = tagNames.map(t => t.toLowerCase().trim());

  // Upsert each tag in Tag table
  const tags = await Promise.all(
    normalized.map(name =>
      this.prisma.tag.upsert({
        where: { name },
        create: { name },
        update: {}
      })
    )
  );

  // Replace all existing tag links in a transaction
  await this.prisma.$transaction([
    // Delete existing links
    this.prisma.creatorPlanTag.deleteMany({
      where: { creatorPlanId: planId }
    }),
    // Create new links
    this.prisma.creatorPlanTag.createMany({
      data: tags.map(tag => ({
        creatorPlanId: planId,
        tagId: tag.id
      }))
    })
  ]);

  return { tags: normalized };
}
```

---

## 1.3 Update Controller

### File: `src/modules/creator-plans/creator-plans.controller.ts`

**Add new route for tags — must be before `/:id` route:**

```typescript
// Import SetTagsDto
import { SetTagsDto } from './dto/set-tags.dto';

// Add route — position matters — place before @Get(':id')
@Post(':id/tags')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('CREATOR')
@HttpCode(200)
async setTags(
  @Param('id') id: string,
  @Body() dto: SetTagsDto,
  @Request() req,
) {
  return this.creatorPlansService.setTags(id, req.user.id, dto.tags);
}
```

**Update discover route to accept query params:**

```typescript
import { DiscoverQueryDto } from './dto/discover-query.dto';

@Get('discover')
async discover(@Query() query: DiscoverQueryDto) {
  return this.creatorPlansService.discover(query);
}
```

**Route order in controller (top to bottom — critical):**
```typescript
@Post()              // create
@Get('discover')     // ← must be BEFORE @Get(':id')
@Get()               // list my plans
@Get(':id')          // get single plan
@Patch(':id')        // update plan
@Delete(':id')       // delete plan
@Post(':id/publish') // publish
@Post(':id/archive') // archive
@Post(':id/tags')    // set tags ← must be BEFORE @Get(':id/analytics')
@Get(':id/analytics')// analytics
```

---

---

# CHANGE 2 — enrollments.service.ts

---

### File: `src/modules/enrollments/enrollments.service.ts`

### Method: `enroll(userId, dto)`

**Find the section where Plan is created during enrollment.**

**Add `sourceCreatorPlanId` and `planType` to the Plan creation:**

```typescript
// Inside the Prisma transaction — when creating the Plan copy

const plan = await tx.plan.create({
  data: {
    savedItemId: savedItem.id,
    planType: 'CREATOR_ENROLLMENT',          // ← ADD
    sourceCreatorPlanId: creatorPlan.id,     // ← ADD — which creator plan this came from

    // These fields are required by Plan model
    // For creator enrollment copies, fill with sensible defaults
    userGoal: `Complete ${creatorPlan.title}`,
    targetDays: creatorPlan.estimatedDays,
    dailyMinutes: creatorPlan.dailyMinutes,
    experienceLevel: 'Not specified',
    planTitle: creatorPlan.title,
    completionMilestone: creatorPlan.completionMilestone ?? `Finish ${creatorPlan.title}`,

    status: 'NOT_STARTED',
  }
});
```

**Verify the SavedItem created during enrollment sets:**
```typescript
const savedItem = await tx.savedItem.create({
  data: {
    userId,
    originalUrl: `https://go.actionlayer.app/p/${creatorPlan.shareCode}`,
    title: creatorPlan.title,
    description: creatorPlan.description,
    thumbnailUrl: creatorPlan.coverImage,
    contentType: 'PLAYLIST',
    source: 'creator_plan_enrollment',
    isProcessed: true,
    isPlanRequired: true,                    // ← verify this is set
  }
});
```

---

---

# CHANGE 3 — plans.service.ts

---

### File: `src/modules/plans/plans.service.ts`

### Method: `findOne(id, userId)` or equivalent

**Find the Prisma query for getting a single plan.**

**Add conditional include for creator enrollment plans:**

```typescript
const plan = await this.prisma.plan.findUnique({
  where: { id },
  include: {
    days: {
      orderBy: { dayNumber: 'asc' },
      include: {
        steps: {
          orderBy: { createdAt: 'asc' }
        }
      }
    },
    // Include source creator plan info if this is an enrollment
    sourceCreatorPlan: plan?.planType === 'CREATOR_ENROLLMENT'
      ? {
          select: {
            id: true,
            title: true,
            category: true,
            creator: {
              select: { id: true, name: true }
            }
          }
        }
      : false,
    enrollment: true   // include enrollment record if exists
  }
});
```

**Problem:** You cannot conditionally include based on the plan data before fetching. Use this approach instead:

```typescript
// Always include sourceCreatorPlan — null for PERSONAL plans
const plan = await this.prisma.plan.findUnique({
  where: { id },
  include: {
    days: {
      orderBy: { dayNumber: 'asc' },
      include: {
        steps: { orderBy: { createdAt: 'asc' } }
      }
    },
    sourceCreatorPlan: {          // ← ADD — will be null for PERSONAL plans
      select: {
        id: true,
        title: true,
        shareCode: true,
        category: {
          select: { name: true, slug: true, icon: true }
        },
        creator: {
          select: { id: true, name: true }
        }
      }
    }
  }
});
```

**Response will now include for CREATOR_ENROLLMENT plans:**
```json
{
  "id": "clxplan1",
  "planType": "CREATOR_ENROLLMENT",
  "planTitle": "4 Week Developer Roadmap",
  "sourceCreatorPlan": {
    "id": "clxcreatorplan1",
    "title": "4 Week Developer Roadmap",
    "shareCode": "abc12345",
    "category": { "name": "Coding", "slug": "coding", "icon": "💻" },
    "creator": { "id": "clxcreator1", "name": "Arjun Dev" }
  }
}
```

**And for PERSONAL plans:**
```json
{
  "id": "clxplan2",
  "planType": "PERSONAL",
  "planTitle": "My NestJS Learning Plan",
  "sourceCreatorPlan": null
}
```

---

---

# CHANGE 4 — New Categories Module

---

### New directory structure:
```
src/modules/categories/
├── categories.module.ts
├── categories.controller.ts
└── categories.service.ts
```

### `categories.service.ts`

```typescript
@Injectable()
export class CategoriesService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    return this.prisma.category.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        slug: true,
        icon: true,
        _count: {
          select: {
            creatorPlans: {
              where: {
                status: 'PUBLISHED',
                visibility: 'PUBLIC'
              }
            }
          }
        }
      }
    });
  }

  async findOne(slug: string) {
    const category = await this.prisma.category.findUnique({
      where: { slug }
    });
    if (!category) throw new NotFoundException('Category not found');
    return category;
  }
}
```

### `categories.controller.ts`

```typescript
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  // Public endpoint — no auth required
  @Get()
  findAll() {
    return this.categoriesService.findAll();
  }

  @Get(':slug')
  findOne(@Param('slug') slug: string) {
    return this.categoriesService.findOne(slug);
  }
}
```

### `categories.module.ts`

```typescript
@Module({
  imports: [PrismaModule],
  controllers: [CategoriesController],
  providers: [CategoriesService],
  exports: [CategoriesService],
})
export class CategoriesModule {}
```

### Register in AppModule

```typescript
// src/app.module.ts
import { CategoriesModule } from './modules/categories/categories.module';

@Module({
  imports: [
    // ... existing imports
    CategoriesModule,   // ← ADD
  ]
})
```

### Response shape for `GET /categories`:
```json
{
  "data": [
    {
      "id": "clxcat1",
      "name": "Coding",
      "slug": "coding",
      "icon": "💻",
      "_count": { "creatorPlans": 47 }
    },
    {
      "id": "clxcat2",
      "name": "Fitness",
      "slug": "fitness",
      "icon": "💪",
      "_count": { "creatorPlans": 83 }
    }
  ]
}
```

---

---

# CHANGE 5 — Tags Search Endpoint

---

### Add to a new tags module or add to categories module

### New directory structure (minimal):
```
src/modules/tags/
├── tags.module.ts
├── tags.controller.ts
└── tags.service.ts
```

### `tags.service.ts`

```typescript
@Injectable()
export class TagsService {
  constructor(private prisma: PrismaService) {}

  async search(query: string) {
    if (!query || query.trim().length < 1) return { tags: [] };

    const tags = await this.prisma.tag.findMany({
      where: {
        name: {
          contains: query.toLowerCase().trim(),
          mode: 'insensitive'
        }
      },
      take: 10,   // max 10 autocomplete suggestions
      orderBy: {
        plans: {   // sort by usage — most used tags first
          _count: 'desc'
        }
      },
      select: {
        id: true,
        name: true,
        _count: {
          select: { plans: true }
        }
      }
    });

    return { tags };
  }
}
```

### `tags.controller.ts`

```typescript
@Controller('tags')
export class TagsController {
  constructor(private readonly tagsService: TagsService) {}

  // Public — used for plan builder autocomplete
  @Get('search')
  search(@Query('q') query: string) {
    return this.tagsService.search(query);
  }
}
```

### Register in AppModule
```typescript
import { TagsModule } from './modules/tags/tags.module';

// Add to imports array
TagsModule,
```

### Response for `GET /tags/search?q=nest`:
```json
{
  "data": {
    "tags": [
      { "id": "clxtag1", "name": "nestjs", "_count": { "plans": 12 } },
      { "id": "clxtag2", "name": "nestjs-auth", "_count": { "plans": 3 } }
    ]
  }
}
```

---

---

# Full Test Checklist

### Categories
- [ ] `GET /categories` returns all 10 seeded categories with plan counts
- [ ] `GET /categories/coding` returns the coding category
- [ ] `GET /categories/nonexistent` returns 404
- [ ] Plan count in response only counts PUBLISHED + PUBLIC plans

### Tags
- [ ] `GET /tags/search?q=nest` returns tags containing "nest"
- [ ] `GET /tags/search?q=` returns empty array (no query)
- [ ] Results sorted by usage count descending
- [ ] Max 10 results returned

### Creator Plans — setTags
- [ ] `POST /creator-plans/:id/tags` with `["nestjs", "beginner"]` → 200
- [ ] Tags created in Tag table if they do not exist
- [ ] Existing tags reused if they already exist (no duplicates in Tag table)
- [ ] Second call replaces tags — does not append
- [ ] Non-owner calling setTags → 403
- [ ] Tags returned as simple string array in plan responses

### Creator Plans — create with categoryId
- [ ] Create plan with valid `categoryId` → 201 with category object in response
- [ ] Create plan with invalid `categoryId` → 404
- [ ] Create plan with no `categoryId` → 201, `category: null`
- [ ] Create PAID plan without `price` → 400
- [ ] Create PAID plan with `price: 29.99` → 201

### Creator Plans — discover with filters
- [ ] `GET /creator-plans/discover` returns only PUBLIC + PUBLISHED plans
- [ ] RESTRICTED plans never appear in discover
- [ ] `?categorySlug=coding` filters correctly
- [ ] `?tag=nestjs` filters correctly
- [ ] `?accessType=FREE` filters correctly
- [ ] `?search=nestjs` does case-insensitive title search
- [ ] `?sortBy=newest` sorts by publishedAt descending
- [ ] Pagination works — `?page=2&limit=5`

### Enrollments — sourceCreatorPlanId
- [ ] Enroll in creator plan → Plan copy has `planType: "CREATOR_ENROLLMENT"`
- [ ] Plan copy has `sourceCreatorPlanId` set to correct creator plan id
- [ ] `GET /plans/:id` on enrollment copy returns `sourceCreatorPlan` object
- [ ] `GET /plans/:id` on personal plan returns `sourceCreatorPlan: null`

### Plans — sourceCreatorPlan in response
- [ ] Personal plan response has `sourceCreatorPlan: null`
- [ ] Creator enrollment plan response has `sourceCreatorPlan` with title and creator name
- [ ] Creator name shows correctly in sourceCreatorPlan

---

---

# New Endpoints Summary

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/categories` | Public | All seeded categories with plan counts |
| `GET` | `/categories/:slug` | Public | Single category by slug |
| `GET` | `/tags/search?q=` | Public | Tag autocomplete search |
| `POST` | `/creator-plans/:id/tags` | CREATOR | Set/replace tags on a plan |

---

# Files Changed Summary

| File | Type | Change |
|---|---|---|
| `prisma/seed.ts` | New | Seed 10 categories |
| `package.json` | Modified | Add prisma seed script |
| `create-creator-plan.dto.ts` | Modified | categoryId replaces category string, add accessType and price |
| `update-creator-plan.dto.ts` | Modified | Same as create DTO |
| `set-tags.dto.ts` | New | DTO for tag names array |
| `discover-query.dto.ts` | New | Query params for discover feed |
| `creator-plans.service.ts` | Modified | create, findOne, update, discover methods + new setTags method |
| `creator-plans.controller.ts` | Modified | New tags route, updated discover route, fix route order |
| `enrollments.service.ts` | Modified | Set sourceCreatorPlanId and planType on Plan copy |
| `plans.service.ts` | Modified | Include sourceCreatorPlan in findOne response |
| `categories.module.ts` | New | Categories module |
| `categories.service.ts` | New | findAll and findOne methods |
| `categories.controller.ts` | New | GET /categories and GET /categories/:slug |
| `tags.module.ts` | New | Tags module |
| `tags.service.ts` | New | search method |
| `tags.controller.ts` | New | GET /tags/search |
| `app.module.ts` | Modified | Import CategoriesModule and TagsModule |

---

*ActionLayer — Schema Update Phase — May 2026*
