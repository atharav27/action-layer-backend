import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ContentType,
  CreatorPlanStatus,
  ItemStatus,
  PlanStatus,
} from '@prisma/client';

import { CreateEnrollmentDto } from './dtos/create-enrollment.dto';
import { PLAN_TYPE_CREATOR_ENROLLMENT } from '../../common/creator-plan/creator-plan-completion.service';
import { PrismaService } from '../../common/database/prisma.service';

const CREATOR_PLAN_URI_PREFIX = 'actionlayer://creator-plan/';

@Injectable()
export class EnrollmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async enroll(userId: string, dto: CreateEnrollmentDto) {
    const creatorPlan = await this.prisma.creatorPlan.findUnique({
      where: { id: dto.creatorPlanId },
      include: {
        days: {
          orderBy: { dayNumber: 'asc' },
          include: {
            steps: { orderBy: { createdAt: 'asc' } },
          },
        },
        creator: { select: { name: true } },
      },
    });

    if (!creatorPlan) {
      throw new NotFoundException('Creator plan not found');
    }

    if (creatorPlan.status !== CreatorPlanStatus.PUBLISHED) {
      throw new BadRequestException('Only published plans can be enrolled in');
    }

    // NEW — enrollBy check is now visibility-agnostic
    // Any plan can have an enrollment deadline regardless of visibility
    // PUBLIC + enrollBy  → public plan with deadline
    // RESTRICTED + enrollBy → link-only plan with deadline
    // PUBLIC + no enrollBy  → open enrollment forever
    if (creatorPlan.enrollBy && creatorPlan.enrollBy < new Date()) {
      throw new BadRequestException(
        'Enrollment period has closed for this plan',
      );
    }

    const existing = await this.prisma.enrollment.findUnique({
      where: {
        userId_creatorPlanId: {
          userId,
          creatorPlanId: dto.creatorPlanId,
        },
      },
    });
    if (existing) {
      throw new ConflictException('Already enrolled in this plan');
    }

    if (!creatorPlan.days.length) {
      throw new BadRequestException('Creator plan has no content to enroll in');
    }

    const userGoal = `Complete: ${creatorPlan.title}`;
    const experienceLevel = creatorPlan.difficulty ?? 'Beginner';
    const completionMilestone =
      creatorPlan.completionMilestone ?? `Finish ${creatorPlan.title}`;

    return this.prisma.$transaction(async (tx) => {
      const savedItem = await tx.savedItem.create({
        data: {
          userId,
          originalUrl: `${CREATOR_PLAN_URI_PREFIX}${creatorPlan.id}`,
          title: creatorPlan.title,
          description: creatorPlan.description,
          contentType: ContentType.PLAYLIST,
          source: 'creator_plan_enrollment',
          isProcessed: true,
          processingStatus: 'COMPLETED',
          isPlanRequired: true,
          status: ItemStatus.UNREAD,
        },
      });

      const plan = await tx.plan.create({
        data: {
          savedItemId: savedItem.id,
          planType: PLAN_TYPE_CREATOR_ENROLLMENT,
          sourceCreatorPlanId: creatorPlan.id, // track which creator plan this copy came from
          userGoal,
          targetDays: creatorPlan.estimatedDays,
          dailyMinutes: creatorPlan.dailyMinutes,
          experienceLevel,
          planTitle: creatorPlan.title,
          completionMilestone,
          status: PlanStatus.NOT_STARTED,
          days: {
            create: creatorPlan.days.map((day) => ({
              dayNumber: day.dayNumber,
              title: day.title,
              steps: {
                create: day.steps.map((step) => ({
                  title: step.title,
                  description: step.description ?? step.actionPrompt ?? '',
                  estimatedMinutes: step.estimatedMinutes,
                })),
              },
            })),
          },
        },
        include: {
          days: {
            orderBy: { dayNumber: 'asc' },
            include: { steps: true },
          },
        },
      });

      const enrollment = await tx.enrollment.create({
        data: {
          userId,
          creatorPlanId: creatorPlan.id,
          planId: plan.id,
        },
        include: {
          creatorPlan: {
            select: {
              id: true,
              title: true,
              coverImage: true,
              creator: { select: { name: true } },
            },
          },
          plan: {
            select: {
              id: true,
              status: true,
              planTitle: true,
            },
          },
        },
      });

      await tx.creatorPlan.update({
        where: { id: creatorPlan.id },
        data: { enrollCount: { increment: 1 } },
      });

      return {
        ...enrollment,
        creatorPlan: {
          id: enrollment.creatorPlan.id,
          title: enrollment.creatorPlan.title,
          coverImage: enrollment.creatorPlan.coverImage,
          creatorName: enrollment.creatorPlan.creator.name,
        },
      };
    });
  }

  async findMyEnrollments(userId: string) {
    const enrollments = await this.prisma.enrollment.findMany({
      where: { userId },
      orderBy: { enrolledAt: 'desc' },
      include: {
        creatorPlan: {
          select: {
            id: true,
            title: true,
            coverImage: true,
            creator: { select: { name: true } },
          },
        },
        plan: {
          select: {
            id: true,
            status: true,
            planTitle: true,
          },
        },
      },
    });

    return enrollments.map((e) => ({
      id: e.id,
      creatorPlanId: e.creatorPlanId,
      planId: e.planId,
      enrolledAt: e.enrolledAt,
      completedAt: e.completedAt,
      creatorPlan: {
        id: e.creatorPlan.id,
        title: e.creatorPlan.title,
        coverImage: e.creatorPlan.coverImage,
        creatorName: e.creatorPlan.creator.name,
      },
      plan: e.plan
        ? {
            id: e.plan.id,
            status: e.plan.status,
            planTitle: e.plan.planTitle,
          }
        : null,
    }));
  }

  async getEnrollmentStatus(userId: string, creatorPlanId: string) {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: {
        userId_creatorPlanId: { userId, creatorPlanId },
      },
      include: {
        plan: { select: { id: true, status: true } },
      },
    });

    if (!enrollment) {
      return { enrolled: false };
    }

    return {
      enrolled: true,
      planId: enrollment.planId ?? undefined,
      status: enrollment.plan?.status,
    };
  }

  async unenroll(userId: string, enrollmentId: string): Promise<void> {
    const enrollment = await this.prisma.enrollment.findFirst({
      where: { id: enrollmentId, userId },
      include: {
        plan: { select: { id: true, savedItemId: true } },
      },
    });

    if (!enrollment) {
      throw new NotFoundException('Enrollment not found');
    }

    await this.prisma.$transaction(async (tx) => {
      if (enrollment.plan) {
        await tx.plan.delete({ where: { id: enrollment.plan!.id } });
        await tx.savedItem.delete({
          where: { id: enrollment.plan!.savedItemId },
        });
      }

      await tx.enrollment.delete({ where: { id: enrollmentId } });

      await tx.creatorPlan.update({
        where: { id: enrollment.creatorPlanId },
        data: { enrollCount: { decrement: 1 } },
      });
    });
  }
}
