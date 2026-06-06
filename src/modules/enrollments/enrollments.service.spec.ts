import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { CreatorPlanStatus, PlanVisibility } from '@prisma/client';

import { EnrollmentsService } from './enrollments.service';
import { PrismaService } from '../../common/database/prisma.service';

describe('EnrollmentsService', () => {
  let service: EnrollmentsService;

  const tx = {
    savedItem: { create: jest.fn() },
    plan: { create: jest.fn() },
    enrollment: { create: jest.fn() },
    creatorPlan: { update: jest.fn() },
  };

  const prisma = {
    creatorPlan: { findUnique: jest.fn() },
    enrollment: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      delete: jest.fn(),
    },
    $transaction: jest.fn(async (fn: (client: typeof tx) => Promise<unknown>) =>
      fn(tx),
    ),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EnrollmentsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(EnrollmentsService);
    jest.clearAllMocks();
  });

  describe('enroll', () => {
    const publishedPlan = {
      id: 'cp1',
      title: 'Learn NestJS',
      description: 'A course',
      estimatedDays: 5,
      dailyMinutes: 30,
      difficulty: 'Beginner',
      completionMilestone: 'Ship an API',
      status: CreatorPlanStatus.PUBLISHED,
      visibility: PlanVisibility.PUBLIC,
      enrollBy: null,
      days: [
        {
          dayNumber: 1,
          title: 'Day 1',
          steps: [
            {
              title: 'Watch intro',
              description: 'Intro video',
              actionPrompt: null,
              estimatedMinutes: 10,
            },
          ],
        },
      ],
      creator: { name: 'Alex' },
    };

    it('rejects draft plans', async () => {
      prisma.creatorPlan.findUnique.mockResolvedValue({
        ...publishedPlan,
        status: CreatorPlanStatus.DRAFT,
      });

      await expect(
        service.enroll('u1', { creatorPlanId: 'cp1' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects duplicate enrollment', async () => {
      prisma.creatorPlan.findUnique.mockResolvedValue(publishedPlan);
      prisma.enrollment.findUnique.mockResolvedValue({ id: 'e1' });

      await expect(
        service.enroll('u1', { creatorPlanId: 'cp1' }),
      ).rejects.toThrow(ConflictException);
    });

    it('creates saved item, plan copy, and enrollment', async () => {
      prisma.creatorPlan.findUnique.mockResolvedValue(publishedPlan);
      prisma.enrollment.findUnique.mockResolvedValue(null);

      tx.savedItem.create.mockResolvedValue({ id: 'si1' });
      tx.plan.create.mockResolvedValue({
        id: 'p1',
        days: [],
      });
      tx.enrollment.create.mockResolvedValue({
        id: 'e1',
        creatorPlanId: 'cp1',
        planId: 'p1',
        enrolledAt: new Date(),
        completedAt: null,
        creatorPlan: {
          id: 'cp1',
          title: 'Learn NestJS',
          coverImage: null,
          creator: { name: 'Alex' },
        },
        plan: {
          id: 'p1',
          status: 'NOT_STARTED',
          planTitle: 'Learn NestJS',
        },
      });

      const result = await service.enroll('u1', { creatorPlanId: 'cp1' });

      expect(tx.savedItem.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            source: 'creator_plan_enrollment',
            isPlanRequired: true,
          }),
        }),
      );
      expect(tx.plan.create).toHaveBeenCalled();
      expect(tx.creatorPlan.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { enrollCount: { increment: 1 } },
        }),
      );
      expect(result.id).toBe('e1');
    });

    it('rejects timed plans after enrollBy', async () => {
      prisma.creatorPlan.findUnique.mockResolvedValue({
        ...publishedPlan,
        visibility: PlanVisibility.TIMED,
        enrollBy: new Date('2020-01-01'),
      });
      prisma.enrollment.findUnique.mockResolvedValue(null);

      await expect(
        service.enroll('u1', { creatorPlanId: 'cp1' }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('getEnrollmentStatus', () => {
    it('returns enrolled false when missing', async () => {
      prisma.enrollment.findUnique.mockResolvedValue(null);

      const result = await service.getEnrollmentStatus('u1', 'cp1');

      expect(result).toEqual({ enrolled: false });
    });
  });

  describe('unenroll', () => {
    it('throws when enrollment not found', async () => {
      prisma.enrollment.findFirst.mockResolvedValue(null);

      await expect(service.unenroll('u1', 'e1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
