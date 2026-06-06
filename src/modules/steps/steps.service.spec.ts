import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PlanStatus } from '@prisma/client';

import { StepsService } from './steps.service';
import { CreatorPlanCompletionService } from '../../common/creator-plan/creator-plan-completion.service';
import { PrismaService } from '../../common/database/prisma.service';
import { ShortLinkAnalyticsService } from '../shortlinks/shortlink-analytics.service';

describe('StepsService', () => {
  let service: StepsService;

  const prismaMock = {
    planStep: {
      findUnique: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    planDay: {
      update: jest.fn(),
      findMany: jest.fn(),
    },
    plan: {
      update: jest.fn(),
    },
    savedItem: {
      update: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const shortLinkAnalyticsMock = {
    incrementSaveCount: jest.fn(),
    incrementPlanCount: jest.fn(),
    incrementCompleteCount: jest.fn(),
  };

  const creatorPlanCompletionMock = {
    onPlanCompleted: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    prismaMock.$transaction.mockImplementation(async (cb) => cb(prismaMock));
    const moduleRef = await Test.createTestingModule({
      providers: [
        StepsService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: ShortLinkAnalyticsService, useValue: shortLinkAnalyticsMock },
        {
          provide: CreatorPlanCompletionService,
          useValue: creatorPlanCompletionMock,
        },
      ],
    }).compile();
    service = moduleRef.get(StepsService);
  });

  function ownedStep(overrides?: Partial<any>) {
    return {
      id: 'step1',
      isCompleted: false,
      completedAt: null,
      planDayId: 'day1',
      planDay: {
        id: 'day1',
        isCompleted: false,
        planId: 'plan1',
        plan: {
          id: 'plan1',
          status: PlanStatus.IN_PROGRESS,
          savedItemId: 'item1',
          savedItem: {
            userId: 'u1',
            status: 'IN_PROGRESS',
          },
        },
      },
      ...overrides,
    };
  }

  it('complete marks step and returns flags', async () => {
    prismaMock.planStep.findUnique.mockResolvedValue(ownedStep());
    prismaMock.planStep.update.mockResolvedValue({
      id: 'step1',
      isCompleted: true,
      completedAt: new Date(),
      planDayId: 'day1',
    });
    prismaMock.planStep.count.mockResolvedValueOnce(2).mockResolvedValueOnce(1);
    prismaMock.planDay.findMany.mockResolvedValue([
      { id: 'day1', isCompleted: false },
    ]);

    const res = await service.complete('u1', 'step1');

    expect(res.step.isCompleted).toBe(true);
    expect(res.dayCompleted).toBe(false);
    expect(res.planCompleted).toBe(false);
  });

  it('complete throws on already completed step', async () => {
    prismaMock.planStep.findUnique.mockResolvedValue(
      ownedStep({ isCompleted: true }),
    );
    await expect(service.complete('u1', 'step1')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('uncomplete reverts completed plan and item', async () => {
    prismaMock.planStep.findUnique.mockResolvedValue(
      ownedStep({
        isCompleted: true,
        completedAt: new Date(),
        planDay: {
          id: 'day1',
          isCompleted: true,
          planId: 'plan1',
          plan: {
            id: 'plan1',
            status: PlanStatus.COMPLETED,
            savedItemId: 'item1',
            savedItem: { userId: 'u1', status: 'COMPLETED' },
          },
        },
      }),
    );
    prismaMock.planStep.update.mockResolvedValue({
      id: 'step1',
      isCompleted: false,
      completedAt: null,
      planDayId: 'day1',
    });

    const res = await service.uncomplete('u1', 'step1');
    expect(res.planReverted).toBe(true);
    expect(prismaMock.plan.update).toHaveBeenCalled();
    expect(prismaMock.savedItem.update).toHaveBeenCalled();
  });

  it('throws 403 for non-owner step', async () => {
    prismaMock.planStep.findUnique.mockResolvedValue(
      ownedStep({
        planDay: {
          id: 'day1',
          isCompleted: false,
          planId: 'plan1',
          plan: {
            id: 'plan1',
            status: PlanStatus.IN_PROGRESS,
            savedItemId: 'item1',
            savedItem: { userId: 'other', status: 'IN_PROGRESS' },
          },
        },
      }),
    );
    await expect(service.complete('u1', 'step1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('throws 404 when step missing', async () => {
    prismaMock.planStep.findUnique.mockResolvedValue(null);
    await expect(service.complete('u1', 'missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
