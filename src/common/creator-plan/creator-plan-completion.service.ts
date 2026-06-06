import { Injectable } from '@nestjs/common';
import { PlanStatus, Prisma } from '@prisma/client';

import { PrismaService } from '../database/prisma.service';

export const PLAN_TYPE_CREATOR_ENROLLMENT = 'CREATOR_ENROLLMENT';

@Injectable()
export class CreatorPlanCompletionService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * When a CREATOR_ENROLLMENT personal plan is completed, update enrollment and creator analytics.
   */
  async onPlanCompleted(
    planId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    const db = tx ?? this.prisma;

    const plan = await db.plan.findUnique({
      where: { id: planId },
      select: {
        id: true,
        planType: true,
        status: true,
        enrollment: {
          select: {
            id: true,
            completedAt: true,
            creatorPlanId: true,
          },
        },
      },
    });

    if (!plan || plan.planType !== PLAN_TYPE_CREATOR_ENROLLMENT) {
      return;
    }

    const enrollment = plan.enrollment;
    if (!enrollment || enrollment.completedAt) {
      return;
    }

    const now = new Date();

    await db.enrollment.update({
      where: { id: enrollment.id },
      data: { completedAt: now },
    });

    await db.creatorPlan.update({
      where: { id: enrollment.creatorPlanId },
      data: { completeCount: { increment: 1 } },
    });
  }

  shouldTrackCompletion(planType: string, status: PlanStatus): boolean {
    return (
      planType === PLAN_TYPE_CREATOR_ENROLLMENT &&
      status === PlanStatus.COMPLETED
    );
  }
}
