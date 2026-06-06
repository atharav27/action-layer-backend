import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PlanStatus } from '@prisma/client';

import {
  CompleteStepResponseDto,
  StepNoteResponseDto,
  StepToggleStateDto,
  UncompleteStepResponseDto,
} from './dtos/step-response.dto';
import { UpdateStepNoteDto } from './dtos/update-step-note.dto';
import { CreatorPlanCompletionService } from '../../common/creator-plan/creator-plan-completion.service';
import { PrismaService } from '../../common/database/prisma.service';
import { ShortLinkAnalyticsService } from '../shortlinks/shortlink-analytics.service';

type OwnedStep = {
  id: string;
  isCompleted: boolean;
  completedAt: Date | null;
  planDayId: string;
  planDay: {
    id: string;
    isCompleted: boolean;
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
  };
};

@Injectable()
export class StepsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly shortLinkAnalyticsService: ShortLinkAnalyticsService,
    private readonly creatorPlanCompletionService: CreatorPlanCompletionService,
  ) {}

  async complete(
    userId: string,
    stepId: string,
  ): Promise<CompleteStepResponseDto> {
    return this.prisma.$transaction(async (tx) => {
      const step = await this.getStepForOwnershipCheck(tx as any, stepId);
      this.assertOwnership(step, userId);

      if (step.isCompleted) {
        throw new BadRequestException('Step is already completed');
      }

      const now = new Date();
      const updatedStep = await tx.planStep.update({
        where: { id: stepId },
        data: {
          isCompleted: true,
          completedAt: now,
        },
        select: {
          id: true,
          isCompleted: true,
          completedAt: true,
          planDayId: true,
        },
      });

      const totalDaySteps = await tx.planStep.count({
        where: { planDayId: updatedStep.planDayId },
      });
      const completedDaySteps = await tx.planStep.count({
        where: { planDayId: updatedStep.planDayId, isCompleted: true },
      });
      const dayCompleted =
        totalDaySteps > 0 && totalDaySteps === completedDaySteps;

      if (dayCompleted && !step.planDay.isCompleted) {
        await tx.planDay.update({
          where: { id: step.planDayId },
          data: { isCompleted: true, completedAt: now },
        });
      }

      const daysInPlan = await tx.planDay.findMany({
        where: { planId: step.planDay.planId },
        select: { id: true, isCompleted: true },
      });
      const planCompleted =
        daysInPlan.length > 0 && daysInPlan.every((d) => d.isCompleted);

      if (planCompleted && step.planDay.plan.status !== PlanStatus.COMPLETED) {
        await tx.plan.update({
          where: { id: step.planDay.planId },
          data: { status: PlanStatus.COMPLETED, completedAt: now },
        });
        await tx.savedItem.update({
          where: { id: step.planDay.plan.savedItemId },
          data: { status: 'COMPLETED' },
        });

        if (step.planDay.plan.savedItem.shortLinkCode) {
          await this.shortLinkAnalyticsService.incrementCompleteCount(
            step.planDay.plan.savedItem.shortLinkCode,
            tx,
          );
        }

        await this.creatorPlanCompletionService.onPlanCompleted(
          step.planDay.planId,
          tx,
        );
      }

      return {
        step: this.toStepState(updatedStep),
        dayCompleted,
        planCompleted,
      };
    });
  }

  async uncomplete(
    userId: string,
    stepId: string,
  ): Promise<UncompleteStepResponseDto> {
    return this.prisma.$transaction(async (tx) => {
      const step = await this.getStepForOwnershipCheck(tx as any, stepId);
      this.assertOwnership(step, userId);

      if (!step.isCompleted) {
        throw new BadRequestException('Step is already incomplete');
      }

      const updatedStep = await tx.planStep.update({
        where: { id: stepId },
        data: {
          isCompleted: false,
          completedAt: null,
        },
        select: {
          id: true,
          isCompleted: true,
          completedAt: true,
          planDayId: true,
        },
      });

      let dayReverted = false;
      if (step.planDay.isCompleted) {
        await tx.planDay.update({
          where: { id: step.planDayId },
          data: { isCompleted: false, completedAt: null },
        });
        dayReverted = true;
      }

      let planReverted = false;
      if (step.planDay.plan.status === PlanStatus.COMPLETED) {
        await tx.plan.update({
          where: { id: step.planDay.planId },
          data: { status: PlanStatus.IN_PROGRESS, completedAt: null },
        });
        if (step.planDay.plan.savedItem.status === 'COMPLETED') {
          await tx.savedItem.update({
            where: { id: step.planDay.plan.savedItemId },
            data: { status: 'IN_PROGRESS' },
          });
        }
        planReverted = true;
      }

      return {
        step: this.toStepState(updatedStep),
        dayReverted,
        planReverted,
      };
    });
  }

  async updateNote(
    userId: string,
    stepId: string,
    dto: UpdateStepNoteDto,
  ): Promise<StepNoteResponseDto> {
    return this.prisma.$transaction(async (tx) => {
      const step = await this.getStepForOwnershipCheck(tx as any, stepId);
      this.assertOwnership(step, userId);

      const updated = await tx.planStep.update({
        where: { id: stepId },
        data: { userNote: dto.userNote ?? null },
        select: { id: true, userNote: true },
      });

      return {
        id: updated.id,
        userNote: updated.userNote,
        updatedAt: new Date(),
      };
    });
  }

  private async getStepForOwnershipCheck(
    tx: PrismaService,
    stepId: string,
  ): Promise<OwnedStep> {
    const step = await tx.planStep.findUnique({
      where: { id: stepId },
      select: {
        id: true,
        isCompleted: true,
        completedAt: true,
        planDayId: true,
        planDay: {
          select: {
            id: true,
            isCompleted: true,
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
          },
        },
      },
    });

    if (!step) {
      throw new NotFoundException('Step not found');
    }

    return step as unknown as OwnedStep;
  }

  private assertOwnership(step: OwnedStep, userId: string): void {
    if (step.planDay.plan.savedItem.userId !== userId) {
      throw new ForbiddenException('You do not have access to this step');
    }
  }

  private toStepState(step: {
    id: string;
    isCompleted: boolean;
    completedAt: Date | null;
  }): StepToggleStateDto {
    return {
      id: step.id,
      isCompleted: step.isCompleted,
      completedAt: step.completedAt,
    };
  }
}
