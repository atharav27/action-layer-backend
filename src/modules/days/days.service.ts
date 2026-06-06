import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PlanStatus } from '@prisma/client';

import {
  CompleteDayResponseDto,
  DayDetailResponseDto,
  UncompleteDayResponseDto,
} from './dtos/day-response.dto';
import { CreatorPlanCompletionService } from '../../common/creator-plan/creator-plan-completion.service';
import { PrismaService } from '../../common/database/prisma.service';
import { ShortLinkAnalyticsService } from '../shortlinks/shortlink-analytics.service';

type OwnedDay = {
  id: string;
  dayNumber: number;
  title: string;
  isCompleted: boolean;
  completedAt: Date | null;
  planId: string;
  plan: {
    id: string;
    status: PlanStatus;
    savedItemId: string;
    savedItem: {
      userId: string;
      status: string;
      shortLinkCode: string | null;
    };
  };
  steps: Array<{
    id: string;
    isCompleted: boolean;
    completedAt: Date | null;
    title: string;
    description: string;
    estimatedMinutes: number;
    userNote: string | null;
  }>;
};

@Injectable()
export class DaysService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly shortLinkAnalyticsService: ShortLinkAnalyticsService,
    private readonly creatorPlanCompletionService: CreatorPlanCompletionService,
  ) {}

  async getOne(userId: string, dayId: string): Promise<DayDetailResponseDto> {
    const day = await this.getDayForOwnershipCheck(dayId);
    this.assertOwnership(day, userId);
    return {
      id: day.id,
      dayNumber: day.dayNumber,
      title: day.title,
      isCompleted: day.isCompleted,
      completedAt: day.completedAt,
      steps: day.steps,
    };
  }

  async complete(
    userId: string,
    dayId: string,
  ): Promise<CompleteDayResponseDto> {
    return this.prisma.$transaction(async (tx) => {
      const day = await this.getDayForOwnershipCheck(dayId, tx as any);
      this.assertOwnership(day, userId);

      if (day.isCompleted) {
        return {
          id: day.id,
          isCompleted: day.isCompleted,
          completedAt: day.completedAt,
          planCompleted: day.plan.status === PlanStatus.COMPLETED,
        };
      }

      const now = new Date();
      const updatedDay = await tx.planDay.update({
        where: { id: dayId },
        data: { isCompleted: true, completedAt: now },
        select: {
          id: true,
          isCompleted: true,
          completedAt: true,
          planId: true,
        },
      });

      await tx.planStep.updateMany({
        where: { planDayId: dayId },
        data: { isCompleted: true, completedAt: now },
      });

      const planDays = await tx.planDay.findMany({
        where: { planId: updatedDay.planId },
        select: { isCompleted: true },
      });
      const planCompleted =
        planDays.length > 0 && planDays.every((d) => d.isCompleted);

      if (planCompleted && day.plan.status !== PlanStatus.COMPLETED) {
        await tx.plan.update({
          where: { id: updatedDay.planId },
          data: { status: PlanStatus.COMPLETED, completedAt: now },
        });
        await tx.savedItem.update({
          where: { id: day.plan.savedItemId },
          data: { status: 'COMPLETED' },
        });

        if (day.plan.savedItem.shortLinkCode) {
          await this.shortLinkAnalyticsService.incrementCompleteCount(
            day.plan.savedItem.shortLinkCode,
            tx,
          );
        }

        await this.creatorPlanCompletionService.onPlanCompleted(
          updatedDay.planId,
          tx,
        );
      }

      return {
        id: updatedDay.id,
        isCompleted: updatedDay.isCompleted,
        completedAt: updatedDay.completedAt,
        planCompleted,
      };
    });
  }

  async uncomplete(
    userId: string,
    dayId: string,
  ): Promise<UncompleteDayResponseDto> {
    return this.prisma.$transaction(async (tx) => {
      const day = await this.getDayForOwnershipCheck(dayId, tx as any);
      this.assertOwnership(day, userId);

      if (!day.isCompleted) {
        return {
          id: day.id,
          isCompleted: day.isCompleted,
          completedAt: day.completedAt,
          planReverted: day.plan.status !== PlanStatus.IN_PROGRESS,
        };
      }

      const updatedDay = await tx.planDay.update({
        where: { id: dayId },
        data: { isCompleted: false, completedAt: null },
        select: {
          id: true,
          isCompleted: true,
          completedAt: true,
          planId: true,
        },
      });

      await tx.planStep.updateMany({
        where: { planDayId: dayId },
        data: { isCompleted: false, completedAt: null },
      });

      const planReverted = day.plan.status !== PlanStatus.IN_PROGRESS;
      if (planReverted) {
        await tx.plan.update({
          where: { id: updatedDay.planId },
          data: { status: PlanStatus.IN_PROGRESS, completedAt: null },
        });
      }
      if (day.plan.savedItem.status !== 'IN_PROGRESS') {
        await tx.savedItem.update({
          where: { id: day.plan.savedItemId },
          data: { status: 'IN_PROGRESS' },
        });
      }

      return {
        id: updatedDay.id,
        isCompleted: updatedDay.isCompleted,
        completedAt: updatedDay.completedAt,
        planReverted,
      };
    });
  }

  private async getDayForOwnershipCheck(
    dayId: string,
    prisma: PrismaService = this.prisma,
  ): Promise<OwnedDay> {
    const day = await prisma.planDay.findUnique({
      where: { id: dayId },
      select: {
        id: true,
        dayNumber: true,
        title: true,
        isCompleted: true,
        completedAt: true,
        planId: true,
        plan: {
          select: {
            id: true,
            status: true,
            savedItemId: true,
            savedItem: {
              select: {
                userId: true,
                status: true,
                shortLinkCode: true,
              },
            },
          },
        },
        steps: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            title: true,
            description: true,
            estimatedMinutes: true,
            isCompleted: true,
            completedAt: true,
            userNote: true,
          },
        },
      },
    });

    if (!day) throw new NotFoundException('Day not found');
    return day as unknown as OwnedDay;
  }

  private assertOwnership(day: OwnedDay, userId: string): void {
    if (day.plan.savedItem.userId !== userId) {
      throw new ForbiddenException('You do not have access to this day');
    }
  }
}
