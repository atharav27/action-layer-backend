import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { CreatorPlanStatus, PlanVisibility, UserRole } from '@prisma/client';

import { CreatorPlanOwnershipService } from './creator-plan-ownership.service';
import { CreatorPlansService } from './creator-plans.service';
import { PrismaService } from '../../common/database/prisma.service';

describe('CreatorPlansService', () => {
  let service: CreatorPlansService;

  const prisma = {
    user: { findUnique: jest.fn() },
    creatorPlan: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
  };

  const ownership = {
    getOwnedPlan: jest.fn(),
    getOwnedPlanOrThrow: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreatorPlansService,
        { provide: PrismaService, useValue: prisma },
        { provide: CreatorPlanOwnershipService, useValue: ownership },
      ],
    }).compile();

    service = module.get(CreatorPlansService);
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('rejects non-creator users', async () => {
      prisma.user.findUnique.mockResolvedValue({ role: UserRole.CONSUMER });

      await expect(
        service.create('u1', {
          title: 'Test Plan',
          estimatedDays: 7,
          dailyMinutes: 30,
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('creates draft plan for creators', async () => {
      prisma.user.findUnique.mockResolvedValue({ role: UserRole.CREATOR });
      prisma.creatorPlan.create.mockResolvedValue({
        id: 'cp1',
        status: CreatorPlanStatus.DRAFT,
      });

      const result = await service.create('u1', {
        title: 'Test Plan',
        estimatedDays: 7,
        dailyMinutes: 30,
      });

      expect(result.status).toBe(CreatorPlanStatus.DRAFT);
      expect(prisma.creatorPlan.create).toHaveBeenCalled();
    });
  });

  describe('publish', () => {
    it('requires at least one day with a step', async () => {
      ownership.getOwnedPlan.mockResolvedValue({ id: 'cp1' });
      prisma.creatorPlan.findFirst.mockResolvedValue({
        id: 'cp1',
        creatorId: 'u1',
        status: CreatorPlanStatus.DRAFT,
        days: [{ steps: [] }],
      });

      await expect(service.publish('cp1', 'u1')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('remove', () => {
    it('blocks delete on published plans', async () => {
      ownership.getOwnedPlan.mockResolvedValue({
        id: 'cp1',
        status: CreatorPlanStatus.PUBLISHED,
      });

      await expect(service.remove('cp1', 'u1')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('findByShareCode', () => {
    it('throws when share code is unknown', async () => {
      prisma.creatorPlan.findFirst.mockResolvedValue(null);

      await expect(service.findByShareCode('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('discover', () => {
    it('returns only published public plans', async () => {
      prisma.creatorPlan.findMany.mockResolvedValue([]);
      prisma.creatorPlan.count.mockResolvedValue(0);

      await service.discover({ page: 1, limit: 10 });

      expect(prisma.creatorPlan.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: CreatorPlanStatus.PUBLISHED,
            visibility: PlanVisibility.PUBLIC,
          }),
        }),
      );
    });
  });
});
