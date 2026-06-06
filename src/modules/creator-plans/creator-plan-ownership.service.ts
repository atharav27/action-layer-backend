import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreatorPlanStatus, Prisma } from '@prisma/client';

import { PrismaService } from '../../common/database/prisma.service';

@Injectable()
export class CreatorPlanOwnershipService {
  constructor(private readonly prisma: PrismaService) {}

  async getOwnedPlan(
    planId: string,
    creatorId: string,
    include?: Prisma.CreatorPlanInclude,
  ) {
    const plan = await this.prisma.creatorPlan.findFirst({
      where: { id: planId, creatorId },
      include,
    });
    if (!plan) {
      throw new NotFoundException('Creator plan not found');
    }
    return plan;
  }

  async getOwnedPlanOrThrow(
    planId: string,
    creatorId: string,
    options?: {
      requireDraft?: boolean;
      include?: Prisma.CreatorPlanInclude;
    },
  ) {
    const plan = await this.getOwnedPlan(planId, creatorId, options?.include);
    if (options?.requireDraft && plan.status !== CreatorPlanStatus.DRAFT) {
      throw new ForbiddenException('Only draft creator plans can be modified');
    }
    return plan;
  }

  async getOwnedDay(dayId: string, creatorId: string) {
    const day = await this.prisma.creatorPlanDay.findFirst({
      where: {
        id: dayId,
        creatorPlan: { creatorId },
      },
      include: {
        creatorPlan: { select: { id: true, creatorId: true, status: true } },
        steps: true,
      },
    });
    if (!day) {
      throw new NotFoundException('Creator plan day not found');
    }
    return day;
  }

  async getOwnedStep(stepId: string, creatorId: string) {
    const step = await this.prisma.creatorPlanStep.findFirst({
      where: {
        id: stepId,
        creatorPlanDay: { creatorPlan: { creatorId } },
      },
      include: {
        creatorPlanDay: {
          include: {
            creatorPlan: {
              select: { id: true, creatorId: true, status: true },
            },
          },
        },
      },
    });
    if (!step) {
      throw new NotFoundException('Creator plan step not found');
    }
    return step;
  }

  assertDraft(status: CreatorPlanStatus): void {
    if (status !== CreatorPlanStatus.DRAFT) {
      throw new ForbiddenException('Only draft creator plans can be modified');
    }
  }
}
