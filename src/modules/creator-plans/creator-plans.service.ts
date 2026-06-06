import { randomBytes } from 'crypto';

import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CreatorPlanStatus,
  PlanAccessType,
  PlanVisibility,
  Prisma,
  UserRole,
} from '@prisma/client';

import { CreatorPlanOwnershipService } from './creator-plan-ownership.service';
import { CreateCreatorPlanDto } from './dtos/create-creator-plan.dto';
import { DiscoverCreatorPlansQueryDto } from './dtos/discover-creator-plans-query.dto';
import { UpdateCreatorPlanDto } from './dtos/update-creator-plan.dto';
import { PrismaService } from '../../common/database/prisma.service';

function generateShareCode(): string {
  return randomBytes(6).toString('base64url').slice(0, 8);
}

@Injectable()
export class CreatorPlansService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ownership: CreatorPlanOwnershipService,
  ) {}

  async create(creatorId: string, dto: CreateCreatorPlanDto) {
    await this.assertCreatorRole(creatorId);

    // Validate: PAID plans must have a price
    if (dto.accessType === PlanAccessType.PAID && !dto.price) {
      throw new BadRequestException('Price is required for paid plans');
    }

    // Validate: categoryId must exist if provided
    if (dto.categoryId) {
      const category = await this.prisma.category.findUnique({
        where: { id: dto.categoryId },
      });
      if (!category) {
        throw new NotFoundException('Category not found');
      }
    }

    const plan = await this.prisma.creatorPlan.create({
      data: {
        creatorId,
        title: dto.title,
        description: dto.description,
        coverImage: dto.coverImage ?? null,
        categoryId: dto.categoryId ?? null,
        difficulty: dto.difficulty,
        estimatedDays: dto.estimatedDays,
        dailyMinutes: dto.dailyMinutes,
        completionMilestone: dto.completionMilestone,
        visibility: dto.visibility ?? PlanVisibility.PUBLIC,
        accessType: dto.accessType ?? PlanAccessType.FREE,
        price: dto.accessType === PlanAccessType.PAID ? dto.price : null,
        enrollBy: dto.enrollBy ?? null,
        status: CreatorPlanStatus.DRAFT,
      },
      include: this.listInclude(),
    });

    return this.transformPlan(plan);
  }

  async findAll(creatorId: string) {
    const plans = await this.prisma.creatorPlan.findMany({
      where: { creatorId },
      orderBy: { createdAt: 'desc' },
      include: {
        category: { select: { id: true, name: true, slug: true, icon: true } },
        tags: { include: { tag: true } },
        days: {
          include: { _count: { select: { steps: true } } },
        },
        _count: { select: { days: true } },
      },
    });

    return plans.map((p) => this.toListSummary(p));
  }

  async findOne(id: string, creatorId: string) {
    const plan = await this.ownership.getOwnedPlan(id, creatorId, {
      category: { select: { id: true, name: true, slug: true, icon: true } },
      tags: { include: { tag: true } },
      days: {
        orderBy: { dayNumber: 'asc' as const },
        include: {
          steps: { orderBy: { createdAt: 'asc' as const } },
        },
      },
    });
    return this.transformPlan(plan);
  }

  async findByShareCode(shareCode: string) {
    const plan = await this.prisma.creatorPlan.findFirst({
      where: {
        shareCode,
        status: CreatorPlanStatus.PUBLISHED,
      },
      include: {
        category: { select: { id: true, name: true, slug: true, icon: true } },
        tags: { include: { tag: true } },
        days: {
          orderBy: { dayNumber: 'asc' as const },
          include: {
            steps: { orderBy: { createdAt: 'asc' as const } },
          },
        },
        creator: { select: { id: true, name: true } },
      },
    });
    if (!plan) {
      throw new NotFoundException('Creator plan not found');
    }
    return this.transformPlan(plan);
  }

  async update(id: string, creatorId: string, dto: UpdateCreatorPlanDto) {
    const plan = await this.ownership.getOwnedPlan(id, creatorId);

    if (plan.status === CreatorPlanStatus.PUBLISHED) {
      if (dto.estimatedDays !== undefined || dto.dailyMinutes !== undefined) {
        throw new BadRequestException(
          'Cannot change estimatedDays or dailyMinutes on a published plan',
        );
      }
    }

    // Validate: PAID plans must have a price
    if (dto.accessType === PlanAccessType.PAID && !dto.price) {
      throw new BadRequestException('Price is required for paid plans');
    }

    // Validate: categoryId must exist if provided
    if (dto.categoryId) {
      const category = await this.prisma.category.findUnique({
        where: { id: dto.categoryId },
      });
      if (!category) {
        throw new NotFoundException('Category not found');
      }
    }

    const updated = await this.prisma.creatorPlan.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.coverImage !== undefined ? { coverImage: dto.coverImage } : {}),
        ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId } : {}),
        ...(dto.difficulty !== undefined ? { difficulty: dto.difficulty } : {}),
        ...(dto.estimatedDays !== undefined
          ? { estimatedDays: dto.estimatedDays }
          : {}),
        ...(dto.dailyMinutes !== undefined
          ? { dailyMinutes: dto.dailyMinutes }
          : {}),
        ...(dto.completionMilestone !== undefined
          ? { completionMilestone: dto.completionMilestone }
          : {}),
        ...(dto.visibility !== undefined ? { visibility: dto.visibility } : {}),
        ...(dto.accessType !== undefined ? { accessType: dto.accessType } : {}),
        ...(dto.price !== undefined
          ? {
              price:
                (dto.accessType ?? plan.accessType) === PlanAccessType.PAID
                  ? dto.price
                  : null,
            }
          : {}),
        // enrollBy is now visibility-agnostic — any plan can have a deadline
        ...(dto.enrollBy !== undefined ? { enrollBy: dto.enrollBy } : {}),
      },
      include: this.listInclude(),
    });

    return this.transformPlan(updated);
  }

  async remove(id: string, creatorId: string): Promise<void> {
    const plan = await this.ownership.getOwnedPlan(id, creatorId);
    if (plan.status !== CreatorPlanStatus.DRAFT) {
      throw new BadRequestException(
        'Published plans cannot be deleted. Archive instead.',
      );
    }
    await this.prisma.creatorPlan.delete({ where: { id } });
  }

  async publish(id: string, creatorId: string) {
    await this.ownership.getOwnedPlan(id, creatorId);
    const plan = await this.prisma.creatorPlan.findFirst({
      where: { id, creatorId },
      include: {
        days: { include: { steps: true } },
      },
    });
    if (!plan) {
      throw new NotFoundException('Creator plan not found');
    }

    if (plan.status !== CreatorPlanStatus.DRAFT) {
      throw new BadRequestException('Only draft plans can be published');
    }

    if (!plan.days.length) {
      throw new BadRequestException(
        'Plan must have at least one day before publishing',
      );
    }

    const hasStep = plan.days.some((d) => d.steps.length > 0);
    if (!hasStep) {
      throw new BadRequestException(
        'Each published plan needs at least one day with one step',
      );
    }

    let shareCode = generateShareCode();
    for (let attempt = 0; attempt < 5; attempt++) {
      const existing = await this.prisma.creatorPlan.findUnique({
        where: { shareCode },
        select: { id: true },
      });
      if (!existing) break;
      shareCode = generateShareCode();
    }

    const published = await this.prisma.creatorPlan.update({
      where: { id },
      data: {
        status: CreatorPlanStatus.PUBLISHED,
        shareCode,
        publishedAt: new Date(),
      },
      include: {
        category: { select: { id: true, name: true, slug: true, icon: true } },
        tags: { include: { tag: true } },
        days: {
          orderBy: { dayNumber: 'asc' as const },
          include: { steps: { orderBy: { createdAt: 'asc' as const } } },
        },
      },
    });

    return this.transformPlan(published);
  }

  async archive(id: string, creatorId: string) {
    await this.ownership.getOwnedPlan(id, creatorId);
    const archived = await this.prisma.creatorPlan.update({
      where: { id },
      data: { status: CreatorPlanStatus.ARCHIVED },
      include: this.listInclude(),
    });
    return this.transformPlan(archived);
  }

  async getAnalytics(id: string, creatorId: string) {
    const plan = await this.prisma.creatorPlan.findFirst({
      where: { id, creatorId },
      include: {
        days: { orderBy: { dayNumber: 'asc' } },
      },
    });
    if (!plan) {
      throw new NotFoundException('Creator plan not found');
    }

    const enrollCount = plan.enrollCount;
    const completeCount = plan.completeCount;
    const completionRate =
      enrollCount > 0
        ? Math.round((completeCount / enrollCount) * 1000) / 10
        : 0;

    const enrollments = await this.prisma.enrollment.findMany({
      where: { creatorPlanId: id, planId: { not: null } },
      select: { planId: true },
    });
    const planIds = enrollments
      .map((e) => e.planId)
      .filter((pid): pid is string => pid !== null);

    const dayAnalytics = await Promise.all(
      plan.days.map(async (creatorDay) => {
        if (!planIds.length) {
          return {
            dayNumber: creatorDay.dayNumber,
            title: creatorDay.title,
            completionRate: 0,
            dropoutRate: 100,
          };
        }

        const planDays = await this.prisma.planDay.findMany({
          where: {
            planId: { in: planIds },
            dayNumber: creatorDay.dayNumber,
          },
          include: {
            steps: { select: { isCompleted: true } },
          },
        });

        let totalSteps = 0;
        let completedSteps = 0;
        for (const pd of planDays) {
          totalSteps += pd.steps.length;
          completedSteps += pd.steps.filter((s) => s.isCompleted).length;
        }

        const rate =
          totalSteps > 0
            ? Math.round((completedSteps / totalSteps) * 1000) / 10
            : 0;

        return {
          dayNumber: creatorDay.dayNumber,
          title: creatorDay.title,
          completionRate: rate,
          dropoutRate: Math.round((100 - rate) * 10) / 10,
        };
      }),
    );

    return {
      enrollCount,
      completeCount,
      completionRate,
      days: dayAnalytics,
    };
  }

  async discover(query: DiscoverCreatorPlansQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.CreatorPlanWhereInput = {
      status: CreatorPlanStatus.PUBLISHED,
      visibility: PlanVisibility.PUBLIC, // RESTRICTED plans never appear in discover feed
    };

    // Filter by category slug
    if (query.categorySlug) {
      const category = await this.prisma.category.findUnique({
        where: { slug: query.categorySlug },
      });
      if (category) {
        where.categoryId = category.id;
      }
    }

    // Filter by tag name
    if (query.tag) {
      where.tags = {
        some: {
          tag: { name: query.tag.toLowerCase().trim() },
        },
      };
    }

    // Filter by difficulty
    if (query.difficulty) {
      where.difficulty = query.difficulty;
    }

    // Filter by access type
    if (query.accessType) {
      where.accessType = query.accessType;
    }

    // Filter by search
    if (query.search) {
      where.title = { contains: query.search, mode: 'insensitive' };
    }

    // Build orderBy
    const orderBy: Prisma.CreatorPlanOrderByWithRelationInput =
      query.sortBy === 'newest'
        ? { publishedAt: 'desc' }
        : query.sortBy === 'completionRate'
          ? { completeCount: 'desc' } // proxy — Prisma cannot sort by computed field
          : { enrollCount: 'desc' };

    const [items, total] = await Promise.all([
      this.prisma.creatorPlan.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        include: {
          category: {
            select: { id: true, name: true, slug: true, icon: true },
          },
          tags: { include: { tag: true } },
          creator: { select: { id: true, name: true } },
        },
      }),
      this.prisma.creatorPlan.count({ where }),
    ]);

    return {
      items: items.map((item) => ({
        ...this.transformPlan(item),
        completionRate:
          item.enrollCount > 0
            ? Math.round((item.completeCount / item.enrollCount) * 1000) / 10
            : 0,
      })),
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 0,
    };
  }

  async setTags(planId: string, creatorId: string, tagNames: string[]) {
    // Verify ownership
    const plan = await this.prisma.creatorPlan.findUnique({
      where: { id: planId },
    });

    if (!plan) throw new NotFoundException('Plan not found');
    if (plan.creatorId !== creatorId) throw new ForbiddenException();

    // Normalize: lowercase and trim
    const normalized = tagNames
      .map((t) => t.toLowerCase().trim())
      .filter(Boolean);

    // Upsert each tag in the Tag table
    const tags = await Promise.all(
      normalized.map((name) =>
        this.prisma.tag.upsert({
          where: { name },
          create: { name },
          update: {},
        }),
      ),
    );

    // Replace all tag links atomically
    await this.prisma.$transaction([
      this.prisma.creatorPlanTag.deleteMany({
        where: { creatorPlanId: planId },
      }),
      this.prisma.creatorPlanTag.createMany({
        data: tags.map((tag) => ({ creatorPlanId: planId, tagId: tag.id })),
      }),
    ]);

    return { tags: normalized };
  }

  // ─── Private helpers ─────────────────────────────────────────────────────────

  private async assertCreatorRole(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });
    if (!user || user.role !== UserRole.CREATOR) {
      throw new ForbiddenException('Creator role required');
    }
  }

  /** Include block shared by create / update / archive */
  private listInclude(): Prisma.CreatorPlanInclude {
    return {
      category: { select: { id: true, name: true, slug: true, icon: true } },
      tags: { include: { tag: true } },
      days: {
        orderBy: { dayNumber: 'asc' as const },
        include: { steps: { orderBy: { createdAt: 'asc' as const } } },
      },
    };
  }

  /** Transform raw Prisma plan shape → clean API response shape */
  private transformPlan(plan: any) {
    return {
      ...plan,
      tags: plan.tags?.map((pt: any) => pt.tag.name) ?? [],
      category: plan.category ?? null,
    };
  }

  private toListSummary(
    plan: Prisma.CreatorPlanGetPayload<{
      include: {
        category: { select: { id: true; name: true; slug: true; icon: true } };
        tags: { include: { tag: true } };
        days: { include: { _count: { select: { steps: true } } } };
        _count: { select: { days: true } };
      };
    }>,
  ) {
    const stepCount = plan.days.reduce((sum, d) => sum + d._count.steps, 0);
    const { days: _days, _count, ...rest } = plan;
    return {
      ...this.transformPlan(rest),
      dayCount: _count.days,
      stepCount,
    };
  }
}
