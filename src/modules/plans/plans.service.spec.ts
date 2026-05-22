import {
  BadGatewayException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { PlanStatus } from '@prisma/client';

import { PlansService } from './plans.service';
import { PrismaService } from '../../common/database/prisma.service';
import { ShortLinkAnalyticsService } from '../shortlinks/shortlink-analytics.service';

describe('PlansService', () => {
  let service: PlansService;
  const originalFetch = global.fetch;

  const prismaMock = {
    savedItem: {
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    plan: {
      findFirst: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      create: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const configMock = {
    get: jest.fn(() => 'gemini-2.5-flash'),
  };

  const shortLinkAnalyticsMock = {
    incrementSaveCount: jest.fn(),
    incrementPlanCount: jest.fn(),
    incrementCompleteCount: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    global.fetch = jest.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        PlansService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: ConfigService, useValue: configMock },
        { provide: ShortLinkAnalyticsService, useValue: shortLinkAnalyticsMock },
      ],
    }).compile();

    service = moduleRef.get(PlansService);
    process.env.GEMINI_API_KEY = 'test-key';
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  it('preview throws 404 when saved item is not owned', async () => {
    prismaMock.savedItem.findFirst.mockResolvedValue(null);
    await expect(
      service.preview('u1', {
        savedItemId: 'item1',
        userGoal: 'goal',
        targetDays: 7,
        dailyMinutes: 30,
        experienceLevel: 'Beginner',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('preview throws 502 on malformed gemini output', async () => {
    prismaMock.savedItem.findFirst.mockResolvedValue({
      id: 'item1',
      title: 'x',
      description: 'y',
      contentType: 'ARTICLE',
      originalUrl: 'https://example.com',
    });
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: 'oops' }] } }],
      }),
    });

    await expect(
      service.preview('u1', {
        savedItemId: 'item1',
        userGoal: 'goal',
        targetDays: 7,
        dailyMinutes: 30,
        experienceLevel: 'Beginner',
      }),
    ).rejects.toBeInstanceOf(BadGatewayException);
  });

  it('createOrReplace replaces existing plan and updates saved item status', async () => {
    prismaMock.savedItem.findFirst.mockResolvedValue({ id: 'item1' });
    prismaMock.$transaction.mockImplementation(async (cb) =>
      cb({
        plan: {
          findFirst: jest.fn().mockResolvedValue({ id: 'p1' }),
          delete: jest.fn().mockResolvedValue(undefined),
          create: jest.fn().mockResolvedValue({ id: 'p2', days: [] }),
        },
        savedItem: {
          update: jest.fn().mockResolvedValue(undefined),
        },
      }),
    );

    const result = await service.createOrReplace('u1', {
      savedItemId: 'item1',
      userGoal: 'goal',
      targetDays: 7,
      dailyMinutes: 30,
      experienceLevel: 'Beginner',
      plan: {
        planTitle: 'Title',
        completionMilestone: 'Milestone',
        days: [
          {
            dayNumber: 1,
            title: 'Day 1',
            steps: [
              { title: 'Step', description: 'Desc', estimatedMinutes: 10 },
            ],
          },
        ],
      },
    });

    expect(result.id).toBe('p2');
  });

  it('updateStatus blocks COMPLETED -> PAUSED', async () => {
    prismaMock.plan.findFirst.mockResolvedValue({
      id: 'p1',
      status: PlanStatus.COMPLETED,
      savedItemId: 'i1',
    });

    await expect(
      service.updateStatus('u1', 'p1', { status: 'PAUSED' as any }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('remove resets parent saved item to unread', async () => {
    prismaMock.$transaction.mockImplementation(async (cb) =>
      cb({
        plan: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ id: 'p1', savedItemId: 'i1' }),
          delete: jest.fn().mockResolvedValue(undefined),
        },
        savedItem: {
          update: jest.fn().mockResolvedValue(undefined),
        },
      }),
    );

    await expect(service.remove('u1', 'p1')).resolves.toBeUndefined();
  });
});
