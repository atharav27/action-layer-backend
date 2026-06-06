import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PlanStatus } from '@prisma/client';

import { DaysService } from './days.service';
import { CreatorPlanCompletionService } from '../../common/creator-plan/creator-plan-completion.service';
import { PrismaService } from '../../common/database/prisma.service';
import { ShortLinkAnalyticsService } from '../shortlinks/shortlink-analytics.service';

describe('DaysService', () => {
  let service: DaysService;

  const prismaMock = {
    planDay: {
      findUnique: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
    },
    planStep: {
      updateMany: jest.fn(),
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
        DaysService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: ShortLinkAnalyticsService, useValue: shortLinkAnalyticsMock },
        {
          provide: CreatorPlanCompletionService,
          useValue: creatorPlanCompletionMock,
        },
      ],
    }).compile();
    service = moduleRef.get(DaysService);
  });

  function ownedDay(overrides?: Partial<any>) {
    return {
      id: 'day1',
      dayNumber: 1,
      title: 'Day 1',
      isCompleted: false,
      completedAt: null,
      planId: 'plan1',
      plan: {
        id: 'plan1',
        status: PlanStatus.IN_PROGRESS,
        savedItemId: 'item1',
        savedItem: { userId: 'u1', status: 'IN_PROGRESS' },
      },
      steps: [],
      ...overrides,
    };
  }

  it('getOne returns day for owner', async () => {
    prismaMock.planDay.findUnique.mockResolvedValue(
      ownedDay({
        steps: [
          {
            id: 's1',
            title: 't',
            description: 'd',
            estimatedMinutes: 10,
            isCompleted: false,
            completedAt: null,
            userNote: null,
          },
        ],
      }),
    );
    const res = await service.getOne('u1', 'day1');
    expect(res.id).toBe('day1');
  });

  it('getOne throws 403 for non-owner', async () => {
    prismaMock.planDay.findUnique.mockResolvedValue(
      ownedDay({
        plan: {
          id: 'plan1',
          status: PlanStatus.IN_PROGRESS,
          savedItemId: 'item1',
          savedItem: { userId: 'other', status: 'IN_PROGRESS' },
        },
      }),
    );
    await expect(service.getOne('u1', 'day1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('getOne throws 404 for missing day', async () => {
    prismaMock.planDay.findUnique.mockResolvedValue(null);
    await expect(service.getOne('u1', 'missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('complete is idempotent no-op if already complete', async () => {
    prismaMock.planDay.findUnique.mockResolvedValue(
      ownedDay({
        isCompleted: true,
        completedAt: new Date(),
        plan: {
          id: 'plan1',
          status: PlanStatus.COMPLETED,
          savedItemId: 'item1',
          savedItem: { userId: 'u1', status: 'COMPLETED' },
        },
      }),
    );
    const res = await service.complete('u1', 'day1');
    expect(res.isCompleted).toBe(true);
  });

  it('uncomplete forces IN_PROGRESS', async () => {
    prismaMock.planDay.findUnique.mockResolvedValue(
      ownedDay({
        isCompleted: true,
        completedAt: new Date(),
        plan: {
          id: 'plan1',
          status: PlanStatus.PAUSED,
          savedItemId: 'item1',
          savedItem: { userId: 'u1', status: 'PAUSED' },
        },
      }),
    );
    prismaMock.planDay.update.mockResolvedValue({
      id: 'day1',
      isCompleted: false,
      completedAt: null,
      planId: 'plan1',
    });
    const res = await service.uncomplete('u1', 'day1');
    expect(res.planReverted).toBe(true);
    expect(prismaMock.plan.update).toHaveBeenCalled();
    expect(prismaMock.savedItem.update).toHaveBeenCalled();
  });
});
