import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PlanStatus, Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import { CreatePlanDto } from './dtos/create-plan.dto';
import { GeneratedPlanDto } from './dtos/generated-plan.dto';
import { PlanPreviewRegenerateDto } from './dtos/plan-preview-regenerate.dto';
import { PlanPreviewResponseDto } from './dtos/plan-preview-response.dto';
import { PlanPreviewDto } from './dtos/plan-preview.dto';
import {
  PlanResponseDto,
  PlanStatusResponseDto,
} from './dtos/plan-response.dto';
import {
  PlanStatusUpdateValue,
  UpdatePlanStatusDto,
} from './dtos/update-plan-status.dto';
import { PrismaService } from '../../common/database/prisma.service';
import { ShortLinkAnalyticsService } from '../shortlinks/shortlink-analytics.service';

@Injectable()
export class PlansService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly shortLinkAnalyticsService: ShortLinkAnalyticsService,
  ) {}

  async preview(
    userId: string,
    dto: PlanPreviewDto,
  ): Promise<PlanPreviewResponseDto> {
    const item = await this.getOwnedSavedItem(userId, dto.savedItemId);
    const plan = await this.generatePlan(dto, item, null, null);
    return this.toPreviewResponse(plan, dto);
  }

  async regenerate(
    userId: string,
    dto: PlanPreviewRegenerateDto,
  ): Promise<PlanPreviewResponseDto> {
    const item = await this.getOwnedSavedItem(userId, dto.savedItemId);
    const plan = await this.generatePlan(
      dto,
      item,
      dto.previousPlan,
      dto.userFeedback ?? null,
    );
    return this.toPreviewResponse(plan, dto);
  }

  async createOrReplace(
    userId: string,
    dto: CreatePlanDto,
  ): Promise<PlanResponseDto> {
    const item = await this.getOwnedSavedItem(userId, dto.savedItemId);

    const normalized = this.validateGeneratedPlan(dto.plan);

    const plan = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.plan.findFirst({
        where: { savedItemId: dto.savedItemId },
        select: { id: true },
      });

      if (existing) {
        await tx.plan.delete({ where: { id: existing.id } });
      }

      const created = await tx.plan.create({
        data: {
          savedItemId: dto.savedItemId,
          userGoal: dto.userGoal,
          targetDays: dto.targetDays,
          dailyMinutes: dto.dailyMinutes,
          experienceLevel: dto.experienceLevel,
          extraContext: dto.extraContext ?? null,
          planTitle: normalized.planTitle,
          completionMilestone: normalized.completionMilestone,
          status: PlanStatus.NOT_STARTED,
          days: {
            create: normalized.days.map((d) => ({
              dayNumber: d.dayNumber,
              title: d.title,
              steps: {
                create: d.steps.map((s) => ({
                  title: s.title,
                  description: s.description,
                  estimatedMinutes: s.estimatedMinutes,
                })),
              },
            })),
          },
        },
        include: this.planInclude(),
      });

      await tx.savedItem.update({
        where: { id: dto.savedItemId },
        data: { status: 'IN_PROGRESS' },
      });

      // Increment short link plan count if associated with a short link
      if (item.shortLinkCode) {
        await this.shortLinkAnalyticsService.incrementPlanCount(item.shortLinkCode, tx);
      }

      return created;
    });

    return plan as unknown as PlanResponseDto;
  }

  async getOne(userId: string, planId: string): Promise<PlanResponseDto> {
    const plan = await this.prisma.plan.findFirst({
      where: {
        id: planId,
        savedItem: { userId },
      },
      include: this.planInclude(),
    });
    if (!plan) throw new NotFoundException('Plan not found');
    return plan as unknown as PlanResponseDto;
  }

  async updateStatus(
    userId: string,
    planId: string,
    dto: UpdatePlanStatusDto,
  ): Promise<PlanStatusResponseDto> {
    const plan = await this.prisma.plan.findFirst({
      where: { id: planId, savedItem: { userId } },
      select: { id: true, status: true, savedItemId: true },
    });
    if (!plan) throw new NotFoundException('Plan not found');

    if (
      dto.status === PlanStatusUpdateValue.PAUSED &&
      plan.status === PlanStatus.COMPLETED
    ) {
      throw new BadRequestException('Completed plans can only be restarted');
    }

    const updated = await this.prisma.plan.update({
      where: { id: planId },
      data: {
        status: dto.status as PlanStatus,
      },
      select: {
        id: true,
        status: true,
        updatedAt: true,
      },
    });

    if (updated.status === PlanStatus.IN_PROGRESS) {
      await this.prisma.savedItem.update({
        where: { id: plan.savedItemId },
        data: { status: 'IN_PROGRESS' },
      });
    }

    return updated;
  }

  async remove(userId: string, planId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const plan = await tx.plan.findFirst({
        where: { id: planId, savedItem: { userId } },
        select: { id: true, savedItemId: true },
      });
      if (!plan) throw new NotFoundException('Plan not found');

      await tx.plan.delete({ where: { id: plan.id } });
      await tx.savedItem.update({
        where: { id: plan.savedItemId },
        data: { status: 'UNREAD' },
      });
    });
  }

  private async getOwnedSavedItem(userId: string, savedItemId: string) {
    const item = await this.prisma.savedItem.findFirst({
      where: { id: savedItemId, userId },
      select: {
        id: true,
        title: true,
        description: true,
        contentType: true,
        originalUrl: true,
        shortLinkCode: true,
      },
    });
    if (!item) throw new NotFoundException('Saved item not found');
    return item;
  }

  private async generatePlan(
    input: PlanPreviewDto,
    item: {
      id: string;
      title: string | null;
      description: string | null;
      contentType: string;
      originalUrl: string;
    },
    previousPlan: GeneratedPlanDto | null,
    feedback: string | null,
  ): Promise<GeneratedPlanDto> {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new BadGatewayException('Gemini API key is not configured');
    }

    const prompt = [
      'Generate a valid JSON learning plan.',
      'Return only JSON, no markdown.',
      `savedItemTitle: ${item.title ?? ''}`,
      `savedItemDescription: ${item.description ?? ''}`,
      `savedItemType: ${item.contentType}`,
      `savedItemUrl: ${item.originalUrl}`,
      `userGoal: ${input.userGoal}`,
      `targetDays: ${input.targetDays}`,
      `dailyMinutes: ${input.dailyMinutes}`,
      `experienceLevel: ${input.experienceLevel}`,
      `extraContext: ${input.extraContext ?? ''}`,
      previousPlan ? `previousPlan: ${JSON.stringify(previousPlan)}` : '',
      feedback ? `feedback: ${feedback}` : '',
      'JSON shape: {"planTitle":"","completionMilestone":"","days":[{"dayNumber":1,"title":"","steps":[{"title":"","description":"","estimatedMinutes":10}]}]}',
    ]
      .filter(Boolean)
      .join('\n');

    const model =
      this.configService.get<string>('queue.geminiModel') ?? 'gemini-2.5-flash';
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.3, maxOutputTokens: 4096 },
        }),
      },
    );

    if (!resp.ok) {
      throw new BadGatewayException(
        `Gemini API error: ${resp.status} ${resp.statusText}`,
      );
    }

    const data = (await resp.json()) as any;
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text as
      | string
      | undefined;
    if (!text) {
      throw new BadGatewayException('Malformed Gemini response');
    }

    const parsed = this.parseJsonFromText(text);
    return this.validateGeneratedPlan(parsed);
  }

  private parseJsonFromText(text: string): unknown {
    try {
      return JSON.parse(text);
    } catch {
      const first = text.indexOf('{');
      const last = text.lastIndexOf('}');
      if (first < 0 || last <= first) {
        throw new BadGatewayException('Malformed Gemini response');
      }
      try {
        return JSON.parse(text.slice(first, last + 1));
      } catch {
        throw new BadGatewayException('Malformed Gemini response');
      }
    }
  }

  private validateGeneratedPlan(input: unknown): GeneratedPlanDto {
    const instance = plainToInstance(GeneratedPlanDto, input);
    const errors = validateSync(instance, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    if (errors.length > 0) {
      throw new BadGatewayException('Malformed Gemini response');
    }
    if (!instance.days?.length) {
      throw new BadGatewayException('Malformed Gemini response');
    }
    const anyMissingSteps = instance.days.some((d) => !d.steps?.length);
    if (anyMissingSteps) {
      throw new BadGatewayException('Malformed Gemini response');
    }
    return instance;
  }

  private toPreviewResponse(
    plan: GeneratedPlanDto,
    dto: PlanPreviewDto,
  ): PlanPreviewResponseDto {
    return {
      planTitle: plan.planTitle,
      completionMilestone: plan.completionMilestone,
      totalDays: plan.totalDays ?? dto.targetDays,
      estimatedMinutesPerDay: plan.estimatedMinutesPerDay ?? dto.dailyMinutes,
      days: plan.days,
    };
  }

  private planInclude(): Prisma.PlanInclude {
    return {
      days: {
        orderBy: { dayNumber: 'asc' },
        include: {
          steps: {
            orderBy: { createdAt: 'asc' },
          },
        },
      },
      // Present for CREATOR_ENROLLMENT plans; null for PERSONAL plans
      sourceCreatorPlan: {
        select: {
          id: true,
          title: true,
          shareCode: true,
          category: {
            select: { name: true, slug: true, icon: true },
          },
          creator: {
            select: { id: true, name: true },
          },
        },
      },
    };
  }
}
