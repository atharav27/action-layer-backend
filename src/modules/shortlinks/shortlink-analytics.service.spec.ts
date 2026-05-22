import { Test } from '@nestjs/testing';

import { ShortLinkAnalyticsService } from './shortlink-analytics.service';
import { PrismaService } from '../../common/database/prisma.service';

describe('ShortLinkAnalyticsService', () => {
  let service: ShortLinkAnalyticsService;

  const prismaMock = {
    shortLink: {
      update: jest.fn(),
    },
  };

  const txMock = {
    shortLink: {
      update: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const moduleRef = await Test.createTestingModule({
      providers: [
        ShortLinkAnalyticsService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = moduleRef.get(ShortLinkAnalyticsService);
  });

  describe('incrementSaveCount', () => {
    it('does nothing if code is empty', async () => {
      await service.incrementSaveCount('');
      expect(prismaMock.shortLink.update).not.toHaveBeenCalled();
    });

    it('updates using standard prisma service if no tx provided', async () => {
      await service.incrementSaveCount('code123');
      expect(prismaMock.shortLink.update).toHaveBeenCalledWith({
        where: { code: 'code123' },
        data: {
          saveCount: { increment: 1 },
        },
      });
    });

    it('updates using transaction client if tx is provided', async () => {
      await service.incrementSaveCount('code123', txMock);
      expect(prismaMock.shortLink.update).not.toHaveBeenCalled();
      expect(txMock.shortLink.update).toHaveBeenCalledWith({
        where: { code: 'code123' },
        data: {
          saveCount: { increment: 1 },
        },
      });
    });

    it('swallows errors and logs instead of throwing', async () => {
      prismaMock.shortLink.update.mockRejectedValue(new Error('Prisma error'));
      await expect(
        service.incrementSaveCount('code123'),
      ).resolves.not.toThrow();
      expect(prismaMock.shortLink.update).toHaveBeenCalled();
    });
  });

  describe('incrementPlanCount', () => {
    it('does nothing if code is empty', async () => {
      await service.incrementPlanCount('');
      expect(prismaMock.shortLink.update).not.toHaveBeenCalled();
    });

    it('updates using standard prisma service if no tx provided', async () => {
      await service.incrementPlanCount('code123');
      expect(prismaMock.shortLink.update).toHaveBeenCalledWith({
        where: { code: 'code123' },
        data: {
          planCount: { increment: 1 },
        },
      });
    });

    it('updates using transaction client if tx is provided', async () => {
      await service.incrementPlanCount('code123', txMock);
      expect(prismaMock.shortLink.update).not.toHaveBeenCalled();
      expect(txMock.shortLink.update).toHaveBeenCalledWith({
        where: { code: 'code123' },
        data: {
          planCount: { increment: 1 },
        },
      });
    });

    it('swallows errors and logs instead of throwing', async () => {
      prismaMock.shortLink.update.mockRejectedValue(new Error('Prisma error'));
      await expect(
        service.incrementPlanCount('code123'),
      ).resolves.not.toThrow();
      expect(prismaMock.shortLink.update).toHaveBeenCalled();
    });
  });

  describe('incrementCompleteCount', () => {
    it('does nothing if code is empty', async () => {
      await service.incrementCompleteCount('');
      expect(prismaMock.shortLink.update).not.toHaveBeenCalled();
    });

    it('updates using standard prisma service if no tx provided', async () => {
      await service.incrementCompleteCount('code123');
      expect(prismaMock.shortLink.update).toHaveBeenCalledWith({
        where: { code: 'code123' },
        data: {
          completeCount: { increment: 1 },
        },
      });
    });

    it('updates using transaction client if tx is provided', async () => {
      await service.incrementCompleteCount('code123', txMock);
      expect(prismaMock.shortLink.update).not.toHaveBeenCalled();
      expect(txMock.shortLink.update).toHaveBeenCalledWith({
        where: { code: 'code123' },
        data: {
          completeCount: { increment: 1 },
        },
      });
    });

    it('swallows errors and logs instead of throwing', async () => {
      prismaMock.shortLink.update.mockRejectedValue(new Error('Prisma error'));
      await expect(
        service.incrementCompleteCount('code123'),
      ).resolves.not.toThrow();
      expect(prismaMock.shortLink.update).toHaveBeenCalled();
    });
  });
});
